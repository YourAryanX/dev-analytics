import { owner, sql } from "../../lib/db";
import { provider, encode } from "../../lib/auth";
import { redirect } from "next/navigation";
async function change(form: FormData) {
  "use server";
  const uid = await owner(),
    password = String(form.get("password"));
  if (!uid || password.length < 12 || password.length > 256)
    redirect("/?notice=failed");
  if (process.env.SUPABASE_URL) {
    const { auth } = await provider();
    if (
      (await auth.getUser()).data.user?.id !== uid ||
      (await auth.updateUser({ password })).error
    )
      redirect("/?notice=failed");
    await auth.signOut();
  } else {
    const rows =
      await sql`update omni.accounts set secret=${await encode(password)} where uid=${uid} returning uid`;
    if (!rows.length) redirect("/?notice=failed");
  }
  await sql`delete from omni.sessions where owner_id=${uid}`;
  redirect("/?notice=changed");
}
export default async function Reset() {
  if (!(await owner())) redirect("/");
  return (
    <main>
      <section>
        <form action={change}>
          <h1>Change password</h1>
          <label>
            New password
            <input
              type="password"
              name="password"
              minLength={12}
              maxLength={256}
              required
            />
          </label>
          <button>Save and sign out everywhere</button>
        </form>
      </section>
    </main>
  );
}
