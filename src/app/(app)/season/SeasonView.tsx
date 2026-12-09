import Link from "next/link";
import Image from "next/image";
import type { SeasonSummary, Standing } from "@/lib/season";
import SeasonTabs from "@/components/SeasonTabs";

export interface HallOfFameEntry {
  season: number;
  champions: string[];
  points: number;
  runnerUp: string | null;
}

// ── bits ─────────────────────────────────────────────────────────────────────

function Avatar({ s, size }: { s: Pick<Standing, "name" | "avatarUrl">; size: number }) {
  const initials = s.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return s.avatarUrl ? (
    <div className="relative rounded-full overflow-hidden shrink-0" style={{ width: size, height: size }}>
      <Image src={s.avatarUrl} alt={s.name} fill className="object-cover" sizes={`${size}px`} />
    </div>
  ) : (
    <div
      className="rounded-full flex items-center justify-center shrink-0 bg-accent/20 border border-accent/30"
      style={{ width: size, height: size }}
    >
      <span className="font-bold text-accent" style={{ fontSize: size * 0.36 }}>
        {initials}
      </span>
    </div>
  );
}

const PODIUM_STYLE: Record<number, { ring: string; text: string; block: string; height: string; label: string }> = {
  1: { ring: "ring-yellow-400", text: "text-yellow-400", block: "from-yellow-400/30 to-yellow-400/5 border-yellow-400/40", height: "h-36", label: "1st" },
  2: { ring: "ring-slate-300", text: "text-slate-300", block: "from-slate-300/25 to-slate-300/5 border-slate-300/30", height: "h-24", label: "2nd" },
  3: { ring: "ring-amber-600", text: "text-amber-600", block: "from-amber-600/25 to-amber-600/5 border-amber-600/30", height: "h-16", label: "3rd" },
};

function PodiumStep({ s, place }: { s: Standing | undefined; place: 1 | 2 | 3 }) {
  const st = PODIUM_STYLE[place];
  return (
    <div className="flex-1 flex flex-col items-center justify-end min-w-0">
      {s ? (
        <>
          <div className={`rounded-full ring-2 ${st.ring} ring-offset-2 ring-offset-surface mb-2`}>
            <Avatar s={s} size={place === 1 ? 64 : 48} />
          </div>
          <p className="text-sm font-semibold text-white truncate max-w-full px-1 text-center">{s.name}</p>
          <p className={`text-xs font-bold tabular-nums mb-2 ${st.text}`}>{s.points} pts</p>
        </>
      ) : (
        <p className="text-xs text-muted mb-2">—</p>
      )}
      <div
        className={`w-full ${st.height} rounded-t-lg border border-b-0 bg-gradient-to-b ${st.block} flex items-start justify-center pt-2`}
      >
        <span className={`text-lg font-extrabold ${st.text}`}>{st.label}</span>
      </div>
    </div>
  );
}

// ── view ─────────────────────────────────────────────────────────────────────

