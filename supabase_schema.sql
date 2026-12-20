-- ==============================================================================
-- WEALTHCHECK 360 - SUPABASE DATABASE SCHEMA
-- Comprehensive Multi-Class Financial Diagnostics & Health Reporting Platform
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE (User profiles & wealth classification)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT 'Client',
    email TEXT,
    phone TEXT,
    wealth_tier TEXT NOT NULL DEFAULT 'middle_class' CHECK (wealth_tier IN ('middle_class', 'upper_middle', 'emerging_affluent', 'hnw', 'uhnw')),
    subscription_tier TEXT NOT NULL DEFAULT 'pro' CHECK (subscription_tier IN ('free', 'pro', 'private_client')),
    subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'trialing', 'past_due', 'canceled')),
    subscription_renews_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '1 year'),
    currency TEXT NOT NULL DEFAULT 'INR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FINANCIAL ASSESSMENTS TABLE (Raw diagnostic inputs)
CREATE TABLE IF NOT EXISTS public.financial_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'aa_sync')),
    client_name TEXT NOT NULL DEFAULT 'Client',
    client_age INT NOT NULL DEFAULT 35,
    household_type TEXT NOT NULL DEFAULT 'dual_income' CHECK (household_type IN ('single_income', 'dual_income')),
    dependents_count INT NOT NULL DEFAULT 2,
    
    -- Cashflow & Income
    monthly_income NUMERIC NOT NULL DEFAULT 100000,
    monthly_expenses NUMERIC NOT NULL DEFAULT 40000,
    monthly_emi NUMERIC NOT NULL DEFAULT 15000,
    
    -- Balance Sheet & Reserves
    total_savings NUMERIC NOT NULL DEFAULT 500000,
    liquid_emergency_fund NUMERIC NOT NULL DEFAULT 300000,
    total_equity_investments NUMERIC NOT NULL DEFAULT 1200000,
    total_debt_investments NUMERIC NOT NULL DEFAULT 200000,
    gold_realestate_investments NUMERIC NOT NULL DEFAULT 100000,
    
    -- Risk & Protection
    pure_term_insurance NUMERIC NOT NULL DEFAULT 0,
    employer_term_insurance NUMERIC NOT NULL DEFAULT 5000000,
    health_insurance_base NUMERIC NOT NULL DEFAULT 1000000,
    health_super_topup NUMERIC NOT NULL DEFAULT 0,
    
    -- Investment Hygiene
    mf_count INT NOT NULL DEFAULT 6,
    has_portfolio_overlap BOOLEAN NOT NULL DEFAULT true,
    
    -- Tax Planning
    tax_regime TEXT NOT NULL DEFAULT 'old' CHECK (tax_regime IN ('old', 'new')),
    unrealized_ltcg NUMERIC NOT NULL DEFAULT 240000,
    has_nps_contribution BOOLEAN NOT NULL DEFAULT false,
    
    -- Legacy & Estate Planning
    nominee_updated_status TEXT NOT NULL DEFAULT 'partial' CHECK (nominee_updated_status IN ('complete', 'partial', 'none', 'outdated')),
    has_will BOOLEAN NOT NULL DEFAULT false,
    is_will_registered BOOLEAN NOT NULL DEFAULT false,
    
    raw_payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. WEALTH DIAGNOSTIC REPORTS TABLE (Computed 360 Score & Diagnostics)
CREATE TABLE IF NOT EXISTS public.wealth_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id UUID REFERENCES public.financial_assessments(id) ON DELETE CASCADE,
    profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    
    overall_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    grade TEXT NOT NULL DEFAULT 'B',
    health_status TEXT NOT NULL DEFAULT 'Solid with Strategic Gaps',
    
    -- 6 Pillar Scores (0 - 100)
    liquidity_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    debt_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    risk_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    hygiene_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    tax_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    legacy_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    
    -- Core Diagnostic Metrics
    emergency_runway_months NUMERIC(4,1) NOT NULL DEFAULT 0.0,
    runway_zone TEXT NOT NULL DEFAULT 'Amber',
    dti_ratio NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    is_debt_trap BOOLEAN NOT NULL DEFAULT false,
    human_life_value_gap NUMERIC NOT NULL DEFAULT 0,
    annual_tax_savings_opportunity NUMERIC NOT NULL DEFAULT 0,
    lifestyle_creep_identified BOOLEAN NOT NULL DEFAULT false,
    probate_lock_risk_months TEXT NOT NULL DEFAULT '18-24 months',
    
    -- Comprehensive Diagnostic JSON
    pillar_breakdowns JSONB NOT NULL DEFAULT '{}'::jsonb,
    peer_benchmarks JSONB NOT NULL DEFAULT '{}'::jsonb,
    prioritized_roadmap JSONB NOT NULL DEFAULT '[]'::jsonb,
    full_report_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ACTION ITEMS TABLE (Prioritized Execution Checklist)
CREATE TABLE IF NOT EXISTS public.action_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_id UUID REFERENCES public.wealth_reports(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    pillar TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW')),
    timeline TEXT NOT NULL DEFAULT 'Within 30 days',
    effort_hours TEXT NOT NULL DEFAULT '1-2 hours',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    financial_impact TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. SCENARIO SIMULATIONS TABLE (What-If Sandbox History)
CREATE TABLE IF NOT EXISTS public.scenario_simulations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_id UUID REFERENCES public.wealth_reports(id) ON DELETE CASCADE,
    savings_booster_amount NUMERIC NOT NULL DEFAULT 0,
    emi_prepayment_amount NUMERIC NOT NULL DEFAULT 0,
    added_term_cover NUMERIC NOT NULL DEFAULT 0,
    implemented_tax_harvesting BOOLEAN NOT NULL DEFAULT false,
    completed_will BOOLEAN NOT NULL DEFAULT false,
    simulated_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    simulated_12m_networth NUMERIC NOT NULL DEFAULT 0,
    simulated_5y_networth NUMERIC NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS (ROW LEVEL SECURITY) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wealth_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_simulations ENABLE ROW LEVEL SECURITY;

-- Allow public read/write for guest sessions, and authenticated users for their own rows
CREATE POLICY "Public anonymous read access" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Public anonymous insert access" ON public.profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "Public anonymous update access" ON public.profiles FOR UPDATE USING (true);

CREATE POLICY "Public assessments read" ON public.financial_assessments FOR SELECT USING (true);
CREATE POLICY "Public assessments insert" ON public.financial_assessments FOR INSERT WITH CHECK (true);

CREATE POLICY "Public reports read" ON public.wealth_reports FOR SELECT USING (true);
CREATE POLICY "Public reports insert" ON public.wealth_reports FOR INSERT WITH CHECK (true);

CREATE POLICY "Public action items read" ON public.action_items FOR SELECT USING (true);
CREATE POLICY "Public action items update" ON public.action_items FOR UPDATE USING (true);
CREATE POLICY "Public action items insert" ON public.action_items FOR INSERT WITH CHECK (true);

CREATE POLICY "Public scenarios read" ON public.scenario_simulations FOR SELECT USING (true);
CREATE POLICY "Public scenarios insert" ON public.scenario_simulations FOR INSERT WITH CHECK (true);
