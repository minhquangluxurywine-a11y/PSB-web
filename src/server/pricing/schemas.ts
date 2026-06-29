import { z } from "zod";

import { isSafeCtaHref } from "@server/content/schemas";
import {
  COMPARISON_TABLE_KEYS,
  SERVICE_PACKAGE_VISIBILITIES,
  type ComparisonTableKey,
  type ServicePackageVisibility,
} from "./pricing.types";

const ctaPairMessage = "Nhập cả nhãn và URL cho CTA, hoặc để trống cả hai.";

function trimmedString(max: number, message: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, message),
  );
}

function booleanFromForm(value: unknown) {
  return value === true || value === "true" || value === "on" || value === "1";
}

function numberFromForm(value: unknown) {
  if (value == null || value === "") {
    return 0;
  }

  return Number(value);
}

function strictNumberFromForm(value: unknown) {
  if (value == null) {
    return Number.NaN;
  }

  if (typeof value === "string" && value.trim() === "") {
    return Number.NaN;
  }

  return Number(value);
}

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

export function normalizeFeaturesText(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function validateCtaPair(
  value: {
    ctaLabel: string;
    ctaHref: string;
  },
  ctx: z.RefinementCtx,
) {
  if ((value.ctaLabel && !value.ctaHref) || (!value.ctaLabel && value.ctaHref)) {
    ctx.addIssue({
      code: "custom",
      path: [value.ctaLabel ? "ctaHref" : "ctaLabel"],
      message: ctaPairMessage,
    });
    return;
  }

  if (value.ctaHref && !isSafeCtaHref(value.ctaHref)) {
    ctx.addIssue({
      code: "custom",
      path: ["ctaHref"],
      message: "URL CTA không hợp lệ.",
    });
  }
}

export const servicePackageVisibilitySchema = z.enum(SERVICE_PACKAGE_VISIBILITIES);
export const comparisonTableKeySchema = z.enum(COMPARISON_TABLE_KEYS);

export const saveServicePackageDraftSchema = z
  .object({
    id: z.preprocess(optionalId, z.string().optional()),
    name: trimmedString(120, "Tên gói không được vượt quá 120 ký tự."),
    price: trimmedString(80, "Giá gói không được vượt quá 80 ký tự."),
    audience: trimmedString(160, "Đối tượng không được vượt quá 160 ký tự."),
    description: trimmedString(600, "Mô tả không được vượt quá 600 ký tự."),
    featuresText: trimmedString(
      2400,
      "Danh sách tính năng không được vượt quá 2400 ký tự.",
    ),
    isFeatured: z.preprocess(booleanFromForm, z.boolean()),
    ctaLabel: trimmedString(80, "Nhãn CTA không được vượt quá 80 ký tự."),
    ctaHref: trimmedString(2048, "URL CTA không được vượt quá 2048 ký tự."),
    visibility: z.preprocess(
      (value) => (value == null || value === "" ? "draft" : value),
      servicePackageVisibilitySchema,
    ),
    displayOrder: z.preprocess(
      numberFromForm,
      z
        .number({ error: "Thứ tự hiển thị phải là số." })
        .int("Thứ tự hiển thị phải là số nguyên.")
        .min(0, "Thứ tự hiển thị không được nhỏ hơn 0.")
        .max(9999, "Thứ tự hiển thị không được vượt quá 9999."),
    ),
  })
  .superRefine(validateCtaPair);

export type SaveServicePackageDraftInput = z.infer<
  typeof saveServicePackageDraftSchema
>;

export const publishServicePackageSchema = z.object({
  id: z.string().trim().min(1, "Gói dịch vụ là bắt buộc."),
});

export type PublishServicePackageInput = z.infer<
  typeof publishServicePackageSchema
>;

export const archiveServicePackageSchema = publishServicePackageSchema;

export type ArchiveServicePackageInput = z.infer<
  typeof archiveServicePackageSchema
>;

const orderJsonServicePackageOrderSchema = z
  .object({
    orderJson: z.string().min(1, "Dữ liệu thứ tự không hợp lệ."),
  })
  .transform((value, ctx) => {
    let parsed: unknown;

    try {
      parsed = JSON.parse(value.orderJson);
    } catch {
      ctx.addIssue({
        code: "custom",
        path: ["orderJson"],
        message: "Dữ liệu thứ tự không hợp lệ.",
      });
      return z.NEVER;
    }

    const result = z
      .array(
        z.object({
          id: z.string().trim().min(1),
          displayOrder: z.number().int().min(0).max(9999),
        }),
      )
      .min(1)
      .safeParse(parsed);

    if (!result.success) {
      ctx.addIssue({
        code: "custom",
        path: ["orderJson"],
        message: "Dữ liệu thứ tự không hợp lệ.",
      });
      return z.NEVER;
    }

    const uniqueIds = new Set(result.data.map((item) => item.id));

    if (uniqueIds.size !== result.data.length) {
      ctx.addIssue({
        code: "custom",
        path: ["orderJson"],
        message: "Du lieu thu tu khong duoc trung goi dich vu.",
      });
      return z.NEVER;
    }

    return { order: result.data };
  });

const servicePackageOrderItemSchema = z.object({
  id: z.string().trim().min(1),
  displayOrder: z.preprocess(
    strictNumberFromForm,
    z
      .number({ error: "Display order must be a number." })
      .int("Display order must be an integer.")
      .min(0, "Display order cannot be less than 0.")
      .max(9999, "Display order cannot exceed 9999."),
  ),
});

function orderItemsFromFormObject(value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;

  if (Array.isArray(record.order)) {
    return {
      order: record.order,
    };
  }

  const namedOrderEntries = Object.entries(record)
    .filter(([key]) => key.startsWith("displayOrder:"))
    .map(([key, displayOrder]) => ({
      id: key.slice("displayOrder:".length),
      displayOrder,
    }));

  if (namedOrderEntries.length > 0) {
    return {
      order: namedOrderEntries,
    };
  }

  const legacyOrderResult = orderJsonServicePackageOrderSchema.safeParse(record);

  if (legacyOrderResult.success) {
    return legacyOrderResult.data;
  }

  return value;
}

export const updateServicePackageOrderSchema = z
  .preprocess(
    orderItemsFromFormObject,
    z.object({
      order: z
        .array(servicePackageOrderItemSchema)
        .min(1, "Dá»¯ liá»‡u thá»© tá»± khÃ´ng há»£p lá»‡."),
    }),
  )
  .superRefine((value, ctx) => {
    const uniqueIds = new Set(value.order.map((item) => item.id));

    if (uniqueIds.size !== value.order.length) {
      ctx.addIssue({
        code: "custom",
        path: ["order"],
        message: "Du lieu thu tu khong duoc trung goi dich vu.",
      });
    }
  });

export type UpdateServicePackageOrderInput = z.infer<
  typeof updateServicePackageOrderSchema
>;

function parseJsonField(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function normalizeStringRecord(value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      item == null ? "" : String(item).trim(),
    ]),
  );
}

