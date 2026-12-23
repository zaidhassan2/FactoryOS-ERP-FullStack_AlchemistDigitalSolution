import { z } from "zod";
import { emailSchema } from "@/lib/validation/auth";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_PATTERN = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

export const ADMIN_ROLE_KEYS = [
  "worker",
  "supervisor",
  "qc_inspector",
  "inventory_manager",
  "dept_head",
  "plant_manager",
  "admin",
] as const;

export const SHIFT_KEYS = ["morning", "evening", "night"] as const;
export const UNIT_KEYS = ["pcs", "kg", "m", "box", "litre"] as const;
export const SHIFT_PATTERN_KEYS = ["single", "double", "triple"] as const;

const roleField = z.enum(ADMIN_ROLE_KEYS, { error: "Choose a valid role" });
const shiftField = z.enum(SHIFT_KEYS, { error: "Choose a valid shift" });
const unitField = z.enum(UNIT_KEYS, { error: "Choose a valid unit" });
const shiftPatternField = z.enum(SHIFT_PATTERN_KEYS, {
  error: "Choose a valid shift pattern",
});

const DEPARTMENT_REQUIRED_ROLES = new Set(["dept_head", "supervisor", "worker"]);
const LINE_ROLES = new Set(["supervisor", "worker"]);
const SHIFT_ROLES = new Set(["worker", "supervisor"]);

const fullNameField = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters")
  .max(120, "Full name must be at most 120 characters");

const codeField = z
  .string()
  .trim()
  .min(2, "Code must be at least 2 characters")
  .max(24, "Code must be at most 24 characters")
  .regex(CODE_PATTERN, "Use uppercase letters, numbers, and single hyphens only");

const reasonField = z
  .string()
  .trim()
  .min(5, "Reason must be at least 5 characters")
  .max(500, "Reason must be at most 500 characters");

const uuidField = (message: string) => z.string().trim().regex(UUID_PATTERN, message);

function addRoleRequirementIssues(
  values: {
    role: (typeof ADMIN_ROLE_KEYS)[number];
    department_id?: string | null;
    line_id?: string | null;
    shift?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  const needsDepartment = DEPARTMENT_REQUIRED_ROLES.has(values.role);
  const needsLine = LINE_ROLES.has(values.role);
  const needsShift = SHIFT_ROLES.has(values.role);

  if (needsDepartment && !values.department_id) {
    ctx.addIssue({
      code: "custom",
      path: ["department_id"],
      message: "Department is required for this role",
    });
  }
  if (!needsDepartment && values.department_id) {
    ctx.addIssue({
      code: "custom",
      path: ["department_id"],
      message: "This role is not assigned to a department",
    });
  }
  if (needsLine && !values.line_id) {
    ctx.addIssue({
      code: "custom",
      path: ["line_id"],
      message: "Production line is required for this role",
    });
  }
  if (!needsLine && values.line_id) {
    ctx.addIssue({
      code: "custom",
      path: ["line_id"],
      message: "This role is not assigned to a production line",
    });
  }
  if (needsShift && !values.shift) {
    ctx.addIssue({
      code: "custom",
      path: ["shift"],
      message: "Shift is required for this role",
    });
  }
  if (!needsShift && values.shift) {
    ctx.addIssue({
      code: "custom",
      path: ["shift"],
      message: "Shift only applies to workers and supervisors",
    });
  }
}

export const createUserFormSchema = z
  .object({
    full_name: fullNameField,
    email: emailSchema,
    role: roleField,
    department_id: z.string().trim(),
    line_id: z.string().trim(),
    shift: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.department_id && !UUID_PATTERN.test(values.department_id)) {
      ctx.addIssue({
        code: "custom",
        path: ["department_id"],
        message: "Choose a valid department",
      });
    }
    if (values.line_id && !UUID_PATTERN.test(values.line_id)) {
      ctx.addIssue({
        code: "custom",
        path: ["line_id"],
        message: "Choose a valid production line",
      });
    }
    if (values.shift && !(SHIFT_KEYS as readonly string[]).includes(values.shift)) {
      ctx.addIssue({
        code: "custom",
        path: ["shift"],
        message: "Choose a valid shift",
      });
    }
    addRoleRequirementIssues(
      {
        role: values.role,
        department_id: values.department_id || null,
        line_id: values.line_id || null,
        shift: values.shift || null,
      },
      ctx,
    );
  });

export type CreateUserFormValues = z.infer<typeof createUserFormSchema>;

export const updateUserFormSchema = z
  .object({
    full_name: fullNameField,
    role: roleField,
    department_id: z.string().trim(),
    line_id: z.string().trim(),
    shift: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.department_id && !UUID_PATTERN.test(values.department_id)) {
      ctx.addIssue({
        code: "custom",
        path: ["department_id"],
        message: "Choose a valid department",
      });
    }
    if (values.line_id && !UUID_PATTERN.test(values.line_id)) {
      ctx.addIssue({
        code: "custom",
        path: ["line_id"],
        message: "Choose a valid production line",
      });
    }
    if (values.shift && !(SHIFT_KEYS as readonly string[]).includes(values.shift)) {
      ctx.addIssue({
        code: "custom",
        path: ["shift"],
        message: "Choose a valid shift",
      });
    }
    addRoleRequirementIssues(
      {
        role: values.role,
        department_id: values.department_id || null,
        line_id: values.line_id || null,
        shift: values.shift || null,
      },
      ctx,
    );
  });

