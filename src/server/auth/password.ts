import { hashPassword } from "better-auth/crypto";

export function hashInternalPassword(password: string) {
  return hashPassword(password);
}
