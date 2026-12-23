import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .toLowerCase()
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[a-z]/, "Include at least one lowercase letter")
  .regex(/[A-Z]/, "Include at least one uppercase letter")
  .regex(/\d/, "Include at least one number")
  .regex(/[^A-Za-z0-9\s]/, "Include at least one symbol");

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be at most 128 characters"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const passwordChangePayloadSchema = z
  .object({
    current_password: z
      .string()
      .min(1, "Current password is required")
      .max(128, "Password must be at most 128 characters"),
    new_password: passwordSchema,
  })
  .refine((values) => values.new_password !== values.current_password, {
    message: "New password must be different from your current password",
    path: ["new_password"],
  });

export type PasswordChangePayload = z.infer<typeof passwordChangePayloadSchema>;

export const changePasswordSchema = passwordChangePayloadSchema
  .extend({
    confirm_password: z.string().min(1, "Confirm your new password"),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export interface PasswordRuleStatus {
  label: string;
  met: boolean;
}

export function getPasswordRuleStatus(password: string): PasswordRuleStatus[] {
  return [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /\d/.test(password) },
    { label: "One symbol", met: /[^A-Za-z0-9\s]/.test(password) },
  ];
}
