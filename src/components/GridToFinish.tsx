/**
 * Starting grid → finish chart for a race or sprint, plus small driver
 * lookup helpers. No server-only imports, so it renders in server and
 * client components alike (race recap page, admin Judge Picks).
 */

import type { ResultEntry } from "@/lib/jolpica";
import { resolveDriver, resolveTeam, type DriverMap, type TeamMap } from "@/lib/grid-types";

const GREY = "#6b7280";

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

export function Stripe({ colour, tall = false }: { colour: string; tall?: boolean }) {
  return <span className={`w-1 ${tall ? "h-8" : "h-4"} rounded-full shrink-0`} style={{ backgroundColor: colour }} />;
}

// ── Grid → Finish ────────────────────────────────────────────────────────────

const CLASSIFIED = /^(Finished|Lapped|\+\d+ Laps?)$/i;

export function outcome(e: ResultEntry): { short: string; dnf: boolean } {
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
