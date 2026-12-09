/**
 * End-of-season summary: final standings and awards, computed from scores.
 * Pure functions — no DB access — so the page and dashboard can share them.
 */

import type { Database } from "@/lib/supabase/database.types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Score = Database["public"]["Tables"]["scores"]["Row"];
type Race = Database["public"]["Tables"]["race_weekends"]["Row"];
type Prediction = Database["public"]["Tables"]["predictions"]["Row"];

/** Time after the final race's start when the season counts as finished. */
const FINISH_GRACE_MS = 3 * 60 * 60 * 1000;

/** The most recent season that has race weekends. */
export function latestSeason(races: Pick<Race, "season">[]): number | null {
  return races.length ? Math.max(...races.map((r) => r.season)) : null;
}

/** Every season with race weekends, newest first. */
export function seasonsOf(races: Pick<Race, "season">[]): number[] {
  return [...new Set(races.map((r) => r.season))].sort((a, b) => b - a);
}

/**
 * The season the app is "in": the newest season whose first weekend has
 * locked. Before a new season's first lock (the off-season, once the next
 * calendar is seeded) this stays on the season that just finished, so its
 * final standings and champion keep showing. Falls back to the newest season.
 */
export function activeSeason(
  races: Pick<Race, "season" | "qualifying_deadline">[],
  now = Date.now()
): number | null {
  const started = races.filter((r) => new Date(r.qualifying_deadline).getTime() <= now);
  return latestSeason(started) ?? latestSeason(races);
}

/** Read a `?season=` value, accepting only seasons that exist. */
export function pickSeason(param: string | string[] | undefined, seasons: number[], fallback: number | null) {
  const n = Number(Array.isArray(param) ? param[0] : param);
  return seasons.includes(n) ? n : fallback;
}

/** True once every race of the season has started (plus a few hours to finish). */
export function isSeasonOver(races: Pick<Race, "season" | "race_start">[], season: number, now = Date.now()) {
  const starts = races
    .filter((r) => r.season === season)
    .map((r) => (r.race_start ? new Date(r.race_start).getTime() : NaN));
  // A weekend without a start time means the calendar isn't finished yet.
  if (starts.length === 0 || starts.some(Number.isNaN)) return false;
  const last = Math.max(...starts);
  return now >= last + FINISH_GRACE_MS;
}

export interface Standing {
  id: string;
  name: string;
  avatarUrl: string | null;
  points: number;
  /** Shared when points and weekend wins are tied. */
  rank: number;
  racesPlayed: number;
  /** Weekends where this player scored the most (ties count for everyone tied). */
  weekendWins: number;
  bestWeekend: { points: number; raceName: string; round: number } | null;
  average: number;
  pole: number;
  podium: number;
  pWhat: number;
  surprise: number;
  flop: number;
  wildcard: number;
  sprint: number;
}

export interface Award {
  key: string;
  title: string;
  blurb: string;
  winners: string[]; // display names
  value: string;
}

export interface SeasonSummary {
  season: number;
  racesScored: number;
  totalRaces: number;
  standings: Standing[];
  champions: Standing[];
  awards: Award[];
  scoredRaces: Pick<Race, "id" | "round" | "race_name">[];
}

const n = (b: boolean | null | undefined) => (b ? 1 : 0);

