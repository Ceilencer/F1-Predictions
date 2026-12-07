import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWeekendDriverMap, getTeamMap } from "@/lib/grid";
import { fetchGridAndStatus, type ResultEntry } from "@/lib/jolpica";
import type { Json } from "@/lib/supabase/database.types";
import RevealButton from "./RevealButton";
import { AtAGlance, GridToFinish, Scorecard, SectionLabel, buildCategories } from "./recap";

function asEntries(json: Json | null | undefined): ResultEntry[] {
  return Array.isArray(json) ? (json as unknown as ResultEntry[]) : [];
}

/** Fill in grid/status for results stored before we kept them. */
function enrich(entries: ResultEntry[], extra: Map<string, { grid?: number; status?: string }>) {
  if (entries.length === 0 || entries.some((e) => e.grid !== undefined) || extra.size === 0) return entries;
  return entries.map((e) => ({ ...e, ...extra.get(e.code) }));
}

const ordinal = (n: number) => `P${n}`;

export default async function RaceRecapPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { id } = await params;

  const [
    { data: raceWeekend },
    { data: predictions },
    { data: profiles },
    { data: scores },
    { data: stored },
    { data: reveal },
  ] = await Promise.all([
    supabase.from("race_weekends").select("*").eq("id", id).maybeSingle(),
    supabase.from("predictions").select("*").eq("race_weekend_id", id),
    supabase.from("profiles").select("id, display_name"),
    supabase.from("scores").select("*").eq("race_weekend_id", id),
    supabase.from("race_results").select("*").eq("race_weekend_id", id).maybeSingle(),
    supabase.from("race_reveals").select("revealed_at").eq("race_weekend_id", id).eq("user_id", user.id).maybeSingle(),
  ]);

  if (!raceWeekend) notFound();

  const locked = new Date(raceWeekend.qualifying_deadline) <= new Date();
  const preds = locked ? predictions ?? [] : (predictions ?? []).filter((p) => p.user_id === user.id);
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name || "Unknown"]));

  const qualifying = asEntries(stored?.qualifying);
  let race = asEntries(stored?.race);
  let sprintRace = asEntries(stored?.sprint_race);
  const sprintQualifying = asEntries(stored?.sprint_qualifying);
  const hasResults = qualifying.length + race.length + sprintRace.length > 0;
  const revealed = !!reveal;
  const showResults = hasResults && revealed;

  const [driverMap, teamMap] = await Promise.all([getWeekendDriverMap(id), getTeamMap()]);

  if (showResults && (race.length || sprintRace.length)) {
    const extra = await fetchGridAndStatus(raceWeekend);
    race = enrich(race, extra.race);
    sprintRace = enrich(sprintRace, extra.sprint);
  }

  const at = (list: ResultEntry[], pos: number) => list.find((e) => e.pos === pos);
  const pole = at(qualifying, 1)?.code ?? "";
  const [p1, p2, p3] = [1, 2, 3].map((n) => at(race, n)?.code ?? "");
  const pWhat = at(race, raceWeekend.p_what_position)?.code ?? "";
  const sprintPole = at(sprintQualifying, 1)?.code ?? "";
  const sprintWinner = at(sprintRace, 1)?.code ?? "";

  const categories = buildCategories({
    isSprint: raceWeekend.is_sprint_weekend,
    pWhatPosition: raceWeekend.p_what_position,
    pole,
    p1,
    p2,
    p3,
    pWhat,
    sprintPole,
    sprintWinner,
  });

  const allScores = scores ?? [];
  const hits = (key: string): [number, number] => {
    const c = categories.find((x) => x.key === key)!;
    return [preds.filter((p) => c.correct(allScores.find((s) => s.user_id === p.user_id)) === true).length, preds.length];
  };
  const startedFrom = (code: string) => {
    const g = race.find((e) => e.code === code)?.grid;
    return g === undefined ? undefined : g === 0 ? "from the pit lane" : `from ${ordinal(g)}`;
  };

  return (
    <div className="space-y-6">
      <Link href="/history" className="inline-flex items-center gap-1 text-sm text-muted hover:text-white transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Race History
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted uppercase tracking-widest font-semibold">
            Round {raceWeekend.round} · {raceWeekend.season}
            {raceWeekend.is_sprint_weekend && " · Sprint weekend"}
          </p>
          <h1 className="text-2xl font-bold text-white mt-1">{raceWeekend.race_name}</h1>
          <p className="text-sm text-muted mt-1">
            P What? position: <span className="text-accent font-bold">P{raceWeekend.p_what_position}</span>
          </p>
        </div>
        {showResults && (
          <RevealButton
            raceWeekendId={id}
            reveal={false}
            className="text-xs text-muted hover:text-white border border-white/10 hover:border-white/30 rounded-lg px-3 py-2 transition-colors"
          >
            Hide results again
          </RevealButton>
        )}
      </div>

      {/* Spoiler gate */}
      {hasResults && !revealed && (
        <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/20 via-surface to-surface p-6 sm:p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mb-4">
            <svg className="w-6 h-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Did you watch the {raceWeekend.race_name}?</h2>
          <p className="text-sm text-muted mt-2 max-w-md mx-auto">
            Results, points and who got what right are hidden so nothing gets spoiled. Everyone&apos;s picks are below.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
            <RevealButton
              raceWeekendId={id}
              reveal
              className="min-h-[44px] px-5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              Yes, show me what happened
            </RevealButton>
            <Link href="/history" className="text-sm text-muted hover:text-white px-3 py-2">
              Not yet
            </Link>
          </div>
          <p className="text-[11px] text-muted mt-4">We&apos;ll remember your choice on every device.</p>
        </div>
      )}

      {!hasResults && locked && (
        <div className="bg-surface rounded-2xl border border-white/5 p-4 text-sm text-muted">
          Results aren&apos;t in yet — they&apos;ll appear here (behind a spoiler check) once the race is synced.
        </div>
      )}

      {/* At a glance */}
      {showResults && (
        <div>
          <SectionLabel>What happened</SectionLabel>
          <AtAGlance
            driverMap={driverMap}
            teamMap={teamMap}
            items={[
              ...(raceWeekend.is_sprint_weekend
                ? [
                    { label: "Sprint pole", code: sprintPole, hits: hits("spole") },
                    { label: "Sprint winner", code: sprintWinner, hits: hits("swin") },
                  ]
                : []),
              { label: "Pole", code: pole, hits: hits("pole") },
              { label: "Winner", code: p1, detail: startedFrom(p1), hits: hits("p1") },
              { label: "2nd", code: p2, detail: startedFrom(p2), hits: hits("p2") },
              { label: "3rd", code: p3, detail: startedFrom(p3), hits: hits("p3") },
              { label: `P${raceWeekend.p_what_position}`, code: pWhat, detail: startedFrom(pWhat), hits: hits("pwhat") },
            ]}
          />
        </div>
      )}

      {/* Scorecard */}
      {preds.length > 0 ? (
        <div>
          <SectionLabel>{showResults ? "Who called it" : "Everyone's picks"}</SectionLabel>
          <Scorecard
            categories={categories}
            predictions={preds}
            scores={showResults ? allScores : []}
            names={names}
            userId={user.id}
            showResults={showResults}
            driverMap={driverMap}
            teamMap={teamMap}
          />
          {showResults && (
            <p className="text-[11px] text-muted mt-2">
              Green = correct. Surprise, Flop and Wildcard are judged by the admin (a correct team pick for Surprise
              or Flop is worth 2).
            </p>
          )}
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-white/5 p-8 text-center">
          <p className="text-muted text-sm">
            {locked ? "No predictions were submitted for this race." : "Other players' picks appear once predictions lock."}
          </p>
        </div>
      )}

      {/* Race outlines */}
      {showResults && (
        <div className={`grid gap-4 ${sprintRace.length ? "lg:grid-cols-2" : ""}`}>
          <GridToFinish
            title="Race"
            finish={race}
            qualifying={qualifying}
            highlightPos={raceWeekend.p_what_position}
            highlightLabel="P?"
            driverMap={driverMap}
            teamMap={teamMap}
          />
          <GridToFinish
            title="Sprint"
            finish={sprintRace}
            qualifying={sprintQualifying}
            driverMap={driverMap}
            teamMap={teamMap}
          />
        </div>
      )}
    </div>
  );
}
