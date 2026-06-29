import { z } from "zod";

import { comparisonTableKeySchema } from "@server/pricing/schemas";
import type { CommercialPublishSelection } from "./commercial.types";

const maxTargetIdsPerGroup = 100;
const maxTargetIdLength = 128;

function valuesFromForm(value: unknown) {
  if (value == null || value === "") {
    return [];
  }

  const rawValues = Array.isArray(value) ? value : [value];

  return rawValues
    .map((item) => String(item).trim())
    .filter(Boolean);
}

const targetIdListSchema = z.preprocess(
  valuesFromForm,
  z
    .array(z.string().trim().min(1).max(maxTargetIdLength))
    .max(maxTargetIdsPerGroup)
    .default([]),
);

const comparisonKeyListSchema = z.preprocess(
  valuesFromForm,
  z.array(comparisonTableKeySchema).max(2).default([]),
);

function rejectDuplicates(
  values: string[],
  ctx: z.RefinementCtx,
  path: string,
  message: string,
) {
  const uniqueValues = new Set(values);

  if (uniqueValues.size !== values.length) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message,
    });
  }
}

export const publishCommercialContentSchema = z
  .object({
    packageIds: targetIdListSchema,
    comparisonTableKeys: comparisonKeyListSchema,
    sampleIds: targetIdListSchema,
  })
  .superRefine((value, ctx) => {
    rejectDuplicates(
      value.packageIds,
      ctx,
      "packageIds",
      "Goi dich vu duoc chon bi trung.",
    );
    rejectDuplicates(
      value.comparisonTableKeys,
      ctx,
      "comparisonTableKeys",
      "Bang so sanh duoc chon bi trung.",
    );
    rejectDuplicates(
      value.sampleIds,
      ctx,
      "sampleIds",
      "Website mau duoc chon bi trung.",
    );

    if (
      value.packageIds.length === 0 &&
      value.comparisonTableKeys.length === 0 &&
      value.sampleIds.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["packageIds"],
        message: "Chon it nhat mot noi dung thuong mai de publish.",
      });
    }
  });

export type PublishCommercialContentInput = z.infer<
  typeof publishCommercialContentSchema
>;

export function getCommercialPublishSelectionFromForm(
  formData: FormData,
): CommercialPublishSelection {
  return {
    packageIds: valuesFromForm(formData.getAll("packageIds")),
    comparisonTableKeys: valuesFromForm(
      formData.getAll("comparisonTableKeys"),
    ).filter(
      (value): value is CommercialPublishSelection["comparisonTableKeys"][number] =>
        comparisonTableKeySchema.safeParse(value).success,
    ),
    sampleIds: valuesFromForm(formData.getAll("sampleIds")),
  };
}
