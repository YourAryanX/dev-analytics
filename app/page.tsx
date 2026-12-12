import {
  Activity,
  Layers,
  Eye,
  TriangleAlert,
  ArrowUpRight,
  Radio,
  CodeXml,
  LogOut,
  ChartNoAxesCombined,
} from "lucide-react";
import Link from "next/link";
import { owner, projects } from "../lib/db";
import { insights } from "../lib/rules";
import { login, logout } from "./actions";
import { Controls, CopyButton } from "./controls";
const messages: Record<string, string> = {
  failed: "Sign-in or registration failed. Check your credentials.",
  limit: "Too many attempts. Try again in a minute.",
  registered: "Check your email for verification before signing in.",
  invalid: "Enter a project name and a valid HTTP or HTTPS origin.",
  duplicate: "This website is already connected.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; notice?: string }>;
}) {
  const { project, notice } = await searchParams;
  const uid = await owner();
  const logo = (
    <div className="brand">
      <Activity />
      OmniTrack
    </div>
  );
  const alert = notice && Object.hasOwn(messages, notice) && (
    <aside role="alert">{messages[notice]}</aside>
  );
  const cloud = !!process.env.SUPABASE_URL;
  if (!uid)
    return (
      <main className="login">
        <section>
          <div>
            {logo}
            <h1>Project analytics</h1>
            <p>Track visits, detect errors and find out what to fix first.</p>
            <svg viewBox="0 0 400 155" aria-hidden="true">
              {Array.from({ length: 48 }, (_, i) => (
                <rect
                  key={i}
                  x={i * 8.4}
                  y={75 + Math.sin(i / 5) * 32 - i * 0.75}
                  width="4"
                  height={40 + i * 0.7}
                  rx="2"
                  fill="currentColor"
                  opacity={0.32 + i / 75}
                />
              ))}
            </svg>
          </div>
          <form action={login}>
            <h2>Sign in</h2>
            <p>
              {cloud
                ? "Use your workspace account."
                : "Enter your self-hosted workspace password."}
            </p>
            {alert}
            {cloud && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
              </label>
            )}
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            <button>
              Sign in <ArrowUpRight size={16} />
            </button>
            {cloud && (
              <button className="plain" name="mode" value="register">
                Create account
              </button>
            )}
          </form>
        </section>
      </main>
    );
  const all = await projects(uid);
  const selected = all.find((p) => p.id === project);
  const rows = selected ? [selected] : all;
  const items = rows.flatMap((p) =>
    insights(p).map(([title, text]) => ({ title, text, p })),
  );
  const code = selected
    ? `<script defer src="${process.env.APP_ORIGIN}/tracker.js" data-project-id="${selected.id}"></script>`
    : "";
  return (
    <>
      <header>
        <div className="row">
          <Link href="/">{logo}</Link>
          <form action={logout}>
            <button className="plain">
              <LogOut size={16} /> Sign out
            </button>
          </form>
        </div>
      </header>
      <main>
        {alert}
        <div className="row">
          <div>
            <Link href="/" className="tag">
              MY WORKSPACE / {selected ? "PROJECT" : "OVERVIEW"}
            </Link>
            <h1>{selected?.name || "Project overview"}</h1>
          </div>
          <Controls />
        </div>
        <p className="flex gap-2 items-center mb-6">
          <Radio size={16} /> Last 24 hours · Refreshes every 5 seconds
        </p>
        <div className="stats">
          {(
            [
              [Layers, "Projects", rows.length],
              [Eye, "Pageviews", rows.reduce((n, p) => n + p.views, 0)],
              [
                TriangleAlert,
                "JS errors",
                rows.reduce((n, p) => n + p.errors, 0),
              ],
              [ChartNoAxesCombined, "Insights", items.length],
            ] as const
          ).map(([Icon, name, value]) => (
            <section key={String(name)}>
              <div className="row">
                {String(name)}
                <Icon size={19} />
              </div>
              <strong>{String(value)}</strong>
            </section>
          ))}
        </div>
        {selected && (
          <section className="my-5">
            <div className="row">
              <h2>
                <CodeXml /> Install tracker
              </h2>
              <CopyButton key={code} code={code} />
            </div>
            <p>
              Load this script on {selected.origin} only after consent. Exclude
              sensitive pages.
            </p>
            <code>{code}</code>
          </section>
        )}
        <div className="grid md:grid-cols-[1.45fr_1fr] gap-5 mt-5">
          <section>
            <h2>{selected ? "Measurements" : "Connected projects"}</h2>
            {rows.map((p) => (
              <Link className="project" key={p.id} href={"/?project=" + p.id}>
                <b>{p.name} ↗</b>
                <p>{p.origin}</p>
                <p>
                  {p.views} {p.views === 1 ? "view" : "views"} · {p.errors}{" "}
                  {p.errors === 1 ? "error" : "errors"} · p75 load{" "}
                  {p.p75 === null ? "unavailable" : p.p75 + " ms"}
                </p>
                <small>
                  {p.last
                    ? "Last event " +
                      p.last.toISOString().slice(0, 19).replace("T", " ") +
                      " UTC"
                    : "Awaiting events"}
                </small>
              </Link>
            ))}
            {!rows.length && (
              <div className="empty">
                <Layers />
                <b>Connect your first website</b>
                <p>Add a project to get your tracking script.</p>
              </div>
            )}
          </section>
          <section>
            <h2>Recommended actions</h2>
            {!items.length && (
              <p>
                {rows.length
                  ? "No issues flagged by the current rules."
                  : "Recommendations will appear once a project is connected."}
              </p>
            )}
            {items.map(({ p, title, text }) => (
              <Link
                className="project"
                key={p.id + title}
                href={"/?project=" + p.id}
              >
                <small>{p.name}</small>
                <b>{title}</b>
                <p>{text}</p>
              </Link>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}
