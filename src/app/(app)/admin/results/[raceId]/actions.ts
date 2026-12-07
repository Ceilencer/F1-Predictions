"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { Database, Json } from "@/lib/supabase/database.types";
import { jolpicaBaseUrl } from "@/lib/jolpica";

// ── Jolpica Ergast API types ───────────────────────────────────────────────

interface JolpicaDriver {
  code: string;
  givenName: string;
  familyName: string;
}
interface JolpicaResult {
  position: string;
  grid?: string;
  Driver: JolpicaDriver;
}
interface JolpicaRace {
  Results?: JolpicaResult[];
  QualifyingResults?: JolpicaResult[];
  SprintResults?: JolpicaResult[];
}
interface JolpicaResponse {
  MRData: { RaceTable: { Races: JolpicaRace[] } };
}

// ── Exported types ─────────────────────────────────────────────────────────

export interface ResultEntry {
  pos: number;
  code: string;
  name: string;
}

/**
 * Describes how much data was available when the sync ran.
 *
 * Standard weekends:
 *   qualifying-only → qualifying done, race pending  (scores: pole)
 *   full            → race done                      (scores: everything)
 *
 * Sprint weekends:
 *   sprint-only        → sprint race done, main qualifying pending
 *                        (scores: sprint_pole + sprint_winner)
 *   sprint+qualifying  → sprint + main qualifying done, race pending
 *                        (scores: sprint_pole + sprint_winner + pole)
 *   full               → race done                   (scores: everything)
 */
export type SyncType =
  | "sprint-only"
  | "qualifying-only"
  | "sprint+qualifying"
  | "full";

// ── Auth guard ────────────────────────────────────────────────────────────

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated.", supabase: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) return { error: "Not authorised.", supabase: null };
  return { error: null, supabase };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function toEntries(raw: JolpicaResult[]): ResultEntry[] {
  return raw
    .map((r) => ({
      pos: parseInt(r.position),
      code: r.Driver.code,
      name: `${r.Driver.givenName} ${r.Driver.familyName}`,
    }))
    .sort((a, b) => a.pos - b.pos);
}

/**
 * Derive the sprint qualifying order from sprint race grid positions.
 * Jolpica has no dedicated sprint-qualifying endpoint; the grid field on
 * each sprint-race entry tells us each driver's sprint-qualifying result.
 */
function sprintQualifyingFromGrid(rawSprint: JolpicaResult[]): ResultEntry[] {
  return rawSprint
    .filter((r) => r.grid && parseInt(r.grid) > 0)
    .map((r) => ({
      pos: parseInt(r.grid!),
      code: r.Driver.code,
      name: `${r.Driver.givenName} ${r.Driver.familyName}`,
    }))
    .sort((a, b) => a.pos - b.pos);
}


type RaceWeekendRow = Database["public"]["Tables"]["race_weekends"]["Row"];
type ScoreRow = Database["public"]["Tables"]["scores"]["Row"];
type ServerClient = Awaited<ReturnType<typeof createClient>>;

export interface ApplyResultsResponse {
  error?: string;
  qualifying?: ResultEntry[];
  race?: ResultEntry[];
  sprintRace?: ResultEntry[];
  sprintQualifying?: ResultEntry[];
  scoredCount?: number;
  syncType?: SyncType;
  /** true when syncType !== 'full' */
  partialSync?: boolean;
  scores?: ScoreRow[];
}

function asEntries(json: Json | null | undefined): ResultEntry[] {
  return Array.isArray(json) ? (json as unknown as ResultEntry[]) : [];
}

// ── Shared: store results & award points ───────────────────────────────────
//
// Used by both the Jolpica sync and manual result entry. Any session passed in
// empty falls back to what's already stored, so a partial update never wipes
// earlier data. Scores every prediction for the categories that have data and
// preserves scores (including manual Surprise / Flop / Wildcard) for the rest.
// Safe to call multiple times.

