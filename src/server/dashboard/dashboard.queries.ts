import { count, inArray } from "drizzle-orm";

import { db } from "@db/client";
import { leads } from "@db/schema/leads";
import { canAccessAdminRoute } from "@server/auth/permissions";
import type { AdminRole } from "@server/auth/roles";
import { FOLLOW_UP_LEAD_STATUSES } from "@server/leads/queries";
import type {
  DashboardMetric,
  DashboardOverview,
  DashboardQuickAction,
  DashboardRecentItem,
  DashboardRecentPanel,
} from "./dashboard.types";

type RoleScoped<T> = T & { roles: readonly AdminRole[] };
type DashboardLeadCountClient = Pick<typeof db, "select">;

export interface DashboardLeadMetricCounts {
  newLeads: number;
  followUpLeads: number;
}

interface DashboardOverviewOptions {
  leadMetricCounts?: DashboardLeadMetricCounts;
}

const ALL_ROLES = ["admin", "editor", "sales"] as const satisfies readonly AdminRole[];
const CONTENT_ROLES = ["admin", "editor"] as const satisfies readonly AdminRole[];
const LEAD_ROLES = ["admin", "sales"] as const satisfies readonly AdminRole[];
const DASHBOARD_LINK_ORIGIN = "http://psb.local";

const metricDefinitions = [
  {
    id: "newLeads",
    group: "lead",
    label: "Lead mới",
    value: 0,
    href: "/admin/leads?status=new",
    description: "Lead vừa được gửi và chưa có người xử lý.",
    emptyText: "Không có lead mới cần xử lý.",
    statusLabel: "0 lead mới",
    roles: LEAD_ROLES,
  },
  {
    id: "followUpLeads",
    group: "lead",
    label: "Lead cần follow-up",
    value: 0,
    href: "/admin/leads?queue=follow-up",
    description: "Lead đang chờ liên hệ hoặc cần chăm sóc tiếp.",
    emptyText: "Không có lead cần follow-up.",
    statusLabel: "Hàng chờ trống",
    roles: LEAD_ROLES,
  },
  {
    id: "latestKnowledgeArticles",
    group: "content",
    label: "Bài viết mới nhất",
    value: 0,
    href: "/admin/knowledge",
    description: "Bài kiến thức gần đây trong admin.",
    emptyText: "Chưa có bài viết gần đây.",
    statusLabel: "Chưa có bài viết",
    roles: CONTENT_ROLES,
  },
  {
    id: "publicSampleWebsites",
    group: "content",
    label: "Website mẫu công khai",
    value: 0,
    href: "/admin/samples?visibility=public",
    description: "Số website mẫu đang công khai.",
    emptyText: "Chưa có website mẫu công khai.",
    statusLabel: "0 mẫu công khai",
    roles: CONTENT_ROLES,
  },
  {
    id: "recentlyEditedContent",
    group: "content",
    label: "Nội dung vừa sửa",
    value: 0,
    href: "/admin/revisions?sort=recent",
    description: "Nội dung có thay đổi gần đây trong admin.",
    emptyText: "Chưa có nội dung vừa sửa.",
    statusLabel: "Chưa có thay đổi",
    roles: CONTENT_ROLES,
  },
] as const satisfies readonly RoleScoped<DashboardMetric>[];

const quickActionDefinitions = [
  {
    id: "viewNewLeads",
    group: "lead",
    label: "Xem lead mới",
    href: "/admin/leads?status=new",
    description: "Mở danh sách Lead tư vấn đã lọc trạng thái mới.",
    roles: LEAD_ROLES,
  },
  {
    id: "viewFollowUpLeads",
    group: "lead",
    label: "Xem lead cần follow-up",
    href: "/admin/leads?queue=follow-up",
    description: "Mở hàng chờ lead cần chăm sóc tiếp.",
    roles: LEAD_ROLES,
  },
  {
    id: "addKnowledgeArticle",
    group: "content",
    label: "Thêm bài kiến thức",
    href: "/admin/knowledge/new",
    description: "Đi tới bề mặt Kiến thức với ý định tạo bài mới.",
    roles: CONTENT_ROLES,
  },
  {
    id: "addSampleWebsite",
    group: "content",
    label: "Thêm website mẫu",
    href: "/admin/samples?action=create",
    description: "Đi tới bề mặt Website mẫu với ý định tạo mẫu mới.",
    roles: CONTENT_ROLES,
  },
  {
    id: "editPricing",
    group: "content",
    label: "Sửa bảng giá",
    href: "/admin/pricing?action=edit",
    description: "Mở bề mặt Gói dịch vụ & bảng giá.",
    roles: CONTENT_ROLES,
  },
] as const satisfies readonly RoleScoped<DashboardQuickAction>[];

