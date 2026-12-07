-- ============================================================
-- Spoiler protection: which race results each user has revealed.
-- A row means "this user said they've watched this race, show results".
-- Idempotent — safe to run more than once.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.race_reveals (
  user_id          UUID        NOT NULL REFERENCES public.profiles(id)      ON DELETE CASCADE,
  race_weekend_id  UUID        NOT NULL REFERENCES public.race_weekends(id) ON DELETE CASCADE,
  revealed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, race_weekend_id)
);

ALTER TABLE public.race_reveals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own race reveals" ON public.race_reveals;
CREATE POLICY "Users can read own race reveals"
  ON public.race_reveals FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own race reveals" ON public.race_reveals;
CREATE POLICY "Users can insert own race reveals"
  ON public.race_reveals FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own race reveals" ON public.race_reveals;
CREATE POLICY "Users can delete own race reveals"
  ON public.race_reveals FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
