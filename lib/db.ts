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
export function projects(uid: string) {
  return scoped(uid, async (tx) =>
    Array.from(
      await tx<Project[]>`
select p.id,p.name,p.origin,count(*) filter(where kind='view')::int views,
count(*) filter(where kind='error')::int errors,count(duration)::int samples,
percentile_disc(0.75) within group(order by duration) p75,
max(received) as last,
(array_agg(path order by received desc) filter(where kind='error'))[1] problem
from omni.projects p left join omni.events e on p.id=e.project_id and received>now()-interval '24 hours'
group by p.id order by p.created desc`,
    ),
  );
}
