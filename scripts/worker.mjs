import postgres from "postgres";
import { checkProject } from "./monitor-job.mjs";
import { setTimeout as wait } from "node:timers/promises";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
async function tick() {
  const jobs =
    await sql`select id,origin,challenge from omni.projects where monitoring and not archived and not exists(select from omni.checks where project_id=projects.id and checked>now()-interval '5 minutes') order by verified nulls first`;
  for (const project of jobs) {
    await checkProject(sql, project);
  }
  await sql`delete from omni.events where received<now()-interval '30 days' or (kind in ('click','scroll') and received<now()-interval '24 hours')`;
  await sql`delete from omni.checks where checked<now()-interval '30 days'`;
}
do {
  try {
    await tick();
  } catch (err) {
    console.error("Worker failed", err.code);
    if (process.argv.includes("--once")) process.exitCode = 1;
  }
  if (process.argv.includes("--once")) break;
  await wait(60000);
} while (true);
await sql.end();
