import { ensureTestOpsSchema } from "../../../../db/runtime";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const payload = await request.json() as { name?: string; environment?: string };
    const name = payload.name?.trim();
    const environment = payload.environment?.trim();
    if (!name || !environment) return Response.json({ error: "Name and environment are required" }, { status: 400 });
    const db = await ensureTestOpsSchema();
    await db.prepare("UPDATE projects SET name = ?, environment = ? WHERE id = ?").bind(name, environment, id).run();
    return Response.json({ project: { id, name, environment } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to update project" }, { status: 500 });
  }
}
