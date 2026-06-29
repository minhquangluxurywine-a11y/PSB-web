import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import {
  escapeLeadSearchPattern,
  FOLLOW_UP_LEAD_STATUSES,
  getLeadDateFilter,
  getLeadAdminDetailById,
  getLeadAdminListPage,
  getLeadQueueFilter,
  getLeadStatusPresentation,
  getLeadStatusFilter,
} from "../../src/server/leads/queries";
import {
  createLeadNoteSchema,
  freeResourceLeadSubmissionSchema,
  leadStatusUpdateSchema,
  updateLeadNoteSchema,
} from "../../src/server/leads/schemas";
import {
  createFreeResourceLead,
  createLeadNote,
  updateLeadNote,
  updateLeadStatus,
} from "../../src/server/leads/service";
import type {
  LeadDetailRow,
  LeadListRow,
} from "../../src/server/leads/leads.types";

function readProjectFile(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function readDrizzleMigrations() {
  return readdirSync(join(process.cwd(), "drizzle"))
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort()
    .map((fileName) => readProjectFile(`drizzle/${fileName}`))
    .join("\n");
}

function createPagedSelectMock(rowsByCall: unknown[][]) {
  const calls = [...rowsByCall];
  const nextRows = () => Promise.resolve(calls.shift() ?? []);
  type PagedSelectChain = {
    where: () => PagedSelectChain;
    orderBy: () => PagedSelectChain;
    limit: () => PagedSelectChain;
    offset: () => Promise<unknown[]>;
  };
  const chain: PagedSelectChain = {
    where: () => chain,
    orderBy: () => chain,
    limit: () => chain,
    offset: () => nextRows(),
  };

  return {
    select: () => ({
      from: () => chain,
    }),
  };
}

function createDetailSelectMock(rowsByCall: unknown[][]) {
  const calls = [...rowsByCall];
  const nextRows = () => Promise.resolve(calls.shift() ?? []);
  type DetailSelectChain = {
    from: () => DetailSelectChain;
    leftJoin: () => DetailSelectChain;
    where: () => DetailSelectChain;
    orderBy: () => Promise<unknown[]>;
    limit: () => Promise<unknown[]>;
  };
  const chain: DetailSelectChain = {
    from: () => chain,
    leftJoin: () => chain,
    where: () => chain,
    orderBy: () => nextRows(),
    limit: () => nextRows(),
  };

  return {
    select: () => chain,
  };
}

function createLeadStatusWriteMock({
  leadRows,
  updateRows = [{ id: "lead-a", status: "contacted" }],
  insertThrows = false,
}: {
  leadRows: unknown[][];
  updateRows?: unknown[];
  insertThrows?: boolean;
}) {
  const selectCalls = [...leadRows];
  const operations: string[] = [];
  let updateValues: Record<string, unknown> | undefined;
  let insertValues: Record<string, unknown> | undefined;
  let transactionCalls = 0;

  type LeadStatusMockClient = {
    transaction: (
      operation: (tx: LeadStatusMockClient) => Promise<unknown>,
    ) => Promise<unknown>;
    select: () => {
      from: () => {
        where: () => {
          limit: () => Promise<unknown[]>;
        };
      };
    };
    update: () => {
      set: (values: Record<string, unknown>) => {
        where: () => {
          returning: () => Promise<unknown[]>;
        };
      };
    };
    insert: () => {
      values: (values: Record<string, unknown>) => {
        returning: () => Promise<Array<{ id: unknown }>>;
      };
    };
  };

  const client: LeadStatusMockClient = {
    transaction: async (operation: (tx: typeof client) => Promise<unknown>) => {
      transactionCalls += 1;

      return operation(client);
    },
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(selectCalls.shift() ?? []),
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        operations.push("update");
        updateValues = values;

        return {
          where: () => ({
            returning: () => Promise.resolve(updateRows),
          }),
        };
      },
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        operations.push("insert");
        insertValues = values;

        if (insertThrows) {
          throw new Error("insert failed");
        }

        return {
          returning: () => Promise.resolve([{ id: values.id }]),
        };
      },
    }),
  };

  return {
    client,
    operations,
    getTransactionCalls: () => transactionCalls,
    getUpdateValues: () => updateValues,
    getInsertValues: () => insertValues,
  };
}

function createLeadNoteWriteMock({
  selectRows,
  insertRows,
  updateRows = [{ id: "note-1" }],
  insertThrows = false,
}: {
  selectRows: unknown[][];
  insertRows?: unknown[];
  updateRows?: unknown[];
  insertThrows?: boolean;
}) {
  const selectCalls = [...selectRows];
  const operations: string[] = [];
  let insertValues: Record<string, unknown> | undefined;
  let updateValues: Record<string, unknown> | undefined;
  let transactionCalls = 0;

  type LeadNoteMockClient = {
    transaction: (
      operation: (tx: LeadNoteMockClient) => Promise<unknown>,
    ) => Promise<unknown>;
    select: () => {
      from: () => {
        where: () => {
          limit: () => Promise<unknown[]>;
        };
      };
    };
    update: () => {
      set: (values: Record<string, unknown>) => {
        where: () => {
          returning: () => Promise<unknown[]>;
        };
      };
    };
    insert: () => {
      values: (values: Record<string, unknown>) => {
        returning: () => Promise<Array<{ id: unknown }>>;
      };
    };
  };

  const client: LeadNoteMockClient = {
    transaction: async (operation: (tx: typeof client) => Promise<unknown>) => {
      transactionCalls += 1;

      return operation(client);
    },
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(selectCalls.shift() ?? []),
        }),
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        operations.push("update");
        updateValues = values;

        return {
          where: () => ({
            returning: () => Promise.resolve(updateRows),
          }),
        };
      },
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        operations.push("insert");
        insertValues = values;

        if (insertThrows) {
          throw new Error("insert failed");
        }

        return {
          returning: () =>
            Promise.resolve((insertRows ?? [{ id: values.id }]) as Array<{ id: unknown }>),
        };
      },
    }),
  };

  return {
    client,
    operations,
    getTransactionCalls: () => transactionCalls,
    getInsertValues: () => insertValues,
    getUpdateValues: () => updateValues,
  };
}

