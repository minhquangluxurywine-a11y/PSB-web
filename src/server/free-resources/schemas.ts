import { z } from "zod";

import {
  DOCUMENT_MEDIA_EXTENSIONS,
  isBlankOrSupportedMediaReference,
  isSupportedMediaReference,
} from "@server/media/schemas";
import {
  FREE_RESOURCE_VISIBILITIES,
  type FreeResourceVisibility,
} from "./free-resources.types";

const fileReferenceMessage =
  "Chi ho tro tai lieu PDF trong media whitelist; file tai xuong toi da 20MB.";
const unsupportedLeadFormSchemaMessage =
  "Lead form schema khong duoc ho tro cho tai lieu mien phi.";

export const FREE_RESOURCE_LEAD_FORM_SCHEMA = "basic_free_resource_lead";
export const FREE_RESOURCE_LEAD_FORM_REQUIRED_FIELDS = [
  "fullName",
  "phone",
] as const;
export const FREE_RESOURCE_LEAD_FORM_OPTIONAL_FIELDS = [
  "email",
  "field",
  "budget",
  "goal",
] as const;

export const DEFAULT_FREE_RESOURCE_LEAD_FORM_VALUES = {
  leadFormSchema: FREE_RESOURCE_LEAD_FORM_SCHEMA,
  leadFormTitle: "Nhan tai lieu mien phi",
  leadFormDescription: "Dien thong tin de nhan link tai tai lieu.",
  leadFormSubmitLabel: "Nhan link tai",
  leadFormPrivacyNote: "PSB chi dung thong tin de tu van va cham soc lead.",
} as const;

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

function trimmedString(max: number, message: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, message),
  );
}

export function isBlankOrFreeResourceFileReference(value: string) {
  return isBlankOrSupportedMediaReference(value, DOCUMENT_MEDIA_EXTENSIONS);
}

export function isFreeResourceFileReference(value: string) {
  return isSupportedMediaReference(value, DOCUMENT_MEDIA_EXTENSIONS);
}

export const freeResourceVisibilitySchema = z.enum(FREE_RESOURCE_VISIBILITIES);

export function isSupportedFreeResourceLeadFormSchema(value: string) {
  return value.trim() === FREE_RESOURCE_LEAD_FORM_SCHEMA;
}

export const saveFreeResourceDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  name: trimmedString(120, "Ten tai lieu khong duoc vuot qua 120 ky tu."),
  description: trimmedString(
    600,
    "Mo ta tai lieu khong duoc vuot qua 600 ky tu.",
  ),
  fileRef: trimmedString(
    2048,
    "File reference khong duoc vuot qua 2048 ky tu; chi ho tro tai lieu PDF trong media whitelist; file tai xuong toi da 20MB.",
  ).refine(isBlankOrFreeResourceFileReference, fileReferenceMessage),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "draft" : value),
    freeResourceVisibilitySchema,
  ),
  leadFormSchema: trimmedString(
    80,
    "Lead form schema khong duoc vuot qua 80 ky tu.",
  ).refine(
    (value) => !value || isSupportedFreeResourceLeadFormSchema(value),
    unsupportedLeadFormSchemaMessage,
  ),
  leadFormTitle: trimmedString(
    120,
    "Tieu de lead form khong duoc vuot qua 120 ky tu.",
  ),
  leadFormDescription: trimmedString(
    600,
    "Mo ta lead form khong duoc vuot qua 600 ky tu.",
  ),
  leadFormSubmitLabel: trimmedString(
    80,
    "Nhan nut lead form khong duoc vuot qua 80 ky tu.",
  ),
  leadFormPrivacyNote: trimmedString(
    600,
    "Ghi chu quyen rieng tu khong duoc vuot qua 600 ky tu.",
  ),
});

export type SaveFreeResourceDraftInput = z.infer<
  typeof saveFreeResourceDraftSchema
>;

export const publishFreeResourceSchema = z.object({
  id: z.string().trim().min(1, "Tai lieu mien phi la bat buoc."),
});

export type PublishFreeResourceInput = z.infer<
  typeof publishFreeResourceSchema
>;

export const hideFreeResourceSchema = publishFreeResourceSchema;

export type HideFreeResourceInput = z.infer<typeof hideFreeResourceSchema>;

export function isFreeResourceVisibility(
  value: string,
): value is FreeResourceVisibility {
  return (FREE_RESOURCE_VISIBILITIES as readonly string[]).includes(value);
}
