import { z } from "zod";

const id = z.string().uuid();
const quantity = z.coerce.number().int().min(0).max(1_000_000);
const hours = z.coerce.number().min(0).max(24).optional();
const notes = z.string().trim().max(1000).optional();
const dateOnly = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");

export const createWorkLogFormSchema = z.object({
  production_order_id: z.string().trim().min(1, "Choose a production order"),
  sku_id: z.string().trim().min(1, "Choose a SKU"),
  batch_code: z.string().trim().min(1, "Batch code is required"),
  target_quantity: z.string().trim().regex(/^\d+$/, "Enter a whole number").refine((value) => Number(value) >= 1, "Target quantity must be at least 1").refine((value) => Number(value) <= 1_000_000, "Target quantity must be at most 1,000,000"),
  units_completed: z.string().trim().regex(/^\d+$/, "Enter a whole number").refine((value) => Number(value) >= 0, "Units completed cannot be negative").refine((value) => Number(value) <= 1_000_000, "Units completed must be at most 1,000,000"),
  hours_worked: z.string().trim().optional(),
  work_date: dateOnly.optional(),
  notes,
});
export type CreateWorkLogFormValues = z.infer<typeof createWorkLogFormSchema>;

export const createWorkLogPayloadSchema = z.object({
  production_order_id: id,
  sku_id: id,
  batch_code: z.string().trim().min(1).max(50),
  target_quantity: z.coerce.number().int().min(1).max(1_000_000),
  units_completed: quantity,
  hours_worked: hours,
  work_date: dateOnly.optional(),
  notes,
});
export type CreateWorkLogPayload = z.infer<typeof createWorkLogPayloadSchema>;

export const clockOutPayloadSchema = z.object({
  break_minutes: z.coerce.number().int().min(0).max(480).optional(),
});
export type ClockOutPayload = z.infer<typeof clockOutPayloadSchema>;

export const manualAttendanceFormSchema = z.object({
  work_date: dateOnly,
  clock_in: z.string().trim().min(1, "Clock in time is required"),
  clock_out: z.string().trim().min(1, "Clock out time is required"),
  break_minutes: z.string().trim().regex(/^\d+$/, "Enter whole minutes").refine((value) => Number(value) >= 0, "Break cannot be negative").refine((value) => Number(value) <= 480, "Break must be at most 480 minutes"),
  notes,
});
export type ManualAttendanceFormValues = z.infer<typeof manualAttendanceFormSchema>;

export const manualAttendancePayloadSchema = z.object({
  work_date: dateOnly,
  clock_in: z.string().trim().min(1),
  clock_out: z.string().trim().min(1),
  break_minutes: z.coerce.number().int().min(0).max(480),
  notes,
});
export type ManualAttendancePayload = z.infer<typeof manualAttendancePayloadSchema>;
