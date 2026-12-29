import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { prisma } from "../config/db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { ApiError } from "../utils/ApiError.js";
import type { CreateEmployeeInput } from "../utils/validations/employeeValidation.js";
import { UserType } from "../generated/prisma/enums.js";
import { sendActivationEmail } from "./email.service.js";
import { config } from "../config/env.js";

const publicUserSelect = {
    id: true,
    employeeId: true,
    fullname: true,
    email: true,
    mobile_no: true,
    userType: true,
    roleId: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
} as const;

/** Generate a sequential employee ID like EMP-0001 */
const generateEmployeeId = async (): Promise<string> => {
    const employees = await prisma.user.findMany({
        where: {
            userType: UserType.EMPLOYEE,
            employeeId: { not: null },
        },
        select: { employeeId: true },
    });

    const highestNum = employees.reduce((highest, employee) => {
        const match = employee.employeeId?.match(/^EMP-(\d+)$/);
        if (!match?.[1]) {
            return highest;
        }
        return Math.max(highest, Number(match[1]));
    }, 0);

    return `EMP-${String(highestNum + 1).padStart(4, "0")}`;
};

const isEmployeeIdConflict = (error: unknown): boolean => {
    if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "P2002") {
        return false;
    }

    if (!("meta" in error) || typeof error.meta !== "object" || error.meta === null || !("target" in error.meta)) {
        return false;
    }

    const target = error.meta.target;
    return Array.isArray(target)
        ? target.includes("employeeId")
        : typeof target === "string" && target.includes("employeeId");
};

/** Generate a cryptographically secure activation token */
const generateRawToken = (): string => crypto.randomBytes(32).toString("hex");

/** Hash an activation token for storage (SHA-256) */
const hashActivationToken = (token: string): string =>
    crypto.createHash("sha256").update(token).digest("hex");

const logEmployeeServiceResponse = (operation: string, response: unknown) => {
    console.info(`[Employee Service] ${operation} response:`, response);
};

