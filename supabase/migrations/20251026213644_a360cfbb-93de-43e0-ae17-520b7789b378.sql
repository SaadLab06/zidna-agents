-- Fix security warnings: Add RLS policies for agents and sources_sheets tables

-- Enable RLS on agents if not already enabled
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

-- Enable RLS on sources_sheets if not already enabled
ALTER TABLE public.sources_sheets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for agents table
CREATE POLICY "Allow authenticated users to read agents"
  ON public.agents
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert agents"
  ON public.agents
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update agents"
  ON public.agents
  FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to delete agents"
  ON public.agents
  FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for sources_sheets table
CREATE POLICY "Allow authenticated users to read sources_sheets"
  ON public.sources_sheets
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert sources_sheets"
  ON public.sources_sheets
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update sources_sheets"
  ON public.sources_sheets
  FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to delete sources_sheets"
  ON public.sources_sheets
  FOR DELETE
  TO authenticated
  USING (true);

-- Fix function search_path warnings
CREATE OR REPLACE FUNCTION public.increment_assigned()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Add new.assigned to old.assigned instead of replacing
  IF new.assigned IS DISTINCT FROM old.assigned THEN
    new.assigned := COALESCE(old.assigned, 0) + COALESCE(new.assigned, 0);
  END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;