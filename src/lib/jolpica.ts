/**
 * Jolpica (Ergast-compatible) helpers shared by the admin sync action and the
 * cron sync route.
 *
 * Why this exists: our `race_weekends.round` is OUR round number. When a race
 * is inserted mid-season (Admin → "Add a race weekend") every later round is
 * shifted by one, so our round can stop matching Jolpica's. Fetching
 * `/{season}/{ourRound}` then returns the wrong race's results — or nothing at
 * all for the last race of the season. To avoid that we look the race up in
 * Jolpica's season schedule by its start time and use Jolpica's round number.
 */

interface JolpicaScheduleRace {
  round: string;
  raceName: string;
  date: string; // YYYY-MM-DD (UTC)
  time?: string; // HH:MM:SSZ
}

interface JolpicaScheduleResponse {
  MRData: { RaceTable: { Races: JolpicaScheduleRace[] } };
}

/** Max distance between our race_start and Jolpica's to count as the same race. */
const MATCH_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Resolve the Jolpica round for a race weekend. Matches on race start time
 * (closest within ±3 days), falling back to our own round number if the
 * schedule can't be fetched or nothing matches.
 */
export async function resolveJolpicaRound(rw: {
  season: number;
  round: number;
  race_start: string | null;
}): Promise<{ round: number; matched: boolean }> {
  if (!rw.race_start) return { round: rw.round, matched: false };
  try {
    const res = await fetch(`https://api.jolpi.ca/ergast/f1/${rw.season}.json?limit=100`, {
      cache: "no-store",
    });
    if (!res.ok) return { round: rw.round, matched: false };
    const data: JolpicaScheduleResponse = await res.json();
    const target = new Date(rw.race_start).getTime();

    let best: { round: number; dist: number } | null = null;
    for (const r of data.MRData.RaceTable.Races ?? []) {
      const t = new Date(`${r.date}T${r.time ?? "12:00:00Z"}`).getTime();
      if (Number.isNaN(t)) continue;
      const dist = Math.abs(t - target);
      if (dist <= MATCH_WINDOW_MS && (!best || dist < best.dist)) {
        best = { round: parseInt(r.round), dist };
      }
    }
    return best ? { round: best.round, matched: true } : { round: rw.round, matched: false };
  } catch {
    return { round: rw.round, matched: false };
  }
}

/** Base URL for a race weekend's Jolpica endpoints (round resolved by date). */
export async function jolpicaBaseUrl(rw: {
  season: number;
  round: number;
  race_start: string | null;
}): Promise<string> {
  const { round } = await resolveJolpicaRound(rw);
  return `https://api.jolpi.ca/ergast/f1/${rw.season}/${round}`;
}
