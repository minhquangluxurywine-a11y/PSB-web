import { getAuth } from "./config";

export type CurrentSession = Awaited<
  ReturnType<ReturnType<typeof getAuth>["api"]["getSession"]>
>;

export async function getCurrentSession(headers: Headers) {
  return getAuth().api.getSession({ headers });
}
