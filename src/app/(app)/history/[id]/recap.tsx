/**
 * Server components for the race recap page: who did what in the race, and
 * who called it. Kept free of data fetching — page.tsx loads everything.
 */

import type { ResultEntry } from "@/lib/jolpica";
import { resolveDriver, resolveTeam, type DriverMap, type TeamMap } from "@/lib/grid-types";
import type { Database } from "@/lib/supabase/database.types";

type Prediction = Database["public"]["Tables"]["predictions"]["Row"];
type Score = Database["public"]["Tables"]["scores"]["Row"];

const GREY = "#6b7280";

// ── shared bits ──────────────────────────────────────────────────────────────

export function lookup(code: string, driverMap: DriverMap, teamMap: TeamMap, fallbackName?: string) {
  const d = resolveDriver(driverMap, code);
  if (d) {
    const last = d.name.split(" ").slice(-1)[0];
    return { label: code, name: d.name, last, colour: d.team?.colour ?? GREY, team: d.team?.name ?? "" };
  }
  const t = resolveTeam(teamMap, code);
  if (t) return { label: t.shortName, name: t.name, last: t.name, colour: t.colour, team: t.name };
  const name = fallbackName ?? code;
  return { label: code, name, last: name.split(" ").slice(-1)[0], colour: GREY, team: "" };
}

function Stripe({ colour, tall = false }: { colour: string; tall?: boolean }) {
  return <span className={`w-1 ${tall ? "h-8" : "h-4"} rounded-full shrink-0`} style={{ backgroundColor: colour }} />;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">{children}</p>;
}

// ── categories ───────────────────────────────────────────────────────────────

export interface Category {
  key: string;
  label: string;
  /** The right answer, when there is a single one (not for judged picks). */
  actual: string | null;
  kind: "driver" | "pick" | "text";
  pick: (p: Prediction) => string;
  correct: (s: Score | undefined) => boolean | null;
}

export function buildCategories(opts: {
  isSprint: boolean;
  pWhatPosition: number;
  pole: string;
  p1: string;
  p2: string;
  p3: string;
  pWhat: string;
  sprintPole: string;
  sprintWinner: string;
}): Category[] {
  const c = (v: string) => v || null;
  return [
    ...(opts.isSprint
      ? ([
          { key: "spole", label: "Sprint pole", actual: c(opts.sprintPole), kind: "driver", pick: (p) => p.sprint_pole ?? "", correct: (s) => s?.sprint_pole_correct ?? null },
          { key: "swin", label: "Sprint win", actual: c(opts.sprintWinner), kind: "driver", pick: (p) => p.sprint_winner ?? "", correct: (s) => s?.sprint_winner_correct ?? null },
        ] satisfies Category[])
      : []),
    { key: "pole", label: "Pole", actual: c(opts.pole), kind: "driver", pick: (p) => p.pole_position, correct: (s) => s?.pole_correct ?? null },
    { key: "p1", label: "P1", actual: c(opts.p1), kind: "driver", pick: (p) => p.top3_p1, correct: (s) => s?.top3_p1_correct ?? null },
    { key: "p2", label: "P2", actual: c(opts.p2), kind: "driver", pick: (p) => p.top3_p2, correct: (s) => s?.top3_p2_correct ?? null },
    { key: "p3", label: "P3", actual: c(opts.p3), kind: "driver", pick: (p) => p.top3_p3, correct: (s) => s?.top3_p3_correct ?? null },
    { key: "pwhat", label: `P${opts.pWhatPosition}`, actual: c(opts.pWhat), kind: "driver", pick: (p) => p.p_what_driver, correct: (s) => s?.p_what_correct ?? null },
    { key: "surprise", label: "Surprise", actual: null, kind: "pick", pick: (p) => p.biggest_surprise, correct: (s) => s?.surprise_correct ?? null },
    { key: "flop", label: "Flop", actual: null, kind: "pick", pick: (p) => p.biggest_flop, correct: (s) => s?.flop_correct ?? null },
    { key: "wild", label: "Wildcard", actual: null, kind: "text", pick: (p) => p.crazy_prediction, correct: (s) => s?.crazy_correct ?? null },
  ];
}

// ── At a glance ──────────────────────────────────────────────────────────────

export function AtAGlance({
  items,
  driverMap,
  teamMap,
}: {
  items: { label: string; code: string; detail?: string; hits?: [number, number] }[];
  driverMap: DriverMap;
  teamMap: TeamMap;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {items
        .filter((i) => i.code)
        .map((i) => {
          const d = lookup(i.code, driverMap, teamMap);
          return (
            <div key={i.label} className="bg-surface rounded-xl border border-white/5 p-3 flex gap-3 items-center">
              <Stripe colour={d.colour} tall />
              <div className="min-w-0">
                <p className="text-[11px] text-muted uppercase tracking-widest font-semibold">{i.label}</p>
                <p className="text-sm font-bold text-white truncate">{d.name}</p>
                <p className="text-xs text-muted truncate">
                  {[i.detail, i.hits && `${i.hits[0]}/${i.hits[1]} called it`].filter(Boolean).join(" · ")}
                </p>
              </div>
            </div>
          );
        })}
    </div>
  );
}

// ── Scorecard ────────────────────────────────────────────────────────────────

function PickCell({
  value,
  kind,
  correct,
  showResult,
  driverMap,
  teamMap,
}: {
  value: string;
  kind: Category["kind"];
  correct: boolean | null;
  showResult: boolean;
  driverMap: DriverMap;
  teamMap: TeamMap;
}) {
  const state = !showResult || correct === null ? "neutral" : correct ? "right" : "wrong";
  const box = {
    neutral: "bg-white/[0.03] border-white/10 text-white",
    right: "bg-green-500/15 border-green-500/50 text-green-300",
    wrong: "bg-transparent border-white/5 text-white/35",
  }[state];

  if (kind === "text") {
    return (
      <span
        title={value}
        className={`inline-flex items-center justify-center h-7 w-7 rounded-md border text-xs ${box}`}
      >
        {state === "right" ? "✓" : state === "wrong" ? "✗" : "“”"}
      </span>
    );
  }
  const d = lookup(value, driverMap, teamMap);
  return (
    <span title={d.name} className={`inline-flex items-center gap-1.5 h-7 px-1.5 rounded-md border ${box}`}>
      <span className="w-1 h-3.5 rounded-full" style={{ backgroundColor: d.colour, opacity: state === "wrong" ? 0.35 : 1 }} />
      <span className="font-mono text-xs font-semibold">{value ? d.label : "—"}</span>
    </span>
  );
}

