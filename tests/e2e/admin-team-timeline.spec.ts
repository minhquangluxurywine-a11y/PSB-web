import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { canAccessAdminRoute } from "../../src/server/auth/permissions";
import {
  getPublishedTeamMembers,
  getPublishedTimelineMilestones,
} from "../../src/server/team-timeline/public";
import {
  archiveTeamMember,
  archiveTimelineMilestone,
  hideTeamMember,
  hideTimelineMilestone,
  publishTeamMember,
  publishTimelineMilestone,
  saveTeamMemberDraft,
  saveTimelineMilestoneDraft,
  unhideTeamMember,
  unhideTimelineMilestone,
} from "../../src/server/team-timeline/service";
import {
  saveTeamMemberDraftSchema,
  saveTimelineMilestoneDraftSchema,
} from "../../src/server/team-timeline/schemas";
import type {
  PublishedTeamMemberJoinRow,
  PublishedTimelineMilestoneJoinRow,
  TeamMemberDraftJoinRow,
  TimelineMilestoneDraftJoinRow,
} from "../../src/server/team-timeline/team-timeline.types";
import type { RecordRevisionInput } from "../../src/server/revisions/revisions.types";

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

function createQueuedSelectMock(rowsByCall: unknown[][]) {
  const calls = [...rowsByCall];
  const nextRows = () => Promise.resolve(calls.shift() ?? []);
  const limit = () => nextRows();
  const orderBy = () => nextRows();
  const where = () => ({ orderBy, limit });
  const leftJoin = () => ({ leftJoin, innerJoin, where, orderBy, limit });
  const innerJoin = () => ({ leftJoin, innerJoin, where, orderBy, limit });
  const from = () => ({ leftJoin, innerJoin, where, orderBy, limit });

  return {
    select: () => ({ from }),
  };
}

function createMutationMock(
  rowsBySelect: unknown[][] = [],
  updateRowsByCall: unknown[][] = [],
) {
  const inserted: unknown[] = [];
  const updated: Record<string, unknown>[] = [];
  const selected = createQueuedSelectMock(rowsBySelect);
  const updateRows = [...updateRowsByCall];

  return {
    inserted,
    updated,
    dbClient: {
      ...selected,
      insert: () => ({
        values: (values: unknown) => {
          inserted.push(values);

          return {
            onConflictDoUpdate: () => Promise.resolve(),
            onConflictDoNothing: () => Promise.resolve(),
          };
        },
      }),
      update: () => ({
        set: (values: Record<string, unknown>) => {
          updated.push(values);

          return {
            where: () => ({
              returning: () =>
                Promise.resolve(updateRows.shift() ?? [{ id: "updated" }]),
            }),
          };
        },
      }),
    } as never,
  };
}

function flattenInserted(inserted: unknown[]) {
  return inserted.flatMap((value) => (Array.isArray(value) ? value : [value]));
}

function getTeamDraftJoinRow(
  overrides: Partial<TeamMemberDraftJoinRow> = {},
): TeamMemberDraftJoinRow {
  return {
    id: "team-brand",
    name: "Nguyen An",
    roleTitle: "Brand Strategist",
    imageRef: "/images/team/an.webp",
    expertise: ["Strategy", "SEO"],
    shortDescription: "Xay dung he thong noi dung cho chuyen gia.",
    visibility: "visible",
    displayOrder: 20,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedByEmail: null,
    publishedByName: null,
    ...overrides,
  };
}

function getPublishedTeamJoinRow(
  overrides: Partial<PublishedTeamMemberJoinRow> = {},
): PublishedTeamMemberJoinRow {
  return {
    id: "team-brand",
    name: "Nguyen An",
    roleTitle: "Brand Strategist",
    imageRef: "/images/team/an.webp",
    expertise: ["Strategy", "SEO"],
    shortDescription: "Xay dung he thong noi dung cho chuyen gia.",
    visibility: "visible",
    displayOrder: 20,
    publishedByUserId: "user-1",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: new Date("2026-06-25T01:00:00.000Z"),
    ...overrides,
  };
}

