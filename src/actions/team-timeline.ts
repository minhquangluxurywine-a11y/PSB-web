import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  archiveTeamMemberSchema,
  archiveTimelineMilestoneSchema,
  hideTeamMemberSchema,
  hideTimelineMilestoneSchema,
  publishTeamMemberSchema,
  publishTimelineMilestoneSchema,
  saveTeamMemberDraftSchema,
  saveTimelineMilestoneDraftSchema,
  unhideTeamMemberSchema,
  unhideTimelineMilestoneSchema,
} from "@server/team-timeline/schemas";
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
} from "@server/team-timeline/service";

async function requireTeamTimelineAction(
  headers: Headers,
  message = "Khong co quyen cap nhat Team/Timeline.",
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

export const teamTimeline = {
  saveTeamMemberDraft: defineAction({
    accept: "form",
    input: saveTeamMemberDraftSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen luu team member.",
      )) as SessionWithRole<CurrentSession>;

      return saveTeamMemberDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishTeamMember: defineAction({
    accept: "form",
    input: publishTeamMemberSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen publish team member.",
      )) as SessionWithRole<CurrentSession>;

      return publishTeamMember(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  hideTeamMember: defineAction({
    accept: "form",
    input: hideTeamMemberSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen an team member.",
      )) as SessionWithRole<CurrentSession>;

      return hideTeamMember(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveTeamMember: defineAction({
    accept: "form",
    input: archiveTeamMemberSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen luu tru team member.",
      )) as SessionWithRole<CurrentSession>;

      return archiveTeamMember(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  unhideTeamMember: defineAction({
    accept: "form",
    input: unhideTeamMemberSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen hien lai team member.",
      )) as SessionWithRole<CurrentSession>;

      return unhideTeamMember(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  saveTimelineMilestoneDraft: defineAction({
    accept: "form",
    input: saveTimelineMilestoneDraftSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen luu timeline milestone.",
      )) as SessionWithRole<CurrentSession>;

      return saveTimelineMilestoneDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishTimelineMilestone: defineAction({
    accept: "form",
    input: publishTimelineMilestoneSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen publish timeline milestone.",
      )) as SessionWithRole<CurrentSession>;

      return publishTimelineMilestone(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  hideTimelineMilestone: defineAction({
    accept: "form",
    input: hideTimelineMilestoneSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen an timeline milestone.",
      )) as SessionWithRole<CurrentSession>;

      return hideTimelineMilestone(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveTimelineMilestone: defineAction({
    accept: "form",
    input: archiveTimelineMilestoneSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen luu tru timeline milestone.",
      )) as SessionWithRole<CurrentSession>;

      return archiveTimelineMilestone(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  unhideTimelineMilestone: defineAction({
    accept: "form",
    input: unhideTimelineMilestoneSchema,
    handler: async (input, context) => {
      const session = (await requireTeamTimelineAction(
        context.request.headers,
        "Khong co quyen hien lai timeline milestone.",
      )) as SessionWithRole<CurrentSession>;

      return unhideTimelineMilestone(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
