// ==============================================================================
// WEALTHCHECK 360 - PRODUCTION SUPABASE CLIENT & AUTH MODULE
// Direct PostgREST Client with Real Supabase GoTrue Auth & Cloud Synchronization
// ==============================================================================

const SupabaseSync = {
  config: {
    url: '',
    anonKey: '',
    isConfigured: false
  },

  currentUser: null,

  init() {
    // Read from window.WEALTHCHECK_CONFIG or LocalStorage
    const envUrl = window.WEALTHCHECK_CONFIG?.SUPABASE_URL || '';
    const envKey = window.WEALTHCHECK_CONFIG?.SUPABASE_ANON_KEY || '';

    this.config.url = (localStorage.getItem('wc_supabase_url') || envUrl).trim().replace(/\/$/, '');
    this.config.anonKey = (localStorage.getItem('wc_supabase_key') || envKey).trim();
    this.config.isConfigured = Boolean(this.config.url && this.config.anonKey);

    console.log('[Supabase] Initialized. Connected to Cloud:', this.config.isConfigured);

    // Restore active session if user has logged in
    const savedUser = localStorage.getItem('wc_current_user');
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch {
        this.currentUser = null;
      }
    }

    this.updateStatusUI();
    this.updateUserUI();

    // If configured and user is logged in, try loading their latest cloud assessment
    if (this.config.isConfigured && this.currentUser?.isLoggedIn) {
      this.loadCloudAssessment();
    }
  },

  // Save new Supabase credentials and verify connection
  async saveCredentials(url, key) {
    const cleanUrl = (url || '').trim().replace(/\/$/, '');
    const cleanKey = (key || '').trim();

    if (!cleanUrl || !cleanKey) {
      this.config.url = '';
      this.config.anonKey = '';
      this.config.isConfigured = false;
      localStorage.removeItem('wc_supabase_url');
      localStorage.removeItem('wc_supabase_key');
      this.updateStatusUI();
      return { success: true, message: 'Switched to Local Offline Mode' };
    }

    // Verify connection against Supabase REST endpoint
    try {
      const res = await fetch(`${cleanUrl}/rest/v1/`, {
        method: 'GET',
        headers: {
          'apikey': cleanKey,
          'Authorization': `Bearer ${cleanKey}`
        }
      });

      if (!res.ok && res.status !== 404) {
        throw new Error(`Connection failed with HTTP ${res.status}`);
      }

      this.config.url = cleanUrl;
      this.config.anonKey = cleanKey;
      this.config.isConfigured = true;
      localStorage.setItem('wc_supabase_url', cleanUrl);
      localStorage.setItem('wc_supabase_key', cleanKey);
      this.updateStatusUI();

      return { success: true, message: 'Successfully connected to Supabase Cloud!' };
    } catch (err) {
      console.warn('Supabase verification error:', err);
      return { success: false, message: `Could not reach Supabase: ${err.message}` };
    }
  },

  updateStatusUI() {
    const badge = document.getElementById('supabase-status-pill');
    if (!badge) return;

    if (this.config.isConfigured) {
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Cloud Sync: Active`;
      badge.className = "px-3 py-1 text-xs rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-2 cursor-pointer hover:bg-emerald-500/20 transition";
      badge.title = `Connected to ${this.config.url}`;
    } else {
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span> Connect Supabase`;
      badge.className = "px-3 py-1 text-xs rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-2 cursor-pointer hover:bg-amber-500/20 transition";
      badge.title = "Click to configure your Supabase Project URL & API Key";
    }
  },

  getCurrentUser() {
    return this.currentUser;
  },

  hasFeatureAccess(featureKey) {
    const tier = this.currentUser?.tier || 'free';
    if (tier === 'private_client') return true;
    if (tier === 'pro') {
      return featureKey !== 'account_aggregator' && featureKey !== 'estate_legal_concierge';
    }
    return featureKey === 'basic_scan' || featureKey === 'basic_gauge';
  },

  setSubscription(tier) {
    if (!this.currentUser) {
      this.currentUser = {
        id: 'usr_' + Date.now(),
        email: '',
        fullName: 'Client',
        tier: tier,
        status: 'active',
        isLoggedIn: true
      };
    } else {
      this.currentUser.tier = tier;
      this.currentUser.status = 'active';
      this.currentUser.isLoggedIn = true;
    }
    localStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
    this.updateUserUI();
    return this.currentUser;
  },

  // Real Supabase Auth: Sign Up
  async signUp(email, password, fullName = 'Client') {
    if (this.config.isConfigured) {
      const res = await fetch(`${this.config.url}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'apikey': this.config.anonKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim(),
          password: password,
          data: { full_name: fullName.trim() }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || data.error_description || data.message || 'Signup failed');
      }

      this.currentUser = {
        id: data.user?.id || 'usr_' + Date.now(),
        email: data.user?.email || email,
        fullName: fullName || data.user?.user_metadata?.full_name || 'Client',
        tier: 'free',
        token: data.access_token || '',
        status: 'active',
        isLoggedIn: true
      };

      localStorage.setItem('wc_session', JSON.stringify(data));
      localStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    } else {
      // Local authenticated mode
      this.currentUser = {
        id: 'usr_' + Date.now(),
        email: email.trim(),
        fullName: fullName.trim(),
        tier: 'free',
        status: 'active',
        isLoggedIn: true
      };
      localStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    }
  },

  // Real Supabase Auth: Sign In with Password
  async signIn(email, password) {
    if (this.config.isConfigured) {
      const res = await fetch(`${this.config.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'apikey': this.config.anonKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim(),
          password: password
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error_description || data.msg || data.message || 'Invalid email or password');
      }

      this.currentUser = {
        id: data.user?.id,
        email: data.user?.email,
        fullName: data.user?.user_metadata?.full_name || email.split('@')[0],
        tier: data.user?.user_metadata?.tier || 'free',
        token: data.access_token,
        status: 'active',
        isLoggedIn: true
      };

      localStorage.setItem('wc_session', JSON.stringify(data));
      localStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();

      await this.loadCloudAssessment();
      return this.currentUser;
    } else {
      // Local authenticated mode
      this.currentUser = {
        id: 'usr_' + Date.now(),
        email: email.trim(),
        fullName: email.split('@')[0],
        tier: 'free',
        status: 'active',
        isLoggedIn: true
      };
      localStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    }
  },

  // Sign Out
  async signOut() {
    if (this.config.isConfigured && this.currentUser?.token) {
      try {
        await fetch(`${this.config.url}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            'apikey': this.config.anonKey,
            'Authorization': `Bearer ${this.currentUser.token}`
          }
        });
      } catch (e) {
        console.warn('[Supabase] Logout notice:', e);
      }
    }

    this.currentUser = null;
    localStorage.removeItem('wc_session');
    localStorage.removeItem('wc_current_user');
    this.updateUserUI();
  },

  updateUserUI() {
    const u = this.currentUser;
    const authContainer = document.getElementById('header-auth-container');
    if (!authContainer) return;

    if (u && u.isLoggedIn) {
      let tierBadge = '';
      if (u.tier === 'private_client') {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">👑 PRIVATE CLIENT</span>';
      } else if (u.tier === 'pro') {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-primary/20 text-gold-light border border-gold-primary/40">⭐ PRO ACTIVE</span>';
      } else {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-300 border border-slate-500/40">FREE TIER</span>';
      }

      authContainer.innerHTML = `
        <div class="flex items-center gap-3">
          <div class="hidden sm:flex flex-col text-right">
            <span class="text-xs font-bold text-white leading-tight">${u.fullName || 'Client'}</span>
            <div class="flex items-center justify-end gap-1.5 mt-0.5">
              ${tierBadge}
              ${u.tier !== 'private_client' ? '<button onclick="window.AppRouter.navigate(\'pricing\')" class="text-[10px] text-gold-light hover:underline font-semibold ml-1">Upgrade</button>' : ''}
            </div>
          </div>
          <button onclick="window.AppRouter.openAuthModal()" class="w-8 h-8 rounded-full bg-gradient-to-tr from-gold-primary to-amber-200 text-black font-bold text-xs flex items-center justify-center shadow-md border border-white/20 hover:scale-105 transition" title="User Profile / Manage Account">
            ${(u.fullName || 'C').charAt(0).toUpperCase()}
          </button>
        </div>
      `;
    } else {
      authContainer.innerHTML = `
        <div class="flex items-center gap-2">
          <button onclick="window.AppRouter.openAuthModal('signin')" class="btn-outline text-xs py-1.5 px-3">Sign In</button>
          <button onclick="window.AppRouter.startFreeCockpit()" class="btn-gold text-xs py-1.5 px-3">Start Free</button>
        </div>
      `;
    }

    if (typeof window.updateFeatureGatingUI === 'function') {
      window.updateFeatureGatingUI();
    }
  },

  // Generic PostgREST Query
  async query(endpoint, options = {}) {
    if (!this.config.isConfigured) {
      throw new Error("Supabase is not configured with an API Key.");
    }

    const authToken = this.currentUser?.token || this.config.anonKey;
    const headers = {
      'apikey': this.config.anonKey,
      'Authorization': `Bearer ${authToken}`,
      'Content-Type': 'application/json',
      'Prefer': options.prefer || 'return=representation',
      ...(options.headers || {})
    };

    const res = await fetch(`${this.config.url}/rest/v1/${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Database error (${res.status}): ${errText}`);
    }

    return await res.json();
  },

  // Load Latest Assessment from Supabase
  async loadCloudAssessment() {
    if (!this.config.isConfigured || !this.currentUser?.id) return null;

    try {
      const records = await this.query(`financial_assessments?order=created_at.desc&limit=1`);
      if (records && records.length > 0) {
        const assessment = records[0];
        if (assessment.raw_payload?.client && typeof window.onCloudAssessmentLoaded === 'function') {
          window.onCloudAssessmentLoaded(assessment.raw_payload.client);
        }
        return assessment;
      }
    } catch (e) {
      console.warn('[Supabase] Could not load cloud assessment:', e);
    }
    return null;
  },

  // Save full Assessment & Computed Wealth Report
  async saveAssessmentAndReport(clientData, analysisResult) {
    const localId = 'assessment_' + Date.now();
    const payload = {
      id: localId,
      timestamp: new Date().toISOString(),
      user: this.currentUser,
      client: clientData,
      report: analysisResult
    };

    // 1. Persist to LocalStorage for offline resilience
    try {
      const history = JSON.parse(localStorage.getItem('wc_assessment_history') || '[]');
      history.unshift(payload);
      localStorage.setItem('wc_assessment_history', JSON.stringify(history.slice(0, 15)));
      localStorage.setItem('wc_latest_assessment', JSON.stringify(payload));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    // 2. Sync to Supabase cloud if configured
    if (this.config.isConfigured) {
      try {
        console.log('[Supabase] Syncing assessment to PostgreSQL...');
        const assessmentRecord = {
          client_name: clientData.clientName || 'Client',
          client_age: clientData.clientAge,
          household_type: clientData.householdType,
          dependents_count: clientData.dependentsCount,
          monthly_income: clientData.monthlyIncome,
          monthly_expenses: clientData.monthlyExpenses,
          monthly_emi: clientData.monthlyEmi,
          total_savings: clientData.liquidEmergencyFund,
          liquid_emergency_fund: clientData.liquidEmergencyFund,
          total_equity_investments: clientData.totalEquity,
          total_debt_investments: clientData.totalDebtInvestments,
          gold_realestate_investments: clientData.goldRealEstate,
          pure_term_insurance: clientData.pureTermInsurance,
          employer_term_insurance: clientData.employerInsurance,
          health_insurance_base: clientData.healthBaseInsurance,
          health_super_topup: clientData.healthSuperTopup,
          mf_count: clientData.mfCount,
          has_portfolio_overlap: clientData.hasBluechipOverlap,
          tax_regime: clientData.taxRegime,
          unrealized_ltcg: clientData.unrealizedLtcg,
          has_nps_contribution: clientData.hasNps,
          nominee_updated_status: clientData.nomineeStatus,
          has_will: clientData.hasWill,
          is_will_registered: clientData.isWillRegistered,
          raw_payload: payload
        };

        const assessmentRes = await this.query('financial_assessments', {
          method: 'POST',
          body: assessmentRecord
        });

        const assessmentId = assessmentRes?.[0]?.id;

        const reportRecord = {
          assessment_id: assessmentId,
          overall_score: analysisResult.finalScore,
          grade: analysisResult.grade,
          health_status: analysisResult.gradeLabel,
          liquidity_score: analysisResult.pillarScores?.Liquidity || 0,
          debt_score: analysisResult.pillarScores?.Debt || 0,
          risk_score: analysisResult.pillarScores?.Risk || 0,
          hygiene_score: analysisResult.pillarScores?.Hygiene || 0,
          tax_score: analysisResult.pillarScores?.Tax || 0,
          legacy_score: analysisResult.pillarScores?.Legacy || 0,
          emergency_runway_months: analysisResult.pillars?.Liquidity?.actualRunwayMonths || 0,
          runway_zone: analysisResult.pillars?.Liquidity?.runwayZone || 'Amber',
          dti_ratio: analysisResult.pillars?.Debt?.dtiRatioPct || 0,
          is_debt_trap: analysisResult.pillars?.Debt?.isDebtTrap || false,
          human_life_value_gap: analysisResult.pillars?.Risk?.hlvGap || 0,
          annual_tax_savings_opportunity: analysisResult.pillars?.Tax?.annualSavings || 0,
          lifestyle_creep_identified: analysisResult.savings?.isLifestyleCreepDetected || false,
          probate_lock_risk_months: analysisResult.pillars?.Legacy?.probateRiskMonths || '18-24 months',
          pillar_breakdowns: analysisResult.pillars,
          peer_benchmarks: analysisResult.tier,
          prioritized_roadmap: analysisResult.roadmap,
          full_report_data: analysisResult
        };

        await this.query('wealth_reports', {
          method: 'POST',
          body: reportRecord
        });

        console.log('[Supabase] Successfully stored assessment & report in Supabase database!');
        return { success: true, mode: 'cloud' };
      } catch (err) {
        console.warn('[Supabase] Cloud database sync warning:', err);
        return { success: true, mode: 'local', error: err.message };
      }
    }

    return { success: true, mode: 'local' };
  }
};

if (typeof window !== 'undefined') {
  window.SupabaseSync = SupabaseSync;
}
if (typeof module !== 'undefined') {
  module.exports = SupabaseSync;
}