async function applyResults(
  supabase: ServerClient,
  raceWeekend: RaceWeekendRow,
  incoming: {
    qualifying: ResultEntry[];
    race: ResultEntry[];
    sprintRace: ResultEntry[];
    sprintQualifying: ResultEntry[];
  }
): Promise<ApplyResultsResponse> {
  const adminDb = createAdminClient();
  const raceWeekendId = raceWeekend.id;
  const isSprint = raceWeekend.is_sprint_weekend;

  const { data: stored } = await supabase
    .from("race_results")
    .select("*")
    .eq("race_weekend_id", raceWeekendId)
    .maybeSingle();

  const qualifying = incoming.qualifying.length ? incoming.qualifying : asEntries(stored?.qualifying);
  const race = incoming.race.length ? incoming.race : asEntries(stored?.race);
  const sprintRace = incoming.sprintRace.length ? incoming.sprintRace : asEntries(stored?.sprint_race);
  const sprintQualifying = incoming.sprintQualifying.length
    ? incoming.sprintQualifying
    : asEntries(stored?.sprint_qualifying);

  const hasQualifying = qualifying.length > 0;
  const hasRace = race.length > 0;
  const hasSprintRace = sprintRace.length > 0;
  const hasSprintQualifying = sprintQualifying.length > 0;
  const hasSprint = hasSprintRace || hasSprintQualifying;

  if (!hasQualifying && !hasRace && !hasSprint) {
    return {
      error: isSprint
        ? "No results available yet. Sync after the sprint race finishes, or enter results manually."
        : "No results found yet. Try again after qualifying finishes, or enter results manually.",
    };
  }

  const syncType: SyncType = hasRace
    ? "full"
    : hasQualifying && hasSprint
    ? "sprint+qualifying"
    : hasSprint
    ? "sprint-only"
    : "qualifying-only";
  const partialSync = syncType !== "full";

  // ── Store results ──────────────────────────────────────────────────────
  const { error: storeErr } = await adminDb.from("race_results").upsert(
    {
      race_weekend_id: raceWeekendId,
      last_synced_at: new Date().toISOString(),
      qualifying: hasQualifying ? (qualifying as unknown as Json) : null,
      race: hasRace ? (race as unknown as Json) : null,
      sprint_race: hasSprintRace ? (sprintRace as unknown as Json) : null,
      sprint_qualifying: hasSprintQualifying ? (sprintQualifying as unknown as Json) : null,
    },
    { onConflict: "race_weekend_id" }
  );
  if (storeErr) return { error: `Failed to store results: ${storeErr.message}` };

  // ── Scoring ────────────────────────────────────────────────────────────
  const poleSitter = qualifying.find((q) => q.pos === 1)?.code ?? "";
  const sprintPoleCode = sprintQualifying.find((r) => r.pos === 1)?.code ?? "";
  const sprintWinnerCode = sprintRace.find((r) => r.pos === 1)?.code ?? "";
  const posToCode: Record<number, string> = {};
  const codeToPos: Record<string, number> = {};
  race.forEach((r) => {
    posToCode[r.pos] = r.code;
    codeToPos[r.code] = r.pos;
  });
  const p1 = posToCode[1] ?? "";
  const p2 = posToCode[2] ?? "";
  const p3 = posToCode[3] ?? "";

  const [{ data: predictions }, { data: existingScores }] = await Promise.all([
    supabase.from("predictions").select("*").eq("race_weekend_id", raceWeekendId),
    supabase.from("scores").select("*").eq("race_weekend_id", raceWeekendId),
  ]);
  const existingMap = Object.fromEntries((existingScores ?? []).map((s) => [s.user_id, s]));

  if (predictions && predictions.length > 0) {
    const pWhatPos = raceWeekend.p_what_position;
    const pWhatActual = posToCode[pWhatPos] ?? "";

    // P What? — exact match first, otherwise closest finishing position wins.
    // A driver missing from the classification can never be "closest".
    let pWhatWinners = new Set<string>();
    if (hasRace) {
      const exact = predictions.filter((p) => pWhatActual && p.p_what_driver === pWhatActual);
      if (exact.length > 0) {
        pWhatWinners = new Set(exact.map((p) => p.user_id));
      } else {
        const dist = (p: (typeof predictions)[number]) =>
          codeToPos[p.p_what_driver] !== undefined
            ? Math.abs(codeToPos[p.p_what_driver] - pWhatPos)
            : Infinity;
        const minDist = Math.min(...predictions.map(dist));
        if (Number.isFinite(minDist)) {
          pWhatWinners = new Set(predictions.filter((p) => dist(p) === minDist).map((p) => p.user_id));
        }
      }
    }

    const { error: scoreErr } = await adminDb.from("scores").upsert(
      predictions.map((pred) => {
        const ex = existingMap[pred.user_id];
        return {
          user_id: pred.user_id,
          race_weekend_id: raceWeekendId,
          pole_correct: hasQualifying
            ? !!poleSitter && pred.pole_position === poleSitter
            : (ex?.pole_correct ?? false),
          top3_p1_correct: hasRace ? !!p1 && pred.top3_p1 === p1 : (ex?.top3_p1_correct ?? false),
          top3_p2_correct: hasRace ? !!p2 && pred.top3_p2 === p2 : (ex?.top3_p2_correct ?? false),
          top3_p3_correct: hasRace ? !!p3 && pred.top3_p3 === p3 : (ex?.top3_p3_correct ?? false),
          p_what_correct: hasRace ? pWhatWinners.has(pred.user_id) : (ex?.p_what_correct ?? false),
          sprint_pole_correct: !isSprint
            ? null
            : sprintPoleCode
            ? pred.sprint_pole === sprintPoleCode
            : (ex?.sprint_pole_correct ?? null),
          sprint_winner_correct: !isSprint
            ? null
            : sprintWinnerCode
            ? pred.sprint_winner === sprintWinnerCode
            : (ex?.sprint_winner_correct ?? null),
          // Manual categories: never overwritten by result updates
          surprise_correct: ex?.surprise_correct ?? null,
          flop_correct: ex?.flop_correct ?? null,
          crazy_correct: ex?.crazy_correct ?? null,
          total_points: 0, // recomputed by DB trigger
        };
      }),
      { onConflict: "user_id,race_weekend_id" }
    );
    if (scoreErr) return { error: `Results saved, but scoring failed: ${scoreErr.message}` };
  }

  // results_synced marks the weekend as complete (moves the dashboard on).
  await adminDb
    .from("race_weekends")
    .update({ results_synced: !partialSync })
    .eq("id", raceWeekendId);

  revalidatePath(`/admin/results/${raceWeekendId}`);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/leaderboard");
  revalidatePath("/history");
  revalidatePath("/season");

  const { data: updatedScores } = await supabase
    .from("scores")
    .select("*")
    .eq("race_weekend_id", raceWeekendId);

  return {
    qualifying,
    race,
    sprintRace,
    sprintQualifying,
    scoredCount: predictions?.length ?? 0,
    syncType,
    partialSync,
    scores: updatedScores ?? [],
  };
}

