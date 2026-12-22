-- The FlowPulse research standard: each generated stock or crypto report keeps its type, its 0 to 100 intelligence
-- score and its thesis, so drafts below 75 can't be published and the next report on the subject can update the thesis.
ALTER TABLE public.generated_research_reports
  ADD COLUMN IF NOT EXISTS report_type text,
  ADD COLUMN IF NOT EXISTS quality_score integer CHECK (quality_score IS NULL OR quality_score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS intelligence jsonb;

-- Publishing below the bar is refused by the database too, not only by the admin screen. Older reports (no score) are untouched.
CREATE OR REPLACE FUNCTION public.research_report_quality_bar()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'promoted' AND COALESCE(OLD.status, '') <> 'promoted' AND NEW.quality_score IS NOT NULL AND NEW.quality_score < 75 THEN
    RAISE EXCEPTION 'This report scored % out of 100. Reports need 75 or more to be published.', NEW.quality_score;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_research_report_quality_bar ON public.generated_research_reports;
CREATE TRIGGER trg_research_report_quality_bar BEFORE UPDATE OF status ON public.generated_research_reports
  FOR EACH ROW EXECUTE FUNCTION public.research_report_quality_bar();

CREATE INDEX IF NOT EXISTS generated_research_reports_ticker_idx ON public.generated_research_reports (asset_type, ticker, created_at DESC);
