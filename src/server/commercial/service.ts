import {
  publishComparisonTable,
  publishServicePackage,
} from "@server/pricing/service";
import type {
  ComparisonTableKey,
  PublishComparisonTableResult,
  PublishServicePackageResult,
} from "@server/pricing/pricing.types";
import { publishSampleWebsite } from "@server/samples/service";
import type { PublishSampleWebsiteResult } from "@server/samples/samples.types";
import { commercialPublicSurfaces } from "./queries";
import { publishCommercialContentSchema } from "./schemas";
import type {
  CommercialPublishBlocker,
  CommercialPublishTargetResult,
  PublishCommercialContentResult,
} from "./commercial.types";
import type { PublishCommercialContentInput } from "./schemas";

export { getCommercialPublishOverview } from "./queries";

type PublishServicePackageFn = typeof publishServicePackage;
type PublishComparisonTableFn = typeof publishComparisonTable;
type PublishSampleWebsiteFn = typeof publishSampleWebsite;

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

interface CommercialPublishServiceOptions {
  actorUserId: string;
  now?: Date;
  publishServicePackageFn?: PublishServicePackageFn;
  publishComparisonTableFn?: PublishComparisonTableFn;
  publishSampleWebsiteFn?: PublishSampleWebsiteFn;
}

interface PublishedTargetMeta {
  publishedAt: Date;
  publishedByLabel: string;
}

function comparisonLabel(tableKey: ComparisonTableKey) {
  return tableKey === "quick" ? "Bang so sanh nhanh" : "Bang so sanh day du";
}

function getPublishedMeta(
  success: boolean,
  meta: PublishedTargetMeta,
) {
  return success
    ? {
        publishedAtLabel: dateTimeFormatter.format(meta.publishedAt),
        publishedByLabel: meta.publishedByLabel,
      }
    : {};
}

function normalizeBlockers(
  blockers: unknown[] | undefined,
  publicSurfaces: string[],
): CommercialPublishBlocker[] | undefined {
  if (!blockers?.length) {
    return undefined;
  }

  return blockers.map((blocker) => {
    const item =
      blocker && typeof blocker === "object"
        ? blocker as Record<string, unknown>
        : {};

    return {
      id: item.id == null ? undefined : String(item.id),
      label: item.label == null ? "Blocker" : String(item.label),
      message: item.message == null ? "Kiem tra noi dung truoc khi publish." : String(item.message),
      targetId: item.targetId == null ? undefined : String(item.targetId),
      publicSurfaces,
    };
  });
}

function packageLabel(id: string, result: PublishServicePackageResult) {
  return result.draft.name?.trim() || result.publishedValues?.name || id;
}

function comparisonResultLabel(
  tableKey: ComparisonTableKey,
  result: PublishComparisonTableResult,
) {
  return result.draft.title?.trim() || comparisonLabel(tableKey);
}

function sampleLabel(id: string, result: PublishSampleWebsiteResult) {
  return result.draft.name?.trim() || result.publishedItem?.name || id;
}

function packageResult(
  id: string,
  result: PublishServicePackageResult,
  meta: PublishedTargetMeta,
): CommercialPublishTargetResult {
  const publicSurfaces = [...commercialPublicSurfaces.service_package];

  return {
    targetType: "service_package",
    id,
    label: packageLabel(id, result),
    publicSurfaces,
    success: result.success,
    message: result.message,
    formError: result.formError,
    blockers: normalizeBlockers(result.blockers, publicSurfaces),
    retryable: result.retryable,
    ...getPublishedMeta(result.success, meta),
  };
}

function comparisonResult(
  tableKey: ComparisonTableKey,
  result: PublishComparisonTableResult,
  meta: PublishedTargetMeta,
): CommercialPublishTargetResult {
  const publicSurfaces = [
    ...commercialPublicSurfaces.comparison_table[tableKey],
  ];

  return {
    targetType: "comparison_table",
    id: tableKey,
    label: comparisonResultLabel(tableKey, result),
    publicSurfaces,
    success: result.success,
    message: result.message,
    formError: result.formError,
    blockers: normalizeBlockers(result.blockers, publicSurfaces),
    retryable: result.retryable,
    ...getPublishedMeta(result.success, meta),
  };
}

