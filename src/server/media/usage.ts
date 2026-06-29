import { db } from "@db/client";
import { freeResources, publishedFreeResources } from "@db/schema/free-resources";
import { knowledgeArticles, publishedKnowledgeArticles } from "@db/schema/knowledge";
import { pages, publishedPages } from "@db/schema/pages";
import { publishedSampleWebsites, sampleWebsites } from "@db/schema/samples";
import { publishedTeamMembers, teamMembers } from "@db/schema/team-timeline";
import {
  getPageSectionDefinitionMap,
  resolvePageSectionsDraft,
} from "@server/content/page-sections";
import { isFixedPublicPageKey } from "@server/content/page-registry";
import type {
  MediaUsageLocation,
  MediaUsageSummary,
} from "./media.types";

interface MediaReferenceTarget {
  reference: string;
  publicPath?: string | null;
}

type MediaUsageDbClient = Pick<typeof db, "select">;

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

const mediaReferenceFieldKeys = new Set([
  "mediaRef",
  "reference",
  "imageRef",
  "heroMediaRef",
  "featuredImageRef",
  "thumbnailRef",
  "desktopImageRef",
  "mobileImageRef",
  "fileRef",
]);

function isKnownMediaReferenceField(key: string | null | undefined) {
  return Boolean(key && mediaReferenceFieldKeys.has(key));
}

export function getMediaReferenceTargets(asset: MediaReferenceTarget) {
  return [
    normalizeText(asset.reference),
    normalizeText(asset.publicPath),
  ].filter((value, index, values) => value && values.indexOf(value) === index);
}

export function containsMediaReference(
  value: unknown,
  references: readonly string[],
  fieldKey?: string,
): boolean {
  if (typeof value === "string") {
    return isKnownMediaReferenceField(fieldKey) && references.includes(value.trim());
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsMediaReference(item, references, fieldKey));
  }

  if (value && typeof value === "object") {
    return Object.entries(value).some(([key, item]) =>
      containsMediaReference(item, references, key),
    );
  }

  return false;
}

function matchesKnownReference(value: string | null | undefined, references: readonly string[]) {
  return references.includes(normalizeText(value));
}

