import type { AdminRole } from "@server/auth/roles";

export type DashboardGroup = "lead" | "content";

export type DashboardMetricId =
  | "newLeads"
  | "followUpLeads"
  | "latestKnowledgeArticles"
  | "publicSampleWebsites"
  | "recentlyEditedContent";

export type DashboardQuickActionId =
  | "viewNewLeads"
  | "viewFollowUpLeads"
  | "addKnowledgeArticle"
  | "addSampleWebsite"
  | "editPricing";

export type DashboardRecentPanelId =
  | "latestKnowledgeArticles"
  | "recentlyEditedContent";

export interface DashboardMetric {
  id: DashboardMetricId;
  group: DashboardGroup;
  label: string;
  value: number;
  href?: string;
  description: string;
  emptyText: string;
  statusLabel: string;
}

export interface DashboardQuickAction {
  id: DashboardQuickActionId;
  group: DashboardGroup;
  label: string;
  href: string;
  description: string;
}

export interface DashboardRecentItem {
  id: string;
  title: string;
  href: string;
  meta: string;
  statusLabel: string;
}

export interface DashboardRecentPanel {
  id: DashboardRecentPanelId;
  group: DashboardGroup;
  title: string;
  href?: string;
  emptyText: string;
  items: DashboardRecentItem[];
}

export interface DashboardOverview {
  role: AdminRole;
  metrics: DashboardMetric[];
  quickActions: DashboardQuickAction[];
  recentPanels: DashboardRecentPanel[];
}
