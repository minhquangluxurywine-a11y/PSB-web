import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import type { AdminRole } from "../../src/server/auth/roles";
import {
  canRenderDashboardHref,
  getDashboardLeadMetricCounts,
  getDashboardOverview,
} from "../../src/server/dashboard/dashboard.queries";
import {
  closeTestDb,
  ensureRoleTestAccount,
  hasRoleTestCredentials,
  TEST_ADMIN_EMAIL,
  TEST_ADMIN_PASSWORD,
  TEST_EDITOR_EMAIL,
  TEST_EDITOR_PASSWORD,
  TEST_SALES_EMAIL,
  TEST_SALES_PASSWORD,
} from "../support/admin-account";

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

const roleShellEnvConfigured = Boolean(
  process.env.DATABASE_URL &&
    process.env.BETTER_AUTH_SECRET &&
    process.env.BETTER_AUTH_URL &&
    hasRoleTestCredentials(),
);

let roleShellReady = false;
let roleShellSetupError: unknown;

function skipWhenRoleShellUnavailable() {
  test.skip(!roleShellReady, "Database-backed dashboard E2E environment is required");
}

function getPathname(href: string) {
  return new URL(href, "http://psb.local").pathname;
}

function toHrefMap<T extends { id: string; href?: string }>(items: T[]) {
  return Object.fromEntries(items.map((item) => [item.id, item.href]));
}

