import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  archiveComparisonRowSchema,
  archiveServicePackageSchema,
  publishComparisonTableSchema,
  publishServicePackageSchema,
  saveComparisonTableDraftSchema,
  saveServicePackageDraftSchema,
  updateComparisonRowOrderSchema,
  updateServicePackageOrderSchema,
} from "@server/pricing/schemas";
import {
  archiveComparisonRow,
  archiveServicePackage,
  publishComparisonTable,
  publishServicePackage,
  saveComparisonTableDraft,
  saveServicePackageDraft,
  updateComparisonRowOrder,
  updateServicePackageOrder,
} from "@server/pricing/service";

async function requirePricingAction(
  headers: Headers,
  message = "Khong co quyen cap nhat goi dich vu.",
) {
  try {
    return await requireRole(CONTENT_ADMIN_ROLES, headers);
  } catch (error) {
    if (error instanceof Response) {
      throw new ActionError({
        code: error.status === 303 ? "UNAUTHORIZED" : "FORBIDDEN",
        message,
      });
    }

    throw error;
  }
}

export const pricing = {
  saveServicePackageDraft: defineAction({
    accept: "form",
    input: saveServicePackageDraftSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen luu goi dich vu.",
      )) as SessionWithRole<CurrentSession>;

      return saveServicePackageDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishServicePackage: defineAction({
    accept: "form",
    input: publishServicePackageSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen publish goi dich vu.",
      )) as SessionWithRole<CurrentSession>;

      return publishServicePackage(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveServicePackage: defineAction({
    accept: "form",
    input: archiveServicePackageSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen luu tru goi dich vu.",
      )) as SessionWithRole<CurrentSession>;

      return archiveServicePackage(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateServicePackageOrder: defineAction({
    accept: "form",
    input: updateServicePackageOrderSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen sap xep goi dich vu.",
      )) as SessionWithRole<CurrentSession>;

      return updateServicePackageOrder(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  saveComparisonTableDraft: defineAction({
    accept: "form",
    input: saveComparisonTableDraftSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen luu bang so sanh.",
      )) as SessionWithRole<CurrentSession>;

      return saveComparisonTableDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishComparisonTable: defineAction({
    accept: "form",
    input: publishComparisonTableSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen publish bang so sanh.",
      )) as SessionWithRole<CurrentSession>;

      return publishComparisonTable(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveComparisonRow: defineAction({
    accept: "form",
    input: archiveComparisonRowSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen luu tru dong so sanh.",
      )) as SessionWithRole<CurrentSession>;

      return archiveComparisonRow(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  updateComparisonRowOrder: defineAction({
    accept: "form",
    input: updateComparisonRowOrderSchema,
    handler: async (input, context) => {
      const session = (await requirePricingAction(
        context.request.headers,
        "Khong co quyen sap xep bang so sanh.",
      )) as SessionWithRole<CurrentSession>;

      return updateComparisonRowOrder(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
