"use server";
import { sql, owner, hash, token, scoped } from "../lib/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { provider, establish, encode } from "../lib/auth";

import { z } from "zod";
let attempts = 0,
  reset = 0;
export async function login(form: FormData) {
  if (Date.now() > reset) {
    attempts = 0;
    reset = Date.now() + 60000;
  }
  if (++attempts > 30) redirect("/?notice=limit");
  const password = String(form.get("password") || "");
  if (form.get("mode") === "register" && !form.get("email"))
    redirect("/?notice=failed");
  const { SUPABASE_URL, SUPABASE_KEY, LOCAL_PASSWORD, APP_ORIGIN } =
    process.env;
  let uid;
  let ttl = 3600;
  if (SUPABASE_URL && SUPABASE_KEY) {
    const auth = (await provider()).auth;
    const mode = form.get("mode");
    if (mode === "google" || mode === "github") {
      const { data } = await auth.signInWithOAuth({
        provider: mode,
        options: { redirectTo: APP_ORIGIN + "/auth/callback" },
      });
      redirect(data.url || "/?notice=failed");
    }
    if (mode === "recover") {
      await auth.resetPasswordForEmail(String(form.get("email")), {
        redirectTo: APP_ORIGIN + "/auth/callback?reset=1",
      });
      redirect("/?notice=recovery");
    }
    const creds = { email: String(form.get("email")), password };
    if (form.get("mode") === "register") {
      const { error } = await auth.signUp(creds);
      redirect(error ? "/?notice=failed" : "/?notice=registered");
    }
    const { data } = await auth.signInWithPassword(creds);
    uid = data.user?.id;
    ttl = Math.min(ttl, data.session?.expires_in ?? 0);
  } else if (!SUPABASE_URL && form.get("email")) {
    const email = z
      .email()
      .max(254)
      .safeParse(String(form.get("email")).trim().toLowerCase());
    if (!email.success || password.length < 12 || password.length > 256)
      redirect("/?notice=failed");
    if (
      form.get("mode") === "register" &&
      process.env.LOCAL_SIGNUP === "true"
    ) {
      const [row] =
        await sql`insert into omni.accounts(email,secret) values(${email.data},${await encode(password)}) on conflict do nothing returning uid`;
      uid = row?.uid;
    } else {
      const [row] =
        await sql`select * from omni.accounts where email=${email.data}`;
      const candidate = await encode(password, row?.secret.split(".")[0]);
      if (
        row &&
        timingSafeEqual(Buffer.from(candidate), Buffer.from(row.secret))
      )
        uid = row.uid;
    }
  } else if (
    !SUPABASE_URL &&
    LOCAL_PASSWORD &&
    LOCAL_PASSWORD.length >= 16 &&
    timingSafeEqual(
      Buffer.from(hash(password)),
      Buffer.from(hash(LOCAL_PASSWORD)),
    )
  ) {
    uid = "00000000-0000-4000-8000-000000000001";
  }
  if (!uid) redirect("/?notice=failed");
  await establish(uid, ttl);
  redirect("/");
}
export async function logout() {
  if (process.env.SUPABASE_URL)
    await (await provider()).auth.signOut({ scope: "local" });
  await sql`delete from omni.sessions where token=${await token()}`;
  (await cookies()).delete("omni");
  redirect("/");
}
export async function add(form: FormData) {
  const uid = await owner();
  if (!uid) redirect("/");
  const input = z
    .object({
      name: z.string().trim().min(1).max(60),
      origin: z
        .string()
        .max(255)
        .url()
        .regex(/^https?:\/\//),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success || !z.uuid().safeParse(form.get("workspace")).success)
    redirect("/?notice=invalid");
  const url = new URL(input.data.origin);
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    redirect("/?notice=invalid");
  const [p] = await scoped(uid, async (tx) =>
    Array.from(
      await tx`insert into omni.projects(workspace_id,name,origin) select id,${input.data.name},${url.origin} from omni.workspaces where id=${String(form.get("workspace"))} on conflict do nothing returning id`,
    ),
  );
  redirect(p ? "/?project=" + p.id : "/?notice=duplicate");
}
export async function team(form: FormData) {
  const uid = await owner(),
    target = z.uuid().safeParse(form.get("member")),
    role = z
      .enum(["admin", "analyst", "viewer", "remove"])
      .safeParse(form.get("role"));
  if (!uid || !target.success || !role.success || target.data === uid)
    redirect("/?notice=invalid");
  const [workspace] =
    await sql`select id from omni.workspaces where owner_id=${uid} and exists(select from omni.workspaces where owner_id=${target.data})`;
  if (!workspace) redirect("/?notice=invalid");
  if (role.data === "remove")
    await sql`delete from omni.members where workspace_id=${workspace.id} and uid=${target.data}`;
  else
    await sql`insert into omni.members values(${workspace.id},${target.data},${role.data}) on conflict(workspace_id,uid) do update set role=excluded.role`;
  redirect("/?notice=saved");
}
export async function configure(form: FormData) {
  const uid = await owner(),
    id = z.uuid().safeParse(form.get("id")),
    mode = form.get("mode");
  if (!uid || !id.success) redirect("/");
  const name = String(form.get("name")).trim();
  const funnel = String(form.get("funnel") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    !name ||
    name.length > 60 ||
    funnel.length > 8 ||
    funnel.some((s) => !/^\/[\w/:-]{0,100}$/.test(s))
  )
    redirect("/?notice=invalid");
  await scoped(uid, async (tx) => {
    if (mode === "delete")
      await tx`delete from omni.projects where id=${id.data} and archived and name=${String(form.get("confirm"))}`;
    else if (mode === "archive")
      await tx`update omni.projects set archived=not archived where id=${id.data}`;
    else
      await tx`update omni.projects set name=${name},behavior=${form.has("behavior")},monitoring=${form.has("monitoring")},funnel=${funnel} where id=${id.data}`;
  });
  redirect(mode === "save" ? "/?project=" + id.data + "&notice=saved" : "/");
}
