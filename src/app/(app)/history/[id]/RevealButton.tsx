"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setRaceRevealed } from "../actions";

/** Toggles spoiler protection for one race, then re-renders the page. */
export default function RevealButton({
  raceWeekendId,
  reveal,
  children,
  className,
}: {
  raceWeekendId: string;
  /** true = "show results", false = "hide them again" */
  reveal: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await setRaceRevealed(raceWeekendId, reveal);
            if (res.error) setError(res.error);
            else router.refresh();
          })
        }
        className={`${className ?? ""} disabled:opacity-60`}
      >
        {pending ? (reveal ? "Loading results…" : "Hiding…") : children}
      </button>
      {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
    </>
  );
}
