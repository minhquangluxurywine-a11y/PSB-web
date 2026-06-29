import { ActionError, defineAction } from "astro:actions";

import { requireRole } from "@server/auth/guards";
import { CONTENT_ADMIN_ROLES } from "@server/auth/permissions";
import type { SessionWithRole } from "@server/auth/roles";
import type { CurrentSession } from "@server/auth/session";
import {
  archiveKnowledgeCategorySchema,
  publishKnowledgeArticleSchema,
  saveFeaturedKnowledgeArticlesSchema,
  saveKnowledgeArticleDraftSchema,
  saveKnowledgeCategorySchema,
} from "@server/knowledge/schemas";
import {
  archiveKnowledgeCategory,
  publishKnowledgeArticle,
  saveFeaturedKnowledgeArticles,
  saveKnowledgeArticleDraft,
  saveKnowledgeCategory,
} from "@server/knowledge/service";

async function requireKnowledgeAction(
  headers: Headers,
  message = "No permission to update knowledge categories.",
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

export const knowledge = {
  saveFeaturedKnowledgeArticles: defineAction({
    accept: "form",
    input: saveFeaturedKnowledgeArticlesSchema,
    handler: async (input, context) => {
      const session = (await requireKnowledgeAction(
        context.request.headers,
        "No permission to change featured knowledge articles.",
      )) as SessionWithRole<CurrentSession>;

      return saveFeaturedKnowledgeArticles(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  publishKnowledgeArticle: defineAction({
    accept: "form",
    input: publishKnowledgeArticleSchema,
    handler: async (input, context) => {
      const session = (await requireKnowledgeAction(
        context.request.headers,
        "No permission to publish knowledge articles.",
      )) as SessionWithRole<CurrentSession>;

      return publishKnowledgeArticle(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  saveKnowledgeArticleDraft: defineAction({
    accept: "form",
    input: saveKnowledgeArticleDraftSchema,
    handler: async (input, context) => {
      const session = (await requireKnowledgeAction(
        context.request.headers,
        "No permission to save knowledge articles.",
      )) as SessionWithRole<CurrentSession>;

      return saveKnowledgeArticleDraft(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  saveKnowledgeCategory: defineAction({
    accept: "form",
    input: saveKnowledgeCategorySchema,
    handler: async (input, context) => {
      const session = (await requireKnowledgeAction(
        context.request.headers,
        "No permission to save knowledge categories.",
      )) as SessionWithRole<CurrentSession>;

      return saveKnowledgeCategory(input, {
        actorUserId: session.user.id,
      });
    },
  }),
  archiveKnowledgeCategory: defineAction({
    accept: "form",
    input: archiveKnowledgeCategorySchema,
    handler: async (input, context) => {
      const session = (await requireKnowledgeAction(
        context.request.headers,
        "No permission to archive knowledge categories.",
      )) as SessionWithRole<CurrentSession>;

      return archiveKnowledgeCategory(input, {
        actorUserId: session.user.id,
      });
    },
  }),
};
