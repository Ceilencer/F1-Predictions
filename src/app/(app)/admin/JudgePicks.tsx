"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { getJudgingContext, updateSubjectiveScore } from "./actions";
import { GridToFinish, lookup, outcome } from "@/components/GridToFinish";
import type { ResultEntry } from "@/lib/jolpica";
import type { DriverMap, TeamMap } from "@/lib/grid-types";
import type { Database } from "@/lib/supabase/database.types";

type RaceWeekend = Database["public"]["Tables"]["race_weekends"]["Row"];
type Score = Database["public"]["Tables"]["scores"]["Row"];
type Prediction = Database["public"]["Tables"]["predictions"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Field = "surprise_correct" | "flop_correct" | "crazy_correct";

interface Context {
  qualifying: ResultEntry[];
  race: ResultEntry[];
  sprintQualifying: ResultEntry[];
  sprintRace: ResultEntry[];
  driverMap: DriverMap;
  teamMap: TeamMap;
}

const FIELDS: Field[] = ["crazy_correct", "surprise_correct", "flop_correct"];

// ── small pieces ─────────────────────────────────────────────────────────────

function Verdict({
  value,
  onSet,
  busy,
}: {
  value: boolean | null;
  onSet: (v: boolean | null) => void;
  busy: boolean;
}) {
  const btn = "min-h-[40px] px-3 text-sm font-semibold transition-colors disabled:opacity-50 first:rounded-l-lg last:rounded-r-lg border";
  return (
    <div className="inline-flex shrink-0" role="group">
      <button
        onClick={() => onSet(true)}
        disabled={busy}
        className={`${btn} ${
          value === true
            ? "bg-green-500/25 text-green-300 border-green-500/60"
            : "bg-white/5 text-muted border-white/10 hover:text-green-400 hover:bg-green-500/10"
        }`}
      >
        ✓ Right
      </button>
      <button
        onClick={() => onSet(false)}
        disabled={busy}
        className={`${btn} -ml-px ${
          value === false
            ? "bg-red-500/20 text-red-300 border-red-500/50"
            : "bg-white/5 text-muted border-white/10 hover:text-red-400 hover:bg-red-500/10"
        }`}
      >
        ✗ Wrong
      </button>
      <button
        onClick={() => onSet(null)}
        disabled={busy}
        title="Undecided"
        className={`${btn} -ml-px ${
          value === null
            ? "bg-white/15 text-white border-white/30"
            : "bg-white/5 text-muted border-white/10 hover:text-white"
        }`}
      >
        ?
      </button>
    </div>
  );
}

/** "Started P4 → finished P1 (▲3)" for one driver, from the race results. */
function driverStory(code: string, ctx: Context): string | null {
  const e = ctx.race.find((r) => r.code === code);
  const q = ctx.qualifying.find((r) => r.code === code)?.pos;
  if (!e) return q ? `Qualified P${q} · not classified` : null;
  const { short, dnf } = outcome(e);
  const from = e.grid !== undefined ? (e.grid > 0 ? `P${e.grid}` : "pit lane") : q ? `P${q} (quali)` : null;
  const delta = !dnf && e.grid && e.grid > 0 ? e.grid - e.pos : null;
  const deltaTxt = delta ? (delta > 0 ? ` ▲${delta}` : ` ▼${-delta}`) : "";
  return `${from ? `Started ${from} → ` : ""}${dnf ? short : `finished ${short}`}${deltaTxt}`;
}

function PickContext({ code, ctx }: { code: string; ctx: Context | null }) {
  if (!ctx) return null;
  const team = ctx.teamMap[code];
  if (team) {
    const drivers = Object.values(ctx.driverMap).filter((d) => d.team?.shortName === code);
    return (
      <div className="text-xs text-muted space-y-0.5 mt-1">
        <p className="text-accent">Team pick · worth 2 pts</p>
        {drivers.map((d) => {
          const story = driverStory(d.code, ctx);
          return story ? (
            <p key={d.code}>
              <span className="font-mono text-white/80">{d.code}</span> {story}
            </p>
          ) : null;
        })}
      </div>
    );
  }
  const story = driverStory(code, ctx);
  return story ? <p className="text-xs text-muted mt-1">{story}</p> : null;
}

// ── main ─────────────────────────────────────────────────────────────────────

export default function JudgePicks({
  raceWeekends,
  profiles,
  predictions,
  scores: initialScores,
}: {
  raceWeekends: RaceWeekend[];
  profiles: Profile[];
  predictions: Prediction[];
  scores: Score[];
}) {
  const [scores, setScores] = useState(initialScores);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contexts, setContexts] = useState<Record<string, Context | { error: string }>>({});
  const [showChart, setShowChart] = useState(true);
  const [, startTransition] = useTransition();

  // Phones: start with the chart folded away so the picks come first.
  useEffect(() => {
    if (window.innerWidth < 1024) setShowChart(false);
  }, []);

  const names = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p.display_name || "Unknown"])), [profiles]);

  // Races that can be judged: predictions locked and someone predicted.
  const races = useMemo(() => {
    const now = Date.now();
    return raceWeekends
      .filter((r) => new Date(r.qualifying_deadline).getTime() <= now && predictions.some((p) => p.race_weekend_id === r.id))
      .sort((a, b) => b.season - a.season || b.round - a.round);
  }, [raceWeekends, predictions]);

  const unjudged = (raceId: string) => {
    const preds = predictions.filter((p) => p.race_weekend_id === raceId);
    return preds.reduce((n, p) => {
      const s = scores.find((x) => x.race_weekend_id === raceId && x.user_id === p.user_id);
      return n + FIELDS.filter((f) => (s ? s[f] : null) === null).length;
    }, 0);
  };

  // Default: newest race with something left to judge, else the newest race.
  const [raceId, setRaceId] = useState<string>(() => (races.find((r) => unjudged(r.id) > 0) ?? races[0])?.id ?? "");
  const race = races.find((r) => r.id === raceId);

  useEffect(() => {
    if (!raceId || contexts[raceId]) return;
    let cancelled = false;
    getJudgingContext(raceId).then((res) => {
      if (cancelled) return;
      setContexts((c) => ({
        ...c,
        [raceId]: res.error
          ? { error: res.error }
          : {
              qualifying: res.qualifying ?? [],
              race: res.race ?? [],
              sprintQualifying: res.sprintQualifying ?? [],
              sprintRace: res.sprintRace ?? [],
              driverMap: res.driverMap ?? {},
              teamMap: res.teamMap ?? {},
            },
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [raceId, contexts]);

  const loaded = contexts[raceId];
  const ctx = loaded && !("error" in loaded) ? loaded : null;

  if (races.length === 0) {
    return <p className="text-sm text-muted">No locked race weekends with predictions yet.</p>;
  }

  const preds = predictions.filter((p) => p.race_weekend_id === raceId);
  const scoreOf = (userId: string) => scores.find((s) => s.race_weekend_id === raceId && s.user_id === userId);
  const total = preds.length * FIELDS.length;
  const done = total - unjudged(raceId);

  function judge(userId: string, field: Field, value: boolean | null) {
    const key = `${userId}:${field}`;
    setBusy(key);
    setError(null);
    startTransition(async () => {
      const res = await updateSubjectiveScore({ raceWeekendId: raceId, userId, field, value });
      setBusy(null);
      if (res.error || !res.score) {
        setError(res.error ?? "Score was not saved.");
        return;
      }
      const saved = res.score;
      setScores((prev) =>
        prev.some((s) => s.id === saved.id) ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved]
      );
    });
  }

  const at = (l: ResultEntry[], n: number) => l.find((e) => e.pos === n)?.code ?? "";
  const label = (code: string) => (ctx && code ? lookup(code, ctx.driverMap, ctx.teamMap) : null);

  // Same picks next to each other, so they're judged consistently.
  const byPick = (get: (p: Prediction) => string) => [...preds].sort((a, b) => get(a).localeCompare(get(b)));

  const sections: { field: Field; title: string; hint: string; get: (p: Prediction) => string }[] = [
    { field: "crazy_correct", title: "Wildcards", hint: "Did it happen?", get: (p) => p.crazy_prediction },
    { field: "surprise_correct", title: "Biggest Surprise", hint: "Did they over-deliver?", get: (p) => p.biggest_surprise },
    { field: "flop_correct", title: "Biggest Flop", hint: "Did they under-deliver?", get: (p) => p.biggest_flop },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-1">Judge picks</p>
          <select
            value={raceId}
            onChange={(e) => setRaceId(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-background border border-white/10 text-white focus:border-accent focus:outline-none"
          >
            {races.map((r) => {
              const left = unjudged(r.id);
              return (
                <option key={r.id} value={r.id}>
                  R{r.round} — {r.race_name}
                  {left > 0 ? ` · ${left} to judge` : " · done"}
                </option>
              );
            })}
          </select>
        </div>
        <div className="sm:text-right">
          <p className="text-sm text-white font-semibold tabular-nums">
            {done} / {total} judged
          </p>
          <div className="mt-1.5 h-1.5 w-full sm:w-48 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-accent transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-400 bg-red-500/10 px-3 py-2 rounded-lg mb-4">{error}</p>}

      <div className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] items-start">
        {/* What happened — first on mobile, right-hand column on desktop */}
        <div className="lg:order-2 lg:sticky lg:top-20 space-y-3 min-w-0">
          <div className="bg-background/60 border border-white/5 rounded-xl p-3 space-y-2">
            <div className="text-xs text-muted leading-relaxed min-w-0 flex flex-wrap gap-y-1">
              {ctx && ctx.race.length > 0 ? (
                <>
                  {[
                    ["Pole", at(ctx.qualifying, 1)],
                    ["Win", at(ctx.race, 1)],
                    ["P2", at(ctx.race, 2)],
                    ["P3", at(ctx.race, 3)],
                    [`P${race?.p_what_position}`, at(ctx.race, race?.p_what_position ?? 0)],
                  ].map(([k, code]) =>
                    code ? (
                      <span key={k} className="mr-3 whitespace-nowrap">
                        {k} <span className="text-white font-mono">{label(code)?.label}</span>
                      </span>
                    ) : null
                  )}
                </>
              ) : loaded ? (
                "No race results stored yet."
              ) : (
                "Loading results…"
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <button onClick={() => setShowChart((s) => !s)} className="text-xs text-accent hover:underline">
                {showChart ? "Hide race chart" : "Show race chart"}
              </button>
              <Link href={`/admin/results/${raceId}`} className="text-xs text-muted hover:text-white">
                Results page →
              </Link>
            </div>
          </div>

          {loaded && "error" in loaded && <p className="text-xs text-red-400">{loaded.error}</p>}

          {showChart && ctx && (
            <div className="lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto rounded-2xl space-y-3">
              <GridToFinish
                title="Race"
                finish={ctx.race}
                qualifying={ctx.qualifying}
                highlightPos={race?.p_what_position}
                highlightLabel="P?"
                driverMap={ctx.driverMap}
                teamMap={ctx.teamMap}
              />
              <GridToFinish
                title="Sprint"
                finish={ctx.sprintRace}
                qualifying={ctx.sprintQualifying}
                driverMap={ctx.driverMap}
                teamMap={ctx.teamMap}
              />
            </div>
          )}
        </div>

        {/* Judging */}
        <div className="lg:order-1 space-y-6 min-w-0">
          {sections.map(({ field, title, hint, get }) => {
            const left = preds.filter((p) => (scoreOf(p.user_id)?.[field] ?? null) === null).length;
            return (
              <section key={field}>
                <div className="flex items-baseline justify-between mb-2">
                  <h3 className="text-sm font-bold text-white">
                    {title} <span className="text-xs font-normal text-muted ml-1">{hint}</span>
                  </h3>
                  <span className={`text-xs ${left ? "text-yellow-400" : "text-green-400"}`}>
                    {left ? `${left} left` : "All judged"}
                  </span>
                </div>
                <div className="space-y-2">
                  {byPick(get).map((p) => {
                    const value = scoreOf(p.user_id)?.[field] ?? null;
                    const pick = get(p);
                    const d = field !== "crazy_correct" ? label(pick) : null;
                    const border =
                      value === true ? "border-green-500/40" : value === false ? "border-red-500/30" : "border-white/10";
                    return (
                      <div
                        key={p.user_id}
                        className={`bg-background/60 border ${border} rounded-xl p-4 flex flex-col sm:flex-row sm:items-start gap-3 min-w-0`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-muted mb-1">{names[p.user_id] ?? "Unknown"}</p>
                          {field === "crazy_correct" ? (
                            <p className="text-base text-white leading-relaxed break-words">
                              &ldquo;{pick?.trim() || "—"}&rdquo;
                            </p>
                          ) : (
                            <>
                              <p className="flex items-center gap-2 text-base text-white">
                                <span className="w-1 h-5 rounded-full" style={{ backgroundColor: d?.colour ?? "#6b7280" }} />
                                <span className="font-semibold">{d?.name ?? pick}</span>
                                <span className="font-mono text-xs text-muted">{d?.label ?? ""}</span>
                              </p>
                              <PickContext code={pick} ctx={ctx} />
                            </>
                          )}
                        </div>
                        <Verdict
                          value={value}
                          busy={busy === `${p.user_id}:${field}`}
                          onSet={(v) => judge(p.user_id, field, v)}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
