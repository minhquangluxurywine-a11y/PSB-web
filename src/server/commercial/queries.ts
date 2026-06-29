import {
  getComparisonTableAdminModels,
  getServicePackageList,
} from "@server/pricing/queries";
import type {
  ComparisonTableAdminModel,
  ComparisonTableKey,
  ServicePackageListItem,
} from "@server/pricing/pricing.types";
import { getSampleWebsiteAdminList } from "@server/samples/queries";
import type { SampleWebsiteListItem } from "@server/samples/samples.types";
import type {
  CommercialPublishOverview,
  CommercialPublishOverviewTarget,
} from "./commercial.types";

interface CommercialPublishOverviewOptions {
  servicePackageListFn?: typeof getServicePackageList;
  comparisonTableAdminModelsFn?: typeof getComparisonTableAdminModels;
  sampleWebsiteAdminListFn?: typeof getSampleWebsiteAdminList;
}

type ComparisonAdminModelWithMeta = ComparisonTableAdminModel & {
  updatedAt?: Date | null;
  updatedByUserId?: string | null;
  updatedByEmail?: string | null;
  updatedByName?: string | null;
  publishedAt?: Date | null;
  publishedByUserId?: string | null;
  publishedByEmail?: string | null;
  publishedByName?: string | null;
};

export const commercialPublicSurfaces = {
  service_package: ["/", "/giai-phap", "/website-mau"],
  sample_website: ["/", "/giai-phap", "/website-mau"],
  comparison_table: {
    full: ["/giai-phap"],
    quick: ["/website-mau"],
  },
} as const;

function userLabel(input: {
  name?: string | null;
  email?: string | null;
  userId?: string | null;
}) {
  return input.name || input.email || input.userId || null;
}

function hasDraftChanges(input: {
  updatedAt?: Date | null;
  publishedAt?: Date | null;
}) {
  if (!input.publishedAt) {
    return true;
  }

  return Boolean(input.updatedAt && input.updatedAt > input.publishedAt);
}

function toPackageTarget(item: ServicePackageListItem): CommercialPublishOverviewTarget {
  return {
    targetType: "service_package",
    id: item.id,
    label: item.name || item.id,
    lifecycleLabel: item.lifecycleLabel,
    lifecycleVariant: item.lifecycleVariant,
    statusLabel: item.statusLabel,
    statusVariant: item.statusVariant,
    updatedAt: item.updatedAt,
    updatedAtLabel: item.updatedAtLabel,
    updatedByLabel: userLabel({
      name: item.updatedByName,
      email: item.updatedByEmail,
      userId: item.updatedByUserId,
    }),
    publishedAt: item.publishedAt,
    publishedAtLabel: item.publishedAtLabel,
    publishedByLabel: userLabel({
      name: item.publishedByName,
      email: item.publishedByEmail,
      userId: item.publishedByUserId,
    }),
    publicSurfaces: [...commercialPublicSurfaces.service_package],
    adminHref: `/admin/pricing#service-package-${item.id}-name`,
  };
}

function toComparisonTarget(
  item: ComparisonAdminModelWithMeta,
): CommercialPublishOverviewTarget {
  return {
    targetType: "comparison_table",
    id: item.tableKey,
    label: item.label,
    lifecycleLabel: item.lifecycleLabel,
    lifecycleVariant: item.lifecycleVariant,
    updatedAt: item.updatedAt ?? null,
    updatedAtLabel: item.updatedAtLabel,
    updatedByLabel: userLabel({
      name: item.updatedByName,
      email: item.updatedByEmail,
      userId: item.updatedByUserId,
    }),
    publishedAt: item.publishedAt ?? null,
    publishedAtLabel: item.publishedAtLabel,
    publishedByLabel: userLabel({
      name: item.publishedByName,
      email: item.publishedByEmail,
      userId: item.publishedByUserId,
    }),
    publicSurfaces: [
      ...commercialPublicSurfaces.comparison_table[
        item.tableKey as ComparisonTableKey
      ],
    ],
    adminHref: `/admin/pricing#comparison-${item.tableKey}-packages`,
  };
}

function toSampleTarget(item: SampleWebsiteListItem): CommercialPublishOverviewTarget {
  return {
    targetType: "sample_website",
    id: item.id,
    label: item.name || item.id,
    lifecycleLabel: item.lifecycleLabel,
    lifecycleVariant: item.lifecycleVariant,
    statusLabel: item.statusLabel,
    statusVariant: item.statusVariant,
    updatedAt: item.updatedAt,
    updatedAtLabel: item.updatedAtLabel,
    updatedByLabel: userLabel({
      name: item.updatedByName,
      email: item.updatedByEmail,
      userId: item.updatedByUserId,
    }),
    publishedAt: item.publishedAt,
    publishedAtLabel: item.publishedAtLabel,
    publishedByLabel: userLabel({
      name: item.publishedByName,
      email: item.publishedByEmail,
      userId: item.publishedByUserId,
    }),
    publicSurfaces: [...commercialPublicSurfaces.sample_website],
    adminHref: `/admin/samples#sample-${item.id}-publish-title`,
  };
}

function sortChangedTargets(
  left: CommercialPublishOverviewTarget,
  right: CommercialPublishOverviewTarget,
) {
  const leftUpdated = left.updatedAt?.getTime() ?? 0;
  const rightUpdated = right.updatedAt?.getTime() ?? 0;

  return rightUpdated - leftUpdated || left.label.localeCompare(right.label, "vi");
}

export async function getCommercialPublishOverview({
  servicePackageListFn = getServicePackageList,
  comparisonTableAdminModelsFn = getComparisonTableAdminModels,
  sampleWebsiteAdminListFn = getSampleWebsiteAdminList,
}: CommercialPublishOverviewOptions = {}): Promise<CommercialPublishOverview> {
  const [packages, comparisonTables, samples] = await Promise.all([
    servicePackageListFn({ visibility: "all" }),
    comparisonTableAdminModelsFn(),
    sampleWebsiteAdminListFn({ visibility: "all", limit: 5000 }),
  ]);

  const packageTargets = packages
    .filter((item) =>
      hasDraftChanges({
        updatedAt: item.updatedAt,
        publishedAt: item.publishedAt,
      }),
    )
    .map(toPackageTarget)
    .sort(sortChangedTargets);
  const comparisonTargets = (comparisonTables as ComparisonAdminModelWithMeta[])
    .filter((item) =>
      hasDraftChanges({
        updatedAt: item.updatedAt,
        publishedAt: item.publishedAt,
      }),
    )
    .map(toComparisonTarget)
    .sort(sortChangedTargets);
  const sampleTargets = samples
    .filter((item) =>
      hasDraftChanges({
        updatedAt: item.updatedAt,
        publishedAt: item.publishedAt,
      }),
    )
    .map(toSampleTarget)
    .sort(sortChangedTargets);
  const targets = [
    ...packageTargets,
    ...comparisonTargets,
    ...sampleTargets,
  ];

  return {
    targets,
    groups: {
      packages: packageTargets,
      comparisonTables: comparisonTargets,
      samples: sampleTargets,
    },
    counts: {
      packages: packageTargets.length,
      comparisonTables: comparisonTargets.length,
      samples: sampleTargets.length,
      total: targets.length,
    },
  };
}
