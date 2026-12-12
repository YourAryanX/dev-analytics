import { z } from "zod";
import { sql } from "../../../../lib/db";
import { cleanPath } from "../../../../lib/rules";
import { enrich } from "../../../../lib/enrich";
const schema = z.strictObject({
  project: z.uuid(),
  id: z.uuid(),
  path: z.string().startsWith("/").max(512),
  kind: z.enum([
    "view",
    "error",
    "load",
    "pulse",
    "LCP",
    "INP",
    "CLS",
    "click",
    "scroll",
  ]),
  duration: z.number().int().min(0).max(300000).optional(),
  boxes: z
    .array(z.array(z.number().int().min(-100).max(200)).length(4))
    .max(30)
    .optional(),
  visitor: z.uuid().optional(),
  visit: z.uuid().optional(),
  source: z
    .string()
    .regex(/^[a-zA-Z0-9._ -]{1,90}$|^Direct \/ unknown$/)
    .optional(),
  value: z.number().min(0).max(300000).optional(),
  x: z.number().min(0).max(1).optional(),
  y: z.number().min(0).max(1).optional(),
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
  const behavior = e.kind === "click" || e.kind === "scroll";
  if (
    (e.kind === "click") !== (e.x != null && e.y != null) ||
    (e.kind !== "click" && (e.x != null || e.y != null)) ||
    ["LCP", "CLS", "INP", "scroll"].includes(e.kind) !== (e.value != null) ||
    (e.kind === "scroll" && e.value! > 100) ||
    behavior !== !!e.boxes ||
    (behavior && !e.visit) ||
    !!e.visit !== !!e.visitor
  )
    return reply(400);
  const { country, city, device, browser } = await enrich(req.headers);
  const [row] =
    await sql`with allowed as(select id from omni.projects where id=${e.project} and origin=${origin} and not archived and (not ${behavior} or behavior)), added as(
insert into omni.events(project_id,id,kind,path,duration,occurred,visitor,visit,device,source,country,city,browser,value,x,y,boxes)
select id,${e.id},${e.kind},${cleanPath(e.path)},${e.duration ?? null},${e.time},${e.visitor ?? null},${e.visit ?? null},${device},${e.source ?? null},${country},${city},${browser},${e.value ?? null},${e.x ?? null},${e.y ?? null},${e.boxes ? sql.json(e.boxes) : null} from allowed on conflict do nothing)
select id from allowed`;
  return reply(row ? 204 : 403);
}