async function loadRaceWeekend(supabase: ServerClient, id: string) {
  const { data } = await supabase.from("race_weekends").select("*").eq("id", id).maybeSingle();
  return data;
}

// ── Sync from Jolpica ──────────────────────────────────────────────────────
//
// Sprint weekend: sync after the sprint, after qualifying, after the race.
// Standard weekend: sync after qualifying, then after the race.

export async function syncRaceResults(raceWeekendId: string): Promise<ApplyResultsResponse> {
  const { error: authError, supabase } = await requireAdmin();
  if (authError || !supabase) return { error: authError ?? "Unknown error." };

  const raceWeekend = await loadRaceWeekend(supabase, raceWeekendId);
  if (!raceWeekend) return { error: "Race weekend not found." };

  const base = await jolpicaBaseUrl(raceWeekend);
  let raceRes: Response, qualRes: Response, sprintRes: Response;
  try {
    [raceRes, qualRes, sprintRes] = await Promise.all([
      fetch(`${base}/results.json`, { cache: "no-store" }),
      fetch(`${base}/qualifying.json`, { cache: "no-store" }),
      fetch(`${base}/sprint.json`, { cache: "no-store" }),
    ]);
  } catch {
    return { error: "Couldn't reach the Jolpica results API. Enter the results manually instead." };
  }

  async function read(res: Response, key: keyof JolpicaRace): Promise<JolpicaResult[]> {
    if (!res.ok) return [];
    try {
      const data: JolpicaResponse = await res.json();
      return (data.MRData.RaceTable.Races[0]?.[key] as JolpicaResult[] | undefined) ?? [];
    } catch {
      return [];
    }
  }

  const [rawRace, rawQual, rawSprint] = await Promise.all([
    read(raceRes, "Results"),
    read(qualRes, "QualifyingResults"),
    read(sprintRes, "SprintResults"),
  ]);

  // Jolpica has no sprint-qualifying endpoint; the sprint race `grid` field
  // gives each driver's sprint-qualifying position.
  return applyResults(supabase, raceWeekend, {
    qualifying: toEntries(rawQual),
    race: toEntries(rawRace),
    sprintRace: toEntries(rawSprint),
    sprintQualifying: sprintQualifyingFromGrid(rawSprint),
  });
}

