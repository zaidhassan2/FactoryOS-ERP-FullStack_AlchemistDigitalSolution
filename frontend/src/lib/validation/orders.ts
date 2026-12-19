import { z } from "zod";
import { isValidDateOnly, todayDateOnly } from "@/lib/dates";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uuidField = (message: string) =>
  z.string().trim().regex(UUID_PATTERN, message);

const dueDateField = z
  .string()
  .trim()
  .min(1, "Due date is required")
  .refine(isValidDateOnly, { message: "Enter a valid due date" })
  .refine((value) => value >= todayDateOnly(), {
    message: "Due date cannot be in the past",
  });

const targetQuantityRange = z
  .number({ error: "Enter a valid target quantity" })
  .int("Target quantity must be a whole number")
  .min(1, "Target quantity must be at least 1")
  .max(1_000_000, "Target quantity must be at most 1,000,000");

export const createOrderFormSchema = z.object({
  department_id: z.string().trim().min(1, "Department is required"),
  sku_id: z.string().trim().min(1, "Select a SKU"),
  line_id: z.string().trim().min(1, "Select a production line"),
  supervisor_id: z.string().trim().min(1, "Select a supervisor"),
  target_quantity: z
    .string()
    .trim()
    .min(1, "Target quantity is required")
    .regex(/^\d+$/, "Target quantity must be a whole number")
    .refine((value) => Number(value) >= 1, {
      message: "Target quantity must be at least 1",
    })
    .refine((value) => Number(value) <= 1_000_000, {
      message: "Target quantity must be at most 1,000,000",
    }),
  due_date: dueDateField,
});

export type CreateOrderFormValues = z.infer<typeof createOrderFormSchema>;

export const createOrderPayloadSchema = z.object({
  department_id: uuidField("Select a valid department"),
  sku_id: uuidField("Select a valid SKU"),
  line_id: uuidField("Select a valid production line"),
  supervisor_id: uuidField("Select a valid supervisor"),
  target_quantity: targetQuantityRange,
  due_date: dueDateField,
});

export type CreateOrderPayload = z.infer<typeof createOrderPayloadSchema>;

export const orderStatusPayloadSchema = z
  .object({
    action: z.enum(["complete", "cancel"], {
      error: "Choose a valid order action",
    }),
    reason: z
      .string()
      .trim()
      .max(500, "Reason must be at most 500 characters")
      .optional(),
  })
  .superRefine((values, ctx) => {
    if (values.action !== "cancel") return;
    if (!values.reason || values.reason.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Cancellation reason is required",
      });
      return;
    }
    if (values.reason.length < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Reason must be at least 5 characters",
      });
    }
  });

export type OrderStatusPayload = z.infer<typeof orderStatusPayloadSchema>;

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Cancellation reason is required")
    .min(5, "Reason must be at least 5 characters")
    .max(500, "Reason must be at most 500 characters"),
});

export type CancelOrderFormValues = z.infer<typeof cancelOrderSchema>;
