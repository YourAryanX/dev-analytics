import postgres from "postgres";
import { readFile, readdir } from "node:fs/promises";
const sql = postgres(process.env.DATABASE_URL);
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(794661)`;
    await tx`create table if not exists omni_migrations(name text primary key)`;
    for (const name of (await readdir("migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      if (
        (await tx`select name from omni_migrations where name=${name}`).length
      )
        continue;
      await tx.unsafe(await readFile("migrations/" + name, "utf8"));
      await tx`insert into omni_migrations values(${name})`;
      console.log("Applied", name);
    }
  });
} finally {
  await sql.end();
}
