-- Supabase Setup Script
-- Paste this script into your Supabase project SQL Editor to initialize the database tables and schema.

-- 1. Create the analyses table
CREATE TABLE IF NOT EXISTS public.analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    filename TEXT NOT NULL,
    ats_score NUMERIC DEFAULT 0,
    keyword_match NUMERIC DEFAULT 0,
    missing_keywords JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    analysis_result JSONB DEFAULT '{}'::jsonb
);

-- 2. Enable Row Level Security (RLS) on the table
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;

-- 3. Create RLS Policies
-- Allow users to insert their own analyses
CREATE POLICY "Users can insert their own analyses" 
ON public.analyses 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Allow users to view only their own analyses
CREATE POLICY "Users can view their own analyses" 
ON public.analyses 
FOR SELECT 
USING (auth.uid() = user_id);

-- Allow users to delete only their own analyses
CREATE POLICY "Users can delete their own analyses" 
ON public.analyses 
FOR DELETE 
USING (auth.uid() = user_id);
