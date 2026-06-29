import type { APIRoute } from "astro";

import { getAuth } from "@server/auth/config";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const result = await getAuth().api.signOut({
    headers: request.headers,
    returnHeaders: true,
  });

  const response = new Response(null, {
    status: 303,
    headers: { Location: "/admin/login" },
  });

  result.headers?.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") {
      response.headers.append(key, value);
    }
  });
  response.headers.set("Cache-Control", "no-store");

  return response;
};

export const GET: APIRoute = async () =>
  new Response(null, {
    status: 303,
    headers: {
      Location: "/admin",
      "Cache-Control": "no-store",
    },
  });
