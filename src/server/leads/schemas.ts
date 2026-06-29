import { z } from "zod";

import { LEAD_STATUSES } from "./leads.types";

export const leadStatusSchema = z.enum(LEAD_STATUSES);

export const leadStatusUpdateSchema = z.object({
  leadId: z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().min(1, "Thiếu lead cần cập nhật."),
  ),
  previousStatus: leadStatusSchema,
  status: leadStatusSchema,
});

export type LeadStatusUpdateInput = z.infer<typeof leadStatusUpdateSchema>;

const leadNoteBodySchema = z.preprocess(
  (value) => (value == null ? "" : String(value)),
  z.string(),
);

function optionalTrimmedString(max: number, message: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, message),
  );
}

function requiredTrimmedString(
  max: number,
  maxMessage: string,
  requiredMessage: string,
) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().min(1, requiredMessage).max(max, maxMessage),
  );
}

export const createLeadNoteSchema = z.object({
  leadId: z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().min(1, "Thiếu lead cần ghi chú."),
  ),
  body: leadNoteBodySchema,
});

export const updateLeadNoteSchema = createLeadNoteSchema.extend({
  noteId: z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().min(1, "Thiếu ghi chú cần cập nhật."),
  ),
});

export type CreateLeadNoteInput = z.infer<typeof createLeadNoteSchema>;
export type UpdateLeadNoteInput = z.infer<typeof updateLeadNoteSchema>;

export const freeResourceLeadSubmissionSchema = z.object({
  resourceId: requiredTrimmedString(
    160,
    "Tai lieu mien phi khong duoc vuot qua 160 ky tu.",
    "Chon tai lieu can tai.",
  ),
  fullName: requiredTrimmedString(
    120,
    "Ho ten khong duoc vuot qua 120 ky tu.",
    "Nhap ho ten.",
  ),
  phone: requiredTrimmedString(
    40,
    "So dien thoai khong duoc vuot qua 40 ky tu.",
    "Nhap so dien thoai.",
  ),
  email: optionalTrimmedString(
    160,
    "Email khong duoc vuot qua 160 ky tu.",
  ).refine(
    (value) => !value || z.email().safeParse(value).success,
    "Email khong hop le.",
  ),
  field: optionalTrimmedString(
    120,
    "Linh vuc khong duoc vuot qua 120 ky tu.",
  ),
  budget: optionalTrimmedString(
    120,
    "Ngan sach khong duoc vuot qua 120 ky tu.",
  ),
  goal: optionalTrimmedString(
    1000,
    "Muc tieu khong duoc vuot qua 1000 ky tu.",
  ),
  leadSubmissionKey: optionalTrimmedString(
    160,
    "Ma gui form khong duoc vuot qua 160 ky tu.",
  ),
  companyWebsite: optionalTrimmedString(
    240,
    "Truong xac minh khong duoc vuot qua 240 ky tu.",
  ),
});

export type FreeResourceLeadSubmissionInput = z.infer<
  typeof freeResourceLeadSubmissionSchema
>;