function createFreeResourceLeadWriteMock({
  resourceRows,
  insertRows = [{ id: "lead-resource-1" }],
  insertThrows = false,
}: {
  resourceRows: unknown[][];
  insertRows?: unknown[];
  insertThrows?: boolean;
}) {
  const selectCalls = [...resourceRows];
  const inserted: Record<string, unknown>[] = [];

  return {
    inserted,
    client: {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve(selectCalls.shift() ?? []),
          }),
        }),
      }),
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          inserted.push(values);

          if (insertThrows) {
            throw new Error("insert failed");
          }

          return {
            onConflictDoNothing: () => ({
              returning: () => Promise.resolve(insertRows),
            }),
            returning: () => Promise.resolve(insertRows),
          };
        },
      }),
    } as never,
  };
}

function getLeadListRow(overrides: Partial<LeadListRow> = {}): LeadListRow {
  return {
    id: "lead-new",
    fullName: "Nguyen Van An",
    phone: "0901234567",
    email: "an@example.com",
    source: "contact",
    status: "new",
    field: "luat-su",
    budget: "20-30m",
    createdAt: new Date("2026-06-26T02:00:00.000Z"),
    updatedAt: new Date("2026-06-26T02:00:00.000Z"),
    ...overrides,
  };
}

function getLeadDetailRow(overrides: Partial<LeadDetailRow> = {}): LeadDetailRow {
  const {
    submittedPayload = {
      message: "Can website tu van",
    },
    ...listOverrides
  } = overrides;

  return {
    ...getLeadListRow(listOverrides),
    submittedPayload,
  };
}