function getTimelineDraftJoinRow(
  overrides: Partial<TimelineMilestoneDraftJoinRow> = {},
): TimelineMilestoneDraftJoinRow {
  return {
    id: "milestone-2026",
    periodLabel: "2026",
    title: "Mo rong MVP-2",
    description: "He thong admin quan ly noi dung public.",
    visibility: "visible",
    displayOrder: 10,
    updatedByUserId: "user-old",
    publishedByUserId: null,
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-20T01:00:00.000Z"),
    publishedAt: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedByEmail: null,
    publishedByName: null,
    ...overrides,
  };
}

function getPublishedTimelineJoinRow(
  overrides: Partial<PublishedTimelineMilestoneJoinRow> = {},
): PublishedTimelineMilestoneJoinRow {
  return {
    id: "milestone-2026",
    periodLabel: "2026",
    title: "Mo rong MVP-2",
    description: "He thong admin quan ly noi dung public.",
    visibility: "visible",
    displayOrder: 10,
    publishedByUserId: "user-1",
    createdAt: new Date("2026-06-20T01:00:00.000Z"),
    updatedAt: new Date("2026-06-25T01:00:00.000Z"),
    publishedAt: new Date("2026-06-25T01:00:00.000Z"),
    ...overrides,
  };
}

test.describe("Team/Timeline management source contracts", () => {
  test("defines schema, migration, actions, route, public helper and revisions", () => {
    const schema = readProjectFile("src/db/schema/team-timeline.ts");
    const schemaIndex = readProjectFile("src/db/schema/index.ts");
    const actionsIndex = readProjectFile("src/actions/index.ts");
    const actionsSource = readProjectFile("src/actions/team-timeline.ts");
    const permissions = readProjectFile("src/server/auth/permissions.ts");
    const revisionTypes = readProjectFile("src/server/revisions/revisions.types.ts");
    const revisionsPage = readProjectFile("src/pages/admin/revisions.astro");
    const adminPage = readProjectFile("src/pages/admin/team-timeline/index.astro");
    const teamForm = readProjectFile(
      "src/components/admin/team-timeline/TeamMemberForm.astro",
    );
    const timelineForm = readProjectFile(
      "src/components/admin/team-timeline/TimelineMilestoneForm.astro",
    );
    const list = readProjectFile(
      "src/components/admin/team-timeline/TeamTimelineList.astro",
    );
    const publishPanel = readProjectFile(
      "src/components/admin/team-timeline/TeamTimelinePublishPanel.astro",
    );
    const publicHelper = readProjectFile("src/server/team-timeline/public.ts");
    const aboutPage = readProjectFile("src/pages/gioi-thieu.astro");
    const migrations = readDrizzleMigrations();

    expect(schema).toContain('pgTable("team_members"');
    expect(schema).toContain('pgTable("published_team_members"');
    expect(schema).toContain('pgTable("timeline_milestones"');
    expect(schema).toContain('pgTable("published_timeline_milestones"');
    expect(schema).toContain("team_members_visibility_check");
    expect(schema).toContain("timeline_milestones_visibility_check");
    expect(schema).toContain('displayOrder: integer("display_order")');
    expect(schema).toContain('expertise: jsonb("expertise")');
    expect(schemaIndex).toContain('export * from "./team-timeline"');
    expect(actionsIndex).toContain("teamTimeline");
    expect(actionsSource).toContain("saveTeamMemberDraft");
    expect(actionsSource).toContain("publishTeamMember");
    expect(actionsSource).toContain("hideTeamMember");
    expect(actionsSource).toContain("archiveTeamMember");
    expect(actionsSource).toContain("unhideTeamMember");
    expect(actionsSource).toContain("saveTimelineMilestoneDraft");
    expect(actionsSource).toContain("publishTimelineMilestone");
    expect(actionsSource).toContain("hideTimelineMilestone");
    expect(actionsSource).toContain("archiveTimelineMilestone");
    expect(actionsSource).toContain("unhideTimelineMilestone");
    expect(actionsSource).toContain("CONTENT_ADMIN_ROLES");
    expect(permissions).toContain("/admin/team-timeline");
    expect(revisionTypes).toContain('"team_member"');
    expect(revisionTypes).toContain('"timeline_milestone"');
    expect(revisionsPage).toContain("team_member");
    expect(revisionsPage).toContain("timeline_milestone");
    expect(adminPage).toContain("getTeamTimelineAdminModel");
    expect(adminPage).toContain("TeamMemberForm");
    expect(adminPage).toContain("TimelineMilestoneForm");
    expect(adminPage).toContain('displayOrder: formString(formData, "displayOrder")');
    expect(teamForm).toContain('name="name"');
    expect(teamForm).toContain('name="roleTitle"');
    expect(teamForm).toContain('name="imageRef"');
    expect(teamForm).toContain('name="expertise"');
    expect(teamForm).toContain('name="shortDescription"');
    expect(teamForm).toContain('name="displayOrder"');
    expect(timelineForm).toContain('name="periodLabel"');
    expect(timelineForm).toContain('name="title"');
    expect(timelineForm).toContain('name="description"');
    expect(timelineForm).toContain('name="displayOrder"');
    expect(list).toContain("AdminEmptyState");
    expect(publishPanel).toContain("hideTeamMember");
    expect(publishPanel).toContain("hideTimelineMilestone");
    expect(publishPanel).toContain("archiveTeamMember");
    expect(publishPanel).toContain("archiveTimelineMilestone");
    expect(publishPanel).toContain("unhideTeamMember");
    expect(publishPanel).toContain("unhideTimelineMilestone");
    expect(publicHelper).toContain("getPublishedTeamMembers");
    expect(publicHelper).toContain("getPublishedTimelineMilestones");
    expect(publicHelper).toContain("publishedTeamMembers");
    expect(publicHelper).toContain("publishedTimelineMilestones");
    expect(publicHelper).not.toContain("@data/content");
    expect(aboutPage).toContain("getPublishedTeamMembers");
    expect(aboutPage).toContain("getPublishedTimelineMilestones");
    expect(aboutPage).toContain("teamCards.length > 0");
    expect(aboutPage).toContain("timelineCards.length > 0");
    expect(migrations).toContain('CREATE TABLE "team_members"');
    expect(migrations).toContain('CREATE TABLE "published_team_members"');
    expect(migrations).toContain('CREATE TABLE "timeline_milestones"');
    expect(migrations).toContain('CREATE TABLE "published_timeline_milestones"');
  });

  test("keeps Team/Timeline management scoped to Admin and Editor", () => {
    expect(canAccessAdminRoute("admin", "/admin/team-timeline")).toBe(true);
    expect(canAccessAdminRoute("editor", "/admin/team-timeline")).toBe(true);
    expect(canAccessAdminRoute("sales", "/admin/team-timeline")).toBe(false);
    expect(canAccessAdminRoute("sales", "/admin/team-timeline/member-a")).toBe(false);
  });
});

