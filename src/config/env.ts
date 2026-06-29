import "dotenv/config";

import { z } from "zod";

const exampleSecret = "replace-with-at-least-32-random-characters";

function parseUrl(value: string) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function urlString(message: string) {
  return z.string().refine((value) => Boolean(parseUrl(value)), message);
}

function postgresUrl(message: string) {
  return urlString(message).refine((value) => {
    const url = parseUrl(value);
    return url?.protocol === "postgresql:" || url?.protocol === "postgres:";
  }, message);
}

function originUrl(message: string) {
  return urlString(message).refine((value) => {
    const url = parseUrl(value);
    if (!url) {
      return false;
    }

    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hash === ""
    );
  }, message);
}

function nonExampleSecret(message: string) {
  return z.string().min(32, message).refine((value) => {
    return value !== exampleSecret;
  }, "BETTER_AUTH_SECRET must be changed from the example value");
}

const serverEnvSchema = z.object({
  DATABASE_URL: postgresUrl("DATABASE_URL must be a valid PostgreSQL URL"),
  BETTER_AUTH_SECRET: nonExampleSecret(
    "BETTER_AUTH_SECRET must be at least 32 characters",
  ),
  BETTER_AUTH_URL: originUrl("BETTER_AUTH_URL must be a valid origin URL"),
  MEDIA_UPLOAD_DIR: z.string().optional().default("public/assets/uploads"),
  MEDIA_PUBLIC_BASE_PATH: z.string().optional().default("/assets/uploads"),
  MEDIA_MAX_IMAGE_BYTES: z.string().optional().default("5242880"),
  MEDIA_MAX_DOCUMENT_BYTES: z.string().optional().default("20971520"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv() {
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment: ${details}`);
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}
