import postgres from "postgres";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
export const sql = postgres(process.env.DATABASE_URL!, {
  max: 5,
  prepare: false,
});
export function hash(s: string) {
  return createHash("sha256").update(s).digest("hex");
}
export async function token() {
  return hash((await cookies()).get("omni")?.value || "");
}
export async function owner() {
  const [session] =
    await sql`select owner_id from omni.sessions where token=${await token()} and expires>now()`;
  return session?.owner_id as string | undefined;
}
export function scoped<T>(
  uid: string,
  run: (tx: postgres.TransactionSql) => Promise<T>,
) {
  return sql.begin(async (tx) => {
    await tx`set local role omni_reader`;
    await tx`select set_config('omni.uid',${uid},true)`;
    return run(tx);
  });
}
export type Project = {
  id: string;
  name: string;
  origin: string;
  views: number;
  errors: number;
  samples: number;
  p75: number | null;
  last: Date | null;
  problem: string | null;
};
export type Managed = Project & {
  workspace_id: string;
  role: string;
  monitoring: boolean;
  archived: boolean;
  behavior: boolean;
  challenge: string;
  funnel: string[];
  verified: Date | null;
  active: number;
  visitors: number;
  visits: number;
  status: number | null;
  checked: Date | null;
  issues: string[] | null;
  ms: number | null;
  availability: number | null;
  vitals: Record<string, number[]> | null;
};
export function projects(uid: string) {
  return scoped(uid, async (tx) =>
    Array.from(
      await tx<Managed[]>`
select p.*,a.role,
count(distinct visitor)::int visitors,count(distinct visit)::int visits,
count(distinct visitor) filter(where received>now()-interval '60 seconds' and kind in ('view','pulse','click','scroll'))::int active,
(select jsonb_object_agg(kind,jsonb_build_array(n,percentile)) from
(select kind,count(*) n,percentile_disc(0.75) within group(order by value) percentile from omni.events where project_id=p.id and received>now()-interval '24 hours' and kind in ('LCP','INP','CLS') group by kind) vitals) vitals,
c.checked,c.status,c.ms,c.issues,c.availability,
count(*) filter(where kind='view')::int views,
count(*) filter(where kind='error')::int errors,count(duration)::int samples,
percentile_disc(0.75) within group(order by duration) p75,
max(received) as last,
(array_agg(path order by received desc) filter(where kind='error'))[1] problem
from omni.projects p join omni.access a on a.id=p.workspace_id
left join lateral (select *,round(avg((status between 200 and 299)::int) over()*100,2)::float availability from omni.checks where project_id=p.id and checked>now()-interval '24 hours' order by checked desc limit 1)c on true
left join omni.events e on p.id=e.project_id and received>now()-interval '24 hours'
group by p.id,a.role,c.checked,c.status,c.ms,c.issues,c.availability order by p.created desc`,
    ),
  );
}
export type Frame = {
  boxes: number[][];
  kind: string;
  path: string;
  x: number | null;
  y: number | null;
  value: number | null;
  at: number;
  visit: string;
  device: string;
};
export function details(uid: string, p: Managed) {
  return scoped(uid, async (tx) => {
    const dimensions = await tx<
      { category: string; item: string; n: number }[]
    >`
with views as (select * from omni.events where project_id=${p.id} and kind='view' and received>now()-interval '24 hours'),
counts as (select category,coalesce(item,'Unknown') item,count(*)::int n from views
cross join lateral(values ('Device',device),('Browser',browser),('Country',country),('City',city),('Source',source),('Page',path)) d(category,item)
group by 1,2)
select * from (select *,row_number() over(partition by category order by n desc,item) r from counts) ranked where r<=6 order by category,r`;
    const sessions = await tx<
      {
        visit: string;
        path: string;
        seconds: number;
        views: number;
        last: Date;
      }[]
    >`select visit,(array_agg(path order by received desc))[1] path,extract(epoch from max(received)-min(received))::int seconds,
count(*) filter(where kind='view')::int views,max(received) as last from omni.events where project_id=${p.id} and visit is not null and received>now()-interval '24 hours' group by visit order by last desc limit 12`;
    const frames =
      p.behavior && p.role !== "viewer"
        ? Array.from(
            await tx<
              Frame[]
            >`select boxes,kind,path,x,y,value,device,visit,round(extract(epoch from received)*1000)::float at from omni.events where project_id=${p.id} and visit is not null and boxes is not null and received>now()-interval '24 hours' order by received desc limit 1500`,
          ).reverse()
        : [];
    const steps: number[] = [];
    if (p.funnel.length) {
      const rows = await tx<{ depth: number; n: number }[]>`
with recursive reach(visit,depth,t) as (
select visit,1,min(received) from omni.events where project_id=${p.id} and kind='view' and path=${p.funnel[0]} and visit is not null and received>now()-interval '24 hours' group by visit
union all
select r.visit,depth+1,e.received from reach r cross join lateral (
select received from omni.events where project_id=${p.id} and visit=r.visit and kind='view' and path=(${p.funnel}::text[])[depth+1] and received>r.t order by received limit 1)e)
select depth,count(*)::int n from reach group by depth`;
      for (const r of rows) steps[r.depth - 1] = r.n;
    }
    const history = await tx<
      { checked: Date; status: number; ms: number | null }[]
    >`select checked,status,ms from omni.checks where project_id=${p.id} order by checked desc limit 20`;
    return { dimensions, sessions, frames, steps, history };
  });
}