test.describe("lead admin source contracts", () => {
  test("defines schema, migration, admin route, list UI and privacy boundaries", () => {
    const schema = readProjectFile("src/db/schema/leads.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const leadQueries = readProjectFile("src/server/leads/queries.ts");
    const leadSchemas = readProjectFile("src/server/leads/schemas.ts");
    const leadService = readProjectFile("src/server/leads/service.ts");
    const leadTypes = readProjectFile("src/server/leads/leads.types.ts");
    const actionIndex = readProjectFile("src/actions/index.ts");
    const leadActions = readProjectFile("src/actions/leads.ts");
    const freeResourceLeadActions = readProjectFile(
      "src/actions/free-resource-leads.ts",
    );
    const dashboardPage = readProjectFile("src/pages/admin/index.astro");
    const leadsPage = readProjectFile("src/pages/admin/leads/index.astro");
    const leadDetailPage = readProjectFile("src/pages/admin/leads/[id].astro");
    const leadFilters = readProjectFile("src/components/admin/leads/LeadFilters.astro");
    const leadList = readProjectFile("src/components/admin/leads/LeadList.astro");
    const leadDetail = readProjectFile("src/components/admin/leads/LeadDetail.astro");
    const leadNoteForm = readProjectFile(
      "src/components/admin/leads/LeadNoteForm.astro",
    );
    const leadStatusForm = readProjectFile(
      "src/components/admin/leads/LeadStatusUpdateForm.astro",
    );
    const dashboardQueries = readProjectFile("src/server/dashboard/dashboard.queries.ts");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("leads"');
    expect(schema).toContain('fullName: text("full_name").notNull()');
    expect(schema).toContain('phone: text("phone").notNull()');
    expect(schema).toContain('email: text("email")');
    expect(schema).toContain('source: text("source").notNull().default("contact")');
    expect(schema).toContain('status: text("status").notNull().default("new")');
    expect(schema).toContain('field: text("field")');
    expect(schema).toContain('budget: text("budget")');
    expect(schema).toContain('submittedPayload: jsonb("submitted_payload")');
    expect(schema).toContain("leads_status_check");
    expect(schema).toContain("idx_leads_status_created_at");
    expect(schema).toContain("idx_leads_source_created_at");
    expect(schema).toContain("idx_leads_field");
    expect(schema).toContain("idx_leads_budget");
    expect(schema).toContain("idx_leads_created_at");
    expect(schema).toContain("export const leadNotes = pgTable(");
    expect(schema).toContain('"lead_notes"');
    expect(schema).toContain("export const leadStatusHistory = pgTable(");
    expect(schema).toContain('"lead_status_history"');
    expect(schema).toContain('leadId: text("lead_id")');
    expect(schema).toContain('createdByUserId: text("created_by_user_id")');
    expect(schema).toContain("idx_lead_notes_lead_created_at");
    expect(schema).toContain("idx_lead_status_history_lead_created_at");
    expect(schemaIndex).toContain('export * from "./leads"');
    expect(leadTypes).toContain("LEAD_STATUSES");
    expect(leadTypes).toContain("LeadListItem");
    expect(leadTypes).toContain("LeadListRow");
    expect(leadTypes).toContain("LeadDetailRow");
    expect(leadTypes).toContain("LeadDetail");
    expect(leadTypes).toContain("LeadDetailNote");
    expect(leadTypes).toContain("LeadStatusHistoryEntry");
    expect(leadTypes).toContain("LeadSubmittedPayloadEntry");
    expect(leadTypes).toContain("UpdateLeadStatusResult");
    expect(leadTypes).toContain("LeadNoteValues");
    expect(leadTypes).toContain("SaveLeadNoteResult");
    expect(leadTypes).toContain("createdByUserId");
    expect(leadTypes).toContain("updatedAtLabel");
    expect(leadTypes).toContain("wasEdited");
    expect(leadTypes).toContain("submittedPayload");
    expect(leadQueries).toContain("getLeadAdminListPage");
    expect(leadQueries).toContain("getLeadAdminDetailById");
    expect(leadQueries).toContain("selectLeadListRows");
    expect(leadQueries).toContain("selectLeadDetailRows");
    expect(leadQueries).toContain("FOLLOW_UP_LEAD_STATUSES");
    expect(leadQueries).toContain("getLeadDateFilter");
    expect(leadQueries).toContain("escapeLeadSearchPattern");
    expect(leadQueries).toContain("Asia/Ho_Chi_Minh");
    expect(leadQueries).toContain("isPayloadRecord");
    expect(leadQueries).toContain("encodeURIComponent(row.id)");
    expect(leadQueries).toContain("selectDistinct");
    expect(leadQueries).toContain("totalCount");
    expect(leadQueries).toContain("inArray(");
    expect(leadQueries).toContain("ilike(");
    expect(leadQueries).toContain("gte(");
    expect(leadQueries).toContain("lte(");
    expect(leadQueries).toContain(".offset(offset)");
    expect(leadSchemas).toContain("leadStatusUpdateSchema");
    expect(leadSchemas).toContain("createLeadNoteSchema");
    expect(leadSchemas).toContain("updateLeadNoteSchema");
    expect(leadSchemas).toContain("freeResourceLeadSubmissionSchema");
    expect(leadSchemas).not.toContain(".max(4000");
    expect(leadSchemas).toContain("z.enum(LEAD_STATUSES");
    expect(leadService).toContain("updateLeadStatus");
    expect(leadService).toContain("createLeadNote");
    expect(leadService).toContain("updateLeadNote");
    expect(leadService).toContain("createFreeResourceLead");
    expect(leadService).toContain("free-resource:");
    expect(leadService).toContain("leadNotes");
    expect(leadService).toContain("maxNoteBodyLength");
    expect(leadService).toContain("transactionClient.transaction");
    expect(leadService).toContain("leadStatusHistory");
    expect(leadService).toContain("randomUUID");
    expect(leadActions).toContain("defineAction");
    expect(leadActions).toContain("leadStatusUpdateSchema");
    expect(leadActions).toContain("createLeadNoteSchema");
    expect(leadActions).toContain("updateLeadNoteSchema");
    expect(leadActions).toContain("requireRole(LEAD_ADMIN_ROLES");
    expect(leadActions).toContain("updateLeadStatus(input");
    expect(leadActions).toContain("createLeadNote(input");
    expect(leadActions).toContain("updateLeadNote(input");
    expect(freeResourceLeadActions).toContain("submitFreeResourceLead");
    expect(freeResourceLeadActions).toContain("freeResourceLeadSubmissionSchema");
    expect(freeResourceLeadActions).not.toContain("requireRole");
    expect(freeResourceLeadActions).not.toContain("LEAD_ADMIN_ROLES");
    expect(actionIndex).toContain("import { leads } from \"./leads\"");
    expect(actionIndex).toContain("import { freeResourceLeads } from \"./free-resource-leads\"");
    expect(actionIndex).toContain("leads,");
    expect(actionIndex).toContain("freeResourceLeads,");
    expect(dashboardPage).toContain("getDashboardLeadMetricCounts");
    expect(leadsPage).toContain("requireRole(LEAD_ADMIN_ROLES");
    expect(leadsPage).toContain("Astro.url.searchParams");
    expect(leadsPage).toContain("getLeadAdminListPage");
    expect(leadsPage).toContain("getLeadDateFilter");
    expect(leadsPage).toContain("getLeadQueueFilter");
    expect(leadsPage).toContain("LeadFilters");
    expect(leadsPage).toContain("LeadList");
    expect(leadsPage).not.toContain("AdminPagePlaceholder");
    expect(leadDetailPage).toContain("export const prerender = false");
    expect(leadDetailPage).toContain("requireRole(LEAD_ADMIN_ROLES");
    expect(leadDetailPage).toContain("actions.leads.updateLeadStatus");
    expect(leadDetailPage).toContain("actions.leads.createLeadNote");
    expect(leadDetailPage).toContain("actions.leads.updateLeadNote");
    expect(leadDetailPage).toContain("Astro.getActionResult");
    expect(leadDetailPage).toContain("isInputError");
    expect(leadDetailPage).toContain("Astro.params.id");
    expect(leadDetailPage).toContain("getLeadAdminDetailById");
    expect(leadDetailPage).toContain("Không tìm thấy lead");
    expect(leadDetailPage).not.toContain("@db/schema/leads");
    expect(leadFilters).toContain('method="GET"');
    expect(leadFilters).toContain("data-lead-filter-form");
    expect(leadFilters).toContain("element.disabled = true");
    expect(leadFilters).toContain('name="search"');
    expect(leadFilters).toContain('name="status"');
    expect(leadFilters).toContain('name="source"');
    expect(leadFilters).toContain('name="field"');
    expect(leadFilters).toContain('name="budget"');
    expect(leadFilters).toContain('name="createdFrom"');
    expect(leadFilters).toContain('name="createdTo"');
    expect(leadFilters).toContain("Reset");
    expect(leadList).toContain("AdminEmptyState");
    expect(leadList).toContain("AdminStatusBadge");
    expect(leadList).toContain("data-lead-mobile-list");
    expect(leadList).toContain("data-lead-desktop-table");
    expect(leadList).toContain("md:hidden");
    expect(leadList).toContain("hidden md:block");
    expect(leadList).toContain("getPhoneHref(lead.phone)");
    expect(leadList).toContain("min-h-11");
    expect(leadList).toContain("inline-flex min-h-11 items-center text-base");
    expect(leadList).toContain("mt-1 break-words text-ink-700");
    expect(leadList).toContain("Bộ lọc:");
    expect(leadList).toContain("Không có lead phù hợp bộ lọc");
    expect(leadList).toContain("Lead pages");
    expect(leadList).toContain("lead.detailHref");
    expect(leadList).not.toContain("submittedPayload");
    expect(leadDetail).toContain("Dữ liệu gốc");
    expect(leadDetail).toContain("Ghi chú");
    expect(leadDetail).toContain("Lịch sử trạng thái");
    expect(leadDetail).toContain("order-first space-y-6 xl:order-none");
    expect(leadDetail).toContain("LeadStatusUpdateForm");
    expect(leadDetail).toContain("LeadNoteForm");
    expect(leadDetail).toContain("wasEdited");
    expect(leadDetail).toContain("shouldOpenEdit");
    expect(leadDetail).toContain("open={shouldOpenEdit}");
    expect(leadDetail).toContain("getPhoneHref(lead.phone)");
    expect(leadDetail).toContain("focus-ring inline-flex min-h-11 items-center font-semibold");
    expect(leadDetail).toContain("encodeURIComponent(lead.email)");
    expect(leadNoteForm).toContain("actions.leads.createLeadNote");
    expect(leadNoteForm).toContain("actions.leads.updateLeadNote");
    expect(leadNoteForm).toContain('name="leadId"');
    expect(leadNoteForm).toContain('name="noteId"');
    expect(leadNoteForm).toContain('name="body"');
    expect(leadNoteForm).toContain("<textarea");
    expect(leadNoteForm).toContain("AdminInlineMessage");
    expect(leadStatusForm).toContain("actions.leads.updateLeadStatus");
    expect(leadStatusForm).toContain('name="leadId"');
    expect(leadStatusForm).toContain('name="previousStatus"');
    expect(leadStatusForm).toContain('name="status"');
    expect(leadStatusForm).toContain("LEAD_STATUSES");
    expect(leadStatusForm).toContain("AdminInlineMessage");
    expect(dashboardQueries).toContain('href: "/admin/leads?queue=follow-up"');
    expect(dashboardQueries).toContain("getDashboardLeadMetricCounts");
    expect(migrations).toContain('CREATE TABLE "leads"');
    expect(migrations).toContain('CREATE TABLE "lead_notes"');
    expect(migrations).toContain('CREATE TABLE "lead_status_history"');
    expect(migrations).toContain("idx_lead_notes_lead_created_at");
    expect(migrations).toContain("idx_lead_status_history_lead_created_at");
    expect(migrations).toContain("leads_status_check");
    expect(migrations).toContain("idx_leads_status_created_at");
    expect(migrations).toContain("idx_leads_source_created_at");
  });

  test("keeps list reads from selecting raw submitted payload", () => {
    const leadQueries = readProjectFile("src/server/leads/queries.ts");
    const listSelectMatch = leadQueries.match(
      /function selectLeadListRows[\s\S]*?function selectLeadDetailRows/,
    );

    expect(listSelectMatch?.[0] ?? "").toContain("selectLeadListRows");
    expect(listSelectMatch?.[0] ?? "").not.toContain("submittedPayload");
  });

  test("keeps Lead Management scoped to Admin and Sales", () => {
    expect(canAccessAdminRoute("admin", "/admin/leads")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/leads")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/leads")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/leads/lead-a")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/leads/lead-a")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/leads/lead-a")).toBe(false);
  });
});

test.describe("free resource lead submission", () => {
  const configuredResource = {
    id: "resource-seo",
    name: "SEO checklist",
    description: "Checklist audit website co ban.",
    fileRef: "/assets/media/seo-checklist.pdf",
    visibility: "visible",
    leadFormSchema: "basic_free_resource_lead",
    leadFormTitle: "Nhan checklist SEO",
    leadFormDescription: "Dien thong tin de nhan checklist.",
    leadFormSubmitLabel: "Nhan link tai",
    leadFormPrivacyNote: "PSB chi dung thong tin de tu van.",
    publishedByUserId: "user-1",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: new Date("2026-06-25T01:00:00.000Z"),
  };

  test("validates required visitor fields for resource lead submissions", () => {
    const valid = freeResourceLeadSubmissionSchema.safeParse({
      resourceId: "resource-seo",
      fullName: " Nguyen Van A ",
      phone: " 0353668823 ",
      email: "a@example.com",
      field: "BDS",
      budget: "10 - 20 trieu",
      goal: "Toi muon audit website.",
      leadSubmissionKey: "submission-1",
      companyWebsite: "",
    });
    const missingPhone = freeResourceLeadSubmissionSchema.safeParse({
      resourceId: "resource-seo",
      fullName: "Nguyen Van A",
      phone: "",
    });

    expect(valid.success).toBe(true);
    expect(valid.data).toMatchObject({
      resourceId: "resource-seo",
      fullName: "Nguyen Van A",
      phone: "0353668823",
    });
    expect(missingPhone.success).toBe(false);
  });

  test("creates a Lead with stable Free Resource source and returns download only after insert", async () => {
    const { client, inserted } = createFreeResourceLeadWriteMock({
      resourceRows: [[configuredResource]],
    });

    const result = await createFreeResourceLead(
      {
        resourceId: "resource-seo",
        fullName: "Nguyen Van A",
        phone: "0353668823",
        email: "a@example.com",
        field: "BDS",
        budget: "10 - 20 trieu",
        goal: "Toi muon audit website.",
        leadSubmissionKey: "submission-1",
        companyWebsite: "",
      },
      {
        dbClient: client,
        now: new Date("2026-06-27T01:00:00.000Z"),
      },
    );

    expect(result.success).toBe(true);
    expect(result).toMatchObject({
      resourceId: "resource-seo",
      resourceName: "SEO checklist",
      downloadUrl: "/assets/media/seo-checklist.pdf",
    });
    expect(result).not.toHaveProperty("leadId");
    expect(inserted[0]).toMatchObject({
      id: expect.stringContaining("free-resource-lead-"),
      fullName: "Nguyen Van A",
      phone: "0353668823",
      email: "a@example.com",
      source: "free-resource:resource-seo",
      field: "BDS",
      budget: "10 - 20 trieu",
    });
    expect(inserted[0]?.submittedPayload).toMatchObject({
      sourceType: "free_resource",
      freeResourceId: "resource-seo",
      freeResourceName: "SEO checklist",
      freeResourceFileRef: "/assets/media/seo-checklist.pdf",
      leadFormSchema: "basic_free_resource_lead",
      goal: "Toi muon audit website.",
    });
  });

  test("rejects hidden or unconfigured resources without inserting a Lead", async () => {
    const hidden = createFreeResourceLeadWriteMock({
      resourceRows: [[{ ...configuredResource, visibility: "hidden" }]],
    });
    const unconfigured = createFreeResourceLeadWriteMock({
      resourceRows: [[{ ...configuredResource, leadFormSchema: "" }]],
    });

    const hiddenResult = await createFreeResourceLead(
      {
        resourceId: "resource-seo",
        fullName: "Nguyen Van A",
        phone: "0353668823",
        email: "",
        field: "",
        budget: "",
        goal: "",
        leadSubmissionKey: "submission-hidden",
        companyWebsite: "",
      },
      { dbClient: hidden.client },
    );
    const unconfiguredResult = await createFreeResourceLead(
      {
        resourceId: "resource-seo",
        fullName: "Nguyen Van A",
        phone: "0353668823",
        email: "",
        field: "",
        budget: "",
        goal: "",
        leadSubmissionKey: "submission-unconfigured",
        companyWebsite: "",
      },
      { dbClient: unconfigured.client },
    );

    expect(hiddenResult.success).toBe(false);
    expect(unconfiguredResult.success).toBe(false);
    expect(hidden.inserted).toEqual([]);
    expect(unconfigured.inserted).toEqual([]);
  });

  test("blocks honeypot submissions and treats same-key retry as duplicate-safe", async () => {
    const bot = createFreeResourceLeadWriteMock({
      resourceRows: [[configuredResource]],
    });
    const duplicate = createFreeResourceLeadWriteMock({
      resourceRows: [[configuredResource]],
      insertRows: [],
    });

    const botResult = await createFreeResourceLead(
      {
        resourceId: "resource-seo",
        fullName: "Nguyen Van A",
        phone: "0353668823",
        email: "",
        field: "",
        budget: "",
        goal: "",
        leadSubmissionKey: "submission-bot",
        companyWebsite: "https://bot.example",
      },
      { dbClient: bot.client },
    );
    const duplicateResult = await createFreeResourceLead(
      {
        resourceId: "resource-seo",
        fullName: "Nguyen Van A",
        phone: "0353668823",
        email: "",
        field: "",
        budget: "",
        goal: "",
        leadSubmissionKey: "submission-duplicate",
        companyWebsite: "",
      },
      { dbClient: duplicate.client },
    );

    expect(botResult.success).toBe(false);
    expect(bot.inserted).toEqual([]);
    expect(duplicateResult.success).toBe(true);
    expect(duplicateResult).not.toHaveProperty("leadId");
    expect(duplicate.inserted).toHaveLength(1);
  });
});

test.describe("lead admin queries", () => {
  test("normalizes status, follow-up queue, date and search filters", () => {
    expect(getLeadStatusFilter("new")).toBe("new");
    expect(getLeadStatusFilter("consulting")).toBe("consulting");
    expect(getLeadStatusFilter("not-a-status")).toBe("all");
    expect(getLeadStatusFilter(null)).toBe("all");
    expect(getLeadQueueFilter("follow-up")).toEqual(FOLLOW_UP_LEAD_STATUSES);
    expect(getLeadQueueFilter("unknown")).toBeNull();
    expect(getLeadQueueFilter(null)).toBeNull();
    expect(getLeadDateFilter("2026-06-26")).toBe("2026-06-26");
    expect(getLeadDateFilter("2026-02-31")).toBe("");
    expect(getLeadDateFilter("not-a-date")).toBe("");
    expect(escapeLeadSearchPattern("50%_\\done")).toBe("50\\%\\_\\\\done");
    expect(getLeadStatusPresentation("legacy")).toMatchObject({
      label: "Trạng thái không hỗ trợ",
      variant: "danger",
      unsupported: true,
    });
  });

  test("returns paginated list items with total count and no submitted payload leakage", async () => {
    const rows = [
      getLeadListRow({
        id: "lead/a?x=1#hash",
        fullName: "Lead A",
        source: "free-resource:resource-seo",
      }),
      getLeadListRow({
        id: "lead-b",
        fullName: "Lead B",
        email: null,
        status: "contacted",
        source: "free-resource:resource-seo",
      }),
      getLeadListRow({
        id: "lead-c",
        fullName: "Lead C",
        status: "consulting",
        source: "free-resource:resource-seo",
      }),
    ];
    expect(rows[0]).not.toHaveProperty("submittedPayload");

    const result = await getLeadAdminListPage({
      status: "new",
      source: "free-resource:resource-seo",
      field: "luat-su",
      budget: "20-30m",
      createdFrom: "2026-06-01",
      createdTo: "2026-06-30",
      search: "lead",
      limit: 2,
      dbClient: createPagedSelectMock([rows, [{ value: 3 }]]) as never,
    });

    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(2);
    expect(result.totalCount).toBe(3);
    expect(result.hasPreviousPage).toBe(false);
    expect(result.hasNextPage).toBe(true);
    expect(result.items.map((item) => item.fullName)).toEqual(["Lead A", "Lead B"]);
    expect(result.items[0]).toMatchObject({
      id: "lead/a?x=1#hash",
      source: "free-resource:resource-seo",
      status: "new",
      statusLabel: "Mới",
      detailHref: "/admin/leads/lead%2Fa%3Fx%3D1%23hash",
    });
    expect(result.items[1].email).toBeNull();
    expect(result.items[0]).not.toHaveProperty("submittedPayload");
  });

  test("does not present unsupported persisted statuses as new", async () => {
    const result = await getLeadAdminListPage({
      limit: 1,
      dbClient: createPagedSelectMock([
        [getLeadListRow({ id: "lead-drifted", status: "legacy" })],
        [{ value: 1 }],
      ]) as never,
    });

    expect(result.items[0]).toMatchObject({
      id: "lead-drifted",
      status: "unsupported",
      statusLabel: "Trạng thái không hỗ trợ",
      statusVariant: "danger",
    });

    const detail = await getLeadAdminDetailById({
      id: "lead-drifted",
      dbClient: createDetailSelectMock([
        [getLeadDetailRow({ id: "lead-drifted", status: "legacy" })],
        [],
        [],
      ]) as never,
    });

    expect(detail).toMatchObject({
      id: "lead-drifted",
      status: "unsupported",
      statusLabel: "Trạng thái không hỗ trợ",
      statusVariant: "danger",
    });
  });

  test("returns lead detail with original payload, notes and status history", async () => {
    const result = await getLeadAdminDetailById({
      id: "lead-a",
      dbClient: createDetailSelectMock([
        [
          getLeadDetailRow({
            id: "lead-a",
            fullName: "Lead A",
            submittedPayload: {
              goals: "Tang lich hen tu van",
              needs: ["website", "seo"],
              nested: { landingPage: true },
            },
          }),
        ],
        [
          {
            id: "note-1",
            body: "Da goi lan dau",
            createdByUserId: "user-sales",
            authorName: "Huy Sales",
            authorEmail: "huy@example.com",
            createdAt: new Date("2026-06-26T03:00:00.000Z"),
            updatedAt: new Date("2026-06-26T03:00:00.000Z"),
          },
          {
            id: "note-2",
            body: "Da gui bao gia",
            createdByUserId: "user-admin",
            authorName: "Admin",
            authorEmail: "admin@example.com",
            createdAt: new Date("2026-06-26T03:10:00.000Z"),
            updatedAt: new Date("2026-06-26T03:20:00.000Z"),
          },
        ],
        [
          {
            id: "history-1",
            previousStatus: null,
            newStatus: "new",
            createdByUserId: null,
            authorName: null,
            authorEmail: null,
            createdAt: new Date("2026-06-26T02:30:00.000Z"),
          },
          {
            id: "history-2",
            previousStatus: "new",
            newStatus: "contacted",
            createdByUserId: "user-sales",
            authorName: "Huy Sales",
            authorEmail: "huy@example.com",
            createdAt: new Date("2026-06-26T03:05:00.000Z"),
          },
        ],
      ]) as never,
    });

    expect(result).toMatchObject({
      id: "lead-a",
      fullName: "Lead A",
      phone: "0901234567",
      email: "an@example.com",
      source: "contact",
      status: "new",
      statusLabel: "Mới",
      field: "luat-su",
      budget: "20-30m",
    });
    expect(result?.submittedPayloadEntries).toEqual([
      { key: "goals", label: "goals", value: "Tang lich hen tu van" },
      { key: "needs", label: "needs", value: '[\n  "website",\n  "seo"\n]' },
      { key: "nested", label: "nested", value: '{\n  "landingPage": true\n}' },
    ]);
    expect(result?.notes).toHaveLength(2);
    expect(result?.notes[0]).toMatchObject({
      id: "note-1",
      body: "Da goi lan dau",
      authorLabel: "Huy Sales",
      createdByUserId: "user-sales",
      wasEdited: false,
    });
    expect(result?.notes[1]).toMatchObject({
      id: "note-2",
      body: "Da gui bao gia",
      authorLabel: "Admin",
      createdByUserId: "user-admin",
      wasEdited: true,
    });
    expect(result?.notes[1].updatedAtLabel).toEqual(expect.any(String));
    expect(result?.statusHistory).toHaveLength(2);
    expect(result?.statusHistory[0]).toMatchObject({
      id: "history-1",
      previousStatus: null,
      previousStatusLabel: "Chưa có",
      newStatus: "new",
      newStatusLabel: "Mới",
      authorLabel: "Không rõ",
    });
    expect(result?.statusHistory[1]).toMatchObject({
      id: "history-2",
      previousStatus: "new",
      previousStatusLabel: "Mới",
      newStatus: "contacted",
      newStatusLabel: "Đã liên hệ",
      authorLabel: "Huy Sales",
    });
  });

  test("preserves non-object submitted payload values in lead detail", async () => {
    const result = await getLeadAdminDetailById({
      id: "lead-array",
      dbClient: createDetailSelectMock([
        [
          getLeadDetailRow({
            id: "lead-array",
            submittedPayload: ["website", "seo"] as never,
          }),
        ],
        [],
        [],
      ]) as never,
    });

    expect(result?.submittedPayloadEntries).toEqual([
      { key: "payload", label: "payload", value: '[\n  "website",\n  "seo"\n]' },
    ]);
  });

  test("returns null for missing or blank lead detail ids without fallback", async () => {
    await expect(
      getLeadAdminDetailById({
        id: "missing-lead",
        dbClient: createDetailSelectMock([[]]) as never,
      }),
    ).resolves.toBeNull();

    await expect(
      getLeadAdminDetailById({
        id: "   ",
        dbClient: createDetailSelectMock([
          [getLeadDetailRow({ id: "unrelated" })],
        ]) as never,
      }),
    ).resolves.toBeNull();
  });

  test("recovers out-of-range filtered pages to the first matching page", async () => {
    const result = await getLeadAdminListPage({
      status: "new",
      queue: "follow-up",
      page: 4,
      dbClient: createPagedSelectMock([
        [],
        [getLeadListRow({ id: "lead-recovered", fullName: "Recovered Lead" })],
        [{ value: 1 }],
      ]) as never,
    });

    expect(result.page).toBe(1);
    expect(result.hasPreviousPage).toBe(false);
    expect(result.items.map((item) => item.fullName)).toEqual(["Recovered Lead"]);
    expect(result.totalCount).toBe(1);
  });
});

test.describe("lead status updates", () => {
  test("validates canonical status update input and rejects direct invalid status", () => {
    const parsed = leadStatusUpdateSchema.parse({
      leadId: "  lead-a  ",
      previousStatus: "new",
      status: "contacted",
    });

    expect(parsed).toEqual({
      leadId: "lead-a",
      previousStatus: "new",
      status: "contacted",
    });
    expect(
      leadStatusUpdateSchema.safeParse({
        leadId: "lead-a",
        previousStatus: "new",
        status: "not-a-status",
      }).success,
    ).toBe(false);
    expect(
      leadStatusUpdateSchema.safeParse({
        leadId: "   ",
        previousStatus: "new",
        status: "new",
      }).success,
    ).toBe(false);
    expect(
      leadStatusUpdateSchema.safeParse({
        leadId: "lead-a",
        previousStatus: "legacy",
        status: "new",
      }).success,
    ).toBe(false);
  });

  test("updates status and writes one status history entry with previous status and actor", async () => {
    const now = new Date("2026-06-26T08:00:00.000Z");
    const mock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-a", status: "new" }]],
      updateRows: [{ id: "lead-a", status: "contacted" }],
    });

    const result = await updateLeadStatus(
      { leadId: "lead-a", previousStatus: "new", status: "contacted" },
      {
        actorUserId: "user-sales",
        now,
        dbClient: mock.client as never,
      },
    );

    expect(result).toMatchObject({
      success: true,
      leadId: "lead-a",
      previousStatus: "new",
      status: "contacted",
      changed: true,
    });
    expect(mock.getTransactionCalls()).toBe(1);
    expect(mock.operations).toEqual(["update", "insert"]);
    expect(mock.getUpdateValues()).toMatchObject({
      status: "contacted",
      updatedAt: now,
    });
    expect(mock.getInsertValues()).toMatchObject({
      leadId: "lead-a",
      previousStatus: "new",
      newStatus: "contacted",
      createdByUserId: "user-sales",
      createdAt: now,
    });
    expect(typeof mock.getInsertValues()?.id).toBe("string");
  });

  test("does not write history for unchanged, missing or invalid persisted status", async () => {
    const unchangedMock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-a", status: "consulting" }]],
    });
    const unchanged = await updateLeadStatus(
      { leadId: "lead-a", previousStatus: "consulting", status: "consulting" },
      { actorUserId: "user-sales", dbClient: unchangedMock.client as never },
    );

    expect(unchanged).toMatchObject({
      success: true,
      leadId: "lead-a",
      status: "consulting",
      changed: false,
    });
    expect(unchangedMock.getTransactionCalls()).toBe(1);
    expect(unchangedMock.operations).toEqual([]);

    const missingMock = createLeadStatusWriteMock({ leadRows: [[]] });
    const missing = await updateLeadStatus(
      { leadId: "missing", previousStatus: "new", status: "won" },
      { actorUserId: "user-sales", dbClient: missingMock.client as never },
    );

    expect(missing.success).toBe(false);
    expect(missingMock.operations).toEqual([]);

    const invalidPersistedMock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-drifted", status: "legacy" }]],
    });
    const invalidPersisted = await updateLeadStatus(
      { leadId: "lead-drifted", previousStatus: "new", status: "won" },
      { actorUserId: "user-sales", dbClient: invalidPersistedMock.client as never },
    );

    expect(invalidPersisted.success).toBe(false);
    expect(invalidPersistedMock.operations).toEqual([]);
  });

  test("returns retryable failure without history when update is stale or write fails", async () => {
    const staleFormMock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-a", status: "contacted" }]],
    });
    const staleForm = await updateLeadStatus(
      { leadId: "lead-a", previousStatus: "new", status: "consulting" },
      { actorUserId: "user-sales", dbClient: staleFormMock.client as never },
    );

    expect(staleForm).toMatchObject({
      success: false,
      leadId: "lead-a",
      previousStatus: "contacted",
      status: "consulting",
      retryable: true,
    });
    expect(staleFormMock.operations).toEqual([]);

    const staleMock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-a", status: "new" }]],
      updateRows: [],
    });
    const stale = await updateLeadStatus(
      { leadId: "lead-a", previousStatus: "new", status: "contacted" },
      { actorUserId: "user-sales", dbClient: staleMock.client as never },
    );

    expect(stale).toMatchObject({
      success: false,
      leadId: "lead-a",
      status: "contacted",
      retryable: true,
    });
    expect(staleMock.operations).toEqual(["update"]);

    const insertFailureMock = createLeadStatusWriteMock({
      leadRows: [[{ id: "lead-a", status: "new" }]],
      insertThrows: true,
    });
    const insertFailure = await updateLeadStatus(
      { leadId: "lead-a", previousStatus: "new", status: "contacted" },
      { actorUserId: "user-sales", dbClient: insertFailureMock.client as never },
    );

    expect(insertFailure).toMatchObject({
      success: false,
      leadId: "lead-a",
      status: "contacted",
      retryable: true,
    });
    expect(insertFailureMock.operations).toEqual(["update", "insert"]);
  });
});

