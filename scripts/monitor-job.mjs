import { verify, probe } from "./audit.mjs";

export async function checkProject(
  sql,
  project,
  verifyDns = verify,
  request = probe,
) {
  if (!(await verifyDns(project).catch(() => false))) {
    await sql`update omni.projects set verified=null where id=${project.id}`;
    return;
  }
  const { ms, status, issues } = await request(project.origin).catch(() => ({
    ms: null,
    status: 0,
    issues: null,
  }));
  await sql.begin(async (tx) => {
    const [p] =
      await tx`update omni.projects set verified=now() where id=${project.id} and monitoring and not archived returning id`;
    if (p)
      await tx`insert into omni.checks(project_id,status,ms,issues) values(${p.id},${status},${ms},${issues})`;
  });
}
