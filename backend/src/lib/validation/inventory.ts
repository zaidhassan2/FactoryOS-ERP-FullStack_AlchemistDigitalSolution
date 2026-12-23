import { z } from "zod";

const id = z.string().uuid();
const quantity = z.coerce.number().int().min(1).max(1_000_000);
const notes = z.string().trim().max(500).optional();
const reference = z.string().trim().max(60).optional();
const destination = z.string().trim().min(2).max(120);

export const receiveSupplyFormSchema = z.object({
  quantity: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((value) => Number(value) >= 1, "Quantity must be at least 1")
    .refine((value) => Number(value) <= 1_000_000, "Quantity must be at most 1,000,000"),
  reference: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(500).optional(),
});
export type ReceiveSupplyFormValues = z.infer<typeof receiveSupplyFormSchema>;

export const receiveSupplyPayloadSchema = z.object({
  quantity,
  reference,
  notes,
});
export type ReceiveSupplyPayload = z.infer<typeof receiveSupplyPayloadSchema>;

export const receiveFinishedGoodsFormSchema = z.object({
  qc_inspection_id: id,
  quantity_received: z.string().trim().regex(/^\d+$/, "Enter a whole number").optional(),
  location: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
});
export type ReceiveFinishedGoodsFormValues = z.infer<typeof receiveFinishedGoodsFormSchema>;

export const receiveFinishedGoodsPayloadSchema = z.object({
  qc_inspection_id: id,
  quantity_received: quantity.optional(),
  location: z.string().trim().max(80).optional(),
  notes,
});
export type ReceiveFinishedGoodsPayload = z.infer<typeof receiveFinishedGoodsPayloadSchema>;

export const createDispatchLogFormSchema = z.object({
  inventory_item_id: id,
  quantity: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((value) => Number(value) >= 1, "Quantity must be at least 1")
    .refine((value) => Number(value) <= 1_000_000, "Quantity must be at most 1,000,000"),
  destination,
  reference: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(500).optional(),
  dispatched_at: z.string().trim().optional(),
});
export type CreateDispatchLogFormValues = z.infer<typeof createDispatchLogFormSchema>;

export const createDispatchLogPayloadSchema = z.object({
  inventory_item_id: id,
  quantity,
  destination,
  reference,
  notes,
  dispatched_at: z.string().trim().optional(),
});
export type CreateDispatchLogPayload = z.infer<typeof createDispatchLogPayloadSchema>;

export const materialRequestRejectSchema = z.object({
  reason: z.string().trim().min(5, "Enter a reason of at least 5 characters").max(500),
});
export type MaterialRequestRejectPayload = z.infer<typeof materialRequestRejectSchema>;

export const materialRequestIssueSchema = z.object({
  quantity_issued: z
    .preprocess(
      (value) => (typeof value === "number" ? String(value) : value),
      z
        .string()
        .trim()
        .regex(/^\d+$/, "Enter a whole number")
        .refine((value) => Number(value) >= 1, "Quantity must be at least 1")
        .refine((value) => Number(value) <= 1_000_000, "Quantity must be at most 1,000,000"),
    )
    .optional(),
});
export type MaterialRequestIssuePayload = z.infer<typeof materialRequestIssueSchema>;