test.describe("Team/Timeline schemas and services", () => {
  test("validates image references, order, visibility and normalized expertise", () => {
    const invalidImage = saveTeamMemberDraftSchema.safeParse({
      name: "An",
      roleTitle: "Strategist",
      imageRef: "/assets/profile.pdf",
      expertise: "Strategy, SEO",
      shortDescription: "Mo ta ngan.",
      visibility: "visible",
      displayOrder: 1,
    });
    const blankOrder = saveTeamMemberDraftSchema.safeParse({
      name: "An",
      roleTitle: "Strategist",
      imageRef: "/assets/profile.webp",
      expertise: "Strategy",
      shortDescription: "Mo ta ngan.",
      visibility: "visible",
      displayOrder: "",
    });
    const valid = saveTeamMemberDraftSchema.safeParse({
      name: " An ",
      roleTitle: " Strategist ",
      imageRef: " /assets/profile.webp ",
      expertise: "Strategy\nSEO\nStrategy",
      shortDescription: " Mo ta ngan. ",
      visibility: "visible",
      displayOrder: "10",
    });

    expect(invalidImage.success).toBe(false);
    expect(blankOrder.success).toBe(false);
    expect(valid.success).toBe(true);
    expect(valid.data).toMatchObject({
      name: "An",
      roleTitle: "Strategist",
      imageRef: "/assets/profile.webp",
      expertise: ["Strategy", "SEO"],
      shortDescription: "Mo ta ngan.",
      displayOrder: 10,
    });
  });

  test("validates timeline order without coercing blank input to zero", () => {
    const blankOrder = saveTimelineMilestoneDraftSchema.safeParse({
      periodLabel: "2026",
      title: "MVP-2",
      description: "Admin content surfaces.",
      visibility: "visible",
      displayOrder: "",
    });
    const valid = saveTimelineMilestoneDraftSchema.safeParse({
      periodLabel: " 2026 ",
      title: " MVP-2 ",
      description: " Admin content surfaces. ",
      visibility: "visible",
      displayOrder: "30",
    });

    expect(blankOrder.success).toBe(false);
    expect(valid.success).toBe(true);
    expect(valid.data).toMatchObject({
      periodLabel: "2026",
      title: "MVP-2",
      description: "Admin content surfaces.",
      displayOrder: 30,
    });
  });

  test("saves team and timeline drafts and records entity-specific revisions", async () => {
    const teamMutation = createMutationMock([[]]);
    const timelineMutation = createMutationMock([[]]);
    const revisions: RecordRevisionInput[] = [];

    const teamResult = await saveTeamMemberDraft(
      {
        name: " Nguyen An ",
        roleTitle: " Brand Strategist ",
        imageRef: "/images/team/an.webp",
        expertise: ["Strategy", "SEO"],
        shortDescription: " Xay dung he thong noi dung. ",
        visibility: "visible",
        displayOrder: 10,
      },
      {
        actorUserId: "user-1",
        dbClient: teamMutation.dbClient,
        now: new Date("2026-06-25T01:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );
    const timelineResult = await saveTimelineMilestoneDraft(
      {
        periodLabel: "2026",
        title: "Mo rong MVP-2",
        description: "He thong admin quan ly noi dung public.",
        visibility: "visible",
        displayOrder: 20,
      },
      {
        actorUserId: "user-1",
        dbClient: timelineMutation.dbClient,
        now: new Date("2026-06-25T01:30:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(teamResult.success).toBe(true);
    expect(timelineResult.success).toBe(true);
    expect(flattenInserted(teamMutation.inserted)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Nguyen An",
          roleTitle: "Brand Strategist",
          imageRef: "/images/team/an.webp",
          expertise: ["Strategy", "SEO"],
          displayOrder: 10,
          updatedByUserId: "user-1",
        }),
      ]),
    );
    expect(flattenInserted(timelineMutation.inserted)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          periodLabel: "2026",
          title: "Mo rong MVP-2",
          displayOrder: 20,
          updatedByUserId: "user-1",
        }),
      ]),
    );
    expect(revisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "team_member",
          changeType: "draft_saved",
        }),
        expect.objectContaining({
          entityType: "timeline_milestone",
          changeType: "draft_saved",
        }),
      ]),
    );
  });

  test("blocks publish when required team or timeline content is missing", async () => {
    const teamMutation = createMutationMock([
      [
        getTeamDraftJoinRow({
          name: "",
          roleTitle: "",
          expertise: [],
          shortDescription: "",
        }),
      ],
    ]);
    const timelineMutation = createMutationMock([
      [
        getTimelineDraftJoinRow({
          periodLabel: "",
          title: "",
          description: "",
        }),
      ],
    ]);

    const teamResult = await publishTeamMember(
      { id: "team-brand" },
      { actorUserId: "user-1", dbClient: teamMutation.dbClient },
    );
    const timelineResult = await publishTimelineMilestone(
      { id: "milestone-2026" },
      { actorUserId: "user-1", dbClient: timelineMutation.dbClient },
    );

    expect(teamResult.success).toBe(false);
    expect(teamResult.fieldErrors).toMatchObject({
      name: expect.any(String),
      roleTitle: expect.any(String),
      expertise: expect.any(String),
      shortDescription: expect.any(String),
    });
    expect(timelineResult.success).toBe(false);
    expect(timelineResult.fieldErrors).toMatchObject({
      periodLabel: expect.any(String),
      title: expect.any(String),
      description: expect.any(String),
    });
    expect(teamMutation.inserted).toEqual([]);
    expect(timelineMutation.inserted).toEqual([]);
  });

  test("blocks publish when draft visibility or persisted constraints are invalid", async () => {
    const teamMutation = createMutationMock([
      [
        getTeamDraftJoinRow({
          imageRef: "/assets/profile.pdf",
          displayOrder: 10000,
        }),
      ],
    ]);
    const timelineMutation = createMutationMock([
      [
        getTimelineDraftJoinRow({
          visibility: "draft",
          displayOrder: 10000,
        }),
      ],
    ]);

    const teamResult = await publishTeamMember(
      { id: "team-brand" },
      { actorUserId: "user-1", dbClient: teamMutation.dbClient },
    );
    const timelineResult = await publishTimelineMilestone(
      { id: "milestone-2026" },
      { actorUserId: "user-1", dbClient: timelineMutation.dbClient },
    );

    expect(teamResult.success).toBe(false);
    expect(teamResult.fieldErrors).toMatchObject({
      imageRef: expect.any(String),
      displayOrder: expect.any(String),
    });
    expect(timelineResult.success).toBe(false);
    expect(timelineResult.fieldErrors).toMatchObject({
      visibility: expect.any(String),
      displayOrder: expect.any(String),
    });
    expect(teamMutation.inserted).toEqual([]);
    expect(timelineMutation.inserted).toEqual([]);
  });

  test("publishes visible team and timeline snapshots", async () => {
    const teamMutation = createMutationMock([[getTeamDraftJoinRow()], []]);
    const timelineMutation = createMutationMock([[getTimelineDraftJoinRow()], []]);
    const revisions: RecordRevisionInput[] = [];

    const teamResult = await publishTeamMember(
      { id: "team-brand" },
      {
        actorUserId: "user-1",
        dbClient: teamMutation.dbClient,
        now: new Date("2026-06-25T02:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );
    const timelineResult = await publishTimelineMilestone(
      { id: "milestone-2026" },
      {
        actorUserId: "user-1",
        dbClient: timelineMutation.dbClient,
        now: new Date("2026-06-25T02:30:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(teamResult.success).toBe(true);
    expect(timelineResult.success).toBe(true);
    expect(flattenInserted(teamMutation.inserted)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "team-brand",
          name: "Nguyen An",
          visibility: "visible",
          displayOrder: 20,
          publishedByUserId: "user-1",
        }),
      ]),
    );
    expect(flattenInserted(timelineMutation.inserted)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "milestone-2026",
          periodLabel: "2026",
          visibility: "visible",
          displayOrder: 10,
          publishedByUserId: "user-1",
        }),
      ]),
    );
    expect(teamMutation.updated[0]).toMatchObject({
      publishedByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(timelineMutation.updated[0]).toMatchObject({
      publishedByUserId: "user-1",
      updatedByUserId: "user-1",
    });
    expect(revisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "team_member",
          changeType: "published",
        }),
        expect.objectContaining({
          entityType: "timeline_milestone",
          changeType: "published",
        }),
      ]),
    );
  });

  test("hides published snapshots without deleting draft content", async () => {
    const teamMutation = createMutationMock(
      [
        [getTeamDraftJoinRow({ name: "Dirty Draft Name" })],
        [getPublishedTeamJoinRow({ name: "Published Name" })],
      ],
      [[{ id: "team-brand" }], [{ id: "team-brand" }]],
    );
    const timelineMutation = createMutationMock(
      [
        [getTimelineDraftJoinRow({ title: "Dirty Draft Title" })],
        [getPublishedTimelineJoinRow({ title: "Published Title" })],
      ],
      [[{ id: "milestone-2026" }], [{ id: "milestone-2026" }]],
    );
    const revisions: RecordRevisionInput[] = [];

    const teamResult = await hideTeamMember(
      { id: "team-brand" },
      {
        actorUserId: "user-1",
        dbClient: teamMutation.dbClient,
        now: new Date("2026-06-25T03:00:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );
    const timelineResult = await hideTimelineMilestone(
      { id: "milestone-2026" },
      {
        actorUserId: "user-1",
        dbClient: timelineMutation.dbClient,
        now: new Date("2026-06-25T03:30:00.000Z"),
        recordRevisionFn: async (input) => {
          revisions.push(input);
        },
      },
    );

    expect(teamResult.success).toBe(true);
    expect(timelineResult.success).toBe(true);
    expect(teamMutation.updated[0]).toMatchObject({ visibility: "hidden" });
    expect(teamMutation.updated[1]).toMatchObject({ visibility: "hidden" });
    expect(timelineMutation.updated[0]).toMatchObject({ visibility: "hidden" });
    expect(timelineMutation.updated[1]).toMatchObject({ visibility: "hidden" });
    expect(revisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "team_member",
          changeType: "hidden",
          newSnapshot: expect.objectContaining({
            name: "Published Name",
            visibility: "hidden",
          }),
        }),
        expect.objectContaining({
          entityType: "timeline_milestone",
          changeType: "hidden",
          newSnapshot: expect.objectContaining({
            title: "Published Title",
            visibility: "hidden",
          }),
        }),
      ]),
    );
  });

  test("archives and unhides team and timeline snapshots", async () => {
    const teamArchiveMutation = createMutationMock(
      [[getTeamDraftJoinRow()], [getPublishedTeamJoinRow()]],
      [[{ id: "team-brand" }], [{ id: "team-brand" }]],
    );
    const teamUnhideMutation = createMutationMock(
      [
        [getTeamDraftJoinRow({ visibility: "hidden" })],
        [getPublishedTeamJoinRow({ visibility: "hidden" })],
      ],
      [[{ id: "team-brand" }], [{ id: "team-brand" }]],
    );
    const timelineArchiveMutation = createMutationMock(
      [[getTimelineDraftJoinRow()], [getPublishedTimelineJoinRow()]],
      [[{ id: "milestone-2026" }], [{ id: "milestone-2026" }]],
    );
    const timelineUnhideMutation = createMutationMock(
      [
        [getTimelineDraftJoinRow({ visibility: "hidden" })],
        [getPublishedTimelineJoinRow({ visibility: "hidden" })],
      ],
      [[{ id: "milestone-2026" }], [{ id: "milestone-2026" }]],
    );
    const revisions: RecordRevisionInput[] = [];
    const recordRevisionFn = async (input: RecordRevisionInput) => {
      revisions.push(input);
    };

    const teamArchiveResult = await archiveTeamMember(
      { id: "team-brand" },
      {
        actorUserId: "user-1",
        dbClient: teamArchiveMutation.dbClient,
        recordRevisionFn,
      },
    );
    const teamUnhideResult = await unhideTeamMember(
      { id: "team-brand" },
      {
        actorUserId: "user-1",
        dbClient: teamUnhideMutation.dbClient,
        recordRevisionFn,
      },
    );
    const timelineArchiveResult = await archiveTimelineMilestone(
      { id: "milestone-2026" },
      {
        actorUserId: "user-1",
        dbClient: timelineArchiveMutation.dbClient,
        recordRevisionFn,
      },
    );
    const timelineUnhideResult = await unhideTimelineMilestone(
      { id: "milestone-2026" },
      {
        actorUserId: "user-1",
        dbClient: timelineUnhideMutation.dbClient,
        recordRevisionFn,
      },
    );

    expect(teamArchiveResult.success).toBe(true);
    expect(teamUnhideResult.success).toBe(true);
    expect(timelineArchiveResult.success).toBe(true);
    expect(timelineUnhideResult.success).toBe(true);
    expect(teamArchiveMutation.updated[0]).toMatchObject({ visibility: "archived" });
    expect(teamArchiveMutation.updated[1]).toMatchObject({ visibility: "archived" });
    expect(teamUnhideMutation.updated[0]).toMatchObject({ visibility: "visible" });
    expect(teamUnhideMutation.updated[1]).toMatchObject({ visibility: "visible" });
    expect(timelineArchiveMutation.updated[0]).toMatchObject({
      visibility: "archived",
    });
    expect(timelineArchiveMutation.updated[1]).toMatchObject({
      visibility: "archived",
    });
    expect(timelineUnhideMutation.updated[0]).toMatchObject({
      visibility: "visible",
    });
    expect(timelineUnhideMutation.updated[1]).toMatchObject({
      visibility: "visible",
    });
    expect(revisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityType: "team_member",
          changeType: "archived",
        }),
        expect.objectContaining({
          entityType: "team_member",
          changeType: "unhidden",
        }),
        expect.objectContaining({
          entityType: "timeline_milestone",
          changeType: "archived",
        }),
        expect.objectContaining({
          entityType: "timeline_milestone",
          changeType: "unhidden",
        }),
      ]),
    );
  });
});

