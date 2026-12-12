import { provider, establish } from "../../../lib/auth";
import { redirect } from "next/navigation";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (!process.env.SUPABASE_URL || !params.get("code"))
    redirect("/?notice=failed");
  const { data } = await (
    await provider()
  ).auth.exchangeCodeForSession(params.get("code")!);
  if (!data.session) redirect("/?notice=failed");
  await establish(
    data.session.user.id,
    Math.min(data.session.expires_in, 3600),
  );
  redirect(params.has("reset") ? "/reset" : "/");
}
