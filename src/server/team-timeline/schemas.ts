import { z } from "zod";

import {
  IMAGE_MEDIA_EXTENSIONS,
  isBlankOrSupportedMediaReference,
} from "@server/media/schemas";
import {
  TEAM_TIMELINE_VISIBILITIES,
  type TeamTimelineVisibility,
} from "./team-timeline.types";

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

function trimmedOptionalString(max: number, maxMessage: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, maxMessage),
  );
}

function requiredNumericInput(value: unknown) {
  if (value == null) {
    return undefined;
  }

  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }

  return value;
}

function normalizeExpertise(value: unknown) {
  const rawValues = Array.isArray(value) ? value : value == null ? [] : [value];
  const expertise = rawValues.flatMap((item) =>
    String(item)
      .split(/[\n,]/)
      .map((part) => part.trim())
      .filter(Boolean),
  );

  return [...new Set(expertise)];
}

export const teamTimelineVisibilitySchema = z.enum(TEAM_TIMELINE_VISIBILITIES);

export const displayOrderSchema = z.preprocess(
  requiredNumericInput,
  z.coerce
    .number({
      error: "Thu tu hien thi la bat buoc va phai la so.",
    })
    .int("Thu tu hien thi phai la so nguyen.")
    .min(0, "Thu tu hien thi khong duoc am.")
    .max(9999, "Thu tu hien thi khong duoc vuot qua 9999."),
);

export const saveTeamMemberDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  name: trimmedOptionalString(
    120,
    "Ten thanh vien khong duoc vuot qua 120 ky tu.",
  ),
  roleTitle: trimmedOptionalString(
    160,
    "Chuc danh khong duoc vuot qua 160 ky tu.",
  ),
  imageRef: trimmedOptionalString(
    2048,
    "Image reference khong duoc vuot qua 2048 ky tu.",
  ).refine(
    (value) => isBlankOrSupportedMediaReference(value, IMAGE_MEDIA_EXTENSIONS),
    "Image reference chi ho tro SVG, PNG, WEBP, JPG, JPEG, AVIF hoac ICO.",
  ),
  expertise: z.preprocess(
    normalizeExpertise,
    z
      .array(
        z
          .string()
          .trim()
          .min(1, "Chuyen mon khong duoc rong.")
          .max(80, "Moi chuyen mon khong duoc vuot qua 80 ky tu."),
      )
      .max(12, "Khong nen vuot qua 12 chuyen mon."),
  ),
  shortDescription: trimmedOptionalString(
    600,
    "Mo ta ngan khong duoc vuot qua 600 ky tu.",
  ),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "draft" : value),
    teamTimelineVisibilitySchema,
  ),
  displayOrder: displayOrderSchema,
});

export type SaveTeamMemberDraftInput = z.infer<
  typeof saveTeamMemberDraftSchema
>;

export const saveTimelineMilestoneDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  periodLabel: trimmedOptionalString(
    60,
    "Nam/ngay hien thi khong duoc vuot qua 60 ky tu.",
  ),
  title: trimmedOptionalString(
    160,
    "Tieu de cot moc khong duoc vuot qua 160 ky tu.",
  ),
  description: trimmedOptionalString(
    800,
    "Mo ta cot moc khong duoc vuot qua 800 ky tu.",
  ),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "draft" : value),
    teamTimelineVisibilitySchema,
  ),
  displayOrder: displayOrderSchema,
});

export type SaveTimelineMilestoneDraftInput = z.infer<
  typeof saveTimelineMilestoneDraftSchema
>;

export const publishTeamMemberSchema = z.object({
  id: z.string().trim().min(1, "Team member la bat buoc."),
});

export type PublishTeamMemberInput = z.infer<typeof publishTeamMemberSchema>;

export const hideTeamMemberSchema = publishTeamMemberSchema;

export type HideTeamMemberInput = z.infer<typeof hideTeamMemberSchema>;

export const archiveTeamMemberSchema = publishTeamMemberSchema;

export type ArchiveTeamMemberInput = z.infer<typeof archiveTeamMemberSchema>;

export const unhideTeamMemberSchema = publishTeamMemberSchema;

export type UnhideTeamMemberInput = z.infer<typeof unhideTeamMemberSchema>;

export const publishTimelineMilestoneSchema = z.object({
  id: z.string().trim().min(1, "Timeline milestone la bat buoc."),
});

export type PublishTimelineMilestoneInput = z.infer<
  typeof publishTimelineMilestoneSchema
>;

export const hideTimelineMilestoneSchema = publishTimelineMilestoneSchema;

export type HideTimelineMilestoneInput = z.infer<
  typeof hideTimelineMilestoneSchema
>;

export const archiveTimelineMilestoneSchema = publishTimelineMilestoneSchema;

export type ArchiveTimelineMilestoneInput = z.infer<
  typeof archiveTimelineMilestoneSchema
>;

export const unhideTimelineMilestoneSchema = publishTimelineMilestoneSchema;

export type UnhideTimelineMilestoneInput = z.infer<
  typeof unhideTimelineMilestoneSchema
>;

export function isTeamTimelineVisibility(
  value: string,
): value is TeamTimelineVisibility {
  return (TEAM_TIMELINE_VISIBILITIES as readonly string[]).includes(value);
}
