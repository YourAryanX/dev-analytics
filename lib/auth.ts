import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { hash, sql } from "./db";
export async function encode(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  const key = (await promisify(scrypt)(password, salt, 64)) as Buffer;
  return salt + "." + key.toString("hex");
}
export async function provider() {
  const jar = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (items) =>
          items.forEach(({ name, value, options }) =>
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              secure: process.env.APP_ORIGIN?.startsWith("https:"),
            }),
          ),
      },
    },
  );
}
export async function establish(uid: string, ttl = 3600) {
  const value = randomBytes(32).toString("hex");
  await sql.begin(async (tx) => {
    await tx`delete from omni.sessions where expires<=now()`;
    await tx`insert into omni.workspaces(owner_id) values(${uid}) on conflict do nothing`;
    await tx`insert into omni.sessions values(${hash(value)},${uid},now()+${ttl}*interval '1 second')`;
  });
  (await cookies()).set("omni", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_ORIGIN?.startsWith("https:"),
    maxAge: ttl,
    path: "/",
  });
}
