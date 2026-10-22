import { z } from "zod";

export const supplyWindowSchema = z.object({
  startTime: z.string().trim().min(1, "Start time is required"),
  endTime: z.string().trim().min(1, "End time is required"),
  plumberId: z.string().trim().optional(),
  remarks: z.string().trim().max(500, "Remarks must not exceed 500 characters").optional(),
});

export const createScheduleSchema = z.object({
  wardId: z.string().trim().min(1, "Ward selection is required"),
  startDate: z.string().trim().optional(),
  scheduledDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  windows: z.array(supplyWindowSchema).min(1, "At least one supply window is required").optional(),
  // Single-window backwards compatibility
  startTime: z.string().trim().optional(),
  endTime: z.string().trim().optional(),
  plumberId: z.string().trim().optional(),
  defaultPlumberId: z.string().trim().optional(),
  repeatDays: z.coerce.number().int().min(1).max(30).optional(),
  remarks: z.string().trim().max(500, "Remarks must not exceed 500 characters").optional(),
}).refine((data) => {
  if (data.windows && data.windows.length > 0) return true;
  return !!(data.startTime && data.endTime);
}, {
  message: "Either windows array or startTime and endTime must be provided",
  path: ["windows"],
});

export const rescheduleScheduleSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Rescheduling reason is mandatory and must be at least 3 characters")
    .max(500, "Reason must not exceed 500 characters"),
  newStartTime: z.string().trim().min(1, "New start time is required"),
  newEndTime: z.string().trim().min(1, "New end time is required"),
  newDate: z.string().trim().optional(),
});

export const cancelScheduleSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500, "Cancellation reason must not exceed 500 characters")
    .optional(),
});

export const plumberDispatchActionSchema = z.object({
  remarks: z.string().trim().max(500, "Remarks must not exceed 500 characters").optional(),
});

export type SupplyWindowInput = z.infer<typeof supplyWindowSchema>;
export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type RescheduleScheduleInput = z.infer<typeof rescheduleScheduleSchema>;
export type CancelScheduleInput = z.infer<typeof cancelScheduleSchema>;
export type PlumberDispatchActionInput = z.infer<typeof plumberDispatchActionSchema>;

