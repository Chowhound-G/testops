import { ensureTestOpsSchema } from "../../../../db/runtime";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = await ensureTestOpsSchema();
    await db.prepare("DELETE FROM test_runs WHERE key = ?").bind(decodeURIComponent(id)).run();
    return Response.json({ deleted: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to delete test run" }, { status: 500 });
  }
}