const comparisonCellValuesSchema = z.preprocess(
  normalizeStringRecord,
  z.record(
    z.string().trim().min(1),
    z.string().trim().max(240, "Cell value cannot exceed 240 characters."),
  ),
);

const comparisonTableRowInputSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  label: trimmedString(160, "Row label cannot exceed 160 characters."),
  values: comparisonCellValuesSchema,
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "visible" : value),
    servicePackageVisibilitySchema,
  ),
  displayOrder: z.preprocess(
    strictNumberFromForm,
    z
      .number({ error: "Row order must be a number." })
      .int("Row order must be an integer.")
      .min(0, "Row order cannot be less than 0.")
      .max(9999, "Row order cannot exceed 9999."),
  ),
});

function comparisonDraftFromFormObject(value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;
  const selectedPackageIds =
    Array.isArray(record.selectedPackageIds)
      ? record.selectedPackageIds
      : parseJsonField(record.selectedPackageIdsJson);
  const rows = Array.isArray(record.rows)
    ? record.rows
    : parseJsonField(record.rowsJson);

  return {
    ...record,
    selectedPackageIds,
    rows,
  };
}

export const saveComparisonTableDraftSchema = z
  .preprocess(
    comparisonDraftFromFormObject,
    z.object({
      tableKey: comparisonTableKeySchema,
      title: trimmedString(120, "Table title cannot exceed 120 characters."),
      selectedPackageIds: z
        .array(z.string().trim().min(1))
        .min(1, "Select at least one service package."),
      rows: z
        .array(comparisonTableRowInputSchema)
        .min(1, "Add at least one comparison row."),
    }),
  )
  .superRefine((value, ctx) => {
    const selectedIds = new Set(value.selectedPackageIds);

    if (selectedIds.size !== value.selectedPackageIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedPackageIds"],
        message: "Selected package columns cannot contain duplicates.",
      });
    }

    const rowIds = value.rows.flatMap((row) => (row.id ? [row.id] : []));
    const uniqueRowIds = new Set(rowIds);

    if (uniqueRowIds.size !== rowIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["rows"],
        message: "Comparison rows cannot contain duplicate ids.",
      });
    }

    const rowOrders = value.rows.map((row) => row.displayOrder);
    const uniqueOrders = new Set(rowOrders);

    if (uniqueOrders.size !== rowOrders.length) {
      ctx.addIssue({
        code: "custom",
        path: ["rows"],
        message: "Comparison row display orders cannot be duplicated.",
      });
    }
  });