export type UpdateUserFormValues = z.infer<typeof updateUserFormSchema>;

export const userReasonFormSchema = z.object({ reason: reasonField });
export type UserReasonFormValues = z.infer<typeof userReasonFormSchema>;

export const userReasonPayloadSchema = z.object({ reason: reasonField });
export type UserReasonPayload = z.infer<typeof userReasonPayloadSchema>;

export const createUserPayloadSchema = z
  .object({
    full_name: fullNameField,
    email: emailSchema,
    role: roleField,
    department_id: uuidField("Choose a valid department").nullable().optional(),
    line_id: uuidField("Choose a valid production line").nullable().optional(),
    shift: shiftField.nullable().optional(),
  })
  .superRefine((values, ctx) => {
    addRoleRequirementIssues(
      {
        role: values.role,
        department_id: values.department_id ?? null,
        line_id: values.line_id ?? null,
        shift: values.shift ?? null,
      },
      ctx,
    );
  });

export type CreateUserPayload = z.infer<typeof createUserPayloadSchema>;

export const updateUserPayloadSchema = z.object({
  full_name: fullNameField.optional(),
  role: roleField.optional(),
  department_id: uuidField("Choose a valid department").nullable().optional(),
  line_id: uuidField("Choose a valid production line").nullable().optional(),
  shift: shiftField.nullable().optional(),
});

export type UpdateUserPayload = z.infer<typeof updateUserPayloadSchema>;

const entityNameField = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must be at most 100 characters");

export const departmentFormSchema = z.object({
  name: entityNameField,
  code: codeField,
});
export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

export const createDepartmentPayloadSchema = z.object({
  name: entityNameField,
  code: codeField,
  head_user_id: z
    .string()
    .trim()
    .regex(UUID_PATTERN, "Choose a valid department head")
    .nullable()
    .optional(),
});
export type CreateDepartmentPayload = z.infer<typeof createDepartmentPayloadSchema>;

export const updateDepartmentPayloadSchema = z.object({
  name: entityNameField.optional(),
  code: codeField.optional(),
  head_user_id: z
    .string()
    .trim()
    .regex(UUID_PATTERN, "Choose a valid department head")
    .nullable()
    .optional(),
  is_active: z.boolean().optional(),
});
export type UpdateDepartmentPayload = z.infer<typeof updateDepartmentPayloadSchema>;

export const productionLineFormSchema = z.object({
  name: entityNameField,
  code: codeField,
  department_id: uuidField("Department is required"),
  supervisor_id: z.union([z.literal(""), uuidField("Choose a valid supervisor")]),
  shift_pattern: shiftPatternField,
});
export type ProductionLineFormValues = z.infer<typeof productionLineFormSchema>;

export const createProductionLinePayloadSchema = z.object({
  name: entityNameField,
  code: codeField,
  department_id: uuidField("Choose a valid department"),
  supervisor_id: uuidField("Choose a valid supervisor").nullable().optional(),
  shift_pattern: shiftPatternField,
});
export type CreateProductionLinePayload = z.infer<typeof createProductionLinePayloadSchema>;

export const updateProductionLinePayloadSchema = z.object({
  name: entityNameField.optional(),
  code: codeField.optional(),
  department_id: uuidField("Choose a valid department").optional(),
  supervisor_id: uuidField("Choose a valid supervisor").nullable().optional(),
  shift_pattern: shiftPatternField.optional(),
  is_active: z.boolean().optional(),
});
export type UpdateProductionLinePayload = z.infer<typeof updateProductionLinePayloadSchema>;

const targetField = z
  .string()
  .trim()
  .min(1, "Daily target is required")
  .regex(/^\d+$/, "Daily target must be a whole number")
  .refine((value) => Number(value) >= 1, {
    message: "Daily target must be at least 1",
  })
  .refine((value) => Number(value) <= 1_000_000, {
    message: "Daily target must be at most 1,000,000",
  });

const targetNumberField = z
  .number({ error: "Enter a valid daily target" })
  .int("Daily target must be a whole number")
  .min(1, "Daily target must be at least 1")
  .max(1_000_000, "Daily target must be at most 1,000,000");

export const skuFormSchema = z.object({
  code: codeField,
  name: entityNameField,
  unit: unitField,
  department_id: uuidField("Department is required"),
  default_daily_target: targetField,
});
export type SkuFormValues = z.infer<typeof skuFormSchema>;

export const createSkuPayloadSchema = z.object({
  code: codeField,
  name: entityNameField,
  unit: unitField,
  department_id: uuidField("Choose a valid department"),
  default_daily_target: targetNumberField,
});
export type CreateSkuPayload = z.infer<typeof createSkuPayloadSchema>;

export const updateSkuPayloadSchema = z.object({
  code: codeField.optional(),
  name: entityNameField.optional(),
  unit: unitField.optional(),
  department_id: uuidField("Choose a valid department").optional(),
  default_daily_target: targetNumberField.optional(),
  is_active: z.boolean().optional(),
});
export type UpdateSkuPayload = z.infer<typeof updateSkuPayloadSchema>;