const recentPanelDefinitions = [
  {
    id: "latestKnowledgeArticles",
    group: "content",
    title: "Bài viết mới nhất",
    href: "/admin/knowledge",
    emptyText: "Chưa có bài viết gần đây.",
    items: [] as DashboardRecentItem[],
    roles: CONTENT_ROLES,
  },
  {
    id: "recentlyEditedContent",
    group: "content",
    title: "Nội dung vừa sửa",
    href: "/admin/revisions?sort=recent",
    emptyText: "Chưa có nội dung vừa sửa.",
    items: [] as DashboardRecentItem[],
    roles: CONTENT_ROLES,
  },
] as const satisfies readonly RoleScoped<DashboardRecentPanel>[];

function includesRole(roles: readonly AdminRole[], role: AdminRole) {
  return roles.includes(role);
}

function getDashboardUrl(href: string) {
  try {
    const url = new URL(href, DASHBOARD_LINK_ORIGIN);

    if (url.origin !== DASHBOARD_LINK_ORIGIN) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

function isAllowedHref(role: AdminRole, href: string | undefined) {
  if (!href) {
    return true;
  }

  const url = getDashboardUrl(href);

  return Boolean(url && canAccessAdminRoute(role, url.pathname));
}

function stripRoles<T>({ roles: _roles, ...item }: RoleScoped<T>): T {
  return item as T;
}

function visibleForRole<T extends { href?: string }>(
  role: AdminRole,
  items: readonly RoleScoped<T>[],
) {
  return items
    .filter((item) => includesRole(item.roles, role) && isAllowedHref(role, item.href))
    .map(stripRoles<T>);
}

function getCountValue(value: number | string | bigint | undefined) {
  const countValue = Number(value ?? 0);

  return Number.isFinite(countValue) ? countValue : 0;
}

function getLeadMetricCountsFromRows(
  rows: Array<{ status: string; value: number | string | bigint }>,
): DashboardLeadMetricCounts {
  return rows.reduce<DashboardLeadMetricCounts>(
    (counts, row) => {
      const value = getCountValue(row.value);

      if (row.status === "new") {
        counts.newLeads += value;
      }

      if ((FOLLOW_UP_LEAD_STATUSES as readonly string[]).includes(row.status)) {
        counts.followUpLeads += value;
      }

      return counts;
    },
    { newLeads: 0, followUpLeads: 0 },
  );
}

function getLeadMetricStatusLabel(metric: DashboardMetric, value: number) {
  switch (metric.id) {
    case "newLeads":
      return `${value} lead mới`;
    case "followUpLeads":
      return value > 0 ? `${value} lead cần follow-up` : "Hàng chờ trống";
    default:
      return metric.statusLabel;
  }
}

function withLeadMetricCounts(
  metric: DashboardMetric,
  leadMetricCounts: DashboardLeadMetricCounts | undefined,
) {
  if (!leadMetricCounts) {
    return metric;
  }

  if (metric.id !== "newLeads" && metric.id !== "followUpLeads") {
    return metric;
  }

  const value = leadMetricCounts[metric.id];

  return {
    ...metric,
    value,
    statusLabel: getLeadMetricStatusLabel(metric, value),
  };
}

function visibleMetricsForRole(
  role: AdminRole,
  leadMetricCounts: DashboardLeadMetricCounts | undefined,
) {
  return visibleForRole(role, metricDefinitions).map((metric) =>
    withLeadMetricCounts(metric, leadMetricCounts),
  );
}

function visibleRecentPanelsForRole(role: AdminRole) {
  return recentPanelDefinitions
    .filter((panel) => includesRole(panel.roles, role) && isAllowedHref(role, panel.href))
    .map(({ roles: _roles, items, ...panel }) => ({
      ...panel,
      items: items
        .filter((item) => isAllowedHref(role, item.href))
        .map((item) => ({ ...item })),
    }));
}

export function canRenderDashboardHref(role: AdminRole, href: string | undefined) {
  return isAllowedHref(role, href);
}

export async function getDashboardLeadMetricCounts({
  dbClient = db,
}: { dbClient?: DashboardLeadCountClient } = {}): Promise<DashboardLeadMetricCounts> {
  const rows = (await dbClient
    .select({ status: leads.status, value: count() })
    .from(leads)
    .where(inArray(leads.status, [...FOLLOW_UP_LEAD_STATUSES]))
    .groupBy(leads.status)) as Array<{ status: string; value: number | string | bigint }>;

  return getLeadMetricCountsFromRows(rows);
}

export async function getDashboardOverview(
  role: AdminRole,
  options: DashboardOverviewOptions = {},
): Promise<DashboardOverview> {
  return {
    role,
    metrics: visibleMetricsForRole(role, options.leadMetricCounts),
    quickActions: visibleForRole(role, quickActionDefinitions),
    recentPanels: visibleRecentPanelsForRole(role),
  };
}

export function getDashboardAllowedRoles() {
  return ALL_ROLES;
}
