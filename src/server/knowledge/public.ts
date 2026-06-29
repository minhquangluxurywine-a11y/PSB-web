import {
  and,
  asc,
  desc,
  eq,
  ilike,
  isNotNull,
  lte,
  or,
  type SQL,
} from "drizzle-orm";

import {
  articles as fallbackArticles,
  categories as fallbackCategoryNames,
} from "@data/content";
import { db } from "@db/client";
import { knowledgeCategories, publishedKnowledgeArticles } from "@db/schema/knowledge";
import type {
  KnowledgeCategoryRow,
  PublicKnowledgeArticle,
  PublicKnowledgeArticlesModel,
  PublicKnowledgeCategoriesModel,
  PublicKnowledgeCategory,
} from "./knowledge.types";

type KnowledgeSelectClient = Pick<typeof db, "select">;

interface PublicKnowledgeCategoryOptions {
  dbClient?: KnowledgeSelectClient;
}

interface PublicKnowledgeArticleOptions {
  dbClient?: KnowledgeSelectClient;
  now?: Date;
  search?: string | null;
  categorySlug?: string | null;
}

type PublicKnowledgeArticleRow = {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  status: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: Date;
  categoryName: string | null;
  categorySlug: string | null;
  categoryVisibility: string | null;
};

function slugifyFallback(value: string, index: number) {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
    .replace(/\u0110/g, "d")
    .toLocaleLowerCase("vi-VN")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return slug || `category-${index + 1}`;
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeSearchText(value: string | null | undefined) {
  return normalizeOptionalText(value).toLocaleLowerCase("vi-VN");
}

function getArticleFilterState(options: PublicKnowledgeArticleOptions) {
  const search = normalizeOptionalText(options.search);
  const categorySlug = normalizeOptionalText(options.categorySlug);

  return {
    search,
    categorySlug,
    hasActiveFilters: Boolean(search || categorySlug),
  };
}

function getFallbackCategories(): PublicKnowledgeCategoriesModel {
  return {
    source: "fallback",
    items: fallbackCategoryNames.map((name, index) => ({
      id: `fallback-knowledge-category-${index}`,
      name,
      slug: slugifyFallback(name, index),
    })),
  };
}

function toPublicCategory(row: KnowledgeCategoryRow): PublicKnowledgeCategory {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
  };
}

function matchesPublicArticleFilters(
  row: Pick<
    PublicKnowledgeArticleRow,
    | "title"
    | "slug"
    | "categoryName"
    | "categorySlug"
    | "excerpt"
    | "seoTitle"
    | "metaDescription"
  >,
  search: string,
  categorySlug: string,
) {
  if (categorySlug && normalizeOptionalText(row.categorySlug) !== categorySlug) {
    return false;
  }

  if (!search) {
    return true;
  }

  const normalizedSearch = normalizeSearchText(search);

  return [
    row.title,
    row.slug,
    row.categoryName,
    row.categorySlug,
    row.excerpt,
    row.seoTitle,
    row.metaDescription,
  ].some((value) => normalizeSearchText(value).includes(normalizedSearch));
}

function getFallbackArticles(
  options: PublicKnowledgeArticleOptions = {},
): PublicKnowledgeArticlesModel {
  const { search, categorySlug, hasActiveFilters } = getArticleFilterState(options);
  const items = fallbackArticles
    .map((article, index) => {
      const slug = slugifyFallback(article.title, index);
      const fallbackCategorySlug = slugifyFallback(article.category, index);

      return {
        id: `fallback-knowledge-article-${index}`,
        title: article.title,
        slug,
        href: "#",
        categoryId: `fallback-knowledge-category-${index}`,
        categoryName: article.category,
        categorySlug: fallbackCategorySlug,
        excerpt: article.excerpt,
        content: article.excerpt,
        featuredImageRef: "",
        seoTitle: article.title,
        metaDescription: article.excerpt,
        isFeatured: false,
        featuredOrder: null,
        publishedAt: new Date(0),
      };
    })
    .filter((article) => matchesPublicArticleFilters(article, search, categorySlug));

  return {
    source: "fallback",
    items,
    totalCount: items.length,
    hasActiveFilters,
  };
}

function getFallbackFeaturedArticles(): PublicKnowledgeArticlesModel {
  const fallback = getFallbackArticles();

  return {
    source: "fallback",
    items: fallback.items.slice(0, 3),
    totalCount: Math.min(3, fallback.items.length),
    hasActiveFilters: false,
  };
}

function isPublicArticleRow(row: PublicKnowledgeArticleRow, now: Date) {
  return (
    row.status === "published" &&
    row.publishedAt instanceof Date &&
    row.publishedAt <= now &&
    row.categoryVisibility === "visible"
  );
}