// ── Manual result entry ────────────────────────────────────────────────────
//
// Fallback for when Jolpica is late, down, or has the wrong race. Each list is
// driver codes in finishing order (P1 first). Empty lists keep whatever is
// already stored. Scores exactly like a sync.

export async function saveManualResults(
  raceWeekendId: string,
  input: {
    qualifying: string[];
    race: string[];
    sprintQualifying: string[];
    sprintRace: string[];
  }
): Promise<ApplyResultsResponse> {
  const { error: authError, supabase } = await requireAdmin();
  if (authError || !supabase) return { error: authError ?? "Unknown error." };

  const raceWeekend = await loadRaceWeekend(supabase, raceWeekendId);
  if (!raceWeekend) return { error: "Race weekend not found." };

  const { data: drivers } = await supabase.from("drivers").select("code, name");
  const nameByCode = new Map((drivers ?? []).map((d) => [d.code.toUpperCase(), d.name]));

  const unknown = new Set<string>();
  function build(label: string, codes: string[]): ResultEntry[] | string {
    const clean = codes.map((c) => c.trim().toUpperCase()).filter(Boolean);
    const seen = new Set<string>();
    for (const c of clean) {
      if (seen.has(c)) return `${label}: ${c} is listed more than once.`;
      seen.add(c);
      if (!nameByCode.has(c)) unknown.add(c);
    }
    return clean.map((code, i) => ({ pos: i + 1, code, name: nameByCode.get(code) ?? code }));
  }

  const lists = {
    qualifying: build("Qualifying", input.qualifying),
    race: build("Race", input.race),
    sprintQualifying: build("Sprint qualifying", raceWeekend.is_sprint_weekend ? input.sprintQualifying : []),
    sprintRace: build("Sprint race", raceWeekend.is_sprint_weekend ? input.sprintRace : []),
  };
  for (const v of Object.values(lists)) if (typeof v === "string") return { error: v };
  if (unknown.size > 0) {
    return { error: `Unknown driver code${unknown.size > 1 ? "s" : ""}: ${[...unknown].join(", ")}.` };
  }

  return applyResults(supabase, raceWeekend, lists as {
    qualifying: ResultEntry[];
    race: ResultEntry[];
    sprintRace: ResultEntry[];
    sprintQualifying: ResultEntry[];
  });
}
