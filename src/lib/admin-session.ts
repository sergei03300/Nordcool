import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifySession } from "./admin-auth";

/** True when the request carries a valid admin session cookie. */
export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(ADMIN_COOKIE)?.value);
}

/** For server actions: the proxy guards pages, but actions can be called directly, so each checks again. */
export async function assertAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new Error("Unauthorized");
}
