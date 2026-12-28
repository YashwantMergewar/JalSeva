import { z } from "zod";

// Pincode: 6-digit Indian postal code
const pincodeRegex = /^[1-9][0-9]{5}$/;

export const submitComplaintSchema = z.object({
  categoryId: z.string().uuid("Invalid category ID"),
  description: z.string().min(10, "Description must be at least 10 characters").max(2000, "Description must not exceed 2000 characters"),
  locationArea: z.string().min(2, "Location area is required").max(200),
  locationPincode: z.string().regex(pincodeRegex, "Invalid pincode format (6 digits required)"),
  locationLandmark: z.string().max(200).optional(),
  locationLatitude: z.coerce.number().min(-90).max(90).optional(),
  locationLongitude: z.coerce.number().min(-180).max(180).optional(),
  wardId: z.string().uuid("Invalid ward ID").optional(),
  addressId: z.string().uuid("Invalid address ID").optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
});

export const assignComplaintSchema = z.object({
  assignedTo: z.string().uuid("Invalid employee ID"),
  assignmentType: z.enum(["INSPECTION", "REPAIR"]),
  remarks: z.string().max(500).optional(),
});

export const reassignComplaintSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID"),
  newAssignedTo: z.string().uuid("Invalid employee ID"),
  remarks: z.string().max(500).optional(),
});

export const updateAssignmentStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "IN_PROGRESS"]),
  remarks: z.string().max(500).optional(),
});

export const submitReportSchema = z.object({
  reportType: z.enum(["INSPECTION", "ENGINEER_INSTRUCTIONS", "REPAIR_COMPLETION"]),
  content: z.string().min(10, "Report content must be at least 10 characters").max(5000),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const resolveComplaintSchema = z.object({
  resolutionDescription: z.string().min(10, "Resolution description must be at least 10 characters").max(2000),
});

export const rejectComplaintSchema = z.object({
  rejectionReason: z.string().min(10, "Rejection reason must be at least 10 characters").max(2000),
});

export const complaintListQuerySchema = z.object({
  status: z.enum(["PENDING", "ASSIGNED", "IN_PROGRESS", "RETURNED_TO_CLERK", "RESOLVED", "REJECTED", "CLOSED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  categoryId: z.string().uuid().optional(),
  wardId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(["createdAt", "updatedAt", "priority", "status"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().max(200).optional(),
});

export type SubmitComplaintInput = z.infer<typeof submitComplaintSchema>;
export type AssignComplaintInput = z.infer<typeof assignComplaintSchema>;
export type ReassignComplaintInput = z.infer<typeof reassignComplaintSchema>;
export type UpdateAssignmentStatusInput = z.infer<typeof updateAssignmentStatusSchema>;
export type SubmitReportInput = z.infer<typeof submitReportSchema>;
export type ResolveComplaintInput = z.infer<typeof resolveComplaintSchema>;
export type RejectComplaintInput = z.infer<typeof rejectComplaintSchema>;
export type ComplaintListQuery = z.infer<typeof complaintListQuerySchema>;