function createDashboardCountMock(rows: unknown[]) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          groupBy: () => Promise.resolve(rows),
        }),
      }),
    }),
  };
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/admin\/?(?:[?#]|$)/);
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

test.describe("admin dashboard read model", () => {
  test("shapes dashboard metrics and quick actions by role", async () => {
    const adminOverview = await getDashboardOverview("admin");
    expect(adminOverview.metrics.map((metric) => metric.id)).toEqual([
      "newLeads",
      "followUpLeads",
      "latestKnowledgeArticles",
      "publicSampleWebsites",
      "recentlyEditedContent",
    ]);
    expect(adminOverview.quickActions.map((action) => action.id)).toEqual([
      "viewNewLeads",
      "viewFollowUpLeads",
      "addKnowledgeArticle",
      "addSampleWebsite",
      "editPricing",
    ]);
    expect(adminOverview.recentPanels.map((panel) => panel.id)).toEqual([
      "latestKnowledgeArticles",
      "recentlyEditedContent",
    ]);

    const editorOverview = await getDashboardOverview("editor");
    expect(editorOverview.metrics.map((metric) => metric.id)).toEqual([
      "latestKnowledgeArticles",
      "publicSampleWebsites",
      "recentlyEditedContent",
    ]);
    expect(editorOverview.quickActions.map((action) => action.id)).toEqual([
      "addKnowledgeArticle",
      "addSampleWebsite",
      "editPricing",
    ]);
    expect(editorOverview.metrics.some((metric) => metric.group === "lead")).toBe(false);
    expect(editorOverview.quickActions.some((action) => action.group === "lead")).toBe(false);
    expect(editorOverview.recentPanels.map((panel) => panel.id)).toEqual([
      "latestKnowledgeArticles",
      "recentlyEditedContent",
    ]);

    const salesOverview = await getDashboardOverview("sales");
    expect(salesOverview.metrics.map((metric) => metric.id)).toEqual([
      "newLeads",
      "followUpLeads",
    ]);
    expect(salesOverview.quickActions.map((action) => action.id)).toEqual([
      "viewNewLeads",
      "viewFollowUpLeads",
    ]);
    expect(salesOverview.metrics.some((metric) => metric.group === "content")).toBe(false);
    expect(salesOverview.quickActions.some((action) => action.group === "content")).toBe(false);
    expect(salesOverview.recentPanels).toEqual([]);
  });

  test("keeps every rendered dashboard link inside role-allowed admin routes", async () => {
    for (const role of ["admin", "editor", "sales"] as AdminRole[]) {
      const overview = await getDashboardOverview(role);
      const hrefs = [
        ...overview.metrics.flatMap((metric) => metric.href ?? []),
        ...overview.quickActions.map((action) => action.href),
        ...overview.recentPanels.flatMap((panel) => panel.href ?? []),
        ...overview.recentPanels.flatMap((panel) =>
          panel.items.map((item) => item.href),
        ),
      ];

      expect(hrefs.length).toBeGreaterThan(0);

      for (const href of hrefs) {
        expect(canRenderDashboardHref(role, href)).toBe(true);
        expect(canAccessAdminRoute(role, getPathname(href))).toBe(true);
      }
    }
  });

  test("keeps exact dashboard destination contracts", async () => {
    const adminOverview = await getDashboardOverview("admin");
    const salesOverview = await getDashboardOverview("sales");

    expect(toHrefMap(adminOverview.metrics)).toMatchObject({
      newLeads: "/admin/leads?status=new",
      followUpLeads: "/admin/leads?queue=follow-up",
      latestKnowledgeArticles: "/admin/knowledge",
      publicSampleWebsites: "/admin/samples?visibility=public",
      recentlyEditedContent: "/admin/revisions?sort=recent",
    });
    expect(toHrefMap(adminOverview.quickActions)).toMatchObject({
      viewNewLeads: "/admin/leads?status=new",
      viewFollowUpLeads: "/admin/leads?queue=follow-up",
      addKnowledgeArticle: "/admin/knowledge/new",
      addSampleWebsite: "/admin/samples?action=create",
      editPricing: "/admin/pricing?action=edit",
    });
    expect(toHrefMap(adminOverview.recentPanels)).toMatchObject({
      latestKnowledgeArticles: "/admin/knowledge",
      recentlyEditedContent: "/admin/revisions?sort=recent",
    });
    expect(toHrefMap(salesOverview.metrics)).toEqual({
      newLeads: "/admin/leads?status=new",
      followUpLeads: "/admin/leads?queue=follow-up",
    });
    expect(toHrefMap(salesOverview.quickActions)).toEqual({
      viewNewLeads: "/admin/leads?status=new",
      viewFollowUpLeads: "/admin/leads?queue=follow-up",
    });
    expect(
      salesOverview.quickActions.some((action) => action.group === "content"),
    ).toBe(false);
    expect(salesOverview.recentPanels).toEqual([]);
  });

  test("rejects unsafe dashboard hrefs before rendering", async () => {
    expect(canRenderDashboardHref("admin", "/admin/leads?status=new")).toBe(true);
    expect(canRenderDashboardHref("editor", "/admin/leads?status=new")).toBe(false);
    expect(canRenderDashboardHref("admin", "https://example.com/admin/leads")).toBe(false);
    expect(canRenderDashboardHref("admin", "http://[")).toBe(false);
  });

  test("uses explicit zero and empty states instead of fake dashboard data", async () => {
    const overview = await getDashboardOverview("admin");

    expect(overview.metrics.every((metric) => metric.value === 0)).toBe(true);
    expect(overview.metrics.every((metric) => metric.emptyText.length > 0)).toBe(true);
    expect(overview.recentPanels.every((panel) => panel.items.length === 0)).toBe(true);
    expect(overview.recentPanels.every((panel) => panel.emptyText.length > 0)).toBe(true);
  });

  test("applies live lead counts for Admin and Sales without exposing lead metrics to Editor", async () => {
    const leadMetricCounts = { newLeads: 2, followUpLeads: 5 };
    const adminOverview = await getDashboardOverview("admin", { leadMetricCounts });
    const salesOverview = await getDashboardOverview("sales", { leadMetricCounts });
    const editorOverview = await getDashboardOverview("editor", { leadMetricCounts });

    expect(Object.fromEntries(adminOverview.metrics.map((metric) => [
      metric.id,
      metric.value,
    ]))).toMatchObject({
      newLeads: 2,
      followUpLeads: 5,
    });
    expect(Object.fromEntries(salesOverview.metrics.map((metric) => [
      metric.id,
      metric.value,
    ]))).toEqual({
      newLeads: 2,
      followUpLeads: 5,
    });
    expect(editorOverview.metrics.some((metric) => metric.group === "lead")).toBe(false);
  });

  test("loads dashboard lead metric counts from lead statuses", async () => {
    const counts = await getDashboardLeadMetricCounts({
      dbClient: createDashboardCountMock([
        { status: "new", value: 2 },
        { status: "contacted", value: 2 },
        { status: "consulting", value: 1 },
      ]) as never,
    });

    expect(counts).toEqual({ newLeads: 2, followUpLeads: 5 });
  });

  test("returns isolated recent panel item arrays", async () => {
    const firstOverview = await getDashboardOverview("admin");
    const secondOverview = await getDashboardOverview("admin");

    firstOverview.recentPanels[0]?.items.push({
      id: "unsafe",
      title: "Unsafe",
      href: "https://example.com/admin/leads",
      meta: "mutated in test",
      statusLabel: "unsafe",
    });

    expect(secondOverview.recentPanels[0]?.items).toEqual([]);
  });
});

test.describe("admin dashboard UX foundation", () => {
  test("uses shared admin panel, action and empty-state primitives", () => {
    const metricCard = readProjectFile(
      "src/components/admin/dashboard/DashboardMetricCard.astro",
    );
    const quickActions = readProjectFile(
      "src/components/admin/dashboard/DashboardQuickActions.astro",
    );
    const recentActivity = readProjectFile(
      "src/components/admin/dashboard/RecentActivity.astro",
    );

    expect(metricCard).toContain("AdminPanel");
    expect(metricCard).toContain("admin-status-label");
    expect(quickActions).toContain("admin-action-card");
    expect(quickActions).toContain("AdminEmptyState");
    expect(recentActivity).toContain("AdminPanel");
    expect(recentActivity).toContain("AdminEmptyState");
  });
});

test.describe("admin dashboard by role", () => {
  test.beforeAll(async () => {
    if (roleShellEnvConfigured) {
      try {
        await ensureRoleTestAccount("admin");
        await ensureRoleTestAccount("editor");
        await ensureRoleTestAccount("sales");
        roleShellReady = true;
      } catch (error) {
        roleShellSetupError = error;
      } finally {
        await closeTestDb();
      }
    }
  });

  test("requires DB-backed dashboard E2E environment in CI", async () => {
    if (!process.env.CI) {
      test.skip(true, "Only enforced in CI");
    }

    expect(roleShellEnvConfigured).toBe(true);
    expect(roleShellSetupError).toBeUndefined();
    expect(roleShellReady).toBe(true);
  });

  test("Admin sees lead and content dashboard groups", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);

    const dashboard = page.getByRole("region", { name: "Dashboard vận hành" });
    await expect(dashboard).toBeVisible();
    await expect(dashboard).toContainText("Lead mới");
    await expect(dashboard).toContainText("Lead cần follow-up");
    await expect(dashboard).toContainText("Bài viết mới nhất");
    await expect(dashboard).toContainText("Website mẫu công khai");
    await expect(dashboard).toContainText("Nội dung vừa sửa");
    await expect(dashboard).toContainText("Không có lead mới cần xử lý.");
    await expect(dashboard).toContainText("Không có lead cần follow-up.");
    await expect(dashboard).toContainText("Chưa có bài viết gần đây.");
    await expect(dashboard).toContainText("Chưa có website mẫu công khai.");
    await expect(dashboard).toContainText("Chưa có nội dung vừa sửa.");
    await expect(dashboard.getByRole("link", { name: /^Lead mới: 0\./ })).toHaveAttribute(
      "href",
      "/admin/leads?status=new",
    );
    await expect(
      dashboard.getByRole("link", { name: /^Lead cần follow-up: 0\./ }),
    ).toHaveAttribute("href", "/admin/leads?queue=follow-up");
    await expect(
      dashboard.getByRole("link", { name: /^Website mẫu công khai: 0\./ }),
    ).toHaveAttribute("href", "/admin/samples?visibility=public");
    await expect(
      dashboard.getByRole("link", { name: /^Nội dung vừa sửa: 0\./ }),
    ).toHaveAttribute("href", "/admin/revisions?sort=recent");
    await expect(dashboard.getByRole("link", { name: "Xem lead mới" })).toHaveAttribute(
      "href",
      "/admin/leads?status=new",
    );
    await expect(
      dashboard.getByRole("link", { name: "Xem lead cần follow-up" }),
    ).toHaveAttribute("href", "/admin/leads?queue=follow-up");
    await expect(dashboard.getByRole("link", { name: "Thêm bài kiến thức" }))
      .toHaveAttribute("href", "/admin/knowledge/new");
    await expect(dashboard.getByRole("link", { name: "Thêm website mẫu" }))
      .toHaveAttribute("href", "/admin/samples?action=create");
    await expect(dashboard.getByRole("link", { name: "Sửa bảng giá" }))
      .toHaveAttribute("href", "/admin/pricing?action=edit");
  });

  test("Editor sees content dashboard groups and no lead group", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_EDITOR_EMAIL, TEST_EDITOR_PASSWORD);

    const dashboard = page.getByRole("region", { name: "Dashboard vận hành" });
    await expect(dashboard).toContainText("Bài viết mới nhất");
    await expect(dashboard).toContainText("Website mẫu công khai");
    await expect(dashboard).toContainText("Nội dung vừa sửa");
    await expect(dashboard).toContainText("Chưa có bài viết gần đây.");
    await expect(dashboard.getByRole("link", { name: "Thêm bài kiến thức" }))
      .toBeVisible();
    await expect(dashboard.getByRole("link", { name: "Thêm website mẫu" }))
      .toBeVisible();
    await expect(dashboard.getByRole("link", { name: "Sửa bảng giá" }))
      .toBeVisible();
    await expect(dashboard.getByText("Lead mới", { exact: true })).toHaveCount(0);
    await expect(dashboard.getByText("Lead cần follow-up", { exact: true })).toHaveCount(0);
    await expect(dashboard.getByRole("link", { name: "Xem lead mới" })).toHaveCount(0);
  });

  test("Sales sees lead dashboard groups and no content publishing group", async ({ page }) => {
    skipWhenRoleShellUnavailable();

    await signIn(page, TEST_SALES_EMAIL, TEST_SALES_PASSWORD);

    const dashboard = page.getByRole("region", { name: "Dashboard vận hành" });
    await expect(dashboard).toContainText("Lead mới");
    await expect(dashboard).toContainText("Lead cần follow-up");
    await expect(dashboard).toContainText("Không có lead mới cần xử lý.");
    await expect(dashboard.getByRole("link", { name: "Xem lead mới" })).toBeVisible();
    await expect(dashboard.getByRole("link", { name: "Xem lead cần follow-up" }))
      .toBeVisible();
    await expect(dashboard.getByText("Bài viết mới nhất", { exact: true })).toHaveCount(0);
    await expect(dashboard.getByText("Website mẫu công khai", { exact: true })).toHaveCount(0);
    await expect(dashboard.getByText("Nội dung vừa sửa", { exact: true })).toHaveCount(0);
    await expect(dashboard.getByRole("link", { name: "Thêm bài kiến thức" }))
      .toHaveCount(0);
    await expect(dashboard.getByRole("link", { name: "Thêm website mẫu" }))
      .toHaveCount(0);
    await expect(dashboard.getByRole("link", { name: "Sửa bảng giá" })).toHaveCount(0);
  });
});
