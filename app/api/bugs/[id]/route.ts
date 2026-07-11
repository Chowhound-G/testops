import type { BugRecord } from "../../../lib/bug";
import { ensureTestOpsSchema } from "../../../../db/runtime";

const statuses: BugRecord["status"][] = ["Open", "In Progress", "Resolved"];
const priorities: BugRecord["priority"][] = ["Low", "Medium", "High", "Critical"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const payload = await request.json() as { status?: BugRecord["status"]; priority?: BugRecord["priority"] };
    if (payload.status && !statuses.includes(payload.status)) return Response.json({ error: "Invalid status" }, { status: 400 });
    if (payload.priority && !priorities.includes(payload.priority)) return Response.json({ error: "Invalid priority" }, { status: 400 });
    if (!payload.status && !payload.priority) return Response.json({ error: "No changes supplied" }, { status: 400 });
    const db = await ensureTestOpsSchema();
    await db.prepare(`UPDATE bugs SET status = COALESCE(?, status), priority = COALESCE(?, priority),
      updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(payload.status ?? null, payload.priority ?? null, id).run();
    return Response.json({ updated: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to update bug" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = await ensureTestOpsSchema();
    await db.prepare("DELETE FROM bugs WHERE id = ?").bind(id).run();
    return Response.json({ deleted: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to delete bug" }, { status: 500 });
  }
}
