import { z } from "zod";
import { sql } from "../../../../lib/db";
import { cleanPath } from "../../../../lib/rules";
const schema = z.strictObject({
  project: z.uuid(),
  id: z.uuid(),
  path: z.string().startsWith("/").max(512),
  kind: z.enum(["view", "error", "load"]),
  duration: z.number().int().min(0).max(300000).optional(),
  time: z.iso.datetime(),
});
const limits = new Map<string, number>();
let windowStart = 0;
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const reply = (status: number) =>
    new Response(null, {
      status,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  if (!origin || origin === "null") return reply(403);
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 2048) return reply(413);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const e = parsed.data;
  if (
    (e.kind === "load") !== (e.duration !== undefined) ||
    Math.abs(Date.now() - Date.parse(e.time)) > 86400000
  )
    return reply(400);
  if (Date.now() - windowStart > 60000) {
    limits.clear();
    windowStart = Date.now();
  }
  const count = limits.get(e.project) || 0;
  if (count >= 600 || (!count && limits.size >= 5000)) return reply(429);
  limits.set(e.project, count + 1);
  const [row] =
    await sql`with allowed as(select id from omni.projects where id=${e.project} and origin=${origin}), added as(
insert into omni.events(project_id,id,kind,path,duration,occurred) select id,${e.id},${e.kind},${cleanPath(e.path)},${e.duration ?? null},${e.time} from allowed on conflict do nothing)
select id from allowed`;
  return reply(row ? 204 : 403);
}
