import { z } from "zod";

import { ADMIN_ROLES } from "@server/auth/roles";

const invalidEmailMessage = "Email không hợp lệ.";

export function normalizeUserEmail(value: string) {
  return value.trim().toLowerCase();
}

const normalizedEmailSchema = z
  .string()
  .transform(normalizeUserEmail)
  .pipe(z.email({ message: invalidEmailMessage }));

const normalizedConfirmationSchema = z.string().transform(normalizeUserEmail);

export const createUserInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tên hiển thị là bắt buộc.")
    .max(120, "Tên hiển thị không được vượt quá 120 ký tự."),
  email: normalizedEmailSchema,
  role: z.enum(ADMIN_ROLES),
  temporaryPassword: z
    .string()
    .min(8, "Mật khẩu tạm thời phải có ít nhất 8 ký tự."),
});

export const disableUserInputSchema = z.object({
  userId: z.string().trim().min(1, "Thiếu tài khoản cần vô hiệu hóa."),
  confirmation: normalizedConfirmationSchema,
});

export const updateUserRoleInputSchema = z.object({
  userId: z.string().trim().min(1, "Thiếu tài khoản cần cập nhật vai trò."),
  role: z.enum(ADMIN_ROLES),
});

const userIdSchema = z
  .string()
  .trim()
  .min(1, "Thieu tai khoan can cap nhat.");

function parseOptionalDate(value: unknown) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  if (typeof value !== "string" || !value.trim()) {
    return undefined;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

const optionalDateSchema = z.preprocess(parseOptionalDate, z.date().optional());

export const updateUserProfileInputSchema = z.object({
  userId: userIdSchema,
  name: z
    .string()
    .trim()
    .min(1, "Ten hien thi la bat buoc.")
    .max(120, "Ten hien thi khong duoc vuot qua 120 ky tu."),
  email: normalizedEmailSchema,
});

export const updateUserStatusInputSchema = z
  .object({
    userId: userIdSchema,
    status: z.enum(["active", "disabled", "temporary_disabled"]),
    banExpires: optionalDateSchema,
    confirmation: normalizedConfirmationSchema.optional().default(""),
  })
  .superRefine((value, context) => {
    if (value.status === "temporary_disabled" && !value.banExpires) {
      context.addIssue({
        code: "custom",
        path: ["banExpires"],
        message: "Can chon thoi diem ket thuc tam vo hieu hoa.",
      });
    }
  });

export const revokeUserSessionsInputSchema = z.object({
  userId: userIdSchema,
  confirmation: normalizedConfirmationSchema,
});

export const userAuditFilterInputSchema = z.object({
  changeType: z.string().trim().optional(),
  page: z.coerce.number().int().positive().optional(),
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;
export type DisableUserInput = z.infer<typeof disableUserInputSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleInputSchema>;
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileInputSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusInputSchema>;
export type RevokeUserSessionsInput = z.infer<typeof revokeUserSessionsInputSchema>;

export function doesDisableConfirmationMatchAccount(
  confirmation: string,
  account: { email: string },
) {
  return normalizeUserEmail(confirmation) === normalizeUserEmail(account.email);
}