function toPublicArticle(row: PublicKnowledgeArticleRow): PublicKnowledgeArticle {
  return {
    id: row.id,
    title: normalizeOptionalText(row.title),
    slug: normalizeOptionalText(row.slug),
    href: `/kien-thuc/${normalizeOptionalText(row.slug)}`,
    categoryId: row.categoryId,
    categoryName: normalizeOptionalText(row.categoryName) || "Knowledge",
    categorySlug: normalizeOptionalText(row.categorySlug),
    excerpt: normalizeOptionalText(row.excerpt),
    content: normalizeOptionalText(row.content),
    featuredImageRef: normalizeOptionalText(row.featuredImageRef),
    seoTitle: normalizeOptionalText(row.seoTitle),
    metaDescription: normalizeOptionalText(row.metaDescription),
    isFeatured: row.isFeatured,
    featuredOrder: row.featuredOrder,
    publishedAt: row.publishedAt,
  };
}

function selectPublicArticleRows(dbClient: KnowledgeSelectClient) {
  return dbClient
    .select({
      id: publishedKnowledgeArticles.id,
      title: publishedKnowledgeArticles.title,
      slug: publishedKnowledgeArticles.slug,
      categoryId: publishedKnowledgeArticles.categoryId,
      excerpt: publishedKnowledgeArticles.excerpt,
      content: publishedKnowledgeArticles.content,
      featuredImageRef: publishedKnowledgeArticles.featuredImageRef,
      seoTitle: publishedKnowledgeArticles.seoTitle,
      metaDescription: publishedKnowledgeArticles.metaDescription,
      status: publishedKnowledgeArticles.status,
      isFeatured: publishedKnowledgeArticles.isFeatured,
      featuredOrder: publishedKnowledgeArticles.featuredOrder,
      publishedAt: publishedKnowledgeArticles.publishedAt,
      categoryName: knowledgeCategories.name,
      categorySlug: knowledgeCategories.slug,
      categoryVisibility: knowledgeCategories.visibility,
    })
    .from(publishedKnowledgeArticles)
    .innerJoin(
      knowledgeCategories,
      eq(publishedKnowledgeArticles.categoryId, knowledgeCategories.id),
    );
}

