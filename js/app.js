// ==============================================================================
// WEALTHCHECK 360 - APPLICATION CONTROLLER, ROUTER & INTERACTIVE ENGINE
// ==============================================================================

(function () {
  'use strict';

  // Application State
  const state = {
    currentRoute: 'landing', // 'landing', 'services', 'dashboard', 'report', 'simulator', 'assessment', 'pricing'
    activeCockpitTab: 'dashboard',
    mode: 'manual',         // 'manual' or 'aa'
    isSyncingAA: false,
    authMode: 'signin',     // 'signin' or 'signup'
    reportSlide: 1,         // 1 to 9 for slide presentation mode
    reportMode: 'slides',   // 'slides' or 'deck'
    clientData: {
      clientName: 'Valued Client',
      clientAge: 35,
      householdType: 'dual_income',
      dependentsCount: 1,
      currency: 'INR',
      
      monthlyIncome: 150000,
      monthlyExpenses: 50000,
      monthlyEmi: 15000,
      
      liquidEmergencyFund: 400000,
      totalEquity: 1500000,
      totalDebtInvestments: 300000,
      goldRealEstate: 200000,
      
      pureTermInsurance: 0,
      employerInsurance: 3000000,
      healthBaseInsurance: 500000,
      healthSuperTopup: 0,
      
      mfCount: 4,
      hasBluechipOverlap: false,
      
      taxRegime: 'new',
      hasNps: false,
      unrealizedLtcg: 50000,
      
      nomineeStatus: 'complete',
      hasWill: false,
      isWillRegistered: false
    },
    analysis: null,
    simulation: {
      savingsBoost: 0,
      emiReduction: 0,
      addTermInsurance: false,
      doTaxHarvesting: false,
      draftWill: false
    },
    crisisShields: {
      boostRunway: false,
      addTerm: false,
      addSuperTopup: false
    },
    deferredInstallPrompt: null
  };

  // ============================================================================
  // APPLICATION ROUTER & SUBSCRIPTION CONTROLLER
  // ============================================================================
  const AppRouter = {
    navigate(target) {
      if (target === 'services') {
        this.showView('landing');
        setTimeout(() => {
          document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
        return;
      }
      if (target === 'pricing') {
        this.showView('pricing');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      this.showView(target);
    },

    showView(viewName) {
      state.currentRoute = viewName;
      
      const isCockpit = ['dashboard', 'report', 'simulator', 'firedrill', 'assessment'].includes(viewName);

      // Manage Secondary Cockpit Tab Bar visibility
      const cockpitBar = document.getElementById('cockpit-tabs-bar');
      const wealthSelector = document.getElementById('header-wealth-selector-container');
      
      if (cockpitBar) cockpitBar.classList.toggle('hidden', !isCockpit);
      if (wealthSelector) wealthSelector.classList.toggle('hidden', !isCockpit);

      // Hide all views first
      ['landing', 'dashboard', 'report', 'simulator', 'firedrill', 'assessment', 'pricing'].forEach(v => {
        const el = document.getElementById(`view-${v}`);
        if (el) el.classList.add('hidden');
      });

      // Show chosen view
      const targetEl = document.getElementById(`view-${viewName}`);
      if (targetEl) targetEl.classList.remove('hidden');

      // Update cockpit tab buttons if in cockpit
      if (isCockpit) {
        state.activeCockpitTab = viewName;
        document.querySelectorAll('.nav-tab-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.tab === viewName);
        });
      }

      // Feature gating audit
      updateFeatureGatingUI();

      if (viewName === 'report') {
        goToSlide(state.reportSlide || 1);
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    openAuthModal(mode = 'signin') {
      this.setAuthTab(mode);
      document.getElementById('auth-modal')?.classList.add('active');
    },

    closeAuthModal() {
      document.getElementById('auth-modal')?.classList.remove('active');
    },

    setAuthTab(mode) {
      state.authMode = mode;
      const signInBtn = document.getElementById('auth-tab-signin');
      const signUpBtn = document.getElementById('auth-tab-signup');
      const nameField = document.getElementById('auth-name-field');
      const submitBtn = document.getElementById('btn-auth-submit');

      if (mode === 'signin') {
        signInBtn?.classList.add('bg-gold-primary', 'text-white');
        signInBtn?.classList.remove('text-slate-300');
        signUpBtn?.classList.remove('bg-gold-primary', 'text-white');
        signUpBtn?.classList.add('text-slate-300');
        nameField?.classList.add('hidden');
        if (submitBtn) submitBtn.textContent = 'Sign In to WealthCheck 360';
      } else {
        signUpBtn?.classList.add('bg-gold-primary', 'text-white');
        signUpBtn?.classList.remove('text-slate-300');
        signInBtn?.classList.remove('bg-gold-primary', 'text-white');
        signInBtn?.classList.add('text-slate-300');
        nameField?.classList.remove('hidden');
        if (submitBtn) submitBtn.textContent = 'Create Account & Start';
      }
    },

    async handleAuthSubmit(e) {
      e.preventDefault();
      const email = document.getElementById('auth-email')?.value.trim();
      const password = document.getElementById('auth-password')?.value;
      const name = document.getElementById('auth-name')?.value.trim() || email.split('@')[0];
      const errorMsgEl = document.getElementById('auth-error-msg');
      const submitBtn = document.getElementById('btn-auth-submit');

      if (!email || !password) {
        if (errorMsgEl) {
          errorMsgEl.textContent = 'Please enter both email and password.';
          errorMsgEl.classList.remove('hidden');
        }
        return;
      }

      if (errorMsgEl) errorMsgEl.classList.add('hidden');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Authenticating...';
      }

      try {
        if (state.authMode === 'signup') {
          const user = await FirebaseSync.signUp(email, password, name);
          showToast(`Account created! Welcome, ${user.fullName}.`);
        } else {
          const user = await FirebaseSync.signIn(email, password);
          showToast(`Welcome back, ${user.fullName}!`);
        }
        this.closeAuthModal();
        this.navigate('dashboard');
      } catch (err) {
        if (errorMsgEl) {
          errorMsgEl.textContent = err.message || 'Authentication error. Please check your credentials.';
          errorMsgEl.classList.remove('hidden');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = state.authMode === 'signup' ? 'Create Account & Start' : 'Sign In to WealthCheck 360';
        }
      }
    },

    async handleSignOut() {
      await FirebaseSync.signOut();
      this.closeAuthModal();
      showToast('Signed out successfully.');
      this.navigate('landing');
    },

    startFreeCockpit() {
      FirebaseSync.setSubscription('free');
      showToast('Free Diagnostic Preview active. Enter your numbers to generate your 360° score.');
      this.navigate('assessment');
    },

    selectPlan(tier) {
      FirebaseSync.setSubscription(tier);
      document.getElementById('upgrade-modal')?.classList.remove('active');
      
      const tierNames = {
        free: 'Free Diagnostic Preview',
        pro: 'Pro Wealth Report (One-Time)',
        private_client: 'Private Client Dossier (One-Time)'
      };

      showToast(`Report package unlocked: ${tierNames[tier] || tier}!`);
      if (state.analysis) {
        renderExecutiveReport(state.analysis);
      }
      updateFeatureGatingUI();

      // Route user to dashboard to immediately experience their unlocked report
      this.navigate('dashboard');
    },

    triggerUpgradeGate(featureTitle, featureDesc, targetTier = 'pro') {
      const modal = document.getElementById('upgrade-modal');
      const titleEl = document.getElementById('upgrade-modal-title');
      const descEl = document.getElementById('upgrade-modal-desc');
      const ctaBtn = document.getElementById('btn-upgrade-modal-cta');

      if (titleEl && featureTitle) titleEl.textContent = featureTitle;
      if (descEl && featureDesc) descEl.textContent = featureDesc;
      if (ctaBtn) {
        if (targetTier === 'private_client') {
          ctaBtn.innerHTML = 'Unlock Private Client (₹2,499 One-Time) &rarr;';
          ctaBtn.onclick = () => AppRouter.selectPlan('private_client');
        } else {
          ctaBtn.innerHTML = 'Unlock Pro Report (₹799 One-Time) &rarr;';
          ctaBtn.onclick = () => AppRouter.selectPlan('pro');
        }
      }

      if (modal) modal.classList.add('active');
    }
  };

  // Expose router globally
  window.AppRouter = AppRouter;

  // ============================================================================
  // SUBSCRIPTION FEATURE GATING ENGINE
  // ============================================================================
  function updateFeatureGatingUI() {
    const user = FirebaseSync.getCurrentUser();
    const isProOrAbove = user && (user.tier === 'pro' || user.tier === 'private_client');
    const isPrivateClient = user && (user.tier === 'private_client');

    // 1. Executive PDF Export Gate
    const printReportBtn = document.getElementById('btn-print-report');
    if (printReportBtn) {
      if (!isProOrAbove) {
        printReportBtn.onclick = () => {
          AppRouter.triggerUpgradeGate(
            'Unlock Executive 9-Section PDF Export',
            'Generating the full private wealth diagnostic PDF dossier is included in the Pro Wealth Report (₹799 one-time) and Private Client Dossier.',
            'pro'
          );
        };
      } else {
        printReportBtn.onclick = () => triggerPrintReport();
      }
    }

    // 2. Account Aggregator Gate
    const aaFetchBtn = document.getElementById('btn-fetch-aa');
    if (aaFetchBtn) {
      if (!isPrivateClient) {
        aaFetchBtn.onclick = () => {
          AppRouter.triggerUpgradeGate(
            'Account Aggregator Direct Bank Handshake',
            'Direct live data synchronization across 40+ banks via RBI Account Aggregator is included in the Private Client Dossier (₹2,499 one-time).',
            'private_client'
          );
        };
      } else {
        aaFetchBtn.onclick = handleAAFetch;
      }
    }

    // 3. Update AI Copilot Quota Display
    if (window.WealthAICopilot && window.WealthAICopilot.updateQuotaBadge) {
      window.WealthAICopilot.updateQuotaBadge();
    }
  }
  window.updateFeatureGatingUI = updateFeatureGatingUI;

  // ============================================================================
  // APP INITIALIZATION
  // ============================================================================
  function init() {
    registerServiceWorker();
    setupPWAInstallBanner();
    FirebaseSync.init();
    bindEvents();
    setupTeaserWidget();
    
    // Check saved state
    const saved = localStorage.getItem('wc_latest_assessment');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.client) state.clientData = { ...state.clientData, ...parsed.client };
      } catch (e) {
        console.warn('Error loading saved state:', e);
      }
    }

    // Cloud assessment callback when user signs in
    window.onCloudAssessmentLoaded = (cloudData) => {
      if (cloudData) {
        state.clientData = { ...state.clientData, ...cloudData };
        populateFormFields();
        runDiagnosis({ save: false });
        showToast('Synced profile and assessment from Firebase Cloud Firestore!');
      }
    };
    
    populateFormFields();
    runDiagnosis({ save: false });
    AppRouter.navigate('landing'); // Default to beautiful landing page
  }

  // Register PWA Service Worker
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => console.log('[PWA] Service Worker registered:', reg.scope))
          .catch((err) => console.warn('[PWA] Service Worker registration failed:', err));
      });
    }
  }

  // PWA Install Prompt Banner
  function setupPWAInstallBanner() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      const banner = document.getElementById('pwa-install-banner');
      if (banner) banner.classList.remove('hidden');
    });

    const installBtn = document.getElementById('btn-install-pwa');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!state.deferredInstallPrompt) return;
        state.deferredInstallPrompt.prompt();
        const { outcome } = await state.deferredInstallPrompt.userChoice;
        state.deferredInstallPrompt = null;
        document.getElementById('pwa-install-banner')?.classList.add('hidden');
      });
    }

    const dismissBtn = document.getElementById('btn-dismiss-pwa');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        document.getElementById('pwa-install-banner')?.classList.add('hidden');
      });
    }
  }

  // ============================================================================
  // INTERACTIVE LIVE TEASER WIDGET ON LANDING PAGE
  // ============================================================================
  function setupTeaserWidget() {
    const incSlider = document.getElementById('teaser-slider-income');
    const expSlider = document.getElementById('teaser-slider-expenses');
    const savSlider = document.getElementById('teaser-slider-savings');

    const updateTeaser = () => {
      const inc = Number(incSlider?.value || 135000);
      const exp = Number(expSlider?.value || 42000);
      const sav = Number(savSlider?.value || 600000);

      document.getElementById('teaser-income-val').textContent = WealthCheckEngine.formatCurrency(inc, state.clientData.currency) + ' / mo';
      document.getElementById('teaser-expense-val').textContent = WealthCheckEngine.formatCurrency(exp, state.clientData.currency) + ' / mo';
      document.getElementById('teaser-savings-val').textContent = WealthCheckEngine.formatCurrency(sav, state.clientData.currency);

      const runway = exp > 0 ? (sav / exp) : 12;
      const savingsRate = inc > 0 ? Math.max(0, (inc - exp) / inc) : 0;
      
      // Calculate mini preview score
      let score = 50;
      if (runway >= 6) score += 25;
      else score += (runway / 6) * 20;

      if (savingsRate >= 0.3) score += 25;
      else score += (savingsRate / 0.3) * 20;

      score = Math.min(96, Math.max(25, Math.round(score)));

      let grade = 'B-';
      let color = '#6366F1';
      if (score >= 90) { grade = 'AAA'; color = '#10B981'; }
      else if (score >= 80) { grade = 'A'; color = '#22D3EE'; }
      else if (score >= 70) { grade = 'B-'; color = '#818CF8'; }
      else { grade = 'C'; color = '#F97316'; }

      document.getElementById('teaser-score-num').textContent = score;
      document.getElementById('teaser-score-grade').textContent = `Grade ${grade}`;
      document.getElementById('teaser-score-grade').style.color = color;
      document.getElementById('teaser-score-verdict').textContent = `Emergency Runway: ${runway.toFixed(1)} Months (${runway >= 6 ? 'Green Zone' : 'Amber Zone'})`;

      const circle = document.getElementById('teaser-gauge-circle');
      if (circle) {
        const offset = 502.65 - (score / 100) * 502.65;
        circle.style.strokeDashoffset = offset;
        circle.style.stroke = color;
      }
    };

    [incSlider, expSlider, savSlider].forEach(slider => {
      slider?.addEventListener('input', updateTeaser);
    });

    window._refreshTeaserWidget = updateTeaser;
    updateTeaser();
  }

  // ============================================================================
  // EVENT BINDINGS
  // ============================================================================
  function bindEvents() {
    // Nav tab clicks inside cockpit
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        AppRouter.showView(tab);
      });
    });

    // Currency selector
    const currencySelect = document.getElementById('currency-selector');
    if (currencySelect) {
      currencySelect.addEventListener('change', (e) => {
        state.clientData.currency = e.target.value;
        runDiagnosis({ save: false });
        if (typeof window._refreshTeaserWidget === 'function') {
          window._refreshTeaserWidget();
        }
        const savBoostEl = document.getElementById('val-savings-boost');
        const emiRedEl = document.getElementById('val-emi-reduction');
        if (savBoostEl) savBoostEl.textContent = WealthCheckEngine.formatCurrency(state.simulation.savingsBoost, state.clientData.currency) + '/mo';
        if (emiRedEl) emiRedEl.textContent = WealthCheckEngine.formatCurrency(state.simulation.emiReduction, state.clientData.currency) + '/mo';
      });
    }

    // Mode Toggle (Manual vs AA)
    const modeSwitch = document.getElementById('mode-switch-checkbox');
    if (modeSwitch) {
      modeSwitch.addEventListener('change', (e) => {
        state.mode = e.target.checked ? 'aa' : 'manual';
        updateModeUI();
      });
    }

    // Assessment Form Inputs (live auto-calculation with debounced cloud sync)
    let debounceTimer;
    let cloudSaveTimer;
    const handleAssessmentInput = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        readFormInputs();
        runDiagnosis({ save: false });
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = setTimeout(() => {
          if (state.analysis) {
            FirebaseSync.saveAssessmentAndReport(state.clientData, state.analysis);
          }
        }, 2000);
      }, 200);
    };
    document.querySelectorAll('#assessment-form input, #assessment-form select').forEach(input => {
      input.addEventListener('input', handleAssessmentInput);
      input.addEventListener('change', handleAssessmentInput);
    });

    // Explicit Save & Compute Assessment buttons
    const handleComputeAndNavigate = () => {
      clearTimeout(debounceTimer);
      clearTimeout(cloudSaveTimer);
      readFormInputs();
      runDiagnosis({ save: true });
      showToast('Assessment saved & 360° diagnostic updated!');
      AppRouter.navigate('dashboard');
    };
    document.getElementById('btn-compute-assessment-top')?.addEventListener('click', handleComputeAndNavigate);
    document.getElementById('btn-compute-assessment-bottom')?.addEventListener('click', handleComputeAndNavigate);

    // What-If Sliders
    const savingsSlider = document.getElementById('slider-savings-boost');
    if (savingsSlider) {
      savingsSlider.addEventListener('input', (e) => {
        state.simulation.savingsBoost = Number(e.target.value);
        document.getElementById('val-savings-boost').textContent = WealthCheckEngine.formatCurrency(state.simulation.savingsBoost, state.clientData.currency) + '/mo';
        updateSimulationUI();
      });
    }

    const emiSlider = document.getElementById('slider-emi-reduction');
    if (emiSlider) {
      emiSlider.addEventListener('input', (e) => {
        state.simulation.emiReduction = Number(e.target.value);
        document.getElementById('val-emi-reduction').textContent = WealthCheckEngine.formatCurrency(state.simulation.emiReduction, state.clientData.currency) + '/mo';
        updateSimulationUI();
      });
    }

    const termToggle = document.getElementById('sim-toggle-term');
    if (termToggle) {
      termToggle.addEventListener('change', (e) => {
        state.simulation.addTermInsurance = e.target.checked;
        updateSimulationUI();
      });
    }

    const taxToggle = document.getElementById('sim-toggle-tax');
    if (taxToggle) {
      taxToggle.addEventListener('change', (e) => {
        state.simulation.doTaxHarvesting = e.target.checked;
        updateSimulationUI();
      });
    }

    const willToggle = document.getElementById('sim-toggle-will');
    if (willToggle) {
      willToggle.addEventListener('change', (e) => {
        state.simulation.draftWill = e.target.checked;
        updateSimulationUI();
      });
    }

    // Crisis Fire-Drill Defensive Shield Toggles
    const shieldRunway = document.getElementById('shield-boost-runway');
    const shieldTerm = document.getElementById('shield-add-term');
    const shieldSuperTopup = document.getElementById('shield-add-supertopup');

    const handleShieldToggle = () => {
      state.crisisShields = {
        boostRunway: Boolean(shieldRunway?.checked),
        addTerm: Boolean(shieldTerm?.checked),
        addSuperTopup: Boolean(shieldSuperTopup?.checked)
      };
      renderCrisisFireDrill();
    };

    if (shieldRunway) shieldRunway.addEventListener('change', handleShieldToggle);
    if (shieldTerm) shieldTerm.addEventListener('change', handleShieldToggle);
    if (shieldSuperTopup) shieldSuperTopup.addEventListener('change', handleShieldToggle);

    // Firebase Settings Modal
    const firebasePill = document.getElementById('firebase-status-pill') || document.getElementById('supabase-status-pill');
    if (firebasePill) {
      firebasePill.addEventListener('click', openFirebaseModal);
    }

    const closeFirebaseBtn = document.getElementById('btn-close-firebase-modal') || document.getElementById('btn-close-supabase-modal');
    if (closeFirebaseBtn) {
      closeFirebaseBtn.addEventListener('click', closeFirebaseModal);
    }

    const saveFirebaseBtn = document.getElementById('btn-save-firebase-config') || document.getElementById('btn-save-supabase-config');
    if (saveFirebaseBtn) {
      saveFirebaseBtn.addEventListener('click', async () => {
        const rawSnippet = document.getElementById('cfg-firebase-raw')?.value?.trim();
        let configToSave;

        if (rawSnippet) {
          configToSave = rawSnippet;
        } else {
          configToSave = {
            apiKey: document.getElementById('cfg-firebase-key')?.value?.trim(),
            projectId: document.getElementById('cfg-firebase-project')?.value?.trim(),
            authDomain: document.getElementById('cfg-firebase-domain')?.value?.trim(),
            storageBucket: `${document.getElementById('cfg-firebase-project')?.value?.trim()}.appspot.com`
          };
        }

        const statusEl = document.getElementById('cfg-firebase-status-msg');

        saveFirebaseBtn.disabled = true;
        saveFirebaseBtn.textContent = 'Connecting...';

        const result = await FirebaseSync.saveCredentials(configToSave);

        saveFirebaseBtn.disabled = false;
        saveFirebaseBtn.textContent = 'Save & Connect';

        if (statusEl) {
          statusEl.textContent = result.message;
          statusEl.className = `p-3 rounded-xl text-xs ${result.success ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border border-red-500/30 text-red-400'}`;
          statusEl.classList.remove('hidden');
        }

        if (result.success) {
          setTimeout(() => {
            closeFirebaseModal();
            showToast(result.message);
          }, 700);
          if (state.analysis) FirebaseSync.saveAssessmentAndReport(state.clientData, state.analysis);
        }
      });
    }

    const disconnectFirebaseBtn = document.getElementById('btn-disconnect-firebase');
    if (disconnectFirebaseBtn) {
      disconnectFirebaseBtn.addEventListener('click', async () => {
        await FirebaseSync.saveCredentials('');
        closeFirebaseModal();
        showToast('Disconnected. Running in Local Offline Mode.');
      });
    }

    // View full report button from cockpit
    const viewReportBtn = document.getElementById('btn-view-full-report');
    if (viewReportBtn) {
      viewReportBtn.addEventListener('click', () => AppRouter.navigate('report'));
    }
  }

  // Update Form Mode UI (Manual vs AA Sync)
  function updateModeUI() {
    const isAA = state.mode === 'aa';
    const aaContainer = document.getElementById('aa-connect-panel');
    if (aaContainer) aaContainer.classList.toggle('hidden', !isAA);

    const inputsToLock = ['input-income', 'input-expenses', 'input-emi', 'input-savings', 'input-term-cover', 'input-employer-insurance'];
    inputsToLock.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = isAA;
        el.parentElement?.classList.toggle('opacity-70', isAA);
      }
    });
  }

  // Handle Mock Account Aggregator Sync
  async function handleAAFetch() {
    const btn = document.getElementById('btn-fetch-aa');
    if (!btn || state.isSyncingAA) return;

    state.isSyncingAA = true;
    btn.innerHTML = `<svg class="animate-spin h-4 w-4 text-white inline mr-2" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> Connecting to Sahamati AA Gateway...`;
    btn.disabled = true;

    try {
      const response = await FirebaseSync.fetchMockAccountAggregatorData('HDFC Bank & CAMS (Verified)');
      state.clientData = { ...state.clientData, ...response.verifiedData };
      populateFormFields();
      runDiagnosis({ save: true });
      showToast(`Successfully verified & synchronized with ${response.bankName}!`);
    } catch (e) {
      if (e.message.includes('FEATURE_LOCKED')) {
        AppRouter.triggerUpgradeGate('Account Aggregator Live Sync', 'Direct multi-bank live fetching is included in the Private Client Dossier (₹2,499 one-time).', 'private_client');
      } else {
        showToast('Account Aggregator handshake failed.', 'error');
      }
    } finally {
      state.isSyncingAA = false;
      btn.innerHTML = `<svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg> Re-Sync Verified Bank Data`;
      btn.disabled = false;
    }
  }

  // Populate Form Inputs from state.clientData
  function populateFormFields() {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    const setChecked = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };

    setVal('input-client-name', state.clientData.clientName);
    setVal('input-client-age', state.clientData.clientAge);
    setVal('input-household-type', state.clientData.householdType);
    setVal('input-income', state.clientData.monthlyIncome);
    setVal('input-expenses', state.clientData.monthlyExpenses);
    setVal('input-emi', state.clientData.monthlyEmi);
    setVal('input-savings', state.clientData.liquidEmergencyFund);
    setVal('input-equity', state.clientData.totalEquity);
    setVal('input-debt-inv', state.clientData.totalDebtInvestments);
    setVal('input-gold-re', state.clientData.goldRealEstate);
    setVal('input-term-cover', state.clientData.pureTermInsurance);
    setVal('input-employer-insurance', state.clientData.employerInsurance);
    setVal('input-health-base', state.clientData.healthBaseInsurance);
    setVal('input-health-topup', state.clientData.healthSuperTopup);
    setVal('input-mf-count', state.clientData.mfCount);
    setChecked('input-overlap-check', state.clientData.hasBluechipOverlap);
    setVal('input-tax-regime', state.clientData.taxRegime);
    setChecked('input-nps-check', state.clientData.hasNps);
    setVal('input-unrealized-ltcg', state.clientData.unrealizedLtcg);
    setVal('input-nominee-status', state.clientData.nomineeStatus);
    setChecked('input-has-will', state.clientData.hasWill);
    setChecked('input-will-registered', state.clientData.isWillRegistered);

    const mfCountDisplay = document.getElementById('mf-count-display');
    if (mfCountDisplay) mfCountDisplay.textContent = state.clientData.mfCount;
  }

  // Read Form Inputs into state.clientData
  function readFormInputs() {
    const getNum = (id) => Math.max(0, Number(document.getElementById(id)?.value) || 0);
    const getVal = (id) => document.getElementById(id)?.value || '';
    const getChecked = (id) => Boolean(document.getElementById(id)?.checked);

    state.clientData.clientName = getVal('input-client-name') || 'Valued Client';
    state.clientData.clientAge = getNum('input-client-age') || 35;
    state.clientData.householdType = getVal('input-household-type') || 'dual_income';
    state.clientData.monthlyIncome = getNum('input-income');
    state.clientData.monthlyExpenses = getNum('input-expenses');
    state.clientData.monthlyEmi = getNum('input-emi');
    state.clientData.liquidEmergencyFund = getNum('input-savings');
    state.clientData.totalEquity = getNum('input-equity');
    state.clientData.totalDebtInvestments = getNum('input-debt-inv');
    state.clientData.goldRealEstate = getNum('input-gold-re');
    state.clientData.pureTermInsurance = getNum('input-term-cover');
    state.clientData.employerInsurance = getNum('input-employer-insurance');
    state.clientData.healthBaseInsurance = getNum('input-health-base');
    state.clientData.healthSuperTopup = getNum('input-health-topup');
    state.clientData.mfCount = getNum('input-mf-count');
    state.clientData.hasBluechipOverlap = getChecked('input-overlap-check');
    state.clientData.taxRegime = getVal('input-tax-regime') || 'old';
    state.clientData.hasNps = getChecked('input-nps-check');
    state.clientData.unrealizedLtcg = getNum('input-unrealized-ltcg');
    state.clientData.nomineeStatus = getVal('input-nominee-status');
    state.clientData.hasWill = getChecked('input-has-will');
    state.clientData.isWillRegistered = getChecked('input-will-registered');

    const mfCountDisplay = document.getElementById('mf-count-display');
    if (mfCountDisplay) mfCountDisplay.textContent = state.clientData.mfCount;
  }

  // ============================================================================
  // MASTER DIAGNOSIS RUNNER
  // ============================================================================
  function runDiagnosis(options = {}) {
    const analysis = WealthCheckEngine.analyze(state.clientData);
    state.analysis = analysis;

    renderDashboardGauge(analysis);
    renderPillarCards(analysis);
    renderAdvisorBrief(analysis);
    renderPeerBenchmarkSection(analysis);
    renderExecutiveReport(analysis);
    renderCrisisFireDrill();
    renderWealthLeakage();
    updateSimulationUI();
    updateFeatureGatingUI();

    const tierNameEl = document.getElementById('header-tier-name');
    if (tierNameEl && analysis.tier) {
      tierNameEl.textContent = analysis.tier.name;
    }

    if (window.WealthAICopilot && window.WealthAICopilot.updateContext) {
      window.WealthAICopilot.updateContext(state.clientData, analysis);
    }

    if (options.save) {
      FirebaseSync.saveAssessmentAndReport(state.clientData, analysis);
    }
  }

  // Render SVG Radial Gauge
  function renderDashboardGauge(analysis) {
    const scoreValEl = document.getElementById('gauge-score-value');
    const scoreGradeEl = document.getElementById('gauge-score-grade');
    const scoreCircle = document.getElementById('gauge-progress-circle');
    const statusTextEl = document.getElementById('gauge-status-headline');

    if (scoreValEl) scoreValEl.textContent = Math.round(analysis.finalScore);
    if (scoreGradeEl) {
      scoreGradeEl.textContent = `Grade: ${analysis.grade}`;
      scoreGradeEl.style.color = analysis.gradeColor;
    }
    if (statusTextEl) {
      statusTextEl.textContent = analysis.gradeLabel;
      statusTextEl.style.color = analysis.gradeColor;
    }

    if (scoreCircle) {
      const circumference = 502.65;
      const offset = circumference - (analysis.finalScore / 100) * circumference;
      scoreCircle.style.strokeDashoffset = offset;
      scoreCircle.style.stroke = analysis.gradeColor;
    }
  }

  // Render 6 Pillar Diagnostic Cards
  function renderPillarCards(analysis) {
    const container = document.getElementById('pillar-cards-grid');
    if (!container) return;

    const p = analysis.pillars;
    const cards = [
      {
        key: 'Liquidity',
        title: 'Liquidity & Runway',
        score: p.Liquidity.score,
        badge: p.Liquidity.runwayZone + ' Zone',
        badgeClass: p.Liquidity.runwayZone === 'Green' ? 'badge-zone-green' : (p.Liquidity.runwayZone === 'Amber' ? 'badge-zone-amber' : 'badge-zone-red'),
        metric: `${p.Liquidity.actualRunwayMonths} Mo Runway`,
        detail: p.Liquidity.headline,
        icon: '🌊'
      },
      {
        key: 'Debt',
        title: 'Debt & Solvency',
        score: p.Debt.score,
        badge: p.Debt.isDebtTrap ? 'Debt Trap' : (p.Debt.isDtiElevated ? 'Elevated' : 'Healthy'),
        badgeClass: p.Debt.isDebtTrap ? 'badge-zone-red' : (p.Debt.isDtiElevated ? 'badge-zone-amber' : 'badge-zone-green'),
        metric: `${p.Debt.dtiRatioPct}% DTI Ratio`,
        detail: p.Debt.headline,
        icon: '⚖️'
      },
      {
        key: 'Risk',
        title: 'Risk Protection (HLV)',
        score: p.Risk.score,
        badge: p.Risk.hlvGap > 0 ? 'Underinsured' : 'Optimal',
        badgeClass: p.Risk.hlvGap > 0 ? 'badge-zone-red' : 'badge-zone-green',
        metric: p.Risk.hlvGap > 0 ? `Gap: ${WealthCheckEngine.formatCurrency(p.Risk.hlvGap, state.clientData.currency)}` : '100% Protected',
        detail: p.Risk.headline,
        icon: '🛡️'
      },
      {
        key: 'Hygiene',
        title: 'Investment Hygiene',
        score: p.Hygiene.score,
        badge: p.Hygiene.hasBluechipOverlap ? '62% Overlap' : 'Diversified',
        badgeClass: p.Hygiene.hasBluechipOverlap ? 'badge-zone-amber' : 'badge-zone-green',
        metric: `${p.Hygiene.mfCount} Mutual Funds`,
        detail: p.Hygiene.headline,
        icon: '📈'
      },
      {
        key: 'Tax',
        title: 'Tax Optimization',
        score: p.Tax.score,
        badge: p.Tax.annualSavings > 0 ? 'Give-Back Alert' : 'Optimized',
        badgeClass: p.Tax.annualSavings > 0 ? 'badge-zone-amber' : 'badge-zone-green',
        metric: p.Tax.annualSavings > 0 ? `Save ${WealthCheckEngine.formatCurrency(p.Tax.annualSavings, state.clientData.currency)}/yr` : 'Zero Leakage',
        detail: p.Tax.headline,
        icon: '💎'
      },
      {
        key: 'Legacy',
        title: 'Estate & Succession',
        score: p.Legacy.score,
        badge: p.Legacy.score < 60 ? 'Probate Hazard' : 'Secured',
        badgeClass: p.Legacy.score < 60 ? 'badge-zone-red' : 'badge-zone-green',
        metric: `${p.Legacy.probateRiskMonths} Delay`,
        detail: p.Legacy.headline,
        icon: '📜'
      }
    ];

    container.innerHTML = cards.map(c => `
      <div class="glass-panel p-5 relative overflow-hidden group hover:border-gold-primary/50 transition cursor-pointer" onclick="AppRouter.navigate('report')">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <span class="text-xl">${c.icon}</span>
            <span class="text-xs uppercase tracking-wider text-slate-400 font-semibold">${c.title}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${c.badgeClass}">${c.badge}</span>
        </div>
        <div class="flex items-baseline justify-between mb-2">
          <span class="text-2xl font-bold font-mono ${c.score >= 80 ? 'text-emerald-400' : (c.score >= 50 ? 'text-amber-400' : 'text-red-400')}">${c.score}%</span>
          <span class="text-xs text-slate-300 font-medium">${c.metric}</span>
        </div>
        <div class="pillar-progress-track mb-3">
          <div class="pillar-progress-bar" style="width: ${c.score}%; background: ${c.score >= 80 ? '#10B981' : (c.score >= 50 ? '#F59E0B' : '#EF4444')};"></div>
        </div>
        <p class="text-xs text-slate-400 line-clamp-2 leading-relaxed">${c.detail}</p>
      </div>
    `).join('');
  }

  // Render Advisor Brief & Quick Actions
  function renderAdvisorBrief(analysis) {
    const briefEl = document.getElementById('advisor-headline-brief');
    if (!briefEl) return;

    let dynamicHeadline = "";
    if (analysis.pillars.Debt.isDebtTrap) {
      dynamicHeadline = `🚨 Critical Warning: Your Debt-to-Income (${analysis.pillars.Debt.dtiRatioPct}%) constitutes a high-risk debt trap. Every discretionary rupee must be redirected to EMI reduction.`;
    } else if (analysis.pillars.Risk.hlvGap > 0) {
      dynamicHeadline = `🛡️ Primary Hazard Identified: Your family faces a ${WealthCheckEngine.formatCurrency(analysis.pillars.Risk.hlvGap, state.clientData.currency)} unhedged protection gap due to relying solely on corporate cover.`;
    } else if (analysis.pillars.Liquidity.runwayZone !== 'Green') {
      dynamicHeadline = `🌊 Liquidity Alert: At ${analysis.pillars.Liquidity.actualRunwayMonths} months of emergency runway, you are vulnerable to emergency capital distress.`;
    } else if (analysis.pillars.Tax.annualSavings > 0) {
      dynamicHeadline = `💡 Tax Alpha Opportunity: You are leaving ${WealthCheckEngine.formatCurrency(analysis.pillars.Tax.annualSavings, state.clientData.currency)} per year on the table across regime inefficiencies and LTCG harvesting.`;
    } else {
      dynamicHeadline = `✨ Exceptional Financial Health: You maintain a fortress balance sheet. Focus on estate governance and multi-generational tax structuring.`;
    }

    briefEl.innerHTML = dynamicHeadline;

    const actionListEl = document.getElementById('dashboard-quick-actions');
    if (actionListEl && analysis.roadmap.length > 0) {
      actionListEl.innerHTML = analysis.roadmap.slice(0, 3).map(a => `
        <div class="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 hover:border-gold-primary/30 hover:bg-gold-primary/5 transition cursor-pointer group" onclick="window.WealthAICopilot ? window.WealthAICopilot.open('Explain step-by-step how to execute this action: ${a.title.replace(/'/g, "\\'")}') : null" title="Click to discuss this action with AI Copilot">
          <div class="flex items-center gap-3">
            <span class="w-2 h-2 rounded-full ${a.priority === 'HIGH' ? 'bg-red-400' : 'bg-amber-400'}"></span>
            <div>
              <p class="text-xs font-semibold text-slate-200 group-hover:text-gold-light transition">${a.title}</p>
              <p class="text-[11px] text-slate-400">${a.timeline} • ${a.effort}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-gold-light">${a.priority}</span>
            <span class="text-xs text-slate-400 group-hover:text-gold-light transition">🤖</span>
          </div>
        </div>
      `).join('');
    }
  }

  // Render Peer Cohort Benchmark Section
  function renderPeerBenchmarkSection(analysis) {
    const tierNameEl = document.getElementById('peer-tier-name');
    const incomeRangeEl = document.getElementById('peer-income-range');
    const userSavingsRateEl = document.getElementById('peer-user-savings-rate');
    const peerAvgRateEl = document.getElementById('peer-avg-savings-rate');
    const optimalRateEl = document.getElementById('peer-optimal-savings-rate');
    const lifestyleCreepEl = document.getElementById('peer-lifestyle-creep-warning');

    if (tierNameEl) tierNameEl.textContent = analysis.tier.name;
    if (incomeRangeEl) incomeRangeEl.textContent = analysis.tier.rangeINR;
    if (userSavingsRateEl) userSavingsRateEl.textContent = `${analysis.savings.currentSavingsRate}%`;
    if (peerAvgRateEl) peerAvgRateEl.textContent = `${analysis.tier.peerSavingsRate}%`;
    if (optimalRateEl) optimalRateEl.textContent = `${analysis.tier.optimalSavingsRate}%`;

    if (lifestyleCreepEl) {
      if (analysis.savings.isLifestyleCreepDetected) {
        lifestyleCreepEl.innerHTML = `⚠️ <strong>Lifestyle Creep Alert:</strong> Your savings rate (${analysis.savings.currentSavingsRate}%) trails the peer average of ${analysis.tier.peerSavingsRate}% for households earning ${analysis.tier.rangeINR}. Discretionary expenditures are diluting your wealth compounding pace.`;
        lifestyleCreepEl.className = "p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 leading-relaxed";
      } else {
        lifestyleCreepEl.innerHTML = `✅ <strong>Disciplined Compounding:</strong> Your savings rate (${analysis.savings.currentSavingsRate}%) outperforms your peer cohort benchmark (${analysis.tier.peerSavingsRate}%).`;
        lifestyleCreepEl.className = "p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 leading-relaxed";
      }
    }
  }

  // ============================================================================
  // WHAT-IF SCENARIO SIMULATION RUNNER
  // ============================================================================
  function updateSimulationUI() {
    if (!state.analysis) return;

    const simResult = WealthCheckEngine.simulateProjections(state.analysis, state.simulation);
    
    const curScoreEl = document.getElementById('sim-current-score');
    const newScoreEl = document.getElementById('sim-projected-score');
    const scoreDeltaEl = document.getElementById('sim-score-delta');
    const alphaWealthEl = document.getElementById('sim-12m-alpha');

    if (curScoreEl) curScoreEl.textContent = Math.round(simResult.baseScore);
    if (newScoreEl) newScoreEl.textContent = Math.round(simResult.simulatedScore);
    if (scoreDeltaEl) {
      const delta = simResult.scoreDelta;
      scoreDeltaEl.textContent = (delta >= 0 ? `+${delta}` : delta) + ' pts';
      scoreDeltaEl.className = `text-sm font-bold ${delta > 0 ? 'text-emerald-400' : 'text-slate-400'}`;
    }

    const month12 = simResult.monthlyTrajectory[12];
    if (alphaWealthEl && month12) {
      alphaWealthEl.textContent = WealthCheckEngine.formatCurrency(month12.wealthAlpha, state.clientData.currency);
    }

    renderSimulationChart(simResult.monthlyTrajectory);
  }

  // Render Projection Line Graph using HTML5 Canvas
  function renderSimulationChart(trajectory) {
    const canvas = document.getElementById('simulation-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.parentElement?.clientWidth || 600;
    const h = canvas.height = 200;

    ctx.clearRect(0, 0, w, h);
    if (!trajectory || trajectory.length === 0) return;

    const maxVal = Math.max(...trajectory.map(d => Math.max(d.baseWealth, d.optimizedWealth))) * 1.05;
    const minVal = Math.min(...trajectory.map(d => Math.min(d.baseWealth, d.optimizedWealth))) * 0.95;
    const range = maxVal - minVal || 1;

    const padLeft = 60;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;

    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBottom;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padTop + (plotH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(w - padRight, y);
      ctx.stroke();

      const labelVal = maxVal - (range / 4) * i;
      ctx.fillStyle = '#64748B';
      ctx.font = '10px JetBrains Mono';
      ctx.fillText(WealthCheckEngine.formatCurrency(labelVal, state.clientData.currency), 5, y + 3);
    }

    const getX = (m) => padLeft + (m / 12) * plotW;
    const getY = (val) => padTop + plotH - ((val - minVal) / range) * plotH;

    // Base Trajectory (Muted Gold)
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
    ctx.lineWidth = 2;
    trajectory.forEach((d, i) => {
      const x = getX(d.month);
      const y = getY(d.baseWealth);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Optimized Gradient Area
    ctx.beginPath();
    trajectory.forEach((d, i) => {
      const x = getX(d.month);
      const y = getY(d.optimizedWealth);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(getX(12), padTop + plotH);
    ctx.lineTo(getX(0), padTop + plotH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
    grad.addColorStop(0, 'rgba(99, 102, 241, 0.32)');
    grad.addColorStop(0.6, 'rgba(34, 211, 238, 0.12)');
    grad.addColorStop(1, 'rgba(99, 102, 241, 0.0)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Optimized Stroke
    ctx.beginPath();
    ctx.strokeStyle = '#818CF8';
    ctx.lineWidth = 3;
    trajectory.forEach((d, i) => {
      const x = getX(d.month);
      const y = getY(d.optimizedWealth);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px Plus Jakarta Sans';
    [0, 3, 6, 9, 12].forEach(m => {
      ctx.fillText(`M${m}`, getX(m) - 8, h - 10);
    });
  }

  // ============================================================================
  // FLAGSHIP USP 1: RENDER CRISIS FIRE-DRILL STRESS-TESTER
  // ============================================================================
  function renderCrisisFireDrill() {
    if (!state.analysis) return;
    const client = state.clientData;
    const curr = client.currency;
    const crisis = WealthCheckEngine.simulateCrisis(client, state.crisisShields);

    const scoreEl = document.getElementById('firedrill-resilience-score');
    const gradeEl = document.getElementById('firedrill-resilience-grade');
    const burnEl = document.getElementById('firedrill-monthly-burn');
    const runwayEl = document.getElementById('firedrill-current-runway');
    const hlvEl = document.getElementById('firedrill-hlv-shortfall');
    const simResilienceEl = document.getElementById('firedrill-simulated-resilience');

    const monthlyBurn = client.monthlyExpenses + client.monthlyEmi;
    const runway = monthlyBurn > 0 ? (client.liquidEmergencyFund / monthlyBurn).toFixed(1) : 0;
    const hlvGap = state.analysis.pillars?.Risk?.hlvGap || 0;

    if (scoreEl) {
      scoreEl.textContent = `${crisis.resilienceScore}%`;
      scoreEl.style.color = crisis.gradeColor;
    }
    if (gradeEl) {
      gradeEl.textContent = crisis.grade;
      gradeEl.style.color = crisis.gradeColor;
    }
    if (burnEl) burnEl.textContent = WealthCheckEngine.formatCurrency(monthlyBurn, curr);
    if (runwayEl) runwayEl.textContent = `${runway} Months`;
    if (hlvEl) hlvEl.textContent = WealthCheckEngine.formatCurrency(hlvGap, curr);

    // Compute simulation with all shields active
    const fortressCrisis = WealthCheckEngine.simulateCrisis(client, { boostRunway: true, addTerm: true, addSuperTopup: true });
    if (simResilienceEl) {
      simResilienceEl.textContent = `${crisis.resilienceScore}% → ${fortressCrisis.resilienceScore}% (FORTRESS)`;
    }

    // Render 4 Scenarios
    const gridEl = document.getElementById('firedrill-scenarios-grid');
    if (gridEl) {
      gridEl.innerHTML = crisis.scenarios.map(s => `
        <div class="p-5 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between hover:border-gold-primary/30 transition">
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded uppercase" style="background: ${s.color}20; color: ${s.color}; border: 1px solid ${s.color}40">${s.severity}</span>
            </div>
            <h4 class="text-sm font-bold text-white">${s.name}</h4>
            <p class="text-xs text-slate-300 mt-2 leading-relaxed">${s.detail}</p>
          </div>
          <button onclick="window.WealthAICopilot ? window.WealthAICopilot.open('Explain how to insulate my portfolio against the ${s.name.replace(/'/g, "\\'")} scenario.') : null" class="mt-4 text-[11px] text-gold-light hover:text-white flex items-center gap-1 font-semibold">
            <span>🛡️ Fix Vulnerability with Copilot</span> &rarr;
          </button>
        </div>
      `).join('');
    }
  }

  // ============================================================================
  // FLAGSHIP USP 2: RENDER HIDDEN WEALTH LEAKAGE SCANNER
  // ============================================================================
  function renderWealthLeakage() {
    if (!state.analysis) return;
    const client = state.clientData;
    const curr = client.currency;
    const leakage = WealthCheckEngine.auditWealthLeakage(client);

    const annualTotalEl = document.getElementById('leakage-total-annual');
    const fifteenYearEl = document.getElementById('leakage-total-15y');
    if (annualTotalEl) annualTotalEl.textContent = WealthCheckEngine.formatCurrency(leakage.totalAnnualLeakage, curr);
    if (fifteenYearEl) fifteenYearEl.textContent = WealthCheckEngine.formatCurrency(leakage.fifteenYearCompoundedDrain, curr);

    const containerEl = document.getElementById('leakage-items-container');
    if (containerEl) {
      if (!leakage.leakageItems || leakage.leakageItems.length === 0) {
        containerEl.innerHTML = `
          <div class="col-span-full p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center">
            <p class="text-sm font-bold text-emerald-400">Zero Hidden Fee or Cash Leakage Detected</p>
            <p class="text-xs text-slate-300 mt-1">Your current balance sheet shows no unforced mutual fund commission, lazy cash, or tax regime drag.</p>
          </div>
        `;
      } else {
        containerEl.innerHTML = leakage.leakageItems.map(item => `
        <div class="p-5 rounded-2xl bg-white/5 border border-white/10 flex flex-col justify-between hover:border-red-400/40 transition">
          <div>
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-bold text-slate-300">${item.title}</span>
              <span class="text-xs font-mono font-bold text-red-400">-${WealthCheckEngine.formatCurrency(item.annualDrag, curr)}/yr</span>
            </div>
            <p class="text-xs text-slate-400 leading-relaxed">${item.description}</p>
            <div class="my-3 p-2.5 rounded-xl bg-black/40 border border-white/5 text-[11px] text-slate-300">
              <strong class="text-gold-light block mb-0.5">Recommended Fiduciary Fix:</strong>
              ${item.fixAction}
            </div>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
            <span class="text-slate-400">15-Year Drain: <strong class="text-white font-mono">${WealthCheckEngine.formatCurrency(item.fifteenYearDrag, curr)}</strong></span>
            <button onclick="window.WealthAICopilot ? window.WealthAICopilot.open('Help me execute the fix for ${item.title.replace(/'/g, "\\'")}: ${item.fixAction.replace(/'/g, "\\'")}') : null" class="text-gold-light hover:underline font-semibold">
              Fix Now &rarr;
            </button>
          </div>
        </div>
      `).join('');
      }
    }
  }

  // ============================================================================
  // RENDER DEDICATED EXECUTIVE REPORT (GAMMA SLIDE-DECK FORMAT)
  // ============================================================================
  function renderExecutiveReport(analysis) {
    const reportContainer = document.getElementById('report-view-container');
    if (!reportContainer) return;

    const user = FirebaseSync.getCurrentUser();
    const isPro = user && (user.tier === 'pro' || user.tier === 'private_client');

    const c = analysis.client;
    const p = analysis.pillars;
    const curr = c.currency;
    const dateFormatted = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Update pro status badge on toolbar
    const proBadge = document.getElementById('report-pro-badge');
    if (proBadge) {
      if (isPro) {
        proBadge.textContent = 'Pro Verified';
        proBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      } else {
        proBadge.textContent = 'Free Preview';
        proBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30';
      }
    }

    // Render 9 Presentation-Grade Executive Slides
    reportContainer.innerHTML = `
      <!-- ================================================================== -->
      <!-- SLIDE 01: TITLE COVER & OVERALL HEALTH SCORE                       -->
      <!-- ================================================================== -->
      <section class="report-slide-card active" id="report-slide-1" data-slide="1">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Executive Wealth Dossier</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Confidential Wealth Assessment</span>
          <span class="slide-number-badge">Slide 01 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div class="lg:col-span-7 space-y-3">
              <div>
                <span class="text-[11px] font-bold tracking-widest uppercase text-gold-light">WealthCheck 360 Diagnostic</span>
                <h1 class="text-2xl md:text-4xl font-serif font-bold text-white tracking-tight mt-0.5">Personal Financial Health Report</h1>
                <p class="text-xs text-slate-300 mt-1 font-light">Comprehensive 360-degree diagnostic synthesis across 6 core pillars of household wealth.</p>
              </div>

              <!-- Client Metadata Card -->
              <div class="p-2.5 rounded-xl bg-white/5 border border-white/10 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span class="text-slate-400 text-[10px] block">Client Assessment</span>
                  <strong class="text-white font-medium text-xs">${c.clientName}</strong>
                </div>
                <div>
                  <span class="text-slate-400 text-[10px] block">Assessment Date</span>
                  <strong class="text-white font-medium text-xs">${dateFormatted}</strong>
                </div>
                <div>
                  <span class="text-slate-400 text-[10px] block">Wealth Cohort</span>
                  <strong class="text-gold-light font-medium text-xs">${analysis.tier.name}</strong>
                </div>
              </div>

              <!-- Health Score Callout -->
              <div class="p-3.5 rounded-xl bg-gradient-to-r from-gold-primary/15 via-gold-primary/5 to-transparent border border-gold-primary/30 flex items-center gap-4">
                <div class="relative w-20 h-20 flex-shrink-0 flex items-center justify-center">
                  <svg class="w-20 h-20 transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.1)" stroke-width="8" fill="none" />
                    <circle cx="50" cy="50" r="40" stroke="#6366F1" stroke-width="8" stroke-dasharray="251.2" stroke-dashoffset="${251.2 * (1 - Math.round(analysis.finalScore)/100)}" stroke-linecap="round" fill="none" />
                  </svg>
                  <div class="absolute inset-0 flex flex-col items-center justify-center">
                    <span class="text-xl font-bold font-mono text-white leading-none">${Math.round(analysis.finalScore)}</span>
                    <span class="text-[9px] text-slate-400">/ 100</span>
                  </div>
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded text-[11px] font-bold" style="background: ${analysis.gradeColor}20; color: ${analysis.gradeColor}; border: 1px solid ${analysis.gradeColor}40;">Grade ${analysis.grade}</span>
                    <span class="text-xs font-semibold text-slate-300">Overall Diagnostic Health</span>
                  </div>
                  <h3 class="text-sm font-bold text-white mt-1">${analysis.gradeLabel}</h3>
                  <p class="text-[11px] text-slate-300 mt-0.5">Solid equity momentum; unhedged mortality & succession gaps require immediate action.</p>
                </div>
              </div>
            </div>

            <!-- Slide Cover Visual Asset -->
            <div class="lg:col-span-5 flex flex-col items-center">
              <div class="relative w-full rounded-xl overflow-hidden border border-gold-primary/30 shadow-2xl bg-slate-900/80">
                <img src="assets/img_9.jpg" alt="WealthCheck 360 Executive Diagnostic" class="w-full h-40 md:h-44 object-cover object-center opacity-90">
                <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                  <div class="text-xs">
                    <span class="text-gold-light font-semibold uppercase tracking-wider text-[10px]">Private Wealth Executive Series</span>
                    <p class="text-white font-medium text-xs">Bespoke Wealth Diagnostic Dossier</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Introductory Narrative Thesis -->
          <div class="mt-3 p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300 leading-relaxed">
            This comprehensive financial health assessment analyzes five critical pillars of your wealth:
            <strong>Liquidity</strong>, <strong>Investment Hygiene</strong>, <strong>Tax Optimization</strong>, <strong>Risk Protection</strong>, and <strong>Legacy Readiness</strong>.
            While you have built impressive equity momentum (<strong>${WealthCheckEngine.formatCurrency(c.totalEquity, curr)}</strong>) and maintain strong operational liquidity,
            our diagnostic reveals critical vulnerabilities in <strong>pure term cover</strong> and <strong>estate succession</strong>.
            This dossier outlines the 4 high-priority moves required to fortify your financial foundation.
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 02: EXECUTIVE SUMMARY - THE BIG PICTURE                      -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-2" data-slide="2">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Executive Summary</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Pillar Synthesis</span>
          <span class="slide-number-badge">Slide 02 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div>
            <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Executive Summary: The Big Picture</h2>
            <p class="text-xs text-slate-300 mt-0.5">Synthesis of equity momentum against structural foundation vulnerabilities.</p>
          </div>

          <!-- Two-Column Contrast: Momentum vs Vulnerabilities -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
            <div class="stat-card-emerald">
              <div class="flex items-center gap-2 mb-1.5">
                <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
                <h3 class="text-xs font-bold text-emerald-300 uppercase tracking-wider">Your Momentum & Capital Strengths</h3>
              </div>
              <ul class="space-y-1.5 text-xs text-slate-200">
                <li class="flex items-start gap-1.5">
                  <span class="text-emerald-400 font-bold">✓</span>
                  <span><strong>Strong Emergency Buffer:</strong> ₹12.0L in liquid funds provides an 8.0-month runway, beating 6-month dual-income target.</span>
                </li>
                <li class="flex items-start gap-1.5">
                  <span class="text-emerald-400 font-bold">✓</span>
                  <span><strong>Solid Equity Compounding:</strong> ${WealthCheckEngine.formatCurrency(c.totalEquity, curr)} accumulated across core portfolios with steady monthly surplus.</span>
                </li>
              </ul>
            </div>

            <div class="stat-card-red">
              <div class="flex items-center gap-2 mb-1.5">
                <span class="w-2 h-2 rounded-full bg-red-400"></span>
                <h3 class="text-xs font-bold text-red-300 uppercase tracking-wider">Critical Vulnerabilities Requiring Action</h3>
              </div>
              <ul class="space-y-1.5 text-xs text-slate-200">
                <li class="flex items-start gap-1.5">
                  <span class="text-red-400 font-bold">⚠️</span>
                  <span><strong>₹3.5 Crore Life Cover Shortfall:</strong> Sole reliance on ₹50L corporate group cover leaves family vulnerable on career moves.</span>
                </li>
                <li class="flex items-start gap-1.5">
                  <span class="text-red-400 font-bold">⚠️</span>
                  <span><strong>18–24 Months Probate Court Risk:</strong> Zero registered Will and outdated nominees expose family assets to legal freeze.</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- 5 Horizontal Pillar Status Progress Meters -->
          <div class="space-y-2 p-3 rounded-xl bg-white/5 border border-white/10 my-1">
            <span class="text-[11px] font-bold text-gold-light uppercase tracking-wider block mb-1">Comprehensive 5-Pillar Health Scorecard</span>
            
            <div>
              <div class="flex justify-between text-[11px] font-medium">
                <span class="text-slate-200">1. Liquidity Resilience</span>
                <span class="text-emerald-400 font-mono font-bold">90% • Excellent Emergency Buffer (8.0 mo runway)</span>
              </div>
              <div class="pillar-meter-bar">
                <div class="pillar-meter-fill bg-emerald-400" style="width: 90%;"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] font-medium">
                <span class="text-slate-200">2. Investment Hygiene</span>
                <span class="text-amber-300 font-mono font-bold">65% • Needs Consolidation (62% 5-Stock Overlap)</span>
              </div>
              <div class="pillar-meter-bar">
                <div class="pillar-meter-fill bg-amber-400" style="width: 65%;"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] font-medium">
                <span class="text-slate-200">3. Tax Optimization</span>
                <span class="text-gold-light font-mono font-bold">45% • Efficiency Gaps (₹84,500/yr Tax Reclaim Available)</span>
              </div>
              <div class="pillar-meter-bar">
                <div class="pillar-meter-fill bg-yellow-400" style="width: 45%;"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] font-medium">
                <span class="text-slate-200">4. Risk & Insurance Protection</span>
                <span class="text-red-400 font-mono font-bold">40% • Severe Coverage Shortfall (₹3.50Cr HLV Gap)</span>
              </div>
              <div class="pillar-meter-bar">
                <div class="pillar-meter-fill bg-red-400" style="width: 40%;"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-[11px] font-medium">
                <span class="text-slate-200">5. Legacy Readiness</span>
                <span class="text-red-400 font-mono font-bold">20% • Planning Uninitiated (Probate Freeze Exposure)</span>
              </div>
              <div class="pillar-meter-bar">
                <div class="pillar-meter-fill bg-red-500" style="width: 20%;"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 03: PILLAR 1 - LIQUIDITY & EMERGENCY BUFFER                  -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-3" data-slide="3">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Pillar 1: Liquidity Resilience</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Runway Diagnostic</span>
          <span class="slide-number-badge">Slide 03 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Liquidity: Your Emergency Buffer</h2>
              <p class="text-xs text-slate-300 mt-0.5">Capital preservation & uninterrupted lifestyle runway.</p>
            </div>
            <span class="px-3 py-0.5 rounded-full text-xs font-bold badge-zone-green">Current Status: Green Zone</span>
          </div>

          <!-- 3 Big Metric Stat Ribbons -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 my-3">
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Liquid Emergency Reserve</span>
              <p class="text-xl font-bold font-mono text-white mt-0.5">${WealthCheckEngine.formatCurrency(c.liquidEmergencyFund, curr)}</p>
              <p class="text-[10px] text-slate-400">Savings accounts + Liquid funds</p>
            </div>

            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Monthly Household Burn</span>
              <p class="text-xl font-bold font-mono text-slate-200 mt-0.5">${WealthCheckEngine.formatCurrency(c.monthlyExpenses, curr)}</p>
              <p class="text-[10px] text-slate-400">Dual-income household expenses</p>
            </div>

            <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
              <span class="text-[10px] text-emerald-300 uppercase tracking-wider block">Uninterrupted Runway</span>
              <p class="text-xl font-bold font-mono text-emerald-400 mt-0.5">${p.Liquidity.actualRunwayMonths} Months</p>
              <p class="text-[10px] text-emerald-300/80">Surplus: +2.0 mo vs 6.0 mo dual-income target</p>
            </div>
          </div>

          <!-- Visual Asset + Structured Narrative Split -->
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center my-2">
            <div class="md:col-span-5">
              <div class="rounded-xl overflow-hidden border border-emerald-500/30 shadow-xl bg-slate-900/60">
                <img src="assets/img_71.jpg" alt="Liquidity Buffer Analysis" class="w-full h-32 object-cover">
                <div class="p-2 bg-black/40 text-[10px] text-slate-300">
                  <strong>Runway Assessment:</strong> Exceeds 6-month threshold, positioning you comfortably in the resilient Green Zone.
                </div>
              </div>
            </div>

            <div class="md:col-span-7 space-y-2.5">
              <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                <h4 class="text-[11px] font-bold text-gold-light uppercase tracking-wider">Why This Matters</h4>
                <p class="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  A robust liquid runway shields your high-growth equity investments from distress sales during career transitions or medical exigencies, preserving compounding momentum.
                </p>
              </div>

              <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <h4 class="text-[11px] font-bold text-emerald-300 uppercase tracking-wider">Actionable Advisory Recommendation</h4>
                <p class="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Maintain this ₹12 Lakhs strictly across high-yield auto-sweep bank accounts and instant-redemption liquid funds. Zero equity risk for emergency capital.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 04: PILLAR 2 - INVESTMENT HYGIENE & MEGA-CAP OVERLAP         -->
      <!-- ================================================================== -->
      <section class="report-slide-card relative ${!isPro ? 'gated-feature-container' : ''}" id="report-slide-4" data-slide="4">
        ${!isPro ? `
          <div class="gated-lock-overlay">
            <span class="text-3xl mb-2">🔒</span>
            <h4 class="text-base font-bold text-white">5-Stock Overlap Audit Gated</h4>
            <p class="text-xs text-slate-300 max-w-sm mt-1 text-center">Upgrade to Pro to unmask the exact stocks and portfolio duplication across your ${c.mfCount} mutual fund holdings.</p>
            <button onclick="window.AppRouter.selectPlan('pro')" class="btn-gold text-xs py-2 px-5 mt-4">Unlock with Pro Plan &rarr;</button>
          </div>
        ` : ''}

        <div class="${!isPro ? 'gated-feature-blur' : ''} flex-1 min-h-0 flex flex-col justify-between">
          <div class="slide-header-ribbon">
            <span class="slide-category-pill">✦ Pillar 2: Investment Hygiene</span>
            <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Portfolio Concentration Audit</span>
            <span class="slide-number-badge">Slide 04 / 09</span>
          </div>

          <div class="flex-1 min-h-0 flex flex-col justify-center">
            <div>
              <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Investment Hygiene: The Hidden Overlap Problem</h2>
              <p class="text-xs text-slate-300 mt-0.5">The "Illusion of Diversification" across 6 active bluechip mutual funds.</p>
            </div>

            <!-- Alert Callout Box -->
            <div class="my-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35">
              <div class="flex items-center gap-2">
                <span class="text-amber-400 text-sm">⚠️</span>
                <h3 class="text-xs font-bold text-amber-300">62% Capital Concentration in 5 Identical Stocks</h3>
              </div>
              <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                You hold 6 different Bluechip funds, but <strong>62% of your equity capital</strong> is duplicated across the exact same 5 corporations:
              </p>
              <!-- 5 Stock Chips -->
              <div class="flex flex-wrap gap-2 mt-2">
                <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-gold-primary/40 text-[11px] font-mono font-semibold text-gold-light">HDFC Bank (18.2%)</span>
                <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-gold-primary/40 text-[11px] font-mono font-semibold text-gold-light">Reliance Ind. (14.5%)</span>
                <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-gold-primary/40 text-[11px] font-mono font-semibold text-gold-light">ICICI Bank (12.1%)</span>
                <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-gold-primary/40 text-[11px] font-mono font-semibold text-gold-light">TCS (9.8%)</span>
                <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-gold-primary/40 text-[11px] font-mono font-semibold text-gold-light">Infosys (7.4%)</span>
              </div>
            </div>

            <!-- Asset Allocation Visual Comparison Bar -->
            <div class="my-2.5 p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold text-gold-light uppercase tracking-wider">Asset Allocation vs Age ${c.clientAge} Benchmark</span>
                <span class="text-[10px] text-slate-400">Current: 85% Equity Heavy</span>
              </div>

              <!-- Current Allocation Bar -->
              <div>
                <div class="flex justify-between text-[10px] text-slate-300 mb-0.5">
                  <span>Current Portfolio</span>
                  <span class="font-mono text-amber-300">85% Equity • 15% Debt</span>
                </div>
                <div class="w-full h-4 rounded-lg bg-white/10 overflow-hidden flex font-mono text-[9px] text-black font-bold">
                  <div style="width: 85%;" class="bg-amber-400 flex items-center justify-center">85% Equity</div>
                  <div style="width: 15%;" class="bg-blue-400 flex items-center justify-center">15%</div>
                </div>
              </div>

              <!-- Recommended Benchmark Bar -->
              <div>
                <div class="flex justify-between text-[10px] text-slate-300 mb-0.5">
                  <span>Recommended Benchmark (Age 38)</span>
                  <span class="font-mono text-emerald-400">70% Equity • 20% Debt • 10% Gold</span>
                </div>
                <div class="w-full h-4 rounded-lg bg-white/10 overflow-hidden flex font-mono text-[9px] text-black font-bold">
                  <div style="width: 70%;" class="bg-emerald-400 flex items-center justify-center">70% Equity</div>
                  <div style="width: 20%;" class="bg-blue-400 flex items-center justify-center">20% Debt</div>
                  <div style="width: 10%;" class="bg-yellow-300 flex items-center justify-center">10% Gold</div>
                </div>
              </div>
            </div>

            <div class="p-2.5 rounded-xl bg-gold-primary/10 border border-gold-primary/30 text-xs text-gold-light">
              💡 <strong>Advisory Move:</strong> Consolidate your 6 active funds into 2 low-cost index funds (1 Large-Cap + 1 Midcap). Saves ~0.75% in annual TER and removes duplicated risk.
            </div>
          </div>

          <div class="slide-footer-ribbon">
            <span>Client: ${c.clientName} • Confidential</span>
            <span>WealthCheck 360 Executive Diagnostic Dossier</span>
          </div>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 05: PILLAR 3 - TAX OPTIMIZATION & LTCG HARVESTING            -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-5" data-slide="5">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Pillar 3: Tax Optimization</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Tax Alpha Synthesis</span>
          <span class="slide-number-badge">Slide 05 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Tax Optimization: Your "Free Money" Opportunity</h2>
              <p class="text-xs text-slate-300 mt-0.5">Dual-regime arbitrage & legal tax harvesting strategies.</p>
            </div>
            <span class="px-3 py-0.5 rounded-full text-xs font-bold bg-gold-primary/20 text-gold-light border border-gold-primary/40">${WealthCheckEngine.formatCurrency(p.Tax.annualSavings, curr)} / Year Reclaimable</span>
          </div>

          <!-- Dual Optimization Cards -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
            <!-- Card 1: Tax Regime Migration -->
            <div class="stat-card-gold flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-bold text-gold-light uppercase tracking-wider">Regime Migration Arbitrage</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-gold-primary/20 text-gold-light">Switch Recommended</span>
                </div>
                <h3 class="text-sm font-bold text-white mt-1">Old to New Tax Regime Switch</h3>
                <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                  At your gross income of ${WealthCheckEngine.formatCurrency(c.monthlyIncome * 12, curr)}, expanded standard deductions (₹75k) and lower slab rates yield an immediate net cash saving.
                </p>
              </div>
              <div class="mt-2.5 pt-2 border-t border-gold-primary/20 flex items-baseline justify-between">
                <span class="text-[11px] text-slate-400">Annual Cash Reclaim:</span>
                <span class="text-base font-bold font-mono text-gold-light">${WealthCheckEngine.formatCurrency(p.Tax.annualSavings, curr)} / yr</span>
              </div>
            </div>

            <!-- Card 2: Section 112A LTCG Tax Harvesting -->
            <div class="stat-card-emerald flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">Section 112A Stepping</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300">0% Tax Rate</span>
                </div>
                <h3 class="text-sm font-bold text-white mt-1">Annual LTCG Tax Harvesting</h3>
                <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                  You have ${WealthCheckEngine.formatCurrency(c.unrealizedLtcg, curr)} in unrealized LTCG. Selling and repurchasing <strong>${WealthCheckEngine.formatCurrency(p.Tax.harvestableLtcg, curr)}</strong> before March 31st steps up your cost basis with zero tax.
                </p>
              </div>
              <div class="mt-2.5 pt-2 border-t border-emerald-500/20 flex items-baseline justify-between">
                <span class="text-[11px] text-slate-400">Tax Exemption Captured:</span>
                <span class="text-base font-bold font-mono text-emerald-400">₹1,25,000 at 0% Tax</span>
              </div>
            </div>
          </div>

          <!-- 10-Year Compounding Wealth Alpha Banner with Embedded Asset -->
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3 my-2">
            <img src="assets/img_127.jpg" alt="Tax Alpha Compounding" class="w-24 h-16 object-cover rounded-lg border border-gold-primary/30 flex-shrink-0">
            <div>
              <h4 class="text-[11px] font-bold text-gold-light uppercase tracking-wider">10-Year Compounded Wealth Alpha</h4>
              <p class="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Reinvesting the <strong>${WealthCheckEngine.formatCurrency(p.Tax.annualSavings, curr)}/year</strong> reclaimed tax into equity funds compounding at 10% CAGR generates an additional <strong>${WealthCheckEngine.formatCurrency(p.Tax.tenYearCompoundedTaxBenefit, curr)}</strong> of net wealth over 10 years.
              </p>
            </div>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 06: PILLAR 4 - RISK PROTECTION & TRUE HLV GAP                -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-6" data-slide="6">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Pillar 4: Risk Protection</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Human Life Value Audit</span>
          <span class="slide-number-badge">Slide 06 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Risk Protection: The Critical Insurance Gap</h2>
              <p class="text-xs text-slate-300 mt-0.5">Human Life Value (HLV) calculation & employer policy fragility.</p>
            </div>
            <span class="px-3 py-0.5 rounded-full text-xs font-bold badge-zone-red">Critical Protection Shortfall</span>
          </div>

          <!-- HLV Shortfall Comparison Infographic Grid -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">True HLV Family Need</span>
              <p class="text-xl font-bold font-mono text-white mt-0.5">${WealthCheckEngine.formatCurrency(p.Risk.requiredHlv, curr)}</p>
              <p class="text-[10px] text-slate-400">Income replacement + liabilities</p>
            </div>

            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Current Corporate Cover</span>
              <p class="text-xl font-bold font-mono text-slate-300 mt-0.5">${WealthCheckEngine.formatCurrency(c.employerInsurance, curr)}</p>
              <p class="text-[10px] text-amber-400">⚠️ Expires on last working day</p>
            </div>

            <div class="p-3 rounded-xl bg-red-500/10 border border-red-500/35">
              <span class="text-[10px] text-red-300 uppercase tracking-wider block">Unhedged Protection Gap</span>
              <p class="text-xl font-bold font-mono text-red-400 mt-0.5">${WealthCheckEngine.formatCurrency(p.Risk.hlvGap, curr)}</p>
              <p class="text-[10px] text-red-300/80">87.5% of family requirement unprotected</p>
            </div>
          </div>

          <!-- Two Strategic Warning Panels -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-2">
            <div class="stat-card-red">
              <h3 class="text-[11px] font-bold text-red-300 uppercase tracking-wider">The Myth of Corporate Group Cover</h3>
              <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                Employer group term policies terminate immediately upon job transition or sabbatical.
                Relying on corporate insurance leaves your family unprotected precisely when buying fresh coverage is most expensive due to age jumps and medical underwriting.
              </p>
            </div>

            <div class="stat-card-amber">
              <h3 class="text-[11px] font-bold text-amber-300 uppercase tracking-wider">Health Insurance: Super Top-Up Strategy</h3>
              <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                Your employer provides ₹10.0L in health cover. High-cost medical emergencies can quickly breach this cap.
                <strong>Recommendation:</strong> Add an independent <strong>₹20.0L Super Top-Up policy</strong> (~₹15k/yr) with a ₹10L deductible to secure comprehensive family coverage.
              </p>
            </div>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 07: PILLAR 5 - LEGACY READINESS & PROBATE HAZARD             -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-7" data-slide="7">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Pillar 5: Estate & Legacy</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Succession Diagnostic</span>
          <span class="slide-number-badge">Slide 07 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Legacy Readiness: Protecting Your Family's Future</h2>
              <p class="text-xs text-slate-300 mt-0.5">Nominee verification & probate court delay exposure.</p>
            </div>
            <span class="px-3 py-0.5 rounded-full text-xs font-bold badge-zone-red">Legacy Score: 20% (Hazard)</span>
          </div>

          <!-- Urgent Crimson Hazard Box -->
          <div class="p-3 rounded-xl bg-red-500/15 border border-red-500/40 my-3">
            <div class="flex items-center gap-2">
              <span class="text-red-400 text-sm">⚠️</span>
              <h3 class="text-xs font-bold text-red-300">The Cost of Inaction: 18–24 Months Probate Court Delay</h3>
            </div>
            <p class="text-xs text-slate-300 mt-1 leading-relaxed">
              Nominees are merely custodians, not legal owners.
              Without an executed and registered Will, bank accounts, Demat folios, and properties can remain legally frozen for <strong>18 to 24 months</strong> while succession certificates are litigated in civil court.
            </p>
          </div>

          <!-- Nominee Audit Grid -->
          <div class="p-2.5 rounded-xl bg-white/5 border border-white/10 my-2">
            <span class="text-[10px] font-bold text-gold-light uppercase tracking-wider block mb-2">Institutional Nominee Audit Findings</span>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div class="p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                <span class="text-red-300 font-bold block text-[11px]">❌ 2 Bank Accounts</span>
                <span class="text-slate-300 text-[10px] block">Zero nominees designated on file.</span>
              </div>
              <div class="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <span class="text-amber-300 font-bold block text-[11px]">⚠️ 1 Demat Account</span>
                <span class="text-slate-300 text-[10px] block">Outdated nominee listing (parents instead of spouse).</span>
              </div>
              <div class="p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                <span class="text-red-300 font-bold block text-[11px]">❌ Zero Registered Will</span>
                <span class="text-slate-300 text-[10px] block">No legal testament created for asset succession.</span>
              </div>
            </div>
          </div>

          <!-- 3-Step Succession Protocol -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 my-2">
            <div class="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] font-bold text-gold-light font-mono">01</span>
              <h4 class="text-xs font-bold text-white mt-0.5">Update All Nominees</h4>
              <p class="text-[10px] text-slate-300 mt-0.5">Designate spouse as 100% primary nominee across all bank & Demat folios within 14 days.</p>
            </div>
            <div class="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] font-bold text-gold-light font-mono">02</span>
              <h4 class="text-xs font-bold text-white mt-0.5">Draft & Register Will</h4>
              <p class="text-[10px] text-slate-300 mt-0.5">Document asset division, guardianship for minor children, and assign an executor.</p>
            </div>
            <div class="p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] font-bold text-gold-light font-mono">03</span>
              <h4 class="text-xs font-bold text-white mt-0.5">Annual Review</h4>
              <p class="text-[10px] text-slate-300 mt-0.5">Review and synchronize beneficiary designations every 12 months or after major life events.</p>
            </div>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 08: LIFESTYLE POTENTIAL & SAVINGS RATE ANALYSIS              -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-8" data-slide="8">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Cohort Benchmarking</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Wealth Velocity</span>
          <span class="slide-number-badge">Slide 08 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div>
            <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Lifestyle Potential & Savings Rate: Your Wealth Capacity</h2>
            <p class="text-xs text-slate-300 mt-0.5">Peer benchmarking against ${analysis.tier.name} cohort (${WealthCheckEngine.formatCurrency(c.monthlyIncome * 12, curr)} gross income).</p>
          </div>

          <!-- 3 Big Metric Comparison Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 my-3 text-center">
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Your Savings Rate</span>
              <p class="text-2xl font-bold font-mono text-white mt-0.5">${analysis.savings.currentSavingsRate}%</p>
              <p class="text-[10px] text-slate-400">Good baseline discipline</p>
            </div>

            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Peer Cohort Average</span>
              <p class="text-2xl font-bold font-mono text-slate-300 mt-0.5">${analysis.tier.peerSavingsRate}%</p>
              <p class="text-[10px] text-slate-400">Cohort benchmark rate</p>
            </div>

            <div class="p-3 rounded-xl bg-gold-primary/10 border border-gold-primary/30">
              <span class="text-[10px] text-gold-light uppercase tracking-wider block">Optimal Target Rate</span>
              <p class="text-2xl font-bold font-mono text-gold-light mt-0.5">${analysis.tier.optimalSavingsRate}%</p>
              <p class="text-[10px] text-gold-light/80">Accelerated Financial Freedom</p>
            </div>
          </div>

          <!-- Visual Horizontal Bar Scale -->
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 my-2 space-y-1">
            <div class="flex justify-between text-[11px] text-slate-300">
              <span>Savings Rate Progress vs Potential</span>
              <span class="font-mono text-gold-light">Current: 28% ➔ Target: 45%</span>
            </div>
            <div class="w-full h-3.5 rounded-full bg-white/10 overflow-hidden relative">
              <div class="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 rounded-full" style="width: ${(analysis.savings.currentSavingsRate / 50) * 100}%;"></div>
            </div>
            <div class="flex justify-between text-[9px] text-slate-400 font-mono">
              <span>0%</span>
              <span>28% (You)</span>
              <span>35% (Peer Avg)</span>
              <span>45% (Optimal)</span>
              <span>50%</span>
            </div>
          </div>

          <!-- Lifestyle Creep Diagnostic Callout -->
          <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 my-2">
            <h4 class="text-[11px] font-bold text-amber-300 uppercase tracking-wider">Lifestyle Creep Warning: Discretionary Spending Drift</h4>
            <p class="text-xs text-slate-300 mt-1 leading-relaxed">
              Over the past 24 months, discretionary expenditures (travel, dining out, lifestyle upgrades) grew <strong>15% faster</strong> than household income.
              Automating an additional 5%–7% sweep-in SIP on salary day redirects leakage into compounding assets without degrading living standards, adding <strong>₹30+ Lakhs</strong> within 5 years.
            </p>
          </div>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>

      <!-- ================================================================== -->
      <!-- SLIDE 09: 360 ACTION ROADMAP & ADVISORY ATTESTATION                -->
      <!-- ================================================================== -->
      <section class="report-slide-card" id="report-slide-9" data-slide="9">
        <div class="slide-header-ribbon">
          <span class="slide-category-pill">✦ Strategic Execution Roadmap</span>
          <span class="hidden sm:inline-block text-[11px] uppercase tracking-widest text-slate-400 font-mono">Execution Milestones</span>
          <span class="slide-number-badge">Slide 09 / 09</span>
        </div>

        <div class="flex-1 min-h-0 flex flex-col justify-center">
          <div>
            <h2 class="text-xl md:text-2xl font-serif font-bold text-white">Your Prioritized 360 Action Roadmap</h2>
            <p class="text-xs text-slate-300 mt-0.5">Four strategic moves ranked by urgency and financial impact.</p>
          </div>

          <!-- 4 Prioritized Action Cards -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
            <!-- Move 1 -->
            <div class="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <span class="px-2 py-0.5 rounded text-[9px] font-bold bg-red-500 text-white uppercase">Move 01 • HIGH PRIORITY</span>
                  <span class="text-[10px] font-mono text-slate-300">Within 30 Days</span>
                </div>
                <h3 class="text-xs font-bold text-white">Purchase ₹3.5 Crore Term Life Insurance</h3>
                <p class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Close the critical HLV shortfall with an independent 30-year pure term policy to eliminate reliance on corporate cover.
                </p>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-400 mt-2 pt-1.5 border-t border-red-500/20">
                <span>🛠️ Effort: <strong>2–3 Hours</strong></span>
                <span>🏷️ Pillar: <strong>Risk Protection</strong></span>
              </div>
            </div>

            <!-- Move 2 -->
            <div class="p-3 rounded-xl bg-gold-primary/10 border border-gold-primary/30 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <span class="px-2 py-0.5 rounded text-[9px] font-bold bg-gold-primary text-white uppercase">Move 02 • HIGH PRIORITY</span>
                  <span class="text-[10px] font-mono text-slate-300">Before April 2026</span>
                </div>
                <h3 class="text-xs font-bold text-white">Switch to New Tax Regime & Set Up NPS</h3>
                <p class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Migrate tax filing to New Regime and leverage Section 80CCD NPS. Reclaims ₹84,500/yr (₹8.45 Lakhs 10-yr cashflow).
                </p>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-400 mt-2 pt-1.5 border-t border-gold-primary/20">
                <span>🛠️ Effort: <strong>1–2 Hours</strong></span>
                <span>🏷️ Pillar: <strong>Tax Alpha</strong></span>
              </div>
            </div>

            <!-- Move 3 -->
            <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <span class="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-black uppercase">Move 03 • MEDIUM PRIORITY</span>
                  <span class="text-[10px] font-mono text-slate-300">Within 60 Days</span>
                </div>
                <h3 class="text-xs font-bold text-white">Consolidate 6 Mutual Funds into 2</h3>
                <p class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Eliminate 62% concentration in 5 identical stocks. Consolidate into 2 broad index funds, saving ~0.75% TER.
                </p>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-400 mt-2 pt-1.5 border-t border-amber-500/20">
                <span>🛠️ Effort: <strong>3–4 Hours</strong></span>
                <span>🏷️ Pillar: <strong>Investment Hygiene</strong></span>
              </div>
            </div>

            <!-- Move 4 -->
            <div class="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <span class="px-2 py-0.5 rounded text-[9px] font-bold bg-purple-500 text-white uppercase">Move 04 • MEDIUM PRIORITY</span>
                  <span class="text-[10px] font-mono text-slate-300">Within 45 Days</span>
                </div>
                <h3 class="text-xs font-bold text-white">Update Nominees & Register Will</h3>
                <p class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Designate spouse as 100% primary nominee on 2 bank folios & Demat. Register a Will to prevent 18–24 mo probate freeze.
                </p>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-400 mt-2 pt-1.5 border-t border-purple-500/20">
                <span>🛠️ Effort: <strong>2 Hours</strong></span>
                <span>🏷️ Pillar: <strong>Legacy Readiness</strong></span>
              </div>
            </div>
          </div>

          <!-- Private Wealth Advisory Attestation Box -->
          <div class="p-3 rounded-xl bg-black/40 border border-gold-primary/30 flex items-center justify-between gap-3 my-2">
            <div class="space-y-0.5">
              <span class="text-[9px] font-bold tracking-widest uppercase text-gold-light">Senior Wealth Advisory Specialist Attestation</span>
              <h4 class="text-xs font-bold text-white">WealthCheck 360 Diagnostic Advisory Attestation</h4>
              <p class="text-[10px] text-slate-300 max-w-xl leading-relaxed">
                Synthesized using comprehensive wealth management planning standards. Schedule a review within 30 days to track milestones.
              </p>
            </div>
            <div class="text-right flex-shrink-0">
              <div class="inline-block p-1.5 rounded-lg bg-white/5 border border-gold-primary/30 font-mono text-[9px] text-gold-light">
                <span>ID: WC360-2025-RP</span><br>
                <span class="text-slate-400">PRO VERIFIED</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Slide 9 Bottom Action Buttons (no-print) -->
        <div class="mt-3 flex flex-wrap items-center justify-center gap-3 no-print">
          <button id="btn-report-bottom-print" class="btn-gold flex items-center gap-2 text-xs py-2 px-4">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
            ${isPro ? 'Print / Save as PDF Dossier (All 9 Slides)' : 'Unlock PDF Export (Pro Plan)'}
          </button>
          <button onclick="window.AppRouter.showView('dashboard')" class="btn-outline text-xs py-2 px-3 text-slate-300 hover:text-white">
            &larr; Return to 360 Cockpit
          </button>
        </div>

        <div class="slide-footer-ribbon">
          <span>Client: ${c.clientName} • Confidential</span>
          <span>WealthCheck 360 Executive Diagnostic Dossier</span>
        </div>
      </section>
    `;

    // Render Jump Pills & Wire Up Navigation Handlers
    renderSlideJumpPills();
    initReportSlideNavigation();

    // Wire up Slide 9 bottom print button
    const bottomPrintBtn = document.getElementById('btn-report-bottom-print');
    if (bottomPrintBtn) {
      if (isPro) {
        bottomPrintBtn.onclick = () => triggerPrintReport();
      } else {
        bottomPrintBtn.onclick = () => AppRouter.triggerUpgradeGate('Executive PDF Dossier Export', 'Downloadable and printable 9-section presentation dossiers are included in the Pro Wealth Report (₹799 one-time).', 'pro');
      }
    }
  }

  // Master Print Dossier Dispatcher (Ensures all 9 slides are active & paginated)
  function triggerPrintReport() {
    const reportContainer = document.getElementById('report-view-container');
    const wasSlides = reportContainer?.classList.contains('presentation-mode-active');

    // Unhide and activate all 9 slides for print rendering
    if (reportContainer) {
      reportContainer.classList.remove('presentation-mode-active');
      reportContainer.querySelectorAll('.report-slide-card').forEach(slide => {
        slide.classList.add('active');
        slide.style.display = 'flex';
      });
    }

    // Trigger native browser print
    setTimeout(() => {
      window.print();
      // Restore presentation slide mode if user was in slide mode
      setTimeout(() => {
        if (wasSlides && state.reportMode === 'slides') {
          reportContainer?.classList.add('presentation-mode-active');
          goToSlide(state.reportSlide || 1);
        }
      }, 600);
    }, 60);
  }

  // Global browser beforeprint / afterprint safety handlers (for Cmd+P shortcut)
  window.addEventListener('beforeprint', () => {
    const reportContainer = document.getElementById('report-view-container');
    if (reportContainer) {
      reportContainer.classList.remove('presentation-mode-active');
      reportContainer.querySelectorAll('.report-slide-card').forEach(slide => {
        slide.classList.add('active');
        slide.style.display = 'flex';
      });
    }
  });

  window.addEventListener('afterprint', () => {
    const reportContainer = document.getElementById('report-view-container');
    if (reportContainer && state.reportMode === 'slides') {
      reportContainer.classList.add('presentation-mode-active');
      goToSlide(state.reportSlide || 1);
    }
  });

  // ============================================================================
  // SLIDE PRESENTATION NAVIGATION CONTROLS
  // ============================================================================
  const SLIDE_TITLES = [
    'Cover', 'Summary', 'Liquidity', 'Hygiene', 'Tax Alpha', 'Risk & HLV', 'Legacy', 'Lifestyle', 'Roadmap'
  ];

  function renderSlideJumpPills() {
    const pillsContainer = document.getElementById('slide-jump-pills');
    if (!pillsContainer) return;

    pillsContainer.innerHTML = SLIDE_TITLES.map((title, idx) => {
      const slideNum = idx + 1;
      const isActive = state.reportSlide === slideNum;
      return `
        <button class="slide-jump-pill ${isActive ? 'active' : ''}" data-slide="${slideNum}">
          <span class="text-gold-light/60 font-mono text-[10px] mr-1">${slideNum < 10 ? '0' + slideNum : slideNum}</span>
          <span>${title}</span>
        </button>
      `;
    }).join('');

    pillsContainer.querySelectorAll('.slide-jump-pill').forEach(btn => {
      btn.onclick = () => {
        const slideNum = parseInt(btn.dataset.slide, 10);
        goToSlide(slideNum);
      };
    });
  }

  function goToSlide(slideNum) {
    if (slideNum < 1) slideNum = 1;
    if (slideNum > 9) slideNum = 9;
    state.reportSlide = slideNum;

    // In slide presentation mode, update active slide
    const cards = document.querySelectorAll('.report-slide-card');
    cards.forEach(card => {
      const isTarget = parseInt(card.dataset.slide, 10) === slideNum;
      card.classList.toggle('active', isTarget);
      if (isTarget && state.reportMode === 'deck') {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    // Update jump pills
    document.querySelectorAll('.slide-jump-pill').forEach(pill => {
      pill.classList.toggle('active', parseInt(pill.dataset.slide, 10) === slideNum);
    });

    // Update indicator
    const indicator = document.getElementById('current-slide-indicator');
    if (indicator) {
      indicator.textContent = `Slide ${slideNum} of 9`;
    }

    // Update prev/next disabled state
    const prevBtn = document.getElementById('btn-prev-slide');
    const nextBtn = document.getElementById('btn-next-slide');
    if (prevBtn) prevBtn.disabled = slideNum === 1;
    if (nextBtn) nextBtn.disabled = slideNum === 9;
  }

  function setReportMode(mode) {
    state.reportMode = mode;
    const container = document.getElementById('report-view-container');
    const btnSlides = document.getElementById('btn-report-mode-slides');
    const btnDeck = document.getElementById('btn-report-mode-deck');
    const navControls = document.getElementById('report-slide-nav-controls');

    if (mode === 'slides') {
      container?.classList.add('presentation-mode-active');
      btnSlides?.classList.add('bg-gold-primary', 'text-white');
      btnSlides?.classList.remove('text-slate-300');
      btnDeck?.classList.remove('bg-gold-primary', 'text-white');
      btnDeck?.classList.add('text-slate-300');
      if (navControls) navControls.style.display = 'flex';
      goToSlide(state.reportSlide || 1);
    } else {
      container?.classList.remove('presentation-mode-active');
      btnDeck?.classList.add('bg-gold-primary', 'text-white');
      btnDeck?.classList.remove('text-slate-300');
      btnSlides?.classList.remove('bg-gold-primary', 'text-white');
      btnSlides?.classList.add('text-slate-300');
      if (navControls) navControls.style.display = 'none';
      document.querySelectorAll('.report-slide-card').forEach(c => c.classList.remove('active'));
    }
  }

  function initReportSlideNavigation() {
    const btnSlides = document.getElementById('btn-report-mode-slides');
    const btnDeck = document.getElementById('btn-report-mode-deck');
    const prevBtn = document.getElementById('btn-prev-slide');
    const nextBtn = document.getElementById('btn-next-slide');

    if (btnSlides) btnSlides.onclick = () => setReportMode('slides');
    if (btnDeck) btnDeck.onclick = () => setReportMode('deck');
    if (prevBtn) prevBtn.onclick = () => goToSlide((state.reportSlide || 1) - 1);
    if (nextBtn) nextBtn.onclick = () => goToSlide((state.reportSlide || 1) + 1);

    // Keyboard arrow keys for slide navigation if in report view
    window.onkeydown = (e) => {
      if (state.currentRoute === 'report' && state.reportMode === 'slides') {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          goToSlide((state.reportSlide || 1) + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          goToSlide((state.reportSlide || 1) - 1);
        }
      }
    };
  }

  // Firebase Modal Helpers
  function openFirebaseModal() {
    const modal = document.getElementById('firebase-config-modal') || document.getElementById('supabase-config-modal');
    if (modal) {
      const keyEl = document.getElementById('cfg-firebase-key');
      const projEl = document.getElementById('cfg-firebase-project');
      const domEl = document.getElementById('cfg-firebase-domain');

      if (keyEl && FirebaseSync.config.apiKey) keyEl.value = FirebaseSync.config.apiKey;
      if (projEl && FirebaseSync.config.projectId) projEl.value = FirebaseSync.config.projectId;
      if (domEl && FirebaseSync.config.authDomain) domEl.value = FirebaseSync.config.authDomain;

      modal.classList.add('active');
    }
  }

  function closeFirebaseModal() {
    const modal = document.getElementById('firebase-config-modal') || document.getElementById('supabase-config-modal');
    if (modal) modal.classList.remove('active');
  }

  // Backward compatibility aliases
  function openSupabaseModal() { openFirebaseModal(); }
  function closeSupabaseModal() { closeFirebaseModal(); }

  // Toast Notification
  function showToast(message, type = 'info') {
    const toast = document.getElementById('app-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-2xl transition-all duration-300 transform translate-y-0 opacity-100 ${type === 'error' ? 'bg-red-500 text-white' : 'bg-gold-primary text-white border border-indigo-300/30'}`;
    setTimeout(() => {
      toast.className = 'fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-2xl transition-all duration-300 transform translate-y-12 opacity-0 pointer-events-none';
    }, 3500);
  }
  window.showToast = showToast;

  // Boot on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