export function computeSeasonSummary(args: {
  season: number;
  profiles: Profile[];
  races: Race[];
  scores: Score[];
  predictions: Pick<Prediction, "user_id" | "race_weekend_id">[];
}): SeasonSummary {
  const races = args.races
    .filter((r) => r.season === args.season)
    .sort((a, b) => a.round - b.round);
  const raceIds = new Set(races.map((r) => r.id));
  const scores = args.scores.filter((s) => raceIds.has(s.race_weekend_id));
  const scoredRaces = races.filter((r) => scores.some((s) => s.race_weekend_id === r.id));

  // Weekend winners: top score of each scored race (ties all win).
  const weekendWinners = new Map<string, Set<string>>();
  for (const r of scoredRaces) {
    const rs = scores.filter((s) => s.race_weekend_id === r.id);
    const top = Math.max(...rs.map((s) => s.total_points));
    if (top > 0) weekendWinners.set(r.id, new Set(rs.filter((s) => s.total_points === top).map((s) => s.user_id)));
  }

  const players = args.profiles.filter(
    (p) =>
      scores.some((s) => s.user_id === p.id) ||
      args.predictions.some((x) => x.user_id === p.id && raceIds.has(x.race_weekend_id))
  );

  const unranked = players.map((p) => {
    const mine = scores.filter((s) => s.user_id === p.id);
    const byRace = new Map(mine.map((s) => [s.race_weekend_id, s]));
    const points = mine.reduce((sum, s) => sum + s.total_points, 0);

    let best: Standing["bestWeekend"] = null;
    for (const r of scoredRaces) {
      const s = byRace.get(r.id);
      if (s && (!best || s.total_points > best.points)) {
        best = { points: s.total_points, raceName: r.race_name, round: r.round };
      }
    }

    return {
      id: p.id,
      name: p.display_name || "Unknown",
      avatarUrl: p.avatar_url,
      points,
      rank: 0,
      racesPlayed: mine.length,
      weekendWins: [...weekendWinners.values()].filter((w) => w.has(p.id)).length,
      bestWeekend: best,
      average: mine.length ? points / mine.length : 0,
      pole: mine.reduce((a, s) => a + n(s.pole_correct), 0),
      podium: mine.reduce((a, s) => a + n(s.top3_p1_correct) + n(s.top3_p2_correct) + n(s.top3_p3_correct), 0),
      pWhat: mine.reduce((a, s) => a + n(s.p_what_correct), 0),
      surprise: mine.reduce((a, s) => a + n(s.surprise_correct), 0),
      flop: mine.reduce((a, s) => a + n(s.flop_correct), 0),
      wildcard: mine.reduce((a, s) => a + n(s.crazy_correct), 0),
      sprint: mine.reduce((a, s) => a + n(s.sprint_pole_correct) + n(s.sprint_winner_correct), 0),
    } satisfies Standing;
  });

  // Points first, weekend wins as the tie-breaker; identical on both = shared rank.
  const sorted = unranked.sort(
    (a, b) => b.points - a.points || b.weekendWins - a.weekendWins || a.name.localeCompare(b.name)
  );
  const standings: Standing[] = sorted.map((s) => ({ ...s }));
  standings.forEach((s, i) => {
    const prev = standings[i - 1];
    s.rank = prev && prev.points === s.points && prev.weekendWins === s.weekendWins ? prev.rank : i + 1;
  });

  const champions = standings.filter((s) => s.rank === 1 && s.points > 0);

  // ── Awards ──────────────────────────────────────────────────────────────
  function leaders(
    key: string,
    title: string,
    blurb: string,
    metric: (s: Standing) => number,
    format: (v: number) => string
  ): Award | null {
    if (standings.length === 0) return null;
    const top = Math.max(...standings.map(metric));
    if (!(top > 0)) return null;
    return {
      key,
      title,
      blurb,
      winners: standings.filter((s) => metric(s) === top).map((s) => s.name),
      value: format(top),
    };
  }
  const plural = (v: number, word: string) => `${v} ${word}${v === 1 ? "" : "s"}`;

  const bestSingle = (() => {
    const top = Math.max(0, ...standings.map((s) => s.bestWeekend?.points ?? 0));
    if (top === 0) return null;
    const holders = standings.filter((s) => s.bestWeekend?.points === top);
    return {
      key: "best-weekend",
      title: "Weekend of Dreams",
      blurb: "Highest score in a single race weekend",
      winners: holders.map((s) => s.name),
      value:
        holders.length === 1
          ? `${top} pts · ${holders[0].bestWeekend!.raceName}`
          : `${top} pts`,
    } satisfies Award;
  })();

  const hasSprint = races.some((r) => r.is_sprint_weekend);

  const awards = [
    leaders("weekend-wins", "Race Winner", "Most weekends as the top scorer", (s) => s.weekendWins, (v) => plural(v, "weekend win")),
    bestSingle,
    leaders("pole", "Pole Prophet", "Most correct pole sitters", (s) => s.pole, (v) => plural(v, "pole")),
    leaders("podium", "Podium Prophet", "Most correct P1 / P2 / P3 picks", (s) => s.podium, (v) => plural(v, "podium pick")),
    leaders("pwhat", "P What? Wizard", "Most P What? mystery positions nailed", (s) => s.pWhat, (v) => plural(v, "hit")),
    leaders("surprise", "Crystal Ball", "Most correct Biggest Surprise calls", (s) => s.surprise, (v) => plural(v, "call")),
    leaders("flop", "Doom Merchant", "Most correct Biggest Flop calls", (s) => s.flop, (v) => plural(v, "call")),
    leaders("wildcard", "Wildcard King", "Most wild predictions that came true", (s) => s.wildcard, (v) => plural(v, "wildcard")),
    hasSprint
      ? leaders("sprint", "Sprint Specialist", "Most correct sprint pole & winner picks", (s) => s.sprint, (v) => plural(v, "sprint pick"))
      : null,
    leaders(
      "average",
      "Mr. Consistent",
      "Best average points per weekend played (min. half the season)",
      (s) => (s.racesPlayed >= Math.ceil(scoredRaces.length / 2) ? Math.round(s.average * 100) / 100 : 0),
      (v) => `${v.toFixed(2)} pts / race`
    ),
  ].filter((a): a is Award => a !== null);

  return {
    season: args.season,
    racesScored: scoredRaces.length,
    totalRaces: races.length,
    standings,
    champions,
    awards,
    scoredRaces: scoredRaces.map((r) => ({ id: r.id, round: r.round, race_name: r.race_name })),
  };
}