test.describe("published Team/Timeline public helpers", () => {
  test("returns fallback source before the first published snapshot", async () => {
    const teamResult = await getPublishedTeamMembers({
      dbClient: createQueuedSelectMock([[]]) as never,
    });
    const timelineResult = await getPublishedTimelineMilestones({
      dbClient: createQueuedSelectMock([[]]) as never,
    });

    expect(teamResult).toEqual({ source: "fallback", items: [] });
    expect(timelineResult).toEqual({ source: "fallback", items: [] });
  });

  test("keeps published source empty when only hidden snapshots remain", async () => {
    const teamResult = await getPublishedTeamMembers({
      dbClient: createQueuedSelectMock([
        [getPublishedTeamJoinRow({ visibility: "hidden" })],
      ]) as never,
    });
    const timelineResult = await getPublishedTimelineMilestones({
      dbClient: createQueuedSelectMock([
        [getPublishedTimelineJoinRow({ visibility: "archived" })],
      ]) as never,
    });

    expect(teamResult).toEqual({ source: "published", items: [] });
    expect(timelineResult).toEqual({ source: "published", items: [] });
  });

  test("returns public-safe visible rows in deterministic order", async () => {
    const teamResult = await getPublishedTeamMembers({
      dbClient: createQueuedSelectMock([
        [
          getPublishedTeamJoinRow({
            id: "team-b",
            name: "Binh",
            displayOrder: 2,
          }),
          getPublishedTeamJoinRow({
            id: "team-a",
            name: "An",
            displayOrder: 2,
          }),
          getPublishedTeamJoinRow({
            id: "team-hidden",
            name: "Hidden",
            visibility: "hidden",
            displayOrder: 1,
          }),
        ],
      ]) as never,
    });
    const timelineResult = await getPublishedTimelineMilestones({
      dbClient: createQueuedSelectMock([
        [
          getPublishedTimelineJoinRow({
            id: "mile-b",
            periodLabel: "2026",
            title: "Beta",
            displayOrder: 2,
          }),
          getPublishedTimelineJoinRow({
            id: "mile-a",
            periodLabel: "2026",
            title: "Alpha",
            displayOrder: 2,
          }),
        ],
      ]) as never,
    });

    expect(teamResult.source).toBe("published");
    expect(teamResult.items.map((item) => item.name)).toEqual(["An", "Binh"]);
    expect(teamResult.items[0]).not.toHaveProperty("id");
    expect(timelineResult.source).toBe("published");
    expect(timelineResult.items.map((item) => item.title)).toEqual([
      "Alpha",
      "Beta",
    ]);
    expect(timelineResult.items[0]).not.toHaveProperty("id");
  });
});
