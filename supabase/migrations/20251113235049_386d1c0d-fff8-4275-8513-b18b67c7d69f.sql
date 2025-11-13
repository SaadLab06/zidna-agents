-- Add sheet_name column to sources_sheets table
ALTER TABLE public.sources_sheets 
ADD COLUMN sheet_name text;