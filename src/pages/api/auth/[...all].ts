import type { APIRoute } from "astro";

import { getAuth } from "@server/auth/config";

export const prerender = false;

export const ALL: APIRoute = ({ request }) => {
  return getAuth().handler(request);
};