export const createEmployee = async (data: CreateEmployeeInput) => {
    // Check for conflicts
    const existing = await prisma.user.findFirst({
        where: {
            OR: [{ email: data.email }, { mobile_no: data.mobile_no }],
        },
        select: { email: true, mobile_no: true },
    });

    if (existing) {
        const field = existing.email === data.email ? "Email address" : "Mobile number";
        throw new ApiError(409, `${field} is already registered for an existing employee.`);
    }

    // Validate role exists
    const role = await prisma.role.findUnique({
        where: { id: data.roleId },
        select: { id: true, name: true },
    });
    if (!role) {
        throw new ApiError(404, "Selected role does not exist. Please refresh and select a valid role.");
    }

    // Validate department exists
    const department = await prisma.department.findUnique({
        where: { id: data.departmentId },
        select: { id: true, name: true },
    });
    if (!department) {
        throw new ApiError(404, "Selected department does not exist. Please refresh and select a valid department.");
    }

    const rawToken = generateRawToken();
    const tokenHash = hashActivationToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    let employeeId = "";
    let employee: Prisma.UserGetPayload<{ select: typeof publicUserSelect }> | undefined;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
        employeeId = await generateEmployeeId();
        try {
            // Create employee + department assignment + activation token atomically.
            employee = await prisma.$transaction(async (tx) => {
                const newUser = await tx.user.create({
                    data: {
                        fullname: data.fullname,
                        email: data.email,
                        mobile_no: data.mobile_no,
                        // Placeholder: employee sets their own password via activation link
                        password_hash: await bcrypt.hash(`pending:${Date.now()}`, 12),
                        userType: UserType.EMPLOYEE,
                        roleId: data.roleId,
                        employeeId,
                        isActive: false,
                    },
                    select: publicUserSelect,
                });

                await tx.employeeDepartment.create({
                    data: {
                        employeeId: newUser.id,
                        departmentId: data.departmentId,
                        isActive: true,
                    },
                });

                await tx.activationToken.create({
                    data: {
                        userId: newUser.id,
                        tokenHash,
                        expiresAt,
                    },
                });

                return newUser;
            });
            break;
        } catch (error) {
            if (!isEmployeeIdConflict(error)) {
                throw error;
            }
            console.warn(`[Employee Service] Employee ID ${employeeId} already exists; retrying (${attempt}/5).`);
        }
    }

    if (!employee) {
        throw new ApiError(409, "Could not generate a unique employee ID. Please try again.");
    }

    // Build activation URL — uses the app's deep link scheme or frontend URL
    const frontendBase = config.FRONTEND_URL || "jalseva://";
    console.log("FRONTEND_URL", frontendBase);
    const activationUrl = frontendBase.startsWith("http")
        ? `${frontendBase}/activate-account?token=${rawToken}`
        : `${frontendBase}activate-account?token=${rawToken}`;
    console.log("activationUrl", activationUrl);
    // Send email asynchronously; don't block or roll back employee creation if email fails
    let emailSent = false;
    try {
        await sendActivationEmail({
            to: employee.email,
            employeeName: employee.fullname,
            employeeId: employee.employeeId ?? employeeId,
            departmentName: department.name,
            roleName: role.name,
            activationUrl,
        });
        emailSent = true;
    } catch (emailError) {
        // Log but don't crash — admin can resend the invitation
        console.error("[Email] Failed to send activation email:", emailError);
    }

    const response = {
        employee,
        department,
        role,
        activationUrl,
        emailSent,
    };
    logEmployeeServiceResponse("createEmployee", {
        employeeUserId: employee.id,
        employeeId: employee.employeeId,
        userType: employee.userType,
        assignedRoleId: employee.roleId,
        requestedRoleId: data.roleId,
        roleName: role.name,
        departmentId: data.departmentId,
        departmentName: department.name,
        isActive: employee.isActive,
        emailSent,
    });
    return response;
};

export const resendInvitation = async (employeeUserId: string) => {
    // Find the employee
    const user = await prisma.user.findUnique({
        where: { id: employeeUserId },
        select: {
            id: true,
            employeeId: true,
            fullname: true,
            email: true,
            isActive: true,
            userType: true,
            roleId: true,
            role: { select: { name: true } },
            employeeDepartment: {
                where: { isActive: true },
                take: 1,
                select: { department: { select: { name: true } } },
            },
        },
    });

    if (!user || user.userType !== UserType.EMPLOYEE) {
        throw new ApiError(404, "Employee not found");
    }

    if (user.isActive) {
        throw new ApiError(400, "Account is already activated");
    }

    const rawToken = generateRawToken();
    const tokenHash = hashActivationToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Revoke all existing unused tokens, then create a fresh one
    await prisma.$transaction(async (tx) => {
        await tx.activationToken.updateMany({
            where: {
                userId: user.id,
                usedAt: null,
                revokedAt: null,
            },
            data: { revokedAt: new Date() },
        });

        await tx.activationToken.create({
            data: {
                userId: user.id,
                tokenHash,
                expiresAt,
            },
        });
    });

    const frontendBase = config.FRONTEND_URL || "jalseva://";
    const activationUrl = frontendBase.startsWith("http")
        ? `${frontendBase}/activate-account?token=${rawToken}`
        : `${frontendBase}activate-account?token=${rawToken}`;

    const departmentName = user.employeeDepartment[0]?.department.name ?? "N/A";
    const roleName = user.role?.name ?? "N/A";

    let emailSent = false;
    try {
        await sendActivationEmail({
            to: user.email,
            employeeName: user.fullname,
            employeeId: user.employeeId ?? "N/A",
            departmentName,
            roleName,
            activationUrl,
        });
        emailSent = true;
    } catch (emailError) {
        console.error("[Email] Failed to resend activation email:", emailError);
    }

    const response = { emailSent, activationUrl };
    logEmployeeServiceResponse("resendInvitation", {
        employeeUserId,
        emailSent,
    });
    return response;
};

