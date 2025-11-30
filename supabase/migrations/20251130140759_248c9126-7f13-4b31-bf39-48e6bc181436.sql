-- Drop the trigger with correct name
DROP TRIGGER IF EXISTS assigned_increment_trigger ON public.agents;

-- Now drop the function
DROP FUNCTION IF EXISTS public.increment_assigned();