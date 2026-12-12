import { details, type Managed } from "../lib/db";
import { assess, targets, fresh } from "../lib/rules";
import { configure } from "./actions";
import { Behavior } from "./behavior";
export async function Report({ uid, p }: { uid: string; p: Managed }) {
  const { dimensions, sessions, steps, frames, history } = await details(
    uid,
    p,
  );
  const { score, coverage } = assess(p);
  const manager = ["admin", "owner"].includes(p.role);
  return (
    <div className="report">
      <div className="panels">
        <section>
          <h2>Audience</h2>
          <div className="numbers">
            {[
              [p.active, "Active now"],
              [p.visitors, "Visitors"],
              [p.visits, "Sessions"],
            ].map(([value, label]) => (
              <div key={label}>
                <strong>{value}</strong>
                {label}
              </div>
            ))}
          </div>
          <p>
            Anonymous browser IDs · 60s active window · 30 min session timeout
          </p>
        </section>
        <section>
          <h2>Health</h2>
          <div className="row">
            <strong>
              {score === null ? "Collecting data" : score + " / 100"}
            </strong>
            <small>{coverage} of 7 signals</small>
          </div>
          <p>
            Mean of available reliability, performance and SEO scores. Browser
            metrics require 20 samples.
          </p>
        </section>
      </div>
      <section>
        <h2>Recent sessions</h2>
        {!sessions.length && <p>Waiting for session activity.</p>}
        {sessions.map((s) => (
          <div className="line" key={s.visit}>
            <b>
              {s.visit.slice(0, 8)} · {s.path}
            </b>
            <span>
              {s.views} views · {s.seconds}s observed ·{" "}
              {s.last.toISOString().slice(11, 19)} UTC
            </span>
          </div>
        ))}
      </section>
      <div className="panels">
        {["Page", "Source", "Device", "Browser", "Country", "City"].map((c) => (
          <section key={c}>
            <h2>{c} · views</h2>
            {["Country", "City"].includes(c) && (
              <p>Approximate IP location · unknown without GeoIP</p>
            )}
            {!dimensions.length && <p>No views recorded</p>}
            {dimensions
              .filter((r) => r.category === c)
              .map((r) => (
                <div key={r.item}>
                  <div className="line">
                    <b>{r.item}</b>
                    {r.n}
                  </div>
                  <meter min={0} max={p.views || 1} value={r.n} />
                </div>
              ))}
          </section>
        ))}
      </div>
      <div className="panels">
        <section>
          <h2>Core Web Vitals · p75</h2>
          {Object.entries(targets).map(([k, t]) => {
            const [n, v] = p.vitals?.[k] || [];
            return (
              <div key={k} className="line">
                <b>{k}</b>
                {n
                  ? Number(v.toFixed(3)) +
                    (k === "CLS" ? "" : " ms") +
                    " · " +
                    n +
                    " samples"
                  : "Unavailable"}{" "}
                · target ≤ {t}
              </div>
            );
          })}
        </section>
        <section>
          <h2>Conversion funnel</h2>
          {p.funnel.length === 0 && (
            <p>A manager can set ordered page paths in project settings.</p>
          )}
          {p.funnel.map((path, i) => (
            <div key={i} className="line">
              <b>
                {i + 1}. {path}
              </b>
              {steps[i] || 0} {steps[i] === 1 ? "session" : "sessions"} ·{" "}
              {steps[0]
                ? Math.round((100 * (steps[i] || 0)) / steps[0]) + "%"
                : "—"}
            </div>
          ))}
          {p.funnel.map((path, i) =>
            i > 0 &&
            steps[i - 1] >= 20 &&
            (steps[i] || 0) < steps[i - 1] / 2 ? (
              <aside key={i}>
                More than half the sessions dropped before {path}. Check the
                previous page’s links and errors.
              </aside>
            ) : null,
          )}
        </section>
      </div>
      <section>
        <h2>Uptime & homepage SEO</h2>
        {!p.monitoring ? (
          <p>Monitoring is off.</p>
        ) : (
          <>
            {manager && (
              <p>
                Set TXT record <b>_omnitrack.{new URL(p.origin).hostname}</b> to{" "}
                <b>omnitrack={p.challenge}</b>. Run npm run worker. Requires
                public HTTPS on port 443.
              </p>
            )}
            {fresh(p) ? (
              <>
                <strong>{p.availability}% successful checks</strong>
                <p>
                  {p.issues === null
                    ? "No HTML audit available"
                    : p.issues.length
                      ? "SEO findings appear in recommended actions."
                      : "No flags in the homepage audit."}
                </p>
              </>
            ) : (
              <aside>
                Waiting for DNS verification and a fresh worker check.
              </aside>
            )}
            {history.map((h) => (
              <div className="line" key={h.checked.toISOString()}>
                {h.checked.toISOString().slice(0, 19)} UTC
                <b>
                  {h.status ? "HTTP " + h.status : "Check failed"} ·{" "}
                  {h.ms ?? "—"} ms
                </b>
              </div>
            ))}
          </>
        )}
      </section>
      {p.behavior && p.role !== "viewer" && <Behavior frames={frames} />}
      {manager && (
        <section>
          <details>
            <summary>Project settings</summary>
            <form action={configure}>
              <input name="id" type="hidden" value={p.id} />
              <label>
                Display name
                <input
                  name="name"
                  defaultValue={p.name}
                  maxLength={60}
                  required
                />
              </label>
              <label>
                Funnel paths, separated by commas
                <input
                  name="funnel"
                  defaultValue={p.funnel.join(", ")}
                  placeholder="/, /pricing, /thanks"
                />
              </label>
              <label>
                <input
                  name="monitoring"
                  type="checkbox"
                  defaultChecked={p.monitoring}
                />{" "}
                Verify DNS and monitor homepage
              </label>
              <label>
                <input
                  name="behavior"
                  type="checkbox"
                  defaultChecked={p.behavior}
                />{" "}
                Allow consented heatmaps and replay
              </label>
              <p>
                For interaction recording, also add
                data-behavior=&quot;consented&quot; to the script only after
                explicit permission. Exclude private routes and mark private
                regions with data-private.
              </p>
              <div className="row mt-4">
                <button name="mode" value="save">
                  Save settings
                </button>
                <button className="plain" name="mode" value="archive">
                  {p.archived ? "Restore" : "Archive"}
                </button>
              </div>
              {p.archived && (
                <>
                  <label>
                    Type the saved project name to delete all its data
                    <input name="confirm" />
                  </label>
                  <button name="mode" value="delete">
                    Delete permanently
                  </button>
                </>
              )}
            </form>
          </details>
        </section>
      )}
    </div>
  );
}