export const activateAccount = async (rawToken: string, newPassword: string) => {
    if (!rawToken || rawToken.trim() === "") {
        throw new ApiError(400, "Activation token is required");
    }
    if (!newPassword || newPassword.length < 8) {
        throw new ApiError(400, "Password must be at least 8 characters");
    }

    const tokenHash = hashActivationToken(rawToken);
    const now = new Date();

    const record = await prisma.activationToken.findUnique({
        where: { tokenHash },
        include: {
            user: {
                select: {
                    id: true,
                    employeeId: true,
                    fullname: true,
                    email: true,
                    isActive: true,
                    userType: true,
                    roleId: true,
                    role: { select: { id: true, name: true } },
                    employeeDepartment: {
                        where: { isActive: true },
                        take: 1,
                        select: { department: { select: { id: true, name: true } } },
                    },
                },
            },
        },
    });

    // Deliberately vague error messages to avoid information leakage
    if (!record) {
        throw new ApiError(400, "Activation link is invalid or has already been used");
    }

    if (record.revokedAt !== null) {
        throw new ApiError(400, "This activation link has been revoked. Please request a new invitation.");
    }

    if (record.usedAt !== null) {
        throw new ApiError(400, "This activation link has already been used. Please log in or contact your administrator.");
    }

    if (record.expiresAt < now) {
        throw new ApiError(400, "This activation link has expired. Please contact your administrator for a new invitation.");
    }

    if (!record.user || record.user.userType !== UserType.EMPLOYEE) {
        throw new ApiError(400, "Activation link is invalid or has already been used");
    }

    if (record.user.isActive) {
        throw new ApiError(400, "This account is already activated. Please log in.");
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password, activate account, and consume token atomically
    await prisma.$transaction(async (tx) => {
        const tokenUpdate = await tx.activationToken.updateMany({
            where: {
                id: record.id,
                usedAt: null,
                revokedAt: null,
            },
            data: { usedAt: now },
        });

        if (tokenUpdate.count === 0) {
            throw new ApiError(400, "This activation link has already been used or revoked");
        }

        await tx.user.update({
            where: { id: record.userId },
            data: {
                password_hash: passwordHash,
                isActive: true,
            },
        });
    });

    const response = {
        employeeId: record.user.employeeId,
        fullname: record.user.fullname,
        email: record.user.email,
        role: record.user.role,
        department: record.user.employeeDepartment[0]?.department ?? null,
    };
    logEmployeeServiceResponse("activateAccount", {
        employeeId: response.employeeId,
        roleName: response.role?.name ?? null,
        departmentName: response.department?.name ?? null,
    });
    return response;
};

export const verifyActivationToken = async (rawToken: string) => {
    if (!rawToken || rawToken.trim() === "") {
        throw new ApiError(400, "Activation token is required");
    }

    const tokenHash = hashActivationToken(rawToken);
    const now = new Date();

    const record = await prisma.activationToken.findUnique({
        where: { tokenHash },
        include: {
            user: {
                select: {
                    id: true,
                    employeeId: true,
                    fullname: true,
                    isActive: true,
                    userType: true,
                    role: { select: { id: true, name: true } },
                    employeeDepartment: {
                        where: { isActive: true },
                        take: 1,
                        select: { department: { select: { id: true, name: true } } },
                    },
                },
            },
        },
    });

    if (!record || record.revokedAt !== null || record.usedAt !== null) {
        throw new ApiError(400, "Activation link is invalid or has already been used");
    }

    if (record.expiresAt < now) {
        throw new ApiError(400, "This activation link has expired");
    }

    if (!record.user || record.user.userType !== UserType.EMPLOYEE) {
        throw new ApiError(400, "Activation link is invalid");
    }

    if (record.user.isActive) {
        throw new ApiError(400, "This account is already activated");
    }

    const response = {
        employeeId: record.user.employeeId,
        fullname: record.user.fullname,
        role: record.user.role,
        department: record.user.employeeDepartment[0]?.department ?? null,
        expiresAt: record.expiresAt,
    };
    logEmployeeServiceResponse("verifyActivationToken", {
        employeeId: response.employeeId,
        roleName: response.role?.name ?? null,
        departmentName: response.department?.name ?? null,
        expiresAt: response.expiresAt,
    });
    return response;
};

export const listEmployees = async () => {
    const employees = await prisma.user.findMany({
        where: { userType: UserType.EMPLOYEE },
        select: {
            ...publicUserSelect,
            role: { select: { id: true, name: true } },
            employeeDepartment: {
                where: { isActive: true },
                take: 1,
                select: {
                    department: { select: { id: true, name: true } },
                },
            },
            activationTokens: {
                where: { usedAt: null, revokedAt: null },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { expiresAt: true, createdAt: true },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    return employees;
};

export const getEmployeeById = async (id: string) => {
    const employee = await prisma.user.findUnique({
        where: { id },
        select: {
            ...publicUserSelect,
            role: { select: { id: true, name: true } },
            employeeDepartment: {
                where: { isActive: true },
                take: 1,
                select: {
                    department: { select: { id: true, name: true } },
                },
            },
        },
    });

    if (!employee || employee.userType !== UserType.EMPLOYEE) {
        throw new ApiError(404, "Employee not found");
    }

    logEmployeeServiceResponse("getEmployeeById", {
        id: employee.id,
        employeeId: employee.employeeId,
        userType: employee.userType,
        roleName: employee.role?.name ?? null,
        isActive: employee.isActive,
    });
    return employee;
};

export const getRoles = async () => {
    const roles = await prisma.role.findMany({
        select: { id: true, name: true, description: true },
        orderBy: { name: "asc" },
    });
    logEmployeeServiceResponse("getRoles", roles);
    return roles;
};

export const getDepartments = async () => {
    const departments = await prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true, description: true },
        orderBy: { name: "asc" },
    });
    logEmployeeServiceResponse("getDepartments", departments);
    return departments;
};

export const disableEmployeeAccount = async (
    targetUserId: string,
    adminUserId: string,
) => {
    if (targetUserId === adminUserId) {
        throw new ApiError(400, "You cannot disable your own account");
    }

    const target = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
            id: true,
            employeeId: true,
            fullname: true,
            userType: true,
            isActive: true,
            role: { select: { name: true } },
        },
    });

    if (!target || target.userType !== UserType.EMPLOYEE) {
        throw new ApiError(404, "Employee not found");
    }

    if (!target.isActive) {
        return {
            id: target.id,
            employeeId: target.employeeId,
            isActive: false,
            alreadyDisabled: true,
        };
    }

    const now = new Date();
    await prisma.$transaction([
        prisma.user.update({
            where: { id: targetUserId },
            data: { isActive: false },
        }),
        prisma.refreshToken.updateMany({
            where: { userId: targetUserId, revokedAt: null },
            data: { revokedAt: now },
        }),
        prisma.auditLog.create({
            data: {
                entityId: targetUserId,
                userId: adminUserId,
                action: "UPDATE",
                entityType: "USER",
                oldData: { isActive: true, role: target.role?.name ?? null },
                newData: {
                    isActive: false,
                    statusAction: "DISABLED",
                    disabledAt: now.toISOString(),
                    role: target.role?.name ?? null,
                },
            },
        }),
    ]);

    return {
        id: target.id,
        employeeId: target.employeeId,
        isActive: false,
        alreadyDisabled: false,
    };
};

