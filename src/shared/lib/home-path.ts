import type { SessionUser } from "./store";

/** Where a signed-in user starts: platform staff → admin panel, everyone else → app. */
export function homePathFor(user: Pick<SessionUser, "platformRole"> | null | undefined): "/admin" | "/app" {
  return user?.platformRole ? "/admin" : "/app";
}
