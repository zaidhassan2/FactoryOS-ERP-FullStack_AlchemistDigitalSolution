import { z } from "zod";
import { addDaysDateOnly, todayDateOnly } from "@/lib/dates";

const id = z.string().uuid();
const quantity = z.coerce.number().int().min(0).max(1_000_000);
const notes = z.string().trim().max(1000).optional();
const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");

export const createWorkLogFormSchema = z
  .object({
    production_order_id: z.string().trim().min(1, "Choose a production order"),
    sku_id: z.string().trim().min(1, "Choose a SKU"),
    batch_code: z.string().trim().min(1, "Batch code is required"),
    units_completed: z
      .string()
      .trim()
      .regex(/^\d+$/, "Enter a whole number")
      .refine((value) => Number(value) >= 1, "Units completed must be at least 1")
      .refine((value) => Number(value) <= 1_000_000, "Units completed must be at most 1,000,000"),
    hours_worked: z
      .string()
      .trim()
      .regex(/^\d+(\.\d+)?$/, "Enter hours as a number")
      .refine((value) => Number(value) > 0, "Hours worked must be greater than 0")
      .refine((value) => Number(value) <= 24, "Hours worked must be at most 24"),
    work_date: dateOnly.optional(),
    notes,
  })
  .superRefine((values, ctx) => {
    if (!values.work_date) return;
    const today = todayDateOnly();
    if (values.work_date > today) {
      ctx.addIssue({
        code: "custom",
        path: ["work_date"],
        message: "Work date cannot be in the future.",
      });
    } else if (values.work_date < addDaysDateOnly(today, -3)) {
      ctx.addIssue({
        code: "custom",
        path: ["work_date"],
        message: "Work date cannot be more than 3 days ago.",
      });
    }
  });
export type CreateWorkLogFormValues = z.infer<typeof createWorkLogFormSchema>;

export const createWorkLogPayloadSchema = z.object({
  production_order_id: id,
  sku_id: id,
  batch_code: z.string().trim().min(1).max(50),
  units_completed: quantity.refine((value) => value >= 1, "Units completed must be at least 1"),
  hours_worked: z.coerce.number().gt(0).max(24),
  work_date: dateOnly.optional(),
  notes,
});
export type CreateWorkLogPayload = z.infer<typeof createWorkLogPayloadSchema>;

export const clockOutPayloadSchema = z.object({
  break_minutes: z.coerce.number().int().min(0).max(480).optional(),
});
export type ClockOutPayload = z.infer<typeof clockOutPayloadSchema>;

export const manualAttendanceFormSchema = z
  .object({
    work_date: dateOnly,
    clock_in: z.string().trim().min(1, "Clock in time is required"),
    clock_out: z.string().trim().min(1, "Clock out time is required"),
    break_minutes: z
      .string()
      .trim()
      .regex(/^\d+$/, "Enter whole minutes")
      .refine((value) => Number(value) >= 0, "Break cannot be negative")
      .refine((value) => Number(value) <= 480, "Break must be at most 480 minutes"),
    notes,
  })
  .superRefine((values, ctx) => {
    const today = todayDateOnly();
    if (values.work_date > today) {
      ctx.addIssue({
        code: "custom",
        path: ["work_date"],
        message: "Work date cannot be in the future.",
      });
    } else if (values.work_date < addDaysDateOnly(today, -7)) {
      ctx.addIssue({
        code: "custom",
        path: ["work_date"],
        message: "Work date cannot be more than 7 days ago.",
      });
    }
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