export const reactivateEmployeeAccount = async (
    targetUserId: string,
    adminUserId: string,
) => {
    const target = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
            id: true,
            employeeId: true,
            fullname: true,
            userType: true,
            isActive: true,
            role: { select: { name: true } },
        },
    });

    if (!target || target.userType !== UserType.EMPLOYEE) {
        throw new ApiError(404, "Employee not found");
    }

    if (target.isActive) {
        return {
            id: target.id,
            employeeId: target.employeeId,
            isActive: true,
            alreadyActive: true,
        };
    }

    const now = new Date();
    await prisma.$transaction([
        prisma.user.update({
            where: { id: targetUserId },
            data: { isActive: true },
        }),
        prisma.auditLog.create({
            data: {
                entityId: targetUserId,
                userId: adminUserId,
                action: "UPDATE",
                entityType: "USER",
                oldData: { isActive: false, role: target.role?.name ?? null },
                newData: {
                    isActive: true,
                    statusAction: "REACTIVATED",
                    reactivatedAt: now.toISOString(),
                    role: target.role?.name ?? null,
                },
            },
        }),
    ]);

    return {
        id: target.id,
        employeeId: target.employeeId,
        isActive: true,
        alreadyActive: false,
    };
};

export const deleteEmployeeAccount = async (
    targetUserId: string,
    adminUserId: string,
) => {
    if (targetUserId === adminUserId) {
        throw new ApiError(400, "You cannot delete your own account");
    }

    const target = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
            id: true,
            employeeId: true,
            fullname: true,
            userType: true,
            isActive: true,
            role: { select: { name: true } },
        },
    });

    if (!target || target.userType !== UserType.EMPLOYEE) {
        throw new ApiError(404, "Employee not found");
    }

    const [
        assignedToCount,
        assignedByCount,
        complaintEventsCount,
        complaintReportsCount,
        schedulesCount,
        scheduleRulesCount,
        dispatchesCount,
        scheduleHistoryCount,
        auditLogsCount,
    ] = await Promise.all([
        prisma.complaintAssignment.count({ where: { assignedTo: targetUserId } }),
        prisma.complaintAssignment.count({ where: { assignedBy: targetUserId } }),
        prisma.complaintEvent.count({ where: { performedBy: targetUserId } }),
        prisma.complaintReport.count({ where: { createdBy: targetUserId } }),
        prisma.waterSchedule.count({ where: { createdBy: targetUserId } }),
        prisma.waterScheduleRule.count({
            where: { OR: [{ createdBy: targetUserId }, { assignedPlumberId: targetUserId }] },
        }),
        prisma.waterDispatch.count({ where: { plumberId: targetUserId } }),
        prisma.scheduleChangeHistory.count({ where: { changedBy: targetUserId } }),
        prisma.auditLog.count({ where: { userId: targetUserId } }),
    ]);

    const hasHistoricalRecords =
        assignedToCount +
            assignedByCount +
            complaintEventsCount +
            complaintReportsCount +
            schedulesCount +
            scheduleRulesCount +
            dispatchesCount +
            scheduleHistoryCount +
            auditLogsCount >
        0;

    if (hasHistoricalRecords) {
        throw new ApiError(
            409,
            "Cannot permanently delete employee because historical municipal records exist. Disable the account instead.",
        );
    }

    await prisma.$transaction([
        prisma.refreshToken.deleteMany({ where: { userId: targetUserId } }),
        prisma.activationToken.deleteMany({ where: { userId: targetUserId } }),
        prisma.employeeDepartment.deleteMany({ where: { employeeId: targetUserId } }),
        prisma.notification.deleteMany({ where: { userId: targetUserId } }),
        prisma.user.delete({ where: { id: targetUserId } }),
        prisma.auditLog.create({
            data: {
                entityId: targetUserId,
                userId: adminUserId,
                action: "DELETE",
                entityType: "USER",
                oldData: {
                    employeeId: target.employeeId,
                    fullname: target.fullname,
                    role: target.role?.name ?? null,
                },
                newData: { statusAction: "PERMANENTLY_DELETED" },
            },
        }),
    ]);

    return { id: targetUserId, deleted: true };
};
