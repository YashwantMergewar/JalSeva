import { z } from "zod";

// Helper regex to match standard HH:mm or hh:mm A/PM or ISO time
const timeRegex = /^(?:(?:0?[1-9]|1[0-2]):[0-5][0-9]\s*(?:AM|PM|am|pm)|(?:[01]?[0-9]|2[0-3]):[0-5][0-9])$/;

export const createScheduleSchema = z.object({
  wardId: z.string().trim().min(1, "Ward selection is required"),
  scheduledDate: z.string().trim().min(1, "Schedule date is required"),
  startTime: z.string().trim().min(1, "Start time is required"),
  endTime: z.string().trim().min(1, "End time is required"),
  remarks: z.string().trim().max(500, "Remarks must not exceed 500 characters").optional(),
  plumberId: z.string().trim().min(1, "Please select an assigned plumber for this schedule"),
  repeatDays: z.coerce.number().int().min(1).max(30).default(7).optional(),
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

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type RescheduleScheduleInput = z.infer<typeof rescheduleScheduleSchema>;
export type CancelScheduleInput = z.infer<typeof cancelScheduleSchema>;
export type PlumberDispatchActionInput = z.infer<typeof plumberDispatchActionSchema>;
