-- ============================================================
-- race_results access rules (restores what schema.sql defines).
-- Production had RLS enabled on race_results with no policies, so signed-in
-- users couldn't read stored results (syncs write with the service role and
-- were unaffected). Idempotent — safe to run more than once.
-- ============================================================

DROP POLICY IF EXISTS "Race results readable by authenticated users" ON public.race_results;
CREATE POLICY "Race results readable by authenticated users"
  ON public.race_results FOR SELECT
  TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "Only admins can insert race_results" ON public.race_results;
CREATE POLICY "Only admins can insert race_results"
  ON public.race_results FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND is_admin = TRUE)
  );

DROP POLICY IF EXISTS "Only admins can update race_results" ON public.race_results;
CREATE POLICY "Only admins can update race_results"
  ON public.race_results FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND is_admin = TRUE)
  );
