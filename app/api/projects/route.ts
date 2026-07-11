import { ensureTestOpsSchema } from "../../../db/runtime";

const environments = ["Production", "Staging", "Development", "QA"];

export async function GET() {
  try {
    const db = await ensureTestOpsSchema();
    const result = await db.prepare("SELECT id, name, environment, created_at AS createdAt FROM projects ORDER BY created_at ASC").all();
    return Response.json({ projects: result.results });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to load projects" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { name?: string; environment?: string };
    const name = payload.name?.trim();
    if (!name) return Response.json({ error: "Project name is required" }, { status: 400 });
    const environment = payload.environment?.trim() || "Production";
    if (!environments.includes(environment)) return Response.json({ error: "Invalid environment" }, { status: 400 });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
    const id = `${slug}-${Date.now().toString(36)}`;
    const db = await ensureTestOpsSchema();
    await db.prepare("INSERT INTO projects (id, name, environment) VALUES (?, ?, ?)").bind(id, name, environment).run();
    return Response.json({ project: { id, name, environment } }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create project" }, { status: 500 });
  }
}
