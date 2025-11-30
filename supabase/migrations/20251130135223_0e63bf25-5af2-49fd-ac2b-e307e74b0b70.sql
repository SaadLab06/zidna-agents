-- Remove assigned and current columns from agents table
ALTER TABLE public.agents 
DROP COLUMN IF EXISTS assigned,
DROP COLUMN IF EXISTS current;

-- Add skus array column to agents table
ALTER TABLE public.agents 
ADD COLUMN skus text[];