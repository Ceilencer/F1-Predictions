/**
 * Server components for the race recap page: who did what in the race, and
 * who called it. Kept free of data fetching — page.tsx loads everything.
 */

import type { DriverMap, TeamMap } from "@/lib/grid-types";
import { lookup, Stripe } from "@/components/GridToFinish";

export { GridToFinish } from "@/components/GridToFinish";
import type { Database } from "@/lib/supabase/database.types";

type Prediction = Database["public"]["Tables"]["predictions"]["Row"];
type Score = Database["public"]["Tables"]["scores"]["Row"];

// ── shared bits ──────────────────────────────────────────────────────────────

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

