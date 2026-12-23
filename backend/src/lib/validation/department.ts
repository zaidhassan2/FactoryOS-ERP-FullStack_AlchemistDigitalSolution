import { z } from "zod";

const id = z.string().uuid();
const resolutionNote = z
  .string()
  .trim()
  .min(5, "Resolution note must be at least 5 characters")
  .max(500, "Resolution note must be at most 500 characters");

// "" means keep the current value; "null" means explicitly unassign.
const assignmentChoice = z.string().trim();

export const resolveLineIssueFormSchema = z.object({
  resolution_note: resolutionNote,
});
export type ResolveLineIssueFormValues = z.infer<typeof resolveLineIssueFormSchema>;

export const updateUserAssignmentFormSchema = z
  .object({
    line_id: assignmentChoice,
    shift: assignmentChoice,
  })
  .refine((values) => values.line_id !== "" || values.shift !== "", {
    message: "Choose a line or shift to update.",
  });
export type UpdateUserAssignmentFormValues = z.infer<typeof updateUserAssignmentFormSchema>;

export const updateUserAssignmentPayloadSchema = z.object({
  user_id: id,
  line_id: id.nullable().optional(),
  shift: z.enum(["morning", "evening", "night"]).nullable().optional(),
});
export type UpdateUserAssignmentPayload = z.infer<typeof updateUserAssignmentPayloadSchema>;
