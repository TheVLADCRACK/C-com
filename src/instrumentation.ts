/** Toute erreur serveur non interceptée arrive dans la console d'administration (Surveillance). */
export async function onRequestError(err: unknown, request: { path: string }, context: { routePath: string; routeType: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("@/server/errors");
  await logError(context.routeType, err instanceof Error ? err.message : String(err), context.routePath || request.path.split("?")[0]);
}
