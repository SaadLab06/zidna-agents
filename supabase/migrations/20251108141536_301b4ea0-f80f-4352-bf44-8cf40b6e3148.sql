-- Add products column to agents table to store multiple products an agent can treat
ALTER TABLE public.agents 
ADD COLUMN products text[];

-- Add index for better query performance on products array
CREATE INDEX idx_agents_products ON public.agents USING GIN(products);