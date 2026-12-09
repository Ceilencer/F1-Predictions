import Link from "next/link";

/** Season switcher (links to `?season=`). Hidden until there are two seasons. */
export default function SeasonTabs({
  seasons,
  current,
  basePath,
}: {
  seasons: number[];
  current: number;
  basePath: string;
}) {
  if (seasons.length < 2) return null;
  return (
    <div className="flex gap-1 flex-wrap" role="tablist" aria-label="Season">
      {seasons.map((s) => (
        <Link
          key={s}
          href={`${basePath}?season=${s}`}
          role="tab"
          aria-selected={s === current}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
            s === current ? "bg-accent text-white" : "bg-white/5 text-muted hover:text-white"
          }`}
        >
          {s}
        </Link>
      ))}
    </div>
  );
}
