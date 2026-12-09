import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { activeSeason, computeSeasonSummary, isSeasonOver, pickSeason, seasonsOf } from "@/lib/season";
import SeasonView, { type HallOfFameEntry } from "./SeasonView";

// ── page ─────────────────────────────────────────────────────────────────────

export default async function SeasonPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string | string[] }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profiles }, { data: races }, { data: scores }, { data: predictions }] = await Promise.all([
    supabase.from("profiles").select("*"),
    supabase.from("race_weekends").select("*"),
    supabase.from("scores").select("*"),
    supabase.from("predictions").select("user_id, race_weekend_id"),
  ]);

  const allRaces = races ?? [];
  const seasons = seasonsOf(allRaces);
  const season = pickSeason((await searchParams).season, seasons, activeSeason(allRaces));
  if (season === null) redirect("/");

  const summarize = (s: number) =>
    computeSeasonSummary({
      season: s,
      profiles: profiles ?? [],
      races: allRaces,
      scores: scores ?? [],
      predictions: predictions ?? [],
    });

  const over = isSeasonOver(allRaces, season);
  const summary = summarize(season);

  // Champions of every finished season, newest first.
  const hallOfFame: HallOfFameEntry[] = seasons
    .filter((s) => isSeasonOver(allRaces, s))
    .map((s) => {
      const sum = s === season ? summary : summarize(s);
      return {
        season: s,
        champions: sum.champions.map((c) => c.name),
        points: sum.champions[0]?.points ?? 0,
        runnerUp: sum.standings.find((x) => x.rank > 1)?.name ?? null,
      };
    })
    .filter((e) => e.champions.length > 0);

  return (
    <SeasonView
      summary={summary}
      over={over}
      userId={user.id}
      seasons={seasons}
      hallOfFame={hallOfFame}
    />
  );
}
