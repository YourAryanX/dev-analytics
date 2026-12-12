"use client";
import { useState, useEffect } from "react";
import type { Frame } from "../lib/db";
function Layout({ frame }: { frame?: Frame }) {
  return frame?.boxes.map(([x, y, w, h], i) => (
    <span
      key={i}
      aria-hidden="true"
      style={{
        position: "absolute",
        background: "#8b91bb29",
        border: "1px solid #7279a447",
        borderRadius: 4,
        left: x + "%",
        top: y + "%",
        width: w + "%",
        height: h + "%",
      }}
    />
  ));
}
export function Behavior({ frames }: { frames: Frame[] }) {
  const [filter, choose] = useState(""),
    [id, set] = useState(""),
    [index, seek] = useState(0),
    [play, toggle] = useState(false);
  const group = (e: Frame) => e.device + " · " + e.path;
  const groups = Array.from(
    new Set(
      frames
        .filter((e) => e.kind === "click" || e.kind === "scroll")
        .map(group),
    ),
  );
  const visits = Array.from(
    new Set(
      frames
        .filter((e) => e.kind === "click" || e.kind === "scroll")
        .map((e) => e.visit),
    ),
  ).reverse();
  const events = frames.filter((e) => group(e) === (filter || groups[0]));
  const current = visits.includes(id) ? id : visits[0];
  const journey = frames.filter((e) => e.visit === current);
  const frame = journey[index],
    next = journey[index + 1];
  useEffect(() => {
    if (play && frame && next) {
      const t = setTimeout(
        () => seek((i) => i + 1),
        Math.min(2000, Math.max(250, next.at - frame.at)),
      );
      return () => clearTimeout(t);
    }
  }, [play, next, frame]);
  if (!groups.length)
    return (
      <section>
        <h2>Heatmaps & replay</h2>
        <p>Waiting for consented clicks or scrolls.</p>
      </section>
    );
  const clicks = events.filter((e) => e.kind === "click");
  return (
    <div className="panels">
      <section>
        <h2>Click heatmap</h2>
        <select
          aria-label="Page and device"
          value={filter || groups[0]}
          onChange={(e) => choose(e.target.value)}
        >
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <div className="viewport">
          <Layout frame={events.at(-1)} />
          {clicks.map((e, i) => (
            <i
              key={i}
              style={{ left: e.x! * 100 + "%", top: e.y! * 100 + "%" }}
            />
          ))}
        </div>
        <p>{clicks.length} clicks · normalized viewport</p>
        {[25, 50, 75, 100].map((depth) => (
          <p key={depth}>
            {depth}% scroll ·{" "}
            {
              new Set(
                events
                  .filter((e) => e.kind === "scroll" && e.value! >= depth)
                  .map((e) => e.visit),
              ).size
            }{" "}
            sessions
          </p>
        ))}
      </section>
      <section>
        <h2>Interaction replay</h2>
        <select
          aria-label="Recorded visit"
          value={current}
          onChange={(e) => {
            set(e.target.value);
            seek(0);
            toggle(false);
          }}
        >
          {visits.map((v) => (
            <option key={v} value={v}>
              Visit {v.slice(0, 8)}
            </option>
          ))}
        </select>
        <div className="viewport">
          {frame && (
            <>
              <Layout frame={frame} />
              <b>{frame.path}</b>
              <p>
                {frame.kind === "scroll"
                  ? frame.value + "% scroll"
                  : frame.kind}
              </p>
              {frame.kind === "click" && (
                <i
                  style={{
                    left: frame.x! * 100 + "%",
                    top: frame.y! * 100 + "%",
                  }}
                />
              )}
            </>
          )}
        </div>
        <input
          type="range"
          aria-label="Timeline"
          min={0}
          max={journey.length - 1}
          value={index}
          onChange={(e) => {
            seek(Number(e.target.value));
            toggle(false);
          }}
        />
        <div className="row">
          <button
            onClick={() => {
              if (!next) {
                seek(0);
                toggle(true);
              } else toggle(!play);
            }}
          >
            {!next ? "Restart" : play ? "Pause" : "Play"}
          </button>
          {frame && (
            <small>
              {new Date(frame.at).toISOString().slice(11, 19)} UTC · {index + 1}
              /{journey.length}
            </small>
          )}
        </div>
        <p>
          Event reconstruction · pauses capped at 2s · last 1,500 project events
        </p>
      </section>
    </div>
  );
}
