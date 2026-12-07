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
    // The schedule rarely changes, so an hourly cache is plenty.
    const res = await fetch(`https://api.jolpi.ca/ergast/f1/${rw.season}.json?limit=100`, {
      next: { revalidate: 3600 },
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

// ── Result rows ────────────────────────────────────────────────────────────

export interface JolpicaResultRow {
  position: string;
  positionText?: string;
  grid?: string;
  status?: string;
  Driver: { code: string; givenName: string; familyName: string };
}

/**
 * One classified driver, as stored in race_results JSON.
 * `grid` (starting slot, 0 = pit lane) and `status` exist on race / sprint
 * rows synced after they were added; older rows are enriched at read time.
 */
export interface ResultEntry {
  pos: number;
  code: string;
  name: string;
  grid?: number;
  /** "Finished", "Lapped", "Retired", "Disqualified", … */
  status?: string;
}

export function toResultEntries(raw: JolpicaResultRow[]): ResultEntry[] {
  return raw
    .map((r) => {
      const e: ResultEntry = {
        pos: parseInt(r.position),
        code: r.Driver.code,
        name: `${r.Driver.givenName} ${r.Driver.familyName}`,
      };
      if (r.grid !== undefined && r.grid !== "") e.grid = parseInt(r.grid);
      if (r.status) e.status = r.status;
      return e;
    })
    .sort((a, b) => a.pos - b.pos);
}

/**
 * Starting grid + status for a weekend's race and sprint, keyed by driver
 * code. Cached for a day — used to enrich results stored before we kept these
 * fields. Returns empty maps if Jolpica can't be reached.
 */
export async function fetchGridAndStatus(rw: {
  season: number;
  round: number;
  race_start: string | null;
}): Promise<{
  race: Map<string, { grid?: number; status?: string }>;
  sprint: Map<string, { grid?: number; status?: string }>;
}> {
  const empty = { race: new Map(), sprint: new Map() };
  try {
    const base = await jolpicaBaseUrl(rw);
    const get = async (path: string, key: "Results" | "SprintResults") => {
      const res = await fetch(`${base}/${path}`, { next: { revalidate: 86400 } });
      if (!res.ok) return new Map<string, { grid?: number; status?: string }>();
      const data = await res.json();
      const rows: JolpicaResultRow[] = data?.MRData?.RaceTable?.Races?.[0]?.[key] ?? [];
      return new Map(
        toResultEntries(rows).map((e) => [e.code, { grid: e.grid, status: e.status }])
      );
    };
    const [race, sprint] = await Promise.all([
      get("results.json", "Results"),
      get("sprint.json", "SprintResults"),
    ]);
    return { race, sprint };
  } catch {
    return empty;
  }
}
