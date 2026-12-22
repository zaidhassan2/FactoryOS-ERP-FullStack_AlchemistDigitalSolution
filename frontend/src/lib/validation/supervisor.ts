import { z } from "zod";

const id = z.string().uuid();
const quantity = z.coerce.number().int().min(1).max(1_000_000);
const notes = z.string().trim().max(1000).optional();

export const createAssignmentFormSchema = z.object({
  production_order_id: z.string().trim().min(1, "Choose a production order"),
  worker_id: z.string().trim().min(1, "Choose a worker"),
  unit_target: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((value) => Number(value) >= 1, "Unit target must be at least 1")
    .refine((value) => Number(value) <= 1_000_000, "Unit target must be at most 1,000,000"),
  notes: z.string().trim().max(1000).optional(),
});
export type CreateAssignmentFormValues = z.infer<typeof createAssignmentFormSchema>;

export const createAssignmentPayloadSchema = z.object({
  production_order_id: id,
  worker_id: id,
  unit_target: quantity,
  notes,
});
export const reviewWorkLogRejectSchema = z.object({
  reason: z.string().trim().min(5, "Enter a reason of at least 5 characters").max(500),
});
export const createMaterialRequestFormSchema = z.object({
  production_order_id: z.string().trim().min(1, "Choose a production order"),
  inventory_item_id: z.string().trim().min(1, "Choose an inventory item"),
  quantity_requested: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((value) => Number(value) >= 1, "Quantity must be at least 1")
    .refine((value) => Number(value) <= 1_000_000, "Quantity must be at most 1,000,000"),
  notes: z.string().trim().max(1000).optional(),
});
export type CreateMaterialRequestFormValues = z.infer<typeof createMaterialRequestFormSchema>;

export const createMaterialRequestPayloadSchema = z.object({
  production_order_id: id,
  inventory_item_id: id,
  quantity_requested: quantity,
  notes,
});
export const createLineIssuePayloadSchema = z.object({
  production_order_id: id.nullish(),
  line_id: id.nullish(),
  issue_type: z.enum(["downtime", "material_shortage"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().max(120).optional(),
  notes: z.string().trim().min(5, "Describe the issue with at least 5 characters").max(1000),
});
export const resolveLineIssuePayloadSchema = z.object({
  resolution_note: z.string().trim().min(5, "Enter a resolution of at least 5 characters").max(500),
});
export const escalateLineIssuePayloadSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export type CreateAssignmentPayload = z.infer<typeof createAssignmentPayloadSchema>;
export type CreateMaterialRequestPayload = z.infer<typeof createMaterialRequestPayloadSchema>;
export type CreateLineIssuePayload = z.infer<typeof createLineIssuePayloadSchema>;
export type ResolveLineIssuePayload = z.infer<typeof resolveLineIssuePayloadSchema>;
