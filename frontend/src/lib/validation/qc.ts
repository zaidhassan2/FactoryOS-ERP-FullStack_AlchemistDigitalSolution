import { z } from "zod";

const id = z.string().uuid();
const quantity = z.coerce.number().int().min(0).max(1_000_000);
const defectReasonEnum = z.enum([
  "dimensional",
  "surface_finish",
  "assembly",
  "material",
  "packaging",
  "other",
]);
const qcResultEnum = z.enum(["passed", "hold_for_rework", "rejected"]);

export const createQcInspectionFormSchema = z
  .object({
    passed_units: z
      .string()
      .trim()
      .regex(/^\d+$/, "Enter a whole number")
      .refine((value) => Number(value) >= 0, "Passed units cannot be negative")
      .refine((value) => Number(value) <= 1_000_000, "Passed units must be at most 1,000,000"),
    defective_units: z
      .string()
      .trim()
      .regex(/^\d+$/, "Enter a whole number")
      .refine((value) => Number(value) >= 0, "Defective units cannot be negative")
      .refine((value) => Number(value) <= 1_000_000, "Defective units must be at most 1,000,000"),
    submitted_units: z.string().trim().optional(),
    defect_reason: defectReasonEnum.optional(),
    defect_notes: z.string().trim().max(500).optional(),
    result: qcResultEnum,
    confirm: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    const passed = Number(values.passed_units || 0);
    const defective = Number(values.defective_units || 0);
    const submitted = values.submitted_units ? Number(values.submitted_units) : null;
    if (submitted !== null && Number.isFinite(submitted) && passed + defective !== submitted) {
      ctx.addIssue({
        code: "custom",
        path: ["passed_units"],
        message: "Passed plus defective units must equal submitted units.",
      });
    }
    if (defective > 0 && !values.defect_reason) {
      ctx.addIssue({
        code: "custom",
        path: ["defect_reason"],
        message: "Defect reason is required when there are defective units.",
      });
    }
    if (
      values.defect_reason === "other" &&
      (!values.defect_notes || values.defect_notes.length < 5)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["defect_notes"],
        message: "Describe the defect with at least 5 characters when reason is Other.",
      });
    }
    if (values.result === "rejected" && passed > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["passed_units"],
        message: "Rejected result requires zero passed units.",
      });
    }
    if (values.result === "passed" && passed < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["passed_units"],
        message: "Passed result requires at least 1 passed unit.",
      });
    }
  });
export type CreateQcInspectionFormValues = z.infer<typeof createQcInspectionFormSchema>;

export const createQcInspectionPayloadSchema = z
  .object({
    work_log_id: id,
    passed_units: quantity,
    defective_units: quantity,
    defect_reason: defectReasonEnum.optional(),
    defect_notes: z.string().trim().max(500).optional(),
    result: qcResultEnum,
    confirm: z.boolean().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.defective_units > 0 && !values.defect_reason) {
      ctx.addIssue({
        code: "custom",
        path: ["defect_reason"],
        message: "Defect reason is required when there are defective units.",
      });
    }
    if (
      values.defect_reason === "other" &&
      (!values.defect_notes || values.defect_notes.length < 5)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["defect_notes"],
        message: "Describe the defect with at least 5 characters when reason is Other.",
      });
    }
    if (values.result === "rejected" && values.passed_units > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["passed_units"],
        message: "Rejected result requires zero passed units.",
      });
    }
    if (values.result === "passed" && values.passed_units < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["passed_units"],
        message: "Passed result requires at least 1 passed unit.",
      });
    }
  });
export type CreateQcInspectionPayload = z.infer<typeof createQcInspectionPayloadSchema>;