export function Scorecard({
  categories,
  predictions,
  scores,
  names,
  userId,
  showResults,
  driverMap,
  teamMap,
}: {
  categories: Category[];
  predictions: Prediction[];
  scores: Score[];
  names: Record<string, string>;
  userId: string;
  showResults: boolean;
  driverMap: DriverMap;
  teamMap: TeamMap;
}) {
  const scoreBy = new Map(scores.map((s) => [s.user_id, s]));
  const rows = [...predictions].sort((a, b) =>
    showResults
      ? (scoreBy.get(b.user_id)?.total_points ?? -1) - (scoreBy.get(a.user_id)?.total_points ?? -1)
      : (names[a.user_id] ?? "").localeCompare(names[b.user_id] ?? "")
  );
  const wildcards = rows.filter((p) => p.crazy_prediction?.trim());

  return (
    <div className="bg-surface rounded-2xl border border-white/5 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-separate border-spacing-0">
          <thead>
            <tr className="text-[11px] text-muted uppercase tracking-widest">
              <th className="sticky left-0 z-10 bg-surface text-left font-semibold px-4 py-3 border-b border-white/5">
                Player
              </th>
              {categories.map((c) => {
                const actual = showResults && c.actual ? lookup(c.actual, driverMap, teamMap) : null;
                return (
                  <th key={c.key} className="text-left font-semibold px-1.5 py-3 border-b border-white/5 whitespace-nowrap">
                    <div>{c.label}</div>
                    {actual ? (
                      <div className="mt-1 inline-flex items-center gap-1 normal-case tracking-normal text-white">
                        <span className="w-1 h-3 rounded-full" style={{ backgroundColor: actual.colour }} />
                        <span className="font-mono text-xs">{actual.label}</span>
                      </div>
                    ) : (
                      <div className="mt-1 normal-case tracking-normal text-[11px] text-white/30">
                        {showResults && c.kind !== "driver" ? "judged" : " "}
                      </div>
                    )}
                  </th>
                );
              })}
              {showResults && (
                <th className="text-right font-semibold px-4 py-3 border-b border-white/5">Pts</th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const s = scoreBy.get(p.user_id);
              const me = p.user_id === userId;
              return (
                <tr key={p.user_id} className={me ? "bg-accent/[0.07]" : ""}>
                  <td
                    className={`sticky left-0 z-10 px-4 py-2 border-b border-white/5 whitespace-nowrap font-medium text-white ${
                      me ? "bg-[#21193a]" : "bg-surface"
                    }`}
                  >
                    {names[p.user_id] ?? "Unknown"}
                    {me && <span className="ml-1.5 text-xs text-accent font-normal">you</span>}
                  </td>
                  {categories.map((c) => (
                    <td key={c.key} className="px-1.5 py-2 border-b border-white/5">
                      <PickCell
                        value={c.pick(p)}
                        kind={c.kind}
                        correct={c.correct(s)}
                        showResult={showResults}
                        driverMap={driverMap}
                        teamMap={teamMap}
                      />
                    </td>
                  ))}
                  {showResults && (
                    <td className="px-4 py-2 border-b border-white/5 text-right font-bold text-accent tabular-nums">
                      {s?.total_points ?? "—"}
                    </td>
                  )}
                </tr>
              );
            })}
            {showResults && (
              <tr className="text-xs text-muted">
                <td className="sticky left-0 z-10 bg-surface px-4 py-2.5">Got it</td>
                {categories.map((c) => {
                  const hits = rows.filter((p) => c.correct(scoreBy.get(p.user_id)) === true).length;
                  return (
                    <td key={c.key} className="px-1.5 py-2.5 tabular-nums">
                      <span className={hits > 0 ? "text-green-400" : ""}>{hits}</span>/{rows.length}
                    </td>
                  );
                })}
                <td />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {wildcards.length > 0 && (
        <div className="border-t border-white/5 px-4 py-3 space-y-1.5">
          <p className="text-[11px] text-muted uppercase tracking-widest font-semibold mb-2">Wildcards</p>
          {wildcards.map((p) => {
            const ok = showResults ? scoreBy.get(p.user_id)?.crazy_correct ?? null : null;
            return (
              <p key={p.user_id} className="text-sm flex gap-2">
                <span
                  className={`shrink-0 w-4 text-center ${
                    ok === true ? "text-green-400" : ok === false ? "text-white/30" : "text-white/20"
                  }`}
                >
                  {ok === true ? "✓" : ok === false ? "✗" : "•"}
                </span>
                <span className="text-muted shrink-0">{names[p.user_id] ?? "Unknown"}:</span>
                <span className={`italic ${ok === false ? "text-white/40" : "text-white"}`}>
                  &ldquo;{p.crazy_prediction}&rdquo;
                </span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Grid → Finish ────────────────────────────────────────────────────────────

const CLASSIFIED = /^(Finished|Lapped|\+\d+ Laps?)$/i;

function outcome(e: ResultEntry): { short: string; dnf: boolean } {
  if (!e.status || CLASSIFIED.test(e.status)) return { short: `P${e.pos}`, dnf: false };
  const s = e.status.toLowerCase();
  if (s.includes("disqualified")) return { short: "DSQ", dnf: true };
  if (s.includes("not start") || s.includes("withdrew")) return { short: "DNS", dnf: true };
  return { short: "DNF", dnf: true };
}

export function GridToFinish({
  title,
  finish,
  qualifying,
  highlightPos,
  highlightLabel,
  driverMap,
  teamMap,
}: {
  title: string;
  finish: ResultEntry[];
  /** Used to flag grid penalties, and as the start order if grid is unknown. */
  qualifying?: ResultEntry[];
  highlightPos?: number;
  highlightLabel?: string;
  driverMap: DriverMap;
  teamMap: TeamMap;
}) {
  if (finish.length === 0) return null;
  const ROW = 30;
  const haveGrid = finish.some((e) => e.grid !== undefined);
  const qualPos = new Map((qualifying ?? []).map((q) => [q.code, q.pos]));

  // Start order: real grid when we have it (pit-lane starters last),
  // otherwise qualifying order.
  const startSlot = (e: ResultEntry) =>
    haveGrid ? (e.grid && e.grid > 0 ? e.grid : 100 + e.pos) : qualPos.get(e.code) ?? 100 + e.pos;
  const start = [...finish].sort((a, b) => startSlot(a) - startSlot(b));
  const startIdx = new Map(start.map((e, i) => [e.code, i]));
  const height = finish.length * ROW;

  return (
    <div className="bg-surface rounded-2xl border border-white/5 p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <p className="text-xs font-semibold text-muted uppercase tracking-widest">{title}</p>
        <p className="text-[11px] text-muted text-right">
          {haveGrid ? "Starting grid → finish" : "Qualifying → finish (grid unavailable)"}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,auto)_minmax(28px,1fr)_minmax(0,auto)] items-start">
        {/* Start column */}
        <div>
          {start.map((e) => {
            const d = lookup(e.code, driverMap, teamMap, e.name);
            const pitLane = haveGrid && (!e.grid || e.grid === 0);
            const q = qualPos.get(e.code);
            const moved = haveGrid && q !== undefined && e.grid && e.grid !== q;
            return (
              <div key={e.code} style={{ height: ROW }} className="flex items-center gap-1.5 text-sm pr-1">
                <span className="text-muted w-7 text-right shrink-0 tabular-nums text-xs">
                  {pitLane ? "PL" : `P${haveGrid ? e.grid : q ?? "?"}`}
                </span>
                <Stripe colour={d.colour} />
                <span className="font-mono font-semibold text-white">{d.label}</span>
                <span className="hidden sm:inline text-xs text-muted truncate max-w-[90px]">{d.last}</span>
                {(moved || pitLane) && q !== undefined && (
                  <span className="text-[10px] text-yellow-400/80 shrink-0" title={`Qualified P${q}`}>
                    Q{q}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Connectors */}
        <svg width="100%" height={height} viewBox={`0 0 10 ${height}`} preserveAspectRatio="none" className="overflow-visible">
          {finish.map((e, finIdx) => {
            const sIdx = startIdx.get(e.code)!;
            const d = lookup(e.code, driverMap, teamMap, e.name);
            const y1 = sIdx * ROW + ROW / 2;
            const y2 = finIdx * ROW + ROW / 2;
            const { dnf } = outcome(e);
            return (
              <path
                key={e.code}
                d={`M 0,${y1} C 5,${y1} 5,${y2} 10,${y2}`}
                fill="none"
                stroke={d.colour}
                strokeWidth={dnf ? 1 : 1.75}
                strokeOpacity={dnf ? 0.35 : 0.7}
                strokeDasharray={dnf ? "3 3" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Finish column */}
        <div>
          {finish.map((e) => {
            const d = lookup(e.code, driverMap, teamMap, e.name);
            const { short, dnf } = outcome(e);
            const from = haveGrid ? (e.grid && e.grid > 0 ? e.grid : null) : qualPos.get(e.code) ?? null;
            const delta = !dnf && from !== null ? from - e.pos : null;
            const hl = highlightPos === e.pos;
            return (
              <div
                key={e.code}
                style={{ height: ROW }}
                className={`flex items-center gap-1.5 text-sm pl-1 rounded-md ${hl ? "bg-accent/20 ring-1 ring-accent/50" : ""}`}
                title={e.status ? `${d.name} — ${e.status}` : d.name}
              >
                <span className={`w-8 text-right shrink-0 tabular-nums text-xs font-semibold ${dnf ? "text-red-400" : "text-white"}`}>
                  {short}
                </span>
                <Stripe colour={d.colour} />
                <span className={`font-mono font-semibold ${dnf ? "text-white/50" : "text-white"}`}>{d.label}</span>
                <span className="hidden sm:inline text-xs text-muted truncate max-w-[90px]">{d.last}</span>
                <span
                  className={`text-[11px] tabular-nums w-7 shrink-0 ${
                    delta === null ? "text-white/20" : delta > 0 ? "text-green-400" : delta < 0 ? "text-red-400" : "text-white/30"
                  }`}
                >
                  {delta === null ? "" : delta > 0 ? `▲${delta}` : delta < 0 ? `▼${-delta}` : "–"}
                </span>
                {hl && highlightLabel && (
                  <span className="text-[10px] font-bold text-accent uppercase shrink-0 pr-1">{highlightLabel}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-muted mt-3">
        ▲▼ places gained or lost from the start. <span className="text-yellow-400/80">Q</span> = qualifying position,
        shown when a driver started somewhere else (penalty or pit lane). Dashed lines didn&apos;t finish.
      </p>
    </div>
  );
}