function sampleResult(
  id: string,
  result: PublishSampleWebsiteResult,
  meta: PublishedTargetMeta,
): CommercialPublishTargetResult {
  const publicSurfaces = [...commercialPublicSurfaces.sample_website];

  return {
    targetType: "sample_website",
    id,
    label: sampleLabel(id, result),
    publicSurfaces,
    success: result.success,
    message: result.message,
    formError: result.formError,
    blockers: normalizeBlockers(result.blockers, publicSurfaces),
    retryable: result.retryable,
    ...getPublishedMeta(result.success, meta),
  };
}

function failedTarget(input: {
  targetType: CommercialPublishTargetResult["targetType"];
  id: string;
  label: string;
  publicSurfaces: string[];
  formError: string;
}) {
  return {
    targetType: input.targetType,
    id: input.id,
    label: input.label,
    publicSurfaces: input.publicSurfaces,
    success: false,
    formError: input.formError,
    retryable: true,
  } satisfies CommercialPublishTargetResult;
}

function summarizeTargets(
  targets: CommercialPublishTargetResult[],
): Pick<PublishCommercialContentResult, "success" | "partial" | "message"> {
  const successfulCount = targets.filter((target) => target.success).length;
  const failedCount = targets.length - successfulCount;
  const success = targets.length > 0 && failedCount === 0;
  const partial = successfulCount > 0 && failedCount > 0;

  if (success) {
    return {
      success: true,
      partial: false,
      message: "Da publish cac noi dung thuong mai da chon.",
    };
  }

  if (partial) {
    return {
      success: false,
      partial: true,
      message:
        "Mot so noi dung da publish, mot so noi dung can xu ly tiep truoc khi thu lai.",
    };
  }

  return {
    success: false,
    partial: false,
    message: "Chua publish duoc noi dung thuong mai nao. Kiem tra cac muc ben duoi.",
  };
}

export async function publishCommercialContent(
  input: PublishCommercialContentInput,
  options: CommercialPublishServiceOptions,
): Promise<PublishCommercialContentResult> {
  const parsed = publishCommercialContentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      partial: false,
      message: "Chua the publish noi dung thuong mai.",
      formError:
        parsed.error.issues[0]?.message ??
        "Chon it nhat mot noi dung thuong mai de publish.",
      targets: [],
    };
  }

  const publishPackage = options.publishServicePackageFn ?? publishServicePackage;
  const publishComparison = options.publishComparisonTableFn ?? publishComparisonTable;
  const publishSample = options.publishSampleWebsiteFn ?? publishSampleWebsite;
  const publishedAt = options.now ?? new Date();
  const publishedMeta = {
    publishedAt,
    publishedByLabel: options.actorUserId,
  };
  const serviceOptions = {
    actorUserId: options.actorUserId,
    now: publishedAt,
  };
  const targets: CommercialPublishTargetResult[] = [];

  for (const id of parsed.data.packageIds) {
    try {
      targets.push(
        packageResult(
          id,
          await publishPackage({ id }, serviceOptions),
          publishedMeta,
        ),
      );
    } catch {
      targets.push(
        failedTarget({
          targetType: "service_package",
          id,
          label: id,
          publicSurfaces: [...commercialPublicSurfaces.service_package],
          formError: "Chua publish duoc goi dich vu. Thu lai.",
        }),
      );
    }
  }

  for (const tableKey of parsed.data.comparisonTableKeys) {
    try {
      targets.push(
        comparisonResult(
          tableKey,
          await publishComparison({ tableKey }, serviceOptions),
          publishedMeta,
        ),
      );
    } catch {
      targets.push(
        failedTarget({
          targetType: "comparison_table",
          id: tableKey,
          label: comparisonLabel(tableKey),
          publicSurfaces: [
            ...commercialPublicSurfaces.comparison_table[tableKey],
          ],
          formError: "Chua publish duoc bang so sanh. Thu lai.",
        }),
      );
    }
  }

  for (const id of parsed.data.sampleIds) {
    try {
      targets.push(
        sampleResult(
          id,
          await publishSample({ id }, serviceOptions),
          publishedMeta,
        ),
      );
    } catch {
      targets.push(
        failedTarget({
          targetType: "sample_website",
          id,
          label: id,
          publicSurfaces: [...commercialPublicSurfaces.sample_website],
          formError: "Chua publish duoc website mau. Thu lai.",
        }),
      );
    }
  }

  return {
    ...summarizeTargets(targets),
    targets,
  };
}
