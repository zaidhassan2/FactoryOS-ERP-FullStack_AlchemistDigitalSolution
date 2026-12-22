import { z } from "zod";

const id = z.string().uuid();
const resolutionNote = z
  .string()
  .trim()
  .min(5, "Resolution note must be at least 5 characters")
  .max(500, "Resolution note must be at most 500 characters");

export const resolveLineIssueFormSchema = z.object({
  resolution_note: resolutionNote,
});
export type ResolveLineIssueFormValues = z.infer<typeof resolveLineIssueFormSchema>;

export const resolveLineIssuePayloadSchema = z.object({
  resolution_note: resolutionNote,
});
export type ResolveLineIssuePayload = z.infer<typeof resolveLineIssuePayloadSchema>;

export const updateUserAssignmentFormSchema = z
  .object({
    line_id: z.string().trim().optional(),
    shift: z.enum(["morning", "evening", "night"]).optional(),
  })
  .refine((values) => values.line_id !== undefined || values.shift !== undefined, {
    message: "Provide at least one field to update.",
  });
export type UpdateUserAssignmentFormValues = z.infer<typeof updateUserAssignmentFormSchema>;

export const updateUserAssignmentPayloadSchema = z.object({
  user_id: id,
  line_id: id.nullable().optional(),
  shift: z.enum(["morning", "evening", "night"]).nullable().optional(),
});
export type UpdateUserAssignmentPayload = z.infer<typeof updateUserAssignmentPayloadSchema>;