export type SaveComparisonTableDraftInput = z.infer<
  typeof saveComparisonTableDraftSchema
>;

export const publishComparisonTableSchema = z.object({
  tableKey: comparisonTableKeySchema,
});

export type PublishComparisonTableInput = z.infer<
  typeof publishComparisonTableSchema
>;

export const archiveComparisonRowSchema = z.object({
  tableKey: comparisonTableKeySchema,
  id: z.string().trim().min(1, "Comparison row is required."),
});

export type ArchiveComparisonRowInput = z.infer<
  typeof archiveComparisonRowSchema
>;

const comparisonRowOrderItemSchema = z.object({
  id: z.string().trim().min(1),
  displayOrder: z.preprocess(
    strictNumberFromForm,
    z
      .number({ error: "Row order must be a number." })
      .int("Row order must be an integer.")
      .min(0, "Row order cannot be less than 0.")
      .max(9999, "Row order cannot exceed 9999."),
  ),
});

function comparisonRowOrderFromFormObject(value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const record = value as Record<string, unknown>;

  if (Array.isArray(record.order)) {
    return record;
  }

  const namedOrderEntries = Object.entries(record)
    .filter(([key]) => key.startsWith("comparisonRowOrder:"))
    .map(([key, displayOrder]) => ({
      id: key.slice("comparisonRowOrder:".length),
      displayOrder,
    }));

  if (namedOrderEntries.length > 0) {
    return {
      tableKey: record.tableKey,
      order: namedOrderEntries,
    };
  }

  return {
    tableKey: record.tableKey,
    order: parseJsonField(record.orderJson),
  };
}

export const updateComparisonRowOrderSchema = z
  .preprocess(
    comparisonRowOrderFromFormObject,
    z.object({
      tableKey: comparisonTableKeySchema,
      order: z
        .array(comparisonRowOrderItemSchema)
        .min(1, "Comparison row order data is required."),
    }),
  )
  .superRefine((value, ctx) => {
    const uniqueIds = new Set(value.order.map((item) => item.id));

    if (uniqueIds.size !== value.order.length) {
      ctx.addIssue({
        code: "custom",
        path: ["order"],
        message: "Comparison row order cannot contain duplicate rows.",
      });
    }

    const uniqueOrders = new Set(value.order.map((item) => item.displayOrder));

    if (uniqueOrders.size !== value.order.length) {
      ctx.addIssue({
        code: "custom",
        path: ["order"],
        message: "Comparison row order cannot contain duplicate display orders.",
      });
    }
  });

export type UpdateComparisonRowOrderInput = z.infer<
  typeof updateComparisonRowOrderSchema
>;

export function isServicePackageVisibility(
  value: string,
): value is ServicePackageVisibility {
  return (SERVICE_PACKAGE_VISIBILITIES as readonly string[]).includes(value);
}

export function isComparisonTableKey(value: string): value is ComparisonTableKey {
  return (COMPARISON_TABLE_KEYS as readonly string[]).includes(value);
}