test.describe("lead note mutations", () => {
  test("validates create and update note inputs while preserving attempted body", () => {
    expect(
      createLeadNoteSchema.parse({
        leadId: "  lead-a  ",
        body: "  Da goi lan 1  ",
      }),
    ).toEqual({
      leadId: "lead-a",
      body: "  Da goi lan 1  ",
    });
    expect(
      updateLeadNoteSchema.parse({
        leadId: " lead-a ",
        noteId: " note-1 ",
        body: "  Can gui bao gia  ",
      }),
    ).toEqual({
      leadId: "lead-a",
      noteId: "note-1",
      body: "  Can gui bao gia  ",
    });
    expect(
      createLeadNoteSchema.safeParse({
        leadId: "   ",
        body: "Da goi",
      }).success,
    ).toBe(false);
    expect(
      updateLeadNoteSchema.safeParse({
        leadId: "lead-a",
        noteId: "   ",
        body: "Da goi",
      }).success,
    ).toBe(false);
    expect(
      createLeadNoteSchema.safeParse({
        leadId: "lead-a",
        body: "x".repeat(4001),
      }).success,
    ).toBe(true);
  });

  test("creates a note with actor metadata and preserves attempted body on validation failures", async () => {
    const now = new Date("2026-06-26T09:00:00.000Z");
    const mock = createLeadNoteWriteMock({
      selectRows: [[{ id: "lead-a" }]],
    });

    const result = await createLeadNote(
      { leadId: "lead-a", body: "  Da goi lan 1  " },
      {
        actorUserId: "user-sales",
        now,
        dbClient: mock.client as never,
      },
    );

    expect(result).toMatchObject({
      success: true,
      values: {
        leadId: "lead-a",
        body: "  Da goi lan 1  ",
      },
      noteId: expect.any(String),
    });
    expect(mock.getTransactionCalls()).toBe(1);
    expect(mock.operations).toEqual(["insert"]);
    expect(mock.getInsertValues()).toMatchObject({
      leadId: "lead-a",
      body: "Da goi lan 1",
      createdByUserId: "user-sales",
      createdAt: now,
      updatedAt: now,
    });
    expect(typeof mock.getInsertValues()?.id).toBe("string");

    const insertFailureBody = "  Thu lai ghi chu  ";
    const insertFailureMock = createLeadNoteWriteMock({
      selectRows: [[{ id: "lead-a" }]],
      insertThrows: true,
    });
    const insertFailure = await createLeadNote(
      { leadId: "lead-a", body: insertFailureBody },
      {
        actorUserId: "user-sales",
        dbClient: insertFailureMock.client as never,
      },
    );

    expect(insertFailure).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        body: insertFailureBody,
      },
      retryable: true,
    });
    expect(insertFailureMock.operations).toEqual(["insert"]);

    const blankMock = createLeadNoteWriteMock({ selectRows: [[{ id: "lead-a" }]] });
    const blank = await createLeadNote(
      { leadId: "lead-a", body: "   " },
      {
        actorUserId: "user-sales",
        dbClient: blankMock.client as never,
      },
    );

    expect(blank).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        body: "   ",
      },
      fieldErrors: {
        body: expect.any(String),
      },
    });
    expect(blankMock.getTransactionCalls()).toBe(0);
    expect(blankMock.operations).toEqual([]);

    const missingMock = createLeadNoteWriteMock({ selectRows: [[]] });
    const missing = await createLeadNote(
      { leadId: "missing", body: "Da goi" },
      {
        actorUserId: "user-sales",
        dbClient: missingMock.client as never,
      },
    );

    expect(missing.success).toBe(false);
    expect(missing.formError).toEqual(expect.any(String));
    expect(missingMock.getTransactionCalls()).toBe(1);
    expect(missingMock.operations).toEqual([]);

    const longBody = "x".repeat(4001);
    const tooLongMock = createLeadNoteWriteMock({
      selectRows: [[{ id: "lead-a" }]],
    });
    const tooLong = await createLeadNote(
      { leadId: "lead-a", body: longBody },
      {
        actorUserId: "user-sales",
        dbClient: tooLongMock.client as never,
      },
    );

    expect(tooLong).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        body: longBody,
      },
      fieldErrors: {
        body: expect.any(String),
      },
    });
    expect(tooLongMock.getTransactionCalls()).toBe(0);
    expect(tooLongMock.operations).toEqual([]);
  });

  test("updates notes for Sales owner or Admin and preserves original author metadata", async () => {
    const createdAt = new Date("2026-06-26T08:00:00.000Z");
    const now = new Date("2026-06-26T09:10:00.000Z");
    const ownerMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-1",
        leadId: "lead-a",
        createdByUserId: "user-sales",
        createdAt,
      }]],
      updateRows: [{ id: "note-1" }],
    });

    const ownerResult = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-1", body: "  Gui bao gia  " },
      {
        actorUserId: "user-sales",
        actorRole: "sales",
        now,
        dbClient: ownerMock.client as never,
      },
    );

    expect(ownerResult).toMatchObject({
      success: true,
      values: {
        leadId: "lead-a",
        noteId: "note-1",
        body: "  Gui bao gia  ",
      },
      noteId: "note-1",
    });
    expect(ownerMock.getTransactionCalls()).toBe(1);
    expect(ownerMock.operations).toEqual(["update"]);
    expect(ownerMock.getUpdateValues()).toEqual({
      body: "Gui bao gia",
      updatedAt: now,
    });

    const retryBody = "  Thu lai cap nhat  ";
    const retryMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-1",
        leadId: "lead-a",
        createdByUserId: "user-sales",
        createdAt,
      }]],
      updateRows: [],
    });
    const retryResult = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-1", body: retryBody },
      {
        actorUserId: "user-sales",
        actorRole: "sales",
        dbClient: retryMock.client as never,
      },
    );

    expect(retryResult).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        noteId: "note-1",
        body: retryBody,
      },
      retryable: true,
    });
    expect(retryMock.operations).toEqual(["update"]);

    const adminMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-2",
        leadId: "lead-a",
        createdByUserId: "other-sales",
        createdAt,
      }]],
      updateRows: [{ id: "note-2" }],
    });
    const adminResult = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-2", body: "Admin update" },
      {
        actorUserId: "user-admin",
        actorRole: "admin",
        now,
        dbClient: adminMock.client as never,
      },
    );

    expect(adminResult.success).toBe(true);
    expect(adminMock.operations).toEqual(["update"]);
    expect(adminMock.getUpdateValues()).toEqual({
      body: "Admin update",
      updatedAt: now,
    });
  });

  test("denies unauthorized or mismatched note updates without writing", async () => {
    const otherUserMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-1",
        leadId: "lead-a",
        createdByUserId: "other-sales",
        createdAt: new Date("2026-06-26T08:00:00.000Z"),
      }]],
    });

    const denied = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-1", body: "Khong duoc sua" },
      {
        actorUserId: "user-sales",
        actorRole: "sales",
        dbClient: otherUserMock.client as never,
      },
    );

    expect(denied).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        noteId: "note-1",
        body: "Khong duoc sua",
      },
    });
    expect(otherUserMock.getTransactionCalls()).toBe(1);
    expect(otherUserMock.operations).toEqual([]);

    const mismatchMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-1",
        leadId: "other-lead",
        createdByUserId: "user-sales",
        createdAt: new Date("2026-06-26T08:00:00.000Z"),
      }]],
    });

    const mismatch = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-1", body: "Sai lead" },
      {
        actorUserId: "user-sales",
        actorRole: "sales",
        dbClient: mismatchMock.client as never,
      },
    );

    expect(mismatch.success).toBe(false);
    expect(mismatchMock.operations).toEqual([]);

    const longBody = "x".repeat(4001);
    const tooLongMock = createLeadNoteWriteMock({
      selectRows: [[{
        id: "note-1",
        leadId: "lead-a",
        createdByUserId: "user-sales",
        createdAt: new Date("2026-06-26T08:00:00.000Z"),
      }]],
    });

    const tooLong = await updateLeadNote(
      { leadId: "lead-a", noteId: "note-1", body: longBody },
      {
        actorUserId: "user-sales",
        actorRole: "sales",
        dbClient: tooLongMock.client as never,
      },
    );

    expect(tooLong).toMatchObject({
      success: false,
      values: {
        leadId: "lead-a",
        noteId: "note-1",
        body: longBody,
      },
      fieldErrors: {
        body: expect.any(String),
      },
    });
    expect(tooLongMock.getTransactionCalls()).toBe(0);
    expect(tooLongMock.operations).toEqual([]);
  });
});
