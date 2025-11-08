-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Only admins can view roles
CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
);

-- Only admins can manage roles
CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
);

-- Create security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Update agents table RLS policies
DROP POLICY IF EXISTS "Allow authenticated users to delete agents" ON public.agents;
DROP POLICY IF EXISTS "Allow authenticated users to insert agents" ON public.agents;
DROP POLICY IF EXISTS "Allow authenticated users to read agents" ON public.agents;
DROP POLICY IF EXISTS "Allow authenticated users to update agents" ON public.agents;

CREATE POLICY "Only admins can manage agents"
ON public.agents
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Update sources_sheets table RLS policies
DROP POLICY IF EXISTS "Allow authenticated users to delete sources_sheets" ON public.sources_sheets;
DROP POLICY IF EXISTS "Allow authenticated users to insert sources_sheets" ON public.sources_sheets;
DROP POLICY IF EXISTS "Allow authenticated users to read sources_sheets" ON public.sources_sheets;
DROP POLICY IF EXISTS "Allow authenticated users to update sources_sheets" ON public.sources_sheets;

CREATE POLICY "Only admins can manage source sheets"
ON public.sources_sheets
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Update settings table RLS policies
DROP POLICY IF EXISTS "Allow authenticated users to insert settings" ON public.settings;
DROP POLICY IF EXISTS "Allow authenticated users to read settings" ON public.settings;
DROP POLICY IF EXISTS "Allow authenticated users to update settings" ON public.settings;

CREATE POLICY "Only admins can manage settings"
ON public.settings
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));