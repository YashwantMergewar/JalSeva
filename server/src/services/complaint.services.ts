import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { uploadToCloudinary, deleteFromCloudinary } from "./cloudinary.services.js";
import { emitRealTimeEvent } from "../config/socket.js";
import { sendPushNotificationToUser } from "./pushNotification.services.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { ComplaintEventType } from "../generated/prisma/enums.js";
import type {
  SubmitComplaintInput,
  AssignComplaintInput,
  ReassignComplaintInput,
  UpdateAssignmentStatusInput,
  SubmitReportInput,
  ResolveComplaintInput,
  RejectComplaintInput,
  ComplaintListQuery,
} from "../utils/validations/complaintValidation.js";

// ==========================================
// Helper: Generate reference number
// ==========================================
async function generateReferenceNumber(): Promise<string> {
  const currentYear = new Date().getFullYear();
  const result = await prisma.$queryRawUnsafe<{ lastNumber: number }[]>(
    `INSERT INTO "complaint_reference_counters" ("year", "lastNumber", "updatedAt")
     VALUES ($1, 1, NOW())
     ON CONFLICT ("year")
     DO UPDATE SET "lastNumber" = "complaint_reference_counters"."lastNumber" + 1, "updatedAt" = NOW()
     RETURNING "lastNumber"`,
    currentYear
  );
  const seqNum = result[0]?.lastNumber ?? 1;
  return `CMP-${currentYear}-${String(seqNum).padStart(6, "0")}`;
}

// ==========================================
// 1. Get complaint categories (public)
// ==========================================
export async function getComplaintCategoriesService(departmentName?: string) {
  const where: Prisma.ComplaintCategoryWhereInput = { isActive: true };
  if (departmentName) {
    where.department = { name: { contains: departmentName, mode: "insensitive" } };
  }
  return prisma.complaintCategory.findMany({
    where,
    select: {
      id: true,
      name: true,
      description: true,
      departmentId: true,
      department: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  });
}

// ==========================================
// 2. Submit complaint (citizen only)
// ==========================================
export async function submitComplaintService(
  data: SubmitComplaintInput,
  citizenId: string,
  files?: Express.Multer.File[]
) {
  // Verify category exists, is active, and belongs to Water Department
  const category = await prisma.complaintCategory.findUnique({
    where: { id: data.categoryId },
    include: { department: true },
  });

  if (!category || !category.isActive) {
    throw new ApiError(400, "Invalid or inactive complaint category");
  }

  if (!category.department.isActive || !category.department.name.toLowerCase().includes("water")) {
    throw new ApiError(400, "Complaint category must belong to the active Water Department");
  }

  // Verify ward if provided
  if (data.wardId) {
    const ward = await prisma.ward.findUnique({ where: { id: data.wardId } });
    if (!ward || !ward.isActive) {
      throw new ApiError(400, "Invalid or inactive ward");
    }
  }

  // Verify address if provided
  if (data.addressId) {
    const address = await prisma.address.findUnique({ where: { id: data.addressId } });
    if (!address || address.userId !== citizenId) {
      throw new ApiError(400, "Invalid address or address does not belong to you");
    }
  }

  // Generate reference number
  const referenceNumber = await generateReferenceNumber();

  // Upload evidence files to Cloudinary
  const uploadedFiles: Array<{
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format: string;
    bytes: number;
    originalFilename: string;
    fileType: "IMAGE" | "PDF" | "VIDEO" | "DOCUMENT";
  }> = [];

  if (files && files.length > 0) {
    for (const file of files) {
      try {
        const result = await uploadToCloudinary(
          file.buffer,
          file.originalname,
          file.mimetype,
          `jalseva/complaints/${referenceNumber}`
        );
        uploadedFiles.push(result);
      } catch (uploadError) {
        console.error("[Complaint Submit] Cloudinary upload failed:", uploadError);
        for (const uploaded of uploadedFiles) {
          await deleteFromCloudinary(uploaded.publicId, uploaded.resourceType);
        }
        const statusCode = typeof uploadError === "object" && uploadError !== null
          && "http_code" in uploadError && typeof uploadError.http_code === "number"
          ? uploadError.http_code
          : undefined;
        const reason = statusCode === 403
          ? "Cloudinary rejected the upload (HTTP 403). Check the server's Cloudinary account credentials and upload/security settings."
          : uploadError instanceof Error
          ? uploadError.message
          : "Unknown upload error";
        throw new ApiError(502, `Failed to upload evidence files: ${reason}`);
      }
    }
  }

  try {
    const complaint = await prisma.complaint.create({
      data: {
        referenceNumber,
        categoryId: data.categoryId,
        description: data.description,
        status: "PENDING",
        priority: data.priority || "MEDIUM",
        departmentId: category.departmentId,
        citizenId,
        locationArea: data.locationArea,
        locationPincode: data.locationPincode,
        locationLandmark: data.locationLandmark ?? null,
        locationLatitude: data.locationLatitude ?? null,
        locationLongitude: data.locationLongitude ?? null,
        wardId: data.wardId ?? null,
        addressId: data.addressId ?? null,
      },
      include: {
        category: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        ward: { select: { id: true, name: true, wardNumber: true } },
      },
    });

    if (uploadedFiles.length > 0) {
      await prisma.complaintAttachment.createMany({
        data: uploadedFiles.map((f) => ({
          complaintId: complaint.id,
          fileUrl: f.secureUrl,
          fileType: f.fileType,
          publicId: f.publicId,
          resourceType: f.resourceType,
          format: f.format,
          bytes: f.bytes,
          originalFilename: f.originalFilename,
          uploadedBy: citizenId,
        })),
      });
    }

    await prisma.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        eventType: "CREATED",
        description: "Complaint submitted by citizen",
        performedBy: citizenId,
      },
    });

    await prisma.auditLog.create({
      data: {
        entityId: complaint.id,
        userId: citizenId,
        action: "CREATE",
        entityType: "COMPLAINT",
        newData: {
          referenceNumber,
          categoryName: category.name,
          status: "PENDING",
        },
      },
    });

    emitRealTimeEvent(
      "complaint:created",
      {
        complaintId: complaint.id,
        referenceNumber,
        categoryName: category.name,
        status: "PENDING",
        priority: complaint.priority,
      },
      {
        departmentId: category.departmentId,
        userId: citizenId,
      }
    );

    const fullComplaint = await prisma.complaint.findUnique({
      where: { id: complaint.id },
      include: {
        category: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        ward: { select: { id: true, name: true, wardNumber: true } },
        attachments: true,
        citizen: { select: { id: true, fullname: true, email: true } },
      },
    });

    return fullComplaint;
  } catch (error) {
    for (const uploaded of uploadedFiles) {
      await deleteFromCloudinary(uploaded.publicId, uploaded.resourceType);
    }
    throw error;
  }
}

