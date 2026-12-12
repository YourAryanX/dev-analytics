import { checkProject } from "../scripts/monitor-job.mjs";
import postgres from "postgres";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
if (!process.env.DATABASE_URL?.includes("@127.0.0.1:"))
  throw Error("Use local disposable database");
const db = postgres(process.env.DATABASE_URL);
const uid = randomUUID();
try {
  const [workspace] =
    await db`insert into omni.workspaces(owner_id) values(${uid}) returning id`;
  const [project] =
    await db`insert into omni.projects(workspace_id,name,origin,monitoring) values(${workspace.id},'Synthetic worker','https://site.invalid',true) returning *`;
  let called = false;
  const result = async () => {
    called = true;
    return { status: 200, ms: 50, issues: ["Synthetic finding"] };
  };
  await checkProject(db, project, async () => false, result);
  assert.equal(called, false);
  await checkProject(db, project, async () => true, result);
  await checkProject(
    db,
    project,
    async () => true,
    async () => {
      throw Error("synthetic timeout");
    },
  );
  const checks =
    await db`select status,issues from omni.checks where project_id=${project.id} order by checked`;
  assert.equal(checks[0].issues[0], "Synthetic finding");
  assert.equal(checks[1].status, 0);
  await db.begin(async (tx) => {
    await tx`set local role omni_reader`;
    await tx`select set_config('omni.uid',${uid},true)`;
    assert.equal(
      (await tx`select * from omni.checks where project_id=${project.id}`)
        .length,
      2,
    );
    await tx`select set_config('omni.uid',${randomUUID()},true)`;
    assert.equal(
      (await tx`select * from omni.checks where project_id=${project.id}`)
        .length,
      0,
    );
  });
  console.log(
    "Verified DNS gate, successful probe, failed probe and isolated check history with fixtures",
  );
} finally {
  await db`delete from omni.projects where workspace_id in (select id from omni.workspaces where owner_id=${uid})`;
  await db`delete from omni.workspaces where owner_id=${uid}`;
  await db.end();
}