function containsPageSectionsMediaReference(
  pageSlug: string,
  sections: unknown,
  references: readonly string[],
) {
  if (!isFixedPublicPageKey(pageSlug)) {
    return false;
  }

  const sectionsState = resolvePageSectionsDraft(pageSlug, sections);
  const definitionsByKey = getPageSectionDefinitionMap(pageSlug);

  for (const section of sectionsState.sections) {
    const definition = definitionsByKey.get(section.key);

    if (!definition) {
      continue;
    }

    for (const field of definition.fields) {
      if (
        field.type === "mediaRef" &&
        matchesKnownReference(section.fields[field.key], references)
      ) {
        return true;
      }
    }

    for (const item of section.items ?? []) {
      const itemDefinition = definition.items?.find(
        (candidate) => candidate.id === item.id,
      );

      if (!itemDefinition) {
        continue;
      }

      for (const field of itemDefinition.fields) {
        if (
          field.type === "mediaRef" &&
          matchesKnownReference(item.fields[field.key], references)
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

function getUsageLabel(location: MediaUsageLocation) {
  const entityLabel = location.entityLabel || location.entityId;
  const prefix =
    location.entityType === "page_content"
      ? "Page Content"
      : location.entityType === "knowledge_article"
        ? "Knowledge Article"
        : location.entityType === "sample_website"
          ? "Sample Website"
          : location.entityType === "team_member"
            ? "Team"
            : "Free Resource";

  return `${prefix}: ${entityLabel} - ${location.fieldLabel}`;
}

export function summarizeMediaUsage(
  locations: MediaUsageLocation[],
): MediaUsageSummary {
  const publishedLabels = locations
    .filter((location) => location.source === "published")
    .map(getUsageLabel);
  const draftLabels = locations
    .filter((location) => location.source === "draft")
    .map(getUsageLabel);

  return {
    hasPublishedUsage: publishedLabels.length > 0,
    hasDraftUsage: draftLabels.length > 0,
    deleteBlocked: publishedLabels.length > 0 || draftLabels.length > 0,
    publishedLabels,
    draftLabels,
  };
}

export async function getMediaAssetUsage(
  asset: MediaReferenceTarget,
  { dbClient = db }: { dbClient?: MediaUsageDbClient } = {},
): Promise<MediaUsageLocation[]> {
  const references = getMediaReferenceTargets(asset);

  if (references.length === 0) {
    return [];
  }

  const locations: MediaUsageLocation[] = [];

  const publishedPageRows = await dbClient
    .select({
      id: publishedPages.id,
      slug: publishedPages.slug,
      label: publishedPages.label,
      heroMediaRef: publishedPages.heroMediaRef,
      sectionsPublished: publishedPages.sectionsPublished,
    })
    .from(publishedPages);

  for (const row of publishedPageRows) {
    if (matchesKnownReference(row.heroMediaRef, references)) {
      locations.push({
        source: "published",
        entityType: "page_content",
        entityId: row.id,
        entityLabel: row.label,
        fieldLabel: "Hero media",
      });
    }

    if (
      containsPageSectionsMediaReference(
        row.slug,
        row.sectionsPublished,
        references,
      )
    ) {
      locations.push({
        source: "published",
        entityType: "page_content",
        entityId: row.id,
        entityLabel: row.label,
        fieldLabel: "Page sections",
      });
    }
  }

  const draftPageRows = await dbClient
    .select({
      id: pages.id,
      slug: pages.slug,
      label: pages.label,
      heroMediaRef: pages.heroMediaRef,
      sectionsDraft: pages.sectionsDraft,
    })
    .from(pages);

  for (const row of draftPageRows) {
    if (matchesKnownReference(row.heroMediaRef, references)) {
      locations.push({
        source: "draft",
        entityType: "page_content",
        entityId: row.id,
        entityLabel: row.label,
        fieldLabel: "Hero media draft",
      });
    }

    if (
      containsPageSectionsMediaReference(row.slug, row.sectionsDraft, references)
    ) {
      locations.push({
        source: "draft",
        entityType: "page_content",
        entityId: row.id,
        entityLabel: row.label,
        fieldLabel: "Page sections draft",
      });
    }
  }

  const publishedArticles = await dbClient
    .select({
      id: publishedKnowledgeArticles.id,
      title: publishedKnowledgeArticles.title,
      featuredImageRef: publishedKnowledgeArticles.featuredImageRef,
    })
    .from(publishedKnowledgeArticles);

  for (const row of publishedArticles) {
    if (matchesKnownReference(row.featuredImageRef, references)) {
      locations.push({
        source: "published",
        entityType: "knowledge_article",
        entityId: row.id,
        entityLabel: row.title,
        fieldLabel: "Featured image",
      });
    }
  }

  const draftArticles = await dbClient
    .select({
      id: knowledgeArticles.id,
      title: knowledgeArticles.title,
      featuredImageRef: knowledgeArticles.featuredImageRef,
    })
    .from(knowledgeArticles);

  for (const row of draftArticles) {
    if (matchesKnownReference(row.featuredImageRef, references)) {
      locations.push({
        source: "draft",
        entityType: "knowledge_article",
        entityId: row.id,
        entityLabel: row.title,
        fieldLabel: "Featured image draft",
      });
    }
  }

  const sampleFields = [
    ["thumbnailRef", "Thumbnail"] as const,
    ["desktopImageRef", "Desktop image"] as const,
    ["mobileImageRef", "Mobile image"] as const,
  ];
  const publishedSamples = await dbClient
    .select({
      id: publishedSampleWebsites.id,
      name: publishedSampleWebsites.name,
      thumbnailRef: publishedSampleWebsites.thumbnailRef,
      desktopImageRef: publishedSampleWebsites.desktopImageRef,
      mobileImageRef: publishedSampleWebsites.mobileImageRef,
    })
    .from(publishedSampleWebsites);

  for (const row of publishedSamples) {
    for (const [field, label] of sampleFields) {
      if (matchesKnownReference(row[field], references)) {
        locations.push({
          source: "published",
          entityType: "sample_website",
          entityId: row.id,
          entityLabel: row.name ?? row.id,
          fieldLabel: label,
        });
      }
    }
  }

  const draftSamples = await dbClient
    .select({
      id: sampleWebsites.id,
      name: sampleWebsites.name,
      thumbnailRef: sampleWebsites.thumbnailRef,
      desktopImageRef: sampleWebsites.desktopImageRef,
      mobileImageRef: sampleWebsites.mobileImageRef,
    })
    .from(sampleWebsites);

  for (const row of draftSamples) {
    for (const [field, label] of sampleFields) {
      if (matchesKnownReference(row[field], references)) {
        locations.push({
          source: "draft",
          entityType: "sample_website",
          entityId: row.id,
          entityLabel: row.name ?? row.id,
          fieldLabel: `${label} draft`,
        });
      }
    }
  }

  const publishedTeamRows = await dbClient
    .select({
      id: publishedTeamMembers.id,
      name: publishedTeamMembers.name,
      imageRef: publishedTeamMembers.imageRef,
    })
    .from(publishedTeamMembers);

  for (const row of publishedTeamRows) {
    if (matchesKnownReference(row.imageRef, references)) {
      locations.push({
        source: "published",
        entityType: "team_member",
        entityId: row.id,
        entityLabel: row.name,
        fieldLabel: "Image reference",
      });
    }
  }

  const draftTeamRows = await dbClient
    .select({
      id: teamMembers.id,
      name: teamMembers.name,
      imageRef: teamMembers.imageRef,
    })
    .from(teamMembers);

  for (const row of draftTeamRows) {
    if (matchesKnownReference(row.imageRef, references)) {
      locations.push({
        source: "draft",
        entityType: "team_member",
        entityId: row.id,
        entityLabel: row.name,
        fieldLabel: "Image reference draft",
      });
    }
  }

  const publishedFreeResourceRows = await dbClient
    .select({
      id: publishedFreeResources.id,
      name: publishedFreeResources.name,
      fileRef: publishedFreeResources.fileRef,
    })
    .from(publishedFreeResources);

  for (const row of publishedFreeResourceRows) {
    if (matchesKnownReference(row.fileRef, references)) {
      locations.push({
        source: "published",
        entityType: "free_resource",
        entityId: row.id,
        entityLabel: row.name ?? row.id,
        fieldLabel: "PDF file",
      });
    }
  }

  const draftFreeResourceRows = await dbClient
    .select({
      id: freeResources.id,
      name: freeResources.name,
      fileRef: freeResources.fileRef,
    })
    .from(freeResources);

  for (const row of draftFreeResourceRows) {
    if (matchesKnownReference(row.fileRef, references)) {
      locations.push({
        source: "draft",
        entityType: "free_resource",
        entityId: row.id,
        entityLabel: row.name ?? row.id,
        fieldLabel: "PDF file draft",
      });
    }
  }

  return locations;
}