// ==========================================
// 3. Get citizen's complaints
// ==========================================
export async function getCitizenComplaintsService(
  citizenId: string,
  query: ComplaintListQuery
) {
  const { status, priority, categoryId, page, limit, sortBy, sortOrder, search } = query;

  const where: Prisma.ComplaintWhereInput = { citizenId };
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (categoryId) where.categoryId = categoryId;
  if (search) {
    where.OR = [
      { referenceNumber: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { locationArea: { contains: search, mode: "insensitive" } },
    ];
  }

  const [complaints, total] = await Promise.all([
    prisma.complaint.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        ward: { select: { id: true, name: true, wardNumber: true } },
        attachments: { select: { id: true, fileUrl: true, fileType: true } },
        _count: { select: { assignments: true, events: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.complaint.count({ where }),
  ]);

  return {
    complaints,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ==========================================
// 4. Get single complaint detail for citizen
// ==========================================
export async function getCitizenComplaintDetailService(
  complaintId: string,
  citizenId: string
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      category: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
      ward: { select: { id: true, name: true, wardNumber: true } },
      attachments: true,
      assignments: {
        include: {
          assignee: { select: { id: true, fullname: true } },
          assigner: { select: { id: true, fullname: true } },
        },
        orderBy: { assignedAt: "desc" },
      },
      citizen: { select: { id: true, fullname: true, email: true, mobile_no: true } },
    },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (complaint.citizenId !== citizenId) {
    throw new ApiError(403, "You can only view your own complaints");
  }

  return complaint;
}

// ==========================================
// 4b. Delete complaint (citizen only, before assignment)
// ==========================================
export async function deleteCitizenComplaintService(
  complaintId: string,
  citizenId: string
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: {
      id: true,
      referenceNumber: true,
      status: true,
      citizenId: true,
      departmentId: true,
      attachments: {
        select: { publicId: true, resourceType: true },
      },
      _count: {
        select: { assignments: true },
      },
    },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (complaint.citizenId !== citizenId) {
    throw new ApiError(403, "You can only delete your own complaints");
  }

  if (complaint.status !== "PENDING" || complaint._count.assignments > 0) {
    throw new ApiError(400, "Cannot delete complaint once it has been assigned");
  }

  await prisma.$transaction([
    prisma.complaintAttachment.deleteMany({ where: { complaintId } }),
    prisma.complaintEvent.deleteMany({ where: { complaintId } }),
    prisma.complaintReport.deleteMany({ where: { complaintId } }),
    prisma.complaint.delete({ where: { id: complaintId } }),
  ]);

  // Best-effort Cloudinary cleanup
  for (const att of complaint.attachments) {
    if (att.publicId) {
      await deleteFromCloudinary(att.publicId, att.resourceType || "image");
    }
  }

  await prisma.auditLog.create({
    data: {
      entityId: complaintId,
      userId: citizenId,
      action: "DELETE",
      entityType: "COMPLAINT",
      oldData: {
        referenceNumber: complaint.referenceNumber,
        status: complaint.status,
      },
    },
  });

  emitRealTimeEvent(
    "complaint:deleted",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
    },
    {
      departmentId: complaint.departmentId,
      userId: citizenId,
    }
  );

  return { success: true };
}

// ==========================================
// 5. Get complaint timeline (events)
// ==========================================
export async function getComplaintTimelineService(
  complaintId: string,
  userId: string,
  userType: "CITIZEN" | "EMPLOYEE"
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { citizenId: true, departmentId: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (userType === "CITIZEN" && complaint.citizenId !== userId) {
    throw new ApiError(403, "You can only view your own complaint timeline");
  }

  if (userType === "EMPLOYEE") {
    const membership = await prisma.employeeDepartment.findFirst({
      where: {
        employeeId: userId,
        departmentId: complaint.departmentId,
        isActive: true,
      },
    });
    if (!membership) {
      throw new ApiError(403, "You do not have access to this department's complaint timeline");
    }
  }

  const events = await prisma.complaintEvent.findMany({
    where: { complaintId },
    include: {
      performer: { select: { id: true, fullname: true, userType: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return events;
}

// ==========================================
// 6. Clerk: Get department complaints
// ==========================================
export async function getClerkComplaintsService(
  _clerkId: string,
  departmentIds: string[],
  query: ComplaintListQuery
) {
  const { status, priority, categoryId, wardId, page, limit, sortBy, sortOrder, search } = query;

  const where: Prisma.ComplaintWhereInput = {
    departmentId: { in: departmentIds },
  };
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (categoryId) where.categoryId = categoryId;
  if (wardId) where.wardId = wardId;
  if (search) {
    where.OR = [
      { referenceNumber: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { locationArea: { contains: search, mode: "insensitive" } },
    ];
  }

  const [complaints, total] = await Promise.all([
    prisma.complaint.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        ward: { select: { id: true, name: true, wardNumber: true } },
        citizen: { select: { id: true, fullname: true, mobile_no: true } },
        attachments: { select: { id: true, fileUrl: true, fileType: true } },
        assignments: {
          include: {
            assignee: { select: { id: true, fullname: true } },
          },
          where: { unassignedAt: null },
          orderBy: { assignedAt: "desc" },
        },
        _count: { select: { assignments: true, events: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.complaint.count({ where }),
  ]);

  return {
    complaints,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ==========================================
// 7. Clerk: Get complaint detail
// ==========================================
export async function getClerkComplaintDetailService(
  complaintId: string,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      category: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
      ward: { select: { id: true, name: true, wardNumber: true } },
      citizen: { select: { id: true, fullname: true, email: true, mobile_no: true } },
      attachments: true,
      assignments: {
        include: {
          assignee: { select: { id: true, fullname: true, role: { select: { name: true } } } },
          assigner: { select: { id: true, fullname: true } },
        },
        orderBy: { assignedAt: "desc" },
      },
      events: {
        include: {
          performer: { select: { id: true, fullname: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      reports: {
        include: {
          author: { select: { id: true, fullname: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  return complaint;
}

// ==========================================
// 8. Assign complaint (Clerk)
// ==========================================
export async function assignComplaintService(
  complaintId: string,
  data: AssignComplaintInput,
  clerkId: string,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, status: true, departmentId: true, citizenId: true, referenceNumber: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (complaint.status !== "PENDING") {
    throw new ApiError(400, "Only pending complaints can be assigned to a Plumber");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  const assignee = await prisma.user.findUnique({
    where: { id: data.assignedTo },
    select: {
      id: true,
      fullname: true,
      userType: true,
      isActive: true,
      role: { select: { name: true } },
      employeeDepartment: {
        where: { departmentId: complaint.departmentId, isActive: true },
      },
    },
  });

  if (!assignee || !assignee.isActive || assignee.userType !== "EMPLOYEE") {
    throw new ApiError(400, "Invalid assignee: must be an active employee");
  }

  if (assignee.employeeDepartment.length === 0) {
    throw new ApiError(400, "Assignee is not a member of this complaint's department");
  }

  if (assignee.role?.name !== "PLUMBER") {
    throw new ApiError(400, "Complaint inspections and repairs can only be assigned to plumbers");
  }

  const assignment = await prisma.$transaction(async (tx) => {
    const createdAssignment = await tx.complaintAssignment.create({
      data: {
        complaintId,
        assignedTo: data.assignedTo,
        assignedBy: clerkId,
        assignmentType: data.assignmentType,
        status: "ASSIGNED",
        remarks: data.remarks ?? null,
      },
    });

    await tx.complaint.update({
      where: { id: complaintId },
      data: { status: "ASSIGNED" },
    });

    await tx.complaintEvent.create({
      data: {
        complaintId,
        eventType: "ASSIGNED",
        description: `${data.assignmentType} assignment: ${assignee.fullname} (${assignee.role?.name || "Unknown"})`,
        performedBy: clerkId,
        metadata: {
          assignmentId: createdAssignment.id,
          assignmentType: data.assignmentType,
          assigneeName: assignee.fullname,
          assigneeRole: assignee.role?.name,
        },
      },
    });

    return createdAssignment;
  });

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: data.assignedTo,
      title: `New ${data.assignmentType.toLowerCase()} assignment`,
      message: `You have been assigned for ${data.assignmentType.toLowerCase()} on complaint ${complaint.referenceNumber}`,
      type: "COMPLAINT_UPDATE",
    },
  });

  await sendPushNotificationToUser(
    data.assignedTo,
    `New ${data.assignmentType.toLowerCase()} assignment`,
    `Complaint ${complaint.referenceNumber} has been assigned to you.`,
    { complaintId, route: "/(employee)/complaint-detail" }
  );

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: complaint.citizenId,
      title: "Complaint Update",
      message: `Your complaint ${complaint.referenceNumber} has been assigned for ${data.assignmentType.toLowerCase()}`,
      type: "COMPLAINT_UPDATE",
    },
  });

  emitRealTimeEvent(
    "complaint:assigned",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      assignmentType: data.assignmentType,
      assigneeName: assignee.fullname,
    },
    {
      userId: data.assignedTo,
      departmentId: complaint.departmentId,
    }
  );

  emitRealTimeEvent(
    "complaint:statusChanged",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      newStatus: "ASSIGNED",
    },
    {
      userId: complaint.citizenId,
    }
  );

  return assignment;
}

// ==========================================
// 9. Reassign complaint (Clerk)
// ==========================================
export async function reassignComplaintService(
  complaintId: string,
  data: ReassignComplaintInput,
  clerkId: string,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, status: true, departmentId: true, referenceNumber: true, citizenId: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  if (complaint.status === "RETURNED_TO_CLERK" || ["RESOLVED", "REJECTED", "CLOSED"].includes(complaint.status)) {
    throw new ApiError(400, "This complaint can no longer be reassigned");
  }

  const existingAssignment = await prisma.complaintAssignment.findUnique({
    where: { id: data.assignmentId },
    include: { assignee: { select: { fullname: true } } },
  });

  if (!existingAssignment || existingAssignment.complaintId !== complaintId) {
    throw new ApiError(404, "Assignment not found for this complaint");
  }

  if (existingAssignment.status === "COMPLETED" || existingAssignment.status === "CANCELLED") {
    throw new ApiError(400, "Completed or cancelled assignments cannot be reassigned");
  }

  if (existingAssignment.unassignedAt) {
    throw new ApiError(400, "This assignment has already been unassigned");
  }

  const newAssignee = await prisma.user.findUnique({
    where: { id: data.newAssignedTo },
    select: {
      id: true,
      fullname: true,
      userType: true,
      isActive: true,
      role: { select: { name: true } },
      employeeDepartment: {
        where: { departmentId: complaint.departmentId, isActive: true },
      },
    },
  });

  if (!newAssignee || !newAssignee.isActive || newAssignee.userType !== "EMPLOYEE") {
    throw new ApiError(400, "Invalid new assignee: must be an active employee");
  }

  if (newAssignee.employeeDepartment.length === 0) {
    throw new ApiError(400, "New assignee is not a member of this complaint's department");
  }

  if (newAssignee.role?.name !== "PLUMBER") {
    throw new ApiError(400, "Complaint inspections and repairs can only be assigned to plumbers");
  }

  await prisma.complaintAssignment.update({
    where: { id: data.assignmentId },
    data: {
      unassignedAt: new Date(),
      status: "CANCELLED",
    },
  });

  const newAssignment = await prisma.complaintAssignment.create({
    data: {
      complaintId,
      assignedTo: data.newAssignedTo,
      assignedBy: clerkId,
      assignmentType: existingAssignment.assignmentType,
      status: "ASSIGNED",
      remarks: data.remarks ?? null,
    },
  });

  await prisma.complaintEvent.create({
    data: {
      complaintId,
      eventType: "ASSIGNED",
      description: `Reassigned from ${existingAssignment.assignee.fullname} to ${newAssignee.fullname}`,
      performedBy: clerkId,
      metadata: {
        previousAssignee: existingAssignment.assignee.fullname,
        newAssignee: newAssignee.fullname,
        assignmentType: existingAssignment.assignmentType,
      },
    },
  });

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: data.newAssignedTo,
      title: `New ${existingAssignment.assignmentType.toLowerCase()} assignment`,
      message: `You have been assigned for ${existingAssignment.assignmentType.toLowerCase()} on complaint ${complaint.referenceNumber}`,
      type: "COMPLAINT_UPDATE",
    },
  });

  await sendPushNotificationToUser(
    data.newAssignedTo,
    `New ${existingAssignment.assignmentType.toLowerCase()} assignment`,
    `Complaint ${complaint.referenceNumber} has been assigned to you.`,
    { complaintId, route: "/(employee)/complaint-detail" }
  );

  emitRealTimeEvent(
    "complaint:assigned",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      assignmentType: existingAssignment.assignmentType,
      assigneeName: newAssignee.fullname,
    },
    {
      userId: data.newAssignedTo,
      departmentId: complaint.departmentId,
    }
  );

  return newAssignment;
}

// ==========================================
// 10. Employee: Get assigned complaints
// ==========================================
export async function getAssignedComplaintsService(
  employeeId: string,
  query: ComplaintListQuery
) {
  const { status, priority, page, limit, sortOrder } = query;

  const assignmentWhere: Prisma.ComplaintAssignmentWhereInput = {
    assignedTo: employeeId,
    unassignedAt: null,
  };

  if (status || priority) {
    assignmentWhere.complaint = {
      ...(status ? { status } : {}),
      ...(priority ? { priority } : {}),
    };
  }

  const [assignments, total] = await Promise.all([
    prisma.complaintAssignment.findMany({
      where: assignmentWhere,
      include: {
        complaint: {
          include: {
            category: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
            ward: { select: { id: true, name: true, wardNumber: true } },
            citizen: { select: { id: true, fullname: true, mobile_no: true } },
            attachments: { select: { id: true, fileUrl: true, fileType: true } },
          },
        },
      },
      orderBy: { assignedAt: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.complaintAssignment.count({ where: assignmentWhere }),
  ]);

  return {
    assignments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// ==========================================
// 11. Employee: Update assignment status
// ==========================================
export async function updateAssignmentStatusService(
  complaintId: string,
  employeeId: string,
  data: UpdateAssignmentStatusInput
) {
  const assignment = await prisma.complaintAssignment.findFirst({
    where: {
      complaintId,
      assignedTo: employeeId,
      unassignedAt: null,
    },
    include: {
      complaint: { select: { referenceNumber: true, citizenId: true, departmentId: true } },
    },
  });

  if (!assignment) {
    throw new ApiError(404, "No active assignment found for this complaint");
  }

  const validTransitions: Record<string, string[]> = {
    ASSIGNED: ["ACCEPTED"],
    ACCEPTED: ["IN_PROGRESS"],
    IN_PROGRESS: [],
  };

  const allowed = validTransitions[assignment.status] || [];
  if (!allowed.includes(data.status)) {
    throw new ApiError(400, `Cannot transition from ${assignment.status} to ${data.status}`);
  }

  const updateData: Prisma.ComplaintAssignmentUpdateInput = { status: data.status };
  if (data.status === "ACCEPTED") updateData.acceptedAt = new Date();
  if (data.status === "IN_PROGRESS") updateData.startedAt = new Date();

  await prisma.complaintAssignment.update({
    where: { id: assignment.id },
    data: updateData,
  });

  const eventTypeMap: Record<string, ComplaintEventType> = {
    ACCEPTED: "ACCEPTED",
    IN_PROGRESS: assignment.assignmentType === "REPAIR" ? "REPAIR_STARTED" : "IN_PROGRESS",
    COMPLETED: assignment.assignmentType === "REPAIR" ? "REPAIR_COMPLETED" : "INSPECTION_SUBMITTED",
  };

  const complaintEventType: ComplaintEventType = eventTypeMap[data.status] || "NOTE_ADDED";

  await prisma.complaintEvent.create({
    data: {
      complaintId,
      eventType: complaintEventType,
      description: `Assignment status updated to ${data.status}${data.remarks ? `: ${data.remarks}` : ""}`,
      performedBy: employeeId,
      metadata: {
        assignmentId: assignment.id,
        assignmentType: assignment.assignmentType,
        newStatus: data.status,
      },
    },
  });

  if (data.status === "ACCEPTED" || data.status === "IN_PROGRESS") {
    await prisma.complaint.update({
      where: { id: complaintId },
      data: { status: "IN_PROGRESS" },
    });
  }

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: assignment.complaint.citizenId,
      title: "Complaint Update",
      message: `Your complaint ${assignment.complaint.referenceNumber} status updated: ${data.status}`,
      type: "COMPLAINT_UPDATE",
    },
  });

  // Notify the clerk/manager who assigned this task
  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: assignment.assignedBy,
      title: `Task ${data.status.replace(/_/g, " ")}`,
      message: `Assigned ${assignment.assignmentType.toLowerCase()} task for ${assignment.complaint.referenceNumber} was ${data.status.toLowerCase().replace(/_/g, " ")}.`,
      type: "COMPLAINT_UPDATE",
    },
  });

  emitRealTimeEvent(
    "complaint:statusChanged",
    {
      complaintId,
      referenceNumber: assignment.complaint.referenceNumber,
      assignmentStatus: data.status,
    },
    {
      userId: assignment.assignedBy,
      departmentId: assignment.complaint.departmentId,
    }
  );

  emitRealTimeEvent(
    "complaint:statusChanged",
    {
      complaintId,
      referenceNumber: assignment.complaint.referenceNumber,
      assignmentStatus: data.status,
    },
    {
      userId: assignment.complaint.citizenId,
      departmentId: assignment.complaint.departmentId,
    }
  );

  return { success: true };
}

// ==========================================
// 12. Submit report
// ==========================================
export async function submitComplaintReportService(
  complaintId: string,
  employeeId: string,
  data: SubmitReportInput
) {
  return prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({
      where: { id: complaintId },
      select: {
        id: true,
        status: true,
        referenceNumber: true,
        citizenId: true,
        departmentId: true,
      },
    });

    if (!complaint) {
      throw new ApiError(404, "Complaint not found");
    }

    if (["RESOLVED", "REJECTED", "CLOSED"].includes(complaint.status)) {
      throw new ApiError(400, "Finalized complaints cannot receive a handover report");
    }

    if (complaint.status === "RETURNED_TO_CLERK") {
      throw new ApiError(409, "This complaint has already been returned to the Clerk");
    }

    const assignment = await tx.complaintAssignment.findFirst({
      where: {
        complaintId,
        assignedTo: employeeId,
        unassignedAt: null,
      },
    });

    if (!assignment) {
      throw new ApiError(403, "You are not the active Plumber assigned to this complaint");
    }

    if (assignment.status === "COMPLETED" || assignment.status === "CANCELLED") {
      throw new ApiError(409, "This assignment has already been handed over or cancelled");
    }

    const existingReport = await tx.complaintReport.findFirst({
      where: {
        complaintId,
        createdBy: employeeId,
        reportType: { in: ["INSPECTION", "REPAIR_COMPLETION"] },
      },
    });
    if (existingReport) {
      throw new ApiError(409, "The activity report for this assignment has already been submitted");
    }

    const report = await tx.complaintReport.create({
      data: {
        complaintId,
        reportType: data.reportType,
        content: data.content,
        metadata: (data.metadata as Prisma.InputJsonValue) ?? undefined,
        createdBy: employeeId,
      },
    });

    await tx.complaintAssignment.update({
      where: { id: assignment.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
      },
    });

    await tx.complaint.update({
      where: { id: complaintId },
      data: { status: "RETURNED_TO_CLERK" },
    });

    await tx.complaintEvent.create({
      data: {
        complaintId,
        eventType: "INSPECTION_SUBMITTED",
        description: `${data.reportType.replace(/_/g, " ")} report submitted; complaint returned to Clerk`,
        performedBy: employeeId,
        metadata: { reportId: report.id, assignmentId: assignment.id },
      },
    });

    await tx.notification.create({
      data: {
        referenceId: complaintId,
        userId: assignment.assignedBy,
        title: "Complaint Returned for Review",
        message: `Complaint ${complaint.referenceNumber} was returned by the Plumber with an activity report.`,
        type: "COMPLAINT_UPDATE",
      },
    });

    return { report, complaint };
  }).then(async (result) => {
    await sendPushNotificationToUser(
      result.complaint.citizenId,
      "Complaint Update",
      `Your complaint ${result.complaint.referenceNumber} has been returned to the Clerk for review.`,
      { complaintId, route: "/(citizen)/complaint-details" }
    );

    emitRealTimeEvent(
      "complaint:reportSubmitted",
      {
        complaintId,
        referenceNumber: result.complaint.referenceNumber,
        status: "RETURNED_TO_CLERK",
        reportId: result.report.id,
      },
      {
        departmentId: result.complaint.departmentId,
        userId: result.complaint.citizenId,
      }
    );

    emitRealTimeEvent(
      "complaint:statusChanged",
      {
        complaintId,
        referenceNumber: result.complaint.referenceNumber,
        newStatus: "RETURNED_TO_CLERK",
      },
      { departmentId: result.complaint.departmentId }
    );

    return result.report;
  });
}

// ==========================================
// 13. Resolve complaint (Clerk)
// ==========================================
export async function resolveComplaintService(
  complaintId: string,
  data: ResolveComplaintInput,
  userId: string,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, status: true, departmentId: true, citizenId: true, referenceNumber: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  if (complaint.status !== "RETURNED_TO_CLERK") {
    throw new ApiError(400, "Complaint can only be resolved after it is returned by the assigned Plumber");
  }

  const [completedAssignment, handoverReport] = await Promise.all([
    prisma.complaintAssignment.findFirst({
      where: { complaintId, status: "COMPLETED", unassignedAt: null },
      select: { id: true },
    }),
    prisma.complaintReport.findFirst({
      where: { complaintId, reportType: { in: ["INSPECTION", "REPAIR_COMPLETION"] } },
      select: { id: true },
    }),
  ]);

  if (!completedAssignment || !handoverReport) {
    throw new ApiError(400, "A completed Plumber assignment report is required before resolution");
  }

  const now = new Date();
  await prisma.complaint.update({
    where: { id: complaintId },
    data: {
      status: "RESOLVED",
      resolutionDescription: data.resolutionDescription,
      resolvedAt: now,
    },
  });

  await prisma.complaintEvent.create({
    data: {
      complaintId,
      eventType: "RESOLVED",
      description: `Complaint resolved: ${data.resolutionDescription}`,
      performedBy: userId,
    },
  });

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: complaint.citizenId,
      title: "Complaint Resolved",
      message: `Your complaint ${complaint.referenceNumber} has been resolved`,
      type: "COMPLAINT_UPDATE",
    },
  });

  emitRealTimeEvent(
    "complaint:resolved",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      status: "RESOLVED",
    },
    {
      userId: complaint.citizenId,
      departmentId: complaint.departmentId,
    }
  );

  return { success: true };
}

// ==========================================
// 14. Reject complaint (Clerk)
// ==========================================
export async function rejectComplaintService(
  complaintId: string,
  data: RejectComplaintInput,
  userId: string,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, status: true, departmentId: true, citizenId: true, referenceNumber: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  if (complaint.status !== "RETURNED_TO_CLERK") {
    throw new ApiError(400, "Complaint can only be rejected after it is returned by the assigned Plumber");
  }

  const [completedAssignment, handoverReport] = await Promise.all([
    prisma.complaintAssignment.findFirst({
      where: { complaintId, status: "COMPLETED", unassignedAt: null },
      select: { id: true },
    }),
    prisma.complaintReport.findFirst({
      where: { complaintId, reportType: { in: ["INSPECTION", "REPAIR_COMPLETION"] } },
      select: { id: true },
    }),
  ]);

  if (!completedAssignment || !handoverReport) {
    throw new ApiError(400, "A completed Plumber assignment report is required before rejection");
  }

  await prisma.complaint.update({
    where: { id: complaintId },
    data: {
      status: "REJECTED",
      rejectionReason: data.rejectionReason,
    },
  });

  await prisma.complaintEvent.create({
    data: {
      complaintId,
      eventType: "REJECTED",
      description: `Complaint rejected: ${data.rejectionReason}`,
      performedBy: userId,
    },
  });

  await prisma.notification.create({
    data: {
      referenceId: complaintId,
      userId: complaint.citizenId,
      title: "Complaint Rejected",
      message: `Your complaint ${complaint.referenceNumber} has been rejected`,
      type: "COMPLAINT_UPDATE",
    },
  });

  emitRealTimeEvent(
    "complaint:rejected",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      status: "REJECTED",
    },
    {
      userId: complaint.citizenId,
      departmentId: complaint.departmentId,
    }
  );

  return { success: true };
}

// ==========================================
// 15. Engineer: Get department complaints
// ==========================================
export async function getEngineerComplaintsService(
  engineerId: string,
  departmentIds: string[],
  query: ComplaintListQuery
) {
  return getClerkComplaintsService(engineerId, departmentIds, query);
}

// ==========================================
// 15b. Department Staff (Clerks/Engineers)
// ==========================================
export async function getDepartmentStaffService(departmentIds: string[]) {
  const memberships = await prisma.employeeDepartment.findMany({
    where: {
      departmentId: { in: departmentIds },
      isActive: true,
      employee: {
        isActive: true,
        userType: "EMPLOYEE",
      },
    },
    select: {
      departmentId: true,
      employee: {
        select: {
          id: true,
          employeeId: true,
          fullname: true,
          mobile_no: true,
          role: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: {
      employee: { fullname: "asc" },
    },
  });

  const seen = new Set<string>();
  const staff: Array<{
    id: string;
    employeeId: string | null;
    fullname: string;
    mobile_no: string;
    roleName: string;
  }> = [];

  for (const m of memberships) {
    if (m.employee.role?.name !== "PLUMBER" || seen.has(m.employee.id)) continue;
    seen.add(m.employee.id);
    staff.push({
      id: m.employee.id,
      employeeId: m.employee.employeeId,
      fullname: m.employee.fullname,
      mobile_no: m.employee.mobile_no,
      roleName: m.employee.role?.name || "EMPLOYEE",
    });
  }

  return staff;
}

// ==========================================
// 17. Notifications (Authenticated User)
// ==========================================
export async function getMyNotificationsService(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function markNotificationReadService(notificationId: string, userId: string) {
  const notif = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, userId: true },
  });
  if (!notif || notif.userId !== userId) {
    throw new ApiError(404, "Notification not found");
  }
  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function markAllNotificationsReadService(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { success: true };
}

// ==========================================
// 16. Engineer: Submit instructions
// ==========================================
export async function submitEngineerInstructionsService(
  complaintId: string,
  engineerId: string,
  data: SubmitReportInput,
  departmentIds: string[]
) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, departmentId: true, referenceNumber: true, citizenId: true },
  });

  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (!departmentIds.includes(complaint.departmentId)) {
    throw new ApiError(403, "You do not have access to this department's complaints");
  }

  const report = await prisma.complaintReport.create({
    data: {
      complaintId,
      reportType: "ENGINEER_INSTRUCTIONS",
      content: data.content,
      metadata: (data.metadata as Prisma.InputJsonValue) ?? undefined,
      createdBy: engineerId,
    },
  });

  await prisma.complaintEvent.create({
    data: {
      complaintId,
      eventType: "ENGINEER_INSTRUCTIONS",
      description: "Engineer provided technical instructions",
      performedBy: engineerId,
      metadata: { reportId: report.id },
    },
  });

  emitRealTimeEvent(
    "complaint:reportSubmitted",
    {
      complaintId,
      referenceNumber: complaint.referenceNumber,
      reportType: "ENGINEER_INSTRUCTIONS",
    },
    {
      departmentId: complaint.departmentId,
    }
  );

  return report;
}
