"use server";
import { sql, owner, hash, token, scoped } from "../lib/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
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
  const { SUPABASE_URL, SUPABASE_KEY, LOCAL_PASSWORD, APP_ORIGIN } =
    process.env;
  let uid;
  let ttl = 3600;
  if (SUPABASE_URL && SUPABASE_KEY) {
    const auth = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth;
    const creds = { email: String(form.get("email")), password };
    if (form.get("mode") === "register") {
      const { error } = await auth.signUp(creds);
      redirect(error ? "/?notice=failed" : "/?notice=registered");
    }
    const { data } = await auth.signInWithPassword(creds);
    uid = data.user?.id;
    ttl = Math.min(ttl, data.session?.expires_in ?? 0);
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
  const value = randomBytes(32).toString("hex");
  await sql.begin(async (tx) => {
    await tx`delete from omni.sessions where expires<=now()`;
    await tx`insert into omni.workspaces(owner_id) values(${uid}) on conflict do nothing`;
    await tx`insert into omni.sessions values(${hash(value)},${uid},now()+${ttl}*interval '1 second')`;
  });
  (await cookies()).set("omni", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: APP_ORIGIN?.startsWith("https:"),
    maxAge: ttl,
    path: "/",
  });
  redirect("/");
}
export async function logout() {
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
  if (!input.success) redirect("/?notice=invalid");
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
      await tx`insert into omni.projects(workspace_id,name,origin) select id,${input.data.name},${url.origin} from omni.workspaces on conflict do nothing returning id`,
    ),
  );
  redirect(p ? "/?project=" + p.id : "/?notice=duplicate");
}