export default function SeasonView({
  summary,
  over,
  userId,
  seasons,
  hallOfFame,
}: {
  summary: SeasonSummary;
  over: boolean;
  userId: string;
  seasons: number[];
  hallOfFame: HallOfFameEntry[];
}) {
  const { season, standings, champions, awards } = summary;
  const champ = champions[0];
  const runnerUp = standings.find((s) => s.rank > 1);
  const margin = champ && runnerUp ? champ.points - runnerUp.points : null;
  const me = standings.find((s) => s.id === userId);
  const pending = summary.totalRaces - summary.racesScored;

  // Podium: one per step, by rank order (ties still fill steps in order).
  const [first, second, third] = standings;

  return (
    <div className="space-y-6">
      <SeasonTabs seasons={seasons} current={season} basePath="/season" />

      {/* ── Hero ── */}
      <div className="relative overflow-hidden rounded-2xl border border-yellow-400/20 bg-gradient-to-br from-accent/30 via-surface to-yellow-500/10 p-6 sm:p-8">
        <div className="absolute inset-0 opacity-[0.07] pointer-events-none bg-[repeating-conic-gradient(#fff_0_25%,transparent_0_50%)] bg-[length:28px_28px]" />
        <div className="relative">
          <p className="text-xs font-semibold text-yellow-400 uppercase tracking-[0.2em] mb-2">
            {over ? `${season} Season · Final Results` : `${season} Season · Standings so far`}
          </p>
          {champions.length > 0 ? (
            <>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
                {over ? "Champion" : "Leader"}
                {champions.length > 1 ? "s" : ""}: {champions.map((c) => c.name).join(" & ")}
              </h1>
              <p className="text-sm text-white/70 mt-2">
                {champ.points} points across {summary.racesScored} race weekend
                {summary.racesScored === 1 ? "" : "s"}
                {margin !== null && champions.length === 1 && (
                  <>
                    {" · "}won by {margin} point{margin === 1 ? "" : "s"}
                    {margin === 0 ? " (on weekend wins)" : ""}
                  </>
                )}
                {champ.weekendWins > 0 && (
                  <>
                    {" · "}
                    {champ.weekendWins} weekend win{champ.weekendWins === 1 ? "" : "s"}
                  </>
                )}
              </p>
            </>
          ) : (
            <h1 className="text-3xl font-extrabold text-white">No scores yet</h1>
          )}
          {!over && (
            <p className="text-xs text-white/60 mt-3">
              The season isn&apos;t over yet — this page becomes the final recap after the last race.
            </p>
          )}
          {over && pending > 0 && (
            <p className="text-xs text-yellow-300/80 mt-3">
              {pending} race weekend{pending === 1 ? " is" : "s are"} still waiting on scores — standings may change.
            </p>
          )}
        </div>
      </div>

      {/* ── Podium ── */}
      {standings.length > 0 && (
        <div className="bg-surface rounded-2xl border border-white/5 p-5 pt-8">
          <div className="flex items-end gap-2 sm:gap-4 max-w-md mx-auto">
            <PodiumStep s={second} place={2} />
            <PodiumStep s={first} place={1} />
            <PodiumStep s={third} place={3} />
          </div>
        </div>
      )}

      {/* ── Your season ── */}
      {me && (
        <div className="bg-accent/10 border border-accent/20 rounded-2xl p-5">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">Your season</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Finished", value: `P${me.rank}`, sub: `of ${standings.length}` },
              { label: "Points", value: me.points, sub: `${me.average.toFixed(1)} per race` },
              { label: "Weekend wins", value: me.weekendWins, sub: `${me.racesPlayed} races played` },
              {
                label: "Best weekend",
                value: me.bestWeekend ? `${me.bestWeekend.points} pts` : "—",
                sub: me.bestWeekend?.raceName ?? "",
              },
            ].map((t) => (
              <div key={t.label} className="bg-background/50 rounded-xl p-3">
                <p className="text-xs text-muted">{t.label}</p>
                <p className="text-xl font-bold text-white tabular-nums mt-0.5">{t.value}</p>
                <p className="text-xs text-muted truncate">{t.sub}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Awards ── */}
      {awards.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">Season awards</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {awards.map((a) => (
              <div key={a.key} className="bg-surface rounded-2xl border border-white/5 p-4">
                <p className="text-sm font-bold text-yellow-400">{a.title}</p>
                <p className="text-xs text-muted mt-0.5">{a.blurb}</p>
                <p className="text-base font-semibold text-white mt-3">{a.winners.join(", ")}</p>
                <p className="text-xs text-white/60 mt-0.5">{a.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Final standings ── */}
      {standings.length > 0 && (
        <div className="bg-surface rounded-2xl border border-white/5 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
            <p className="text-xs font-semibold text-muted uppercase tracking-widest">
              {over ? "Final standings" : "Standings"}
            </p>
            <Link href={`/leaderboard?season=${season}`} className="text-xs text-accent hover:underline">
              Race-by-race →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-xs text-muted uppercase tracking-widest border-b border-white/5">
                  <th className="text-left px-5 py-3 font-semibold">#</th>
                  <th className="text-left py-3 font-semibold">Player</th>
                  <th className="text-right py-3 px-2 font-semibold" title="Weekends as top scorer">Wins</th>
                  <th className="text-right py-3 px-2 font-semibold">Pole</th>
                  <th className="text-right py-3 px-2 font-semibold">Podium</th>
                  <th className="text-right py-3 px-2 font-semibold">P?</th>
                  <th className="text-right py-3 px-2 font-semibold" title="Surprise / Flop / Wildcard">Calls</th>
                  <th className="text-right px-5 py-3 font-semibold">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {standings.map((s) => (
                  <tr key={s.id} className={s.id === userId ? "bg-accent/5" : ""}>
                    <td
                      className={`px-5 py-3 font-bold ${
                        s.rank === 1
                          ? "text-yellow-400"
                          : s.rank === 2
                          ? "text-slate-300"
                          : s.rank === 3
                          ? "text-amber-600"
                          : "text-muted"
                      }`}
                    >
                      {s.rank}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar s={s} size={28} />
                        <span className="text-white font-medium truncate">{s.name}</span>
                        {s.id === userId && <span className="text-xs text-accent">you</span>}
                      </div>
                    </td>
                    <td className="text-right py-3 px-2 tabular-nums text-white/80">{s.weekendWins}</td>
                    <td className="text-right py-3 px-2 tabular-nums text-white/80">{s.pole}</td>
                    <td className="text-right py-3 px-2 tabular-nums text-white/80">{s.podium}</td>
                    <td className="text-right py-3 px-2 tabular-nums text-white/80">{s.pWhat}</td>
                    <td className="text-right py-3 px-2 tabular-nums text-white/80">
                      {s.surprise + s.flop + s.wildcard}
                    </td>
                    <td className="text-right px-5 py-3 tabular-nums font-bold text-accent">{s.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Hall of Fame ── */}
      {hallOfFame.length > 0 && (
        <div className="bg-surface rounded-2xl border border-yellow-400/20 p-5">
          <p className="text-xs font-semibold text-yellow-400 uppercase tracking-widest mb-3">🏆 Hall of Fame</p>
          <div className="divide-y divide-white/5">
            {hallOfFame.map((h) => (
              <Link
                key={h.season}
                href={`/season?season=${h.season}`}
                className="flex items-center gap-4 py-3 group"
              >
                <span className="text-lg font-extrabold text-white/40 tabular-nums w-14">{h.season}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-bold text-white truncate group-hover:text-accent transition-colors">
                    {h.champions.join(" & ")}
                  </p>
                  {h.runnerUp && <p className="text-xs text-muted truncate">Runner-up: {h.runnerUp}</p>}
                </div>
                <span className="text-sm font-bold text-accent tabular-nums">{h.points} pts</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