function getPublicArticleConditions(
  now: Date,
  search: string,
  categorySlug: string,
) {
  const conditions: SQL<unknown>[] = [
    eq(publishedKnowledgeArticles.status, "published"),
    isNotNull(publishedKnowledgeArticles.publishedAt),
    lte(publishedKnowledgeArticles.publishedAt, now),
    eq(knowledgeCategories.visibility, "visible"),
  ];

  if (categorySlug) {
    conditions.push(eq(knowledgeCategories.slug, categorySlug));
  }

  if (search) {
    const searchPattern = `%${search}%`;
    const searchCondition = or(
      ilike(publishedKnowledgeArticles.title, searchPattern),
      ilike(publishedKnowledgeArticles.slug, searchPattern),
      ilike(publishedKnowledgeArticles.excerpt, searchPattern),
      ilike(publishedKnowledgeArticles.seoTitle, searchPattern),
      ilike(publishedKnowledgeArticles.metaDescription, searchPattern),
      ilike(knowledgeCategories.name, searchPattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return conditions;
}

async function getOrderedPublicArticleRows(
  dbClient: KnowledgeSelectClient,
  conditions: SQL<unknown>[],
) {
  return (await selectPublicArticleRows(dbClient)
    .where(and(...conditions)!)
    .orderBy(
      desc(publishedKnowledgeArticles.publishedAt),
      asc(publishedKnowledgeArticles.title),
      asc(publishedKnowledgeArticles.id),
    )) as PublicKnowledgeArticleRow[];
}

function getNoMatchPublicArticles(
  hasActiveFilters: boolean,
): PublicKnowledgeArticlesModel {
  return {
    source: "published",
    items: [],
    totalCount: 0,
    hasActiveFilters,
  };
}

export async function getPublicKnowledgeCategories(
  options: PublicKnowledgeCategoryOptions = {},
): Promise<PublicKnowledgeCategoriesModel> {
  const dbClient = options.dbClient ?? db;
  let rows: KnowledgeCategoryRow[];

  try {
    rows = (await dbClient
      .select({
        id: knowledgeCategories.id,
        name: knowledgeCategories.name,
        nameKey: knowledgeCategories.nameKey,
        slug: knowledgeCategories.slug,
        visibility: knowledgeCategories.visibility,
        displayOrder: knowledgeCategories.displayOrder,
        updatedByUserId: knowledgeCategories.updatedByUserId,
        createdAt: knowledgeCategories.createdAt,
        updatedAt: knowledgeCategories.updatedAt,
      })
      .from(knowledgeCategories)
      .orderBy(
        asc(knowledgeCategories.displayOrder),
        asc(knowledgeCategories.name),
        asc(knowledgeCategories.id),
      )) as KnowledgeCategoryRow[];
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackCategories();
    }

    throw error;
  }

  if (rows.length === 0) {
    return getFallbackCategories();
  }

  return {
    source: "persisted",
    items: rows
      .filter((row) => row.visibility === "visible")
      .map(toPublicCategory),
  };
}

export async function getPublicKnowledgeArticles(
  options: PublicKnowledgeArticleOptions = {},
): Promise<PublicKnowledgeArticlesModel> {
  const dbClient = options.dbClient ?? db;
  const now = options.now ?? new Date();
  const { search, categorySlug, hasActiveFilters } = getArticleFilterState(options);
  const conditions = getPublicArticleConditions(now, search, categorySlug);
  let rows: PublicKnowledgeArticleRow[];

  try {
    rows = await getOrderedPublicArticleRows(dbClient, conditions);
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackArticles(options);
    }

    throw error;
  }

  if (rows.length === 0) {
    if (!hasActiveFilters) {
      return getFallbackArticles();
    }

    let publicSafeRows: PublicKnowledgeArticleRow[];

    try {
      publicSafeRows = await getOrderedPublicArticleRows(
        dbClient,
        getPublicArticleConditions(now, "", ""),
      );
    } catch (error) {
      if (!options.dbClient) {
        return getFallbackArticles(options);
      }

      throw error;
    }

    return publicSafeRows.some((row) => isPublicArticleRow(row, now))
      ? getNoMatchPublicArticles(hasActiveFilters)
      : getFallbackArticles(options);
  }

  const items = rows
    .filter((row) => isPublicArticleRow(row, now))
    .filter((row) => matchesPublicArticleFilters(row, search, categorySlug))
    .map(toPublicArticle);

  if (items.length === 0) {
    if (!hasActiveFilters) {
      return getFallbackArticles();
    }

    let publicSafeRows: PublicKnowledgeArticleRow[];

    try {
      publicSafeRows = await getOrderedPublicArticleRows(
        dbClient,
        getPublicArticleConditions(now, "", ""),
      );
    } catch (error) {
      if (!options.dbClient) {
        return getFallbackArticles(options);
      }

      throw error;
    }

    return publicSafeRows.some((row) => isPublicArticleRow(row, now))
      ? getNoMatchPublicArticles(hasActiveFilters)
      : getFallbackArticles(options);
  }

  return {
    source: "published",
    items,
    totalCount: items.length,
    hasActiveFilters,
  };
}

export async function getPublicFeaturedKnowledgeArticles(
  options: PublicKnowledgeArticleOptions = {},
): Promise<PublicKnowledgeArticlesModel> {
  const dbClient = options.dbClient ?? db;
  const now = options.now ?? new Date();
  let rows: PublicKnowledgeArticleRow[];

  try {
    rows = (await selectPublicArticleRows(dbClient)
      .where(and(
        eq(publishedKnowledgeArticles.isFeatured, true),
        eq(publishedKnowledgeArticles.status, "published"),
        isNotNull(publishedKnowledgeArticles.publishedAt),
        lte(publishedKnowledgeArticles.publishedAt, now),
        eq(knowledgeCategories.visibility, "visible"),
      )!)
      .orderBy(
        asc(publishedKnowledgeArticles.featuredOrder),
        desc(publishedKnowledgeArticles.publishedAt),
        asc(publishedKnowledgeArticles.title),
        asc(publishedKnowledgeArticles.id),
      )
      .limit(3)) as PublicKnowledgeArticleRow[];
  } catch (error) {
    if (!options.dbClient) {
      return getFallbackFeaturedArticles();
    }

    throw error;
  }

  if (rows.length === 0) {
    return getFallbackFeaturedArticles();
  }

  const items = rows
    .filter((row) => row.isFeatured && isPublicArticleRow(row, now))
    .slice(0, 3)
    .map(toPublicArticle);

  if (items.length === 0) {
    return getFallbackFeaturedArticles();
  }

  return {
    source: "published",
    items,
    totalCount: items.length,
    hasActiveFilters: false,
  };
}

export async function getPublicKnowledgeArticleBySlug(
  slug: string,
  options: PublicKnowledgeArticleOptions = {},
): Promise<PublicKnowledgeArticle | null> {
  const dbClient = options.dbClient ?? db;
  const now = options.now ?? new Date();
  const normalizedSlug = slug.trim();

  if (!normalizedSlug) {
    return null;
  }

  let rows: PublicKnowledgeArticleRow[];

  try {
    rows = (await selectPublicArticleRows(dbClient)
      .where(and(
        eq(publishedKnowledgeArticles.slug, normalizedSlug),
        eq(publishedKnowledgeArticles.status, "published"),
        isNotNull(publishedKnowledgeArticles.publishedAt),
        lte(publishedKnowledgeArticles.publishedAt, now),
        eq(knowledgeCategories.visibility, "visible"),
      )!)
      .limit(1)) as PublicKnowledgeArticleRow[];
  } catch (error) {
    if (!options.dbClient) {
      return null;
    }

    throw error;
  }

  const row = rows.find((item) => item.slug === normalizedSlug) ?? null;

  return row && isPublicArticleRow(row, now) ? toPublicArticle(row) : null;
}
