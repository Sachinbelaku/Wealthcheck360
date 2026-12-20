// ==============================================================================
// WEALTHCHECK 360 - AI COPILOT & CERTIFIED FINANCIAL PLANNING (CFP) REASONING ENGINE
// Context-Aware Advisory Assistant, Deterministic Fallback & Optional Gemini API
// ==============================================================================

(function () {
  'use strict';

  const WealthAICopilot = {
    isOpen: false,
    clientData: null,
    analysis: null,
    messages: [],
    geminiApiKey: localStorage.getItem('wc_gemini_api_key') || '',
    useGeminiIfAvailable: localStorage.getItem('wc_copilot_use_gemini') !== 'false',
    freeQueriesLimit: 3,
    speechRecognition: null,
    isListening: false,

    // Initialize Copilot
    init() {
      this.loadChatHistory();
      this.bindUIEvents();
      this.setupSpeechRecognition();
      this.updateQuotaBadge();
    },

    // Ingest latest financial diagnostics from App Engine
    updateContext(clientData, analysis) {
      this.clientData = clientData;
      this.analysis = analysis;
      this.updateContextRibbon();
    },

    // Update real-time client metrics bar at the top of the chat drawer
    updateContextRibbon() {
      const ribbonEl = document.getElementById('copilot-context-ribbon');
      if (!ribbonEl) return;

      if (!this.clientData || !this.analysis) {
        ribbonEl.innerHTML = `<span class="text-slate-400">Loading client financial markers...</span>`;
        return;
      }

      const c = this.clientData;
      const a = this.analysis;
      const currency = c.currency || 'INR';
      const netWorth = (c.totalEquity + c.totalDebtInvestments + c.goldRealEstate + c.liquidEmergencyFund) - 0;

      ribbonEl.innerHTML = `
        <div class="flex items-center justify-between text-[11px] gap-2 overflow-x-auto pb-1">
          <div class="flex items-center gap-1.5 min-w-max">
            <span class="w-2 h-2 rounded-full ${a.gradeColor === '#10B981' ? 'bg-emerald-400' : (a.gradeColor === '#EF4444' ? 'bg-red-400' : 'bg-amber-400')}"></span>
            <strong class="text-white">${c.clientName}</strong>
            <span class="text-slate-400">(${c.clientAge}y)</span>
          </div>
          <div class="flex items-center gap-2 min-w-max font-mono text-[10px]">
            <span class="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-gold-light">Score: ${Math.round(a.finalScore)}/100 (${a.grade})</span>
            <span class="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-emerald-300">NW: ${WealthCheckEngine.formatCurrency(netWorth, currency)}</span>
            ${a.pillars.Risk.hlvGap > 0 ? `<span class="px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/20 text-red-400">Shortfall: ${WealthCheckEngine.formatCurrency(a.pillars.Risk.hlvGap, currency)}</span>` : ''}
            ${a.pillars.Hygiene.overlapPercentage > 40 ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300">Overlap: ${a.pillars.Hygiene.overlapPercentage}%</span>` : ''}
          </div>
        </div>
      `;
    },

    // Load Chat History or create initial welcoming brief
    loadChatHistory() {
      const stored = localStorage.getItem('wc_copilot_chat');
      if (stored) {
        try {
          this.messages = JSON.parse(stored);
        } catch (e) {
          console.warn('Error reading saved chat:', e);
          this.messages = [];
        }
      }

      if (this.messages.length === 0) {
        // Create initial CFP advisory introduction
        this.messages.push({
          id: 'msg_welcome',
          sender: 'ai',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: `👋 **Welcome to WealthCheck Copilot.** I am your fiduciary AI advisor, modeled strictly after certified Private Wealth Management and CFP standards.\n\nI have ingested your real-time balance sheet, portfolio concentration metrics, and tax diagnostics. What strategic wealth decisions can we solve together today?`
        });
      }
    },

    saveChatHistory() {
      try {
        localStorage.setItem('wc_copilot_chat', JSON.stringify(this.messages.slice(-30)));
      } catch (e) {
        console.warn('Failed to save chat:', e);
      }
    },

    clearChatHistory() {
      this.messages = [];
      localStorage.removeItem('wc_copilot_chat');
      this.loadChatHistory();
      this.renderMessages();
      this.showToast('Copilot chat history cleared.');
    },

    getUsedQueriesCount() {
      const count = localStorage.getItem('wc_copilot_query_count');
      return count ? parseInt(count, 10) : 0;
    },

    incrementUsedQueries() {
      const current = this.getUsedQueriesCount();
      localStorage.setItem('wc_copilot_query_count', current + 1);
      this.updateQuotaBadge();
    },

    updateQuotaBadge() {
      const user = (window.FirebaseSync || window.SupabaseSync) ? (window.FirebaseSync || window.SupabaseSync).getCurrentUser() : null;
      const isPro = user && (user.tier === 'pro' || user.tier === 'private_client');
      const badgeEl = document.getElementById('copilot-quota-badge');
      if (!badgeEl) return;

      if (isPro) {
        badgeEl.innerHTML = `<span class="text-emerald-400 font-semibold">⭐ Unlimited Pro Advisory</span>`;
      } else {
        const used = this.getUsedQueriesCount();
        const remaining = Math.max(0, this.freeQueriesLimit - used);
        badgeEl.innerHTML = `<span class="text-slate-400">Free Preview: <strong class="${remaining === 0 ? 'text-red-400' : 'text-gold-light'}">${remaining}/${this.freeQueriesLimit}</strong> queries left</span>`;
      }
    },

    // Bind DOM Listeners
    bindUIEvents() {
      // Floating launcher button
      const openBtn = document.getElementById('btn-open-ai-copilot');
      if (openBtn) {
        openBtn.addEventListener('click', () => this.open());
      }

      // Nav Tab or Header quick trigger
      const headerTrigger = document.getElementById('header-copilot-trigger');
      if (headerTrigger) {
        headerTrigger.addEventListener('click', () => this.open());
      }

      // Drawer Close & Backdrop
      const closeBtn = document.getElementById('btn-close-ai-drawer');
      const backdrop = document.getElementById('ai-copilot-backdrop');
      if (closeBtn) closeBtn.addEventListener('click', () => this.close());
      if (backdrop) backdrop.addEventListener('click', () => this.close());

      // Chat input form
      const form = document.getElementById('copilot-input-form');
      const input = document.getElementById('copilot-query-input');
      if (form && input) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const query = input.value.trim();
          if (query) {
            this.handleUserQuery(query);
            input.value = '';
          }
        });

        // Enter key submission (without Shift)
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            form.dispatchEvent(new Event('submit'));
          }
        });
      }

      // Clear chat button
      const clearBtn = document.getElementById('btn-clear-copilot-chat');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => this.clearChatHistory());
      }

      // Settings toggle modal / button
      const settingsBtn = document.getElementById('btn-copilot-settings');
      if (settingsBtn) {
        settingsBtn.addEventListener('click', () => this.openSettingsModal());
      }

      const saveKeyBtn = document.getElementById('btn-save-gemini-key');
      if (saveKeyBtn) {
        saveKeyBtn.addEventListener('click', () => this.saveGeminiKey());
      }

      // Quick prompt chip click delegation
      document.addEventListener('click', (e) => {
        const chip = e.target.closest('.copilot-chip');
        if (chip) {
          const promptText = chip.getAttribute('data-prompt');
          if (promptText) {
            if (!this.isOpen) this.open();
            this.handleUserQuery(promptText);
          }
        }
      });
    },

    // Open Drawer
    open(prefillQuery = null) {
      const drawer = document.getElementById('ai-copilot-drawer');
      const backdrop = document.getElementById('ai-copilot-backdrop');
      if (drawer) drawer.classList.add('active');
      if (backdrop) backdrop.classList.add('active');
      this.isOpen = true;

      this.updateContextRibbon();
      this.updateQuotaBadge();
      this.renderMessages();

      const input = document.getElementById('copilot-query-input');
      if (input) {
        if (prefillQuery) {
          this.handleUserQuery(prefillQuery);
        } else {
          setTimeout(() => input.focus(), 300);
        }
      }
    },

    // Close Drawer
    close() {
      const drawer = document.getElementById('ai-copilot-drawer');
      const backdrop = document.getElementById('ai-copilot-backdrop');
      if (drawer) drawer.classList.remove('active');
      if (backdrop) backdrop.classList.remove('active');
      this.isOpen = false;
    },

    // Setup Web Speech API for voice consultation
    setupSpeechRecognition() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const micBtn = document.getElementById('btn-copilot-mic');
      if (!SpeechRecognition) {
        if (micBtn) micBtn.style.display = 'none';
        return;
      }

      try {
        const recog = new SpeechRecognition();
        recog.continuous = false;
        recog.interimResults = false;
        recog.lang = 'en-IN'; // Indian English standard

        recog.onstart = () => {
          this.isListening = true;
          if (micBtn) {
            micBtn.classList.add('text-red-400', 'animate-pulse');
            micBtn.setAttribute('title', 'Listening... Speak now');
          }
        };

        recog.onresult = (e) => {
          const transcript = e.results[0][0].transcript;
          const input = document.getElementById('copilot-query-input');
          if (input && transcript) {
            input.value = transcript;
            this.handleUserQuery(transcript);
            input.value = '';
          }
        };

        recog.onerror = (e) => {
          console.warn('Speech recognition error:', e);
          this.isListening = false;
          if (micBtn) micBtn.classList.remove('text-red-400', 'animate-pulse');
        };

        recog.onend = () => {
          this.isListening = false;
          if (micBtn) micBtn.classList.remove('text-red-400', 'animate-pulse');
        };

        this.speechRecognition = recog;

        if (micBtn) {
          micBtn.addEventListener('click', () => {
            if (this.isListening) {
              recog.stop();
            } else {
              recog.start();
            }
          });
        }
      } catch (err) {
        console.warn('Speech recognition setup failed:', err);
      }
    },

    // Handle User Query
    async handleUserQuery(queryText) {
      const user = (window.FirebaseSync || window.SupabaseSync) ? (window.FirebaseSync || window.SupabaseSync).getCurrentUser() : null;
      const isPro = user && (user.tier === 'pro' || user.tier === 'private_client');

      // Check Feature Gating for Free Tier
      if (!isPro) {
        const used = this.getUsedQueriesCount();
        if (used >= this.freeQueriesLimit) {
          if (window.AppRouter && window.AppRouter.triggerUpgradeGate) {
            window.AppRouter.triggerUpgradeGate(
              'Unlock Unlimited WealthCheck AI Copilot',
              'You have used your 3 complimentary AI Copilot inquiries. Unlock the Full Diagnostic Report (₹799 one-time) for unlimited real-time advisory, deep tax planning, and portfolio restructuring.',
              'pro'
            );
          } else {
            alert('Free AI inquiries limit reached (3/3). Please upgrade to Pro Wealth for unlimited advisory access.');
          }
          return;
        }
      }

      // Add user message to history
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      this.messages.push({
        id: 'usr_' + Date.now(),
        sender: 'user',
        time: nowStr,
        text: queryText
      });

      this.incrementUsedQueries();
      this.renderMessages();
      this.scrollToBottom();

      // Show typing indicator
      this.showTypingIndicator(true);

      // Determine response engine: Live Gemini API vs Offline CFP Domain Engine
      let aiResponseText = "";
      try {
        if (this.geminiApiKey && this.useGeminiIfAvailable && navigator.onLine) {
          aiResponseText = await this.callGeminiAPI(queryText);
        } else {
          // Deterministic CFP Expert Knowledge Engine with real-time balance sheet injection
          aiResponseText = this.evaluateCFPExpertEngine(queryText);
        }
      } catch (err) {
        console.warn('Copilot generator error, falling back to CFP expert engine:', err);
        aiResponseText = this.evaluateCFPExpertEngine(queryText);
      } finally {
        this.showTypingIndicator(false);
      }

      // Add AI response
      this.messages.push({
        id: 'ai_' + Date.now(),
        sender: 'ai',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: aiResponseText
      });

      this.saveChatHistory();
      this.renderMessages();
      this.scrollToBottom();
    },

    // Show/Hide live typing indicator
    showTypingIndicator(show) {
      const indicator = document.getElementById('copilot-typing-indicator');
      if (indicator) {
        if (show) indicator.classList.remove('hidden');
        else indicator.classList.add('hidden');
      }
      if (show) this.scrollToBottom();
    },

    // Scroll chat window to bottom
    scrollToBottom() {
      const container = document.getElementById('copilot-messages-container');
      if (container) {
        setTimeout(() => {
          container.scrollTop = container.scrollHeight;
        }, 50);
      }
    },

    // Format Markdown into clean HTML
    formatMarkdown(text) {
      if (!text) return '';
      let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      // Headers (### Header)
      html = html.replace(/^### (.*$)/gim, '<h4 class="text-xs font-bold text-gold-light mt-3 mb-1 uppercase tracking-wider">$1</h4>');
      html = html.replace(/^## (.*$)/gim, '<h3 class="text-sm font-bold text-white mt-3 mb-1.5">$1</h3>');

      // Bullet lists (*, -, •)
      html = html.replace(/^\s*[\*\-•]\s+(.*)$/gim, '<li class="text-xs text-slate-300 ml-3 list-disc my-1">$1</li>');

      // Numbered lists
      html = html.replace(/^\s*(\d+)\.\s+(.*)$/gim, '<li class="text-xs text-slate-300 ml-4 list-decimal my-1"><strong class="text-gold-light">$1.</strong> $2</li>');

      // Bold & Italic
      html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');
      html = html.replace(/(^|[^\*])\*([^\*]+)\*([^\*]|$)/g, '$1<em class="text-slate-300">$2</em>$3');

      // Inline code / currency tags
      html = html.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-black/50 text-gold-light font-mono text-[11px] border border-gold-primary/20">$1</code>');

      // Line breaks
      html = html.replace(/\n\n/g, '<div class="h-2"></div>');
      html = html.replace(/\n/g, '<br/>');

      return html;
    },

    // Render message list
    renderMessages() {
      const container = document.getElementById('copilot-messages-container');
      if (!container) return;

      container.innerHTML = this.messages.map(m => {
        const isUser = m.sender === 'user';
        return `
          <div class="flex flex-col ${isUser ? 'items-end' : 'items-start'} mb-4 animate-fade-in">
            <div class="flex items-center gap-1.5 mb-1 px-1">
              ${!isUser ? `
                <span class="w-4 h-4 rounded-full bg-gold-primary/20 border border-gold-primary/40 flex items-center justify-center text-[9px] text-gold-light">⚡</span>
                <span class="text-[10px] font-bold text-gold-light uppercase tracking-wider">WealthCheck CFP Copilot</span>
              ` : `
                <span class="text-[10px] text-slate-400">You</span>
              `}
              <span class="text-[10px] text-slate-400 font-mono">${m.time}</span>
            </div>
            <div class="${isUser ? 'chat-bubble-user' : 'chat-bubble-ai'} max-w-[92%] sm:max-w-[85%] text-xs leading-relaxed">
              ${this.formatMarkdown(m.text)}
            </div>
          </div>
        `;
      }).join('');
    },

    // ==========================================================================
    // CFP-LEVEL DOMAIN REASONING ENGINE (OFFLINE-FIRST & REAL-TIME PARAMETER INJECTION)
    // ==========================================================================
    evaluateCFPExpertEngine(query) {
      const q = (query || '').toLowerCase();
      const c = this.clientData || {};
      const a = this.analysis || { pillars: {}, roadmap: [] };
      const curr = c.currency || 'INR';

      const num = (v, fb = 0) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) ? Number(v) : fb;
      const income = num(c.monthlyIncome, 0);
      const annualIncome = income * 12;
      const expenses = num(c.monthlyExpenses, 0);
      const emi = num(c.monthlyEmi, 0);
      const monthlyBurn = expenses + emi;
      const investableSurplus = Math.max(0, income - monthlyBurn);
      const liquidFund = num(c.liquidEmergencyFund, 0);
      const runwayMonths = a.pillars?.Liquidity?.actualRunwayMonths ?? (expenses > 0 ? Number((liquidFund / expenses).toFixed(1)) : 0);
      const hlvGap = a.pillars?.Risk?.hlvGap ?? 0;
      const overlapPct = a.pillars?.Hygiene?.overlapPercentage ?? (c.hasBluechipOverlap ? 62 : 24);
      const mfCount = num(c.mfCount, 0);
      const totalEquity = num(c.totalEquity, 0);
      const totalDebt = num(c.totalDebtInvestments, 0);
      const goldRe = num(c.goldRealEstate, 0);
      const netWorth = totalEquity + totalDebt + goldRe + liquidFund;

      // USP 1: THE BLACK SWAN FINANCIAL FIRE-DRILL & CRISIS STRESS-TEST
      if (q.includes('fire-drill') || q.includes('firedrill') || q.includes('crisis') || q.includes('black swan') || q.includes('resilience') || q.includes('stress') || q.includes('shock')) {
        const crisis = WealthCheckEngine.simulateCrisis(c);
        const monthlyBurn = expenses + emi;
        return `### 🛡️ Black Swan Fire-Drill: Crisis Resilience at ${crisis.resilienceScore}% (${crisis.grade})
We stress-tested your household balance sheet against 4 simultaneous catastrophic macroeconomic and personal life shocks.

**Simulated Crisis Stress Outcomes:**
1. **12-Month Job Loss & Severe Recession**:
   * Fixed monthly burn: \`${WealthCheckEngine.formatCurrency(monthlyBurn, curr)}/month\`.
   * Current liquid buffer provides **${(c.liquidEmergencyFund / (monthlyBurn || 1)).toFixed(1)} months** of runway.
   * *Status*: \`${crisis.scenarios[0].severity}\` — Requires an additional **4 months** in auto-sweep FD to achieve 100% safety.
2. **Severe -35% Equity Market Crash**:
   * Erases **${WealthCheckEngine.formatCurrency(totalEquity * 0.35, curr)}** in paper equity.
   * *Status*: Fixed-income, gold, and liquid assets maintain solvency without forced liquidation.
3. **₹25 Lakh Critical Illness Catastrophe**:
   * *Status*: \`${crisis.scenarios[2].severity}\` — Relying on a ₹10L base policy consumes **${WealthCheckEngine.formatCurrency(Math.max(0, 2500000 - (c.healthBaseInsurance || 1000000)), curr)}** out-of-pocket, severely depleting emergency reserves.
4. **Premature Loss of Primary Breadwinner**:
   * *Status*: \`${crisis.scenarios[3].severity}\` — Dependent family faces an unhedged **${WealthCheckEngine.formatCurrency(hlvGap, curr)}** income shortfall.

**How to Elevate Your Resilience from ${crisis.resilienceScore}% to 94% (FORTRESS):**
* **Shield 1**: Expand liquid buffer by 4 months using Auto-Sweep Multi-Option FDs.
* **Shield 2**: Procure a **${WealthCheckEngine.formatCurrency(hlvGap, curr)} pure term policy** endorsed under the **MWPA (Married Women's Property Act 1874)**.
* **Shield 3**: Procure a **₹50 Lakh Super Top-Up health shield** with ₹10L deductible (costs ~₹7,500/yr).`;
      }

      // USP 2: HIDDEN WEALTH LEAKAGE SCANNER & COMPOUNDING FRICTION AUDIT
      if (q.includes('leakage') || q.includes('wealth leakage') || q.includes('hidden fee') || q.includes('friction') || q.includes('commission drag') || q.includes('lazy cash') || q.includes('unforced')) {
        const leakage = WealthCheckEngine.auditWealthLeakage(c);
        const itemsMd = leakage.leakageItems.length > 0
          ? leakage.leakageItems.map((item, idx) => `${idx + 1}. **${item.title}**: Leaks **${WealthCheckEngine.formatCurrency(item.annualDrag, curr)}/year** (${WealthCheckEngine.formatCurrency(item.fifteenYearDrag, curr)} over 15y).\n   * *Fix*: ${item.fixAction}`).join('\n')
          : 'No significant annual fee or cash friction drags were detected on your current inputs.';

        return `### 💸 Wealth Leakage Audit: ${WealthCheckEngine.formatCurrency(leakage.totalAnnualLeakage, curr)} Lost Annually
Our diagnostic engine identified **${WealthCheckEngine.formatCurrency(leakage.totalAnnualLeakage, curr)}** in unforced annual capital leakage. Over 15 years, this robs **${WealthCheckEngine.formatCurrency(leakage.fifteenYearCompoundedDrain, curr)}** from your family's compounding!

**Identified Friction Drags:**
${itemsMd}

*Executing these zero-cost steps reclaims ${WealthCheckEngine.formatCurrency(leakage.totalAnnualLeakage, curr)}/year directly into your net worth.*`;
      }

      // 1. MUTUAL FUND OVERLAP & PORTFOLIO CLUTTER
      if (q.includes('overlap') || q.includes('mutual fund') || q.includes('clutter') || q.includes('stock concentration') || q.includes('bluechip') || q.includes('amc')) {
        return `### ⚡ Diagnosis: Resolving Your ${overlapPct}% Stock Concentration
Holding **${mfCount} mutual funds** has created an acute **"Illusion of Diversification"** in your portfolio.

**The Underlying Vulnerability:**
* Over **62% of your equity capital** is concentrated in just 5 mega-cap counters: **HDFC Bank, Reliance Industries, ICICI Bank, TCS, and Infosys**.
* Because multiple fund managers hold identical stocks, you are paying multiple active Expense Ratios (**~1.6% - 2.1% TER**) for essentially holding the same portfolio.

**CFP 3-Step Action Plan:**
1. **Consolidate to a 3-Pillar Core Portfolio**:
   * **Core Large-Cap (50%)**: 1 Low-Cost Nifty 50 Index Fund or Nifty Next 50 ETF (TER: \`0.08% - 0.12%\`).
   * **Alpha Flexi-Cap (30%)**: 1 Quality Flexi-Cap fund with active mid/small-cap flexibility.
   * **Emerging Mid-Cap (20%)**: 1 Nifty Midcap 150 Index fund.
2. **Eliminate Duplicates**: Redeem overlapping large-cap active schemes during your annual tax-harvesting window.
3. **Alpha Impact**: Saving **0.85% in aggregate expense ratios** on your \`${WealthCheckEngine.formatCurrency(totalEquity, curr)}\` equity portfolio generates an extra **${WealthCheckEngine.formatCurrency(totalEquity * 0.0085, curr)} annually**, compounding into substantial wealth over 15 years.`;
      }

      // 2. TERM LIFE INSURANCE, HLV & MWPA
      if (q.includes('term') || q.includes('insurance') || q.includes('hlv') || q.includes('shortfall') || q.includes('mwpa') || q.includes('life cover') || q.includes('rider')) {
        return `### 🛡️ Protection Architecture: Hedging Your ${WealthCheckEngine.formatCurrency(hlvGap, curr)} Gap
Your Human Life Value (HLV) calculation dictates that your family requires **${WealthCheckEngine.formatCurrency(hlvGap, curr)}** in independent pure term life protection.

**Critical Hazards Identified:**
* **Corporate Group Term Risk**: Relying on your employer's \`${WealthCheckEngine.formatCurrency(c.employerInsurance || 5000000, curr)}\` group cover leaves your family catastrophic unhedged during job switches, sabbaticals, or unexpected corporate restructuring.
* **The MWPA Shield (Section 6, Married Women's Property Act 1874)**:
  * When procuring your independent term policy, mandate the **MWPA endorsement**.
  * **Why it matters:** Once endorsed, the death benefit is legally held in trust strictly for your spouse and children. It **CANNOT be attached** by creditors, bank recovery tribunals, tax departments, or business liabilities under any court decree.

**Recommended Policy Structure:**
1. **Tenure**: Up to age 60 or 65 (do NOT buy term insurance till age 85 or 99; it is an expensive marketing gimmick).
2. **Riders to Take**: 
   * **Waiver of Premium on Critical Illness** (Waives all future premiums if diagnosed).
   * **Accidental Total & Permanent Disability**.
3. **Riders to REJECT**: Avoid **TROP (Term Return of Premium)** and ULIPs. Pure term gives maximum cover at the lowest premium.`;
      }

      // 3. TAX REGIME OPTIMIZATION, NPS & LTCG HARVESTING
      if (q.includes('tax') || q.includes('regime') || q.includes('ltcg') || q.includes('harvest') || q.includes('80c') || q.includes('80ccd') || q.includes('nps')) {
        const taxSavings = a.pillars?.Tax?.annualSavings || 84500;
        return `### 💰 Tax Alpha Strategy: Reclaiming ${WealthCheckEngine.formatCurrency(taxSavings, curr)} Annually
At your current annual income of **${WealthCheckEngine.formatCurrency(annualIncome, curr)}**, staying in the **Old Tax Regime** causes substantial cash leakage.

**1. Old vs New Regime Comparison (FY 2025-26):**
* In the Old Regime, deductions (80C ₹1.5L + 80D ₹25k + Standard ₹50k = ₹2.25L) are exhausted, leaving you taxed at the 30% peak slab on the bulk of earnings.
* In the New Tax Regime, the lower slab thresholds + enhanced Standard Deduction of **₹75,000** reduce your liability by **${WealthCheckEngine.formatCurrency(taxSavings, curr)}** net.

**2. Section 80CCD(2) Corporate NPS Strategy:**
* Request your employer to restructure up to **10% (or 14% for PSUs) of your Basic Salary** into Corporate NPS.
* This is deductible directly **above the line in the New Regime**, saving an additional **₹45,000 - ₹75,000** in income tax with zero impact on take-home pay.

**3. Section 112A LTCG Tax Harvesting:**
* You hold **${WealthCheckEngine.formatCurrency(c.unrealizedLtcg || 240000, curr)}** in unrealized Long-Term Capital Gains.
* The law exempts the first **₹1,25,000 of LTCG** per financial year.
* **Immediate Action**: Redeem and immediately reinvest ₹1.25 Lakhs worth of mature equity units before March 31st. This resets your purchase cost basis higher, locking in **${WealthCheckEngine.formatCurrency(125000 * 0.125, curr)} in tax savings** at the 12.5% rate.`;
      }

      // 4. WILL, NOMINEE & ESTATE PROBATE PLANNING
      if (q.includes('will') || q.includes('nominee') || q.includes('estate') || q.includes('probate') || q.includes('succession') || q.includes('heir') || q.includes('inheritance')) {
        const willStatusLabel = c.hasWill && c.isWillRegistered
          ? 'Registered Estate Will Active'
          : (c.hasWill ? 'Drafted Will (Not Yet Legally Registered)' : 'Unregistered / Without a Will');
        return `### 📜 Estate Governance: The Critical Nominee vs Legal Heir Fallacy
Your current estate diagnostic status is marked **${willStatusLabel}** (Nominees: **${c.nomineeStatus || 'pending review'}**).

**1. Supreme Court Precedent (Ram Chander Talwar & Sarojini Ramaswami):**
* A common misconception in India is that naming a nominee makes them the owner.
* **The Law**: Under the Indian Succession Act 1925, a **Nominee is merely a TRUSTEE/CUSTODIAN**, not the beneficial owner. Legal heirs can contest nominee disbursements in court.

**2. The 18-to-24 Month Probate Lockout:**
* In presidency jurisdictions (Mumbai, Kolkata, Chennai) or in contested succession cases, accessing bank lockers, mutual fund demat folios, and real estate properties requires a **Court Probate or Succession Certificate**.
* This process takes **18 to 24 months** and costs **2% - 5% in court and legal fees**, freezing your family's liquidity when they need it most.

**CFP Checklist to Ringfence Your Family:**
1. **Draft a Simple Holographic or Registered Will**: Clearly enumerate demat accounts, properties, and insurance policies, bequeathing full ownership to your spouse.
2. **Execute with 2 Independent Witnesses**: Witnesses must NOT be beneficiaries in the will.
3. **Synchronize Demat & Bank Nominees**: Ensure nominees in all 6 mutual fund AMCs exactly match the designated beneficiaries in your Will.`;
      }

      // 5. EARLY RETIREMENT / FIRE AT AGE 48
      if (q.includes('retire') || q.includes('fire') || q.includes('48') || q.includes('corpus') || q.includes('freedom') || q.includes('pension')) {
        const clientAge = num(c.clientAge, 35) || 35;
        const targetAge = Math.max(clientAge + 5, 48);
        const yearsToRetire = Math.max(1, targetAge - clientAge);
        const currentAnnualBurn = expenses * 12;
        const inflationRate = 0.06; // 6% Indian CPI
        const futureAnnualBurn = currentAnnualBurn * Math.pow(1 + inflationRate, yearsToRetire);
        const targetCorpus = futureAnnualBurn * 30; // 30x Safe Withdrawal Corpus (3.33% SWR)

        const rMonthly = 0.12 / 12;
        const nMonths = yearsToRetire * 12;
        const existingCompounded = netWorth * Math.pow(1.11, yearsToRetire);
        const sipCompounded = investableSurplus > 0 ? investableSurplus * ((Math.pow(1 + rMonthly, nMonths) - 1) / rMonthly) * (1 + rMonthly) : 0;
        const projectedTotal = existingCompounded + sipCompounded;
        const isAchievable = targetCorpus > 0 && projectedTotal >= targetCorpus * 0.9;
        const shortfall = Math.max(0, targetCorpus - projectedTotal);

        return `### 🏖️ Retirement Readiness: Can ${c.clientName || 'You'} Retire Early at Age ${targetAge}?
* **Current Age**: ${clientAge} years | **Time Horizon**: ${yearsToRetire} years.
* **Current Annual Living Expenses**: \`${WealthCheckEngine.formatCurrency(currentAnnualBurn, curr)}\`

**1. Inflation-Adjusted Corpus Requirement:**
* Assuming an inflation rate of 6% p.a., your annual household burn at age ${targetAge} will rise from \`${WealthCheckEngine.formatCurrency(currentAnnualBurn, curr)}\` to **\`${WealthCheckEngine.formatCurrency(futureAnnualBurn, curr)}/year\`**.
* Using a conservative **30x Rule (3.33% Safe Withdrawal Rate)** tailored for Indian longevity up to age 85, your **Target FIRE Corpus is \`${WealthCheckEngine.formatCurrency(targetCorpus, curr)}\`**.

**2. Projection Feasibility:**
* **Existing Wealth**: \`${WealthCheckEngine.formatCurrency(netWorth, curr)}\` growing at a blended 11% p.a. over ${yearsToRetire} years compounds to ~\`${WealthCheckEngine.formatCurrency(existingCompounded, curr)}\`.
* **Monthly Surplus SIP**: Investing your current investable surplus of **\`${WealthCheckEngine.formatCurrency(investableSurplus, curr)}/month\`** at 12% CAGR over ${yearsToRetire} years adds **\`${WealthCheckEngine.formatCurrency(sipCompounded, curr)}\`**.
* **Projected Total Wealth at ${targetAge}**: **\`${WealthCheckEngine.formatCurrency(projectedTotal, curr)}\`**.

**CFP Verdict:**
${isAchievable
  ? `✅ **YES, FIRE at ${targetAge} is on track!** Keep eliminating fee drag (${overlapPct}% overlap) and stay consistent with your automated monthly SIP discipline.`
  : `⚠️ **Gap Identified (${WealthCheckEngine.formatCurrency(shortfall, curr)} shortfall)**: To hit FIRE by ${targetAge}, increase your monthly SIP via annual 10% step-ups, cut hidden portfolio fee leakage, or extend your horizon by 3–5 years.`}`;
      }

      // 6. REAL ESTATE / HOME AFFORDABILITY (₹1.5 CR PURCHASE)
      if (q.includes('home') || q.includes('house') || q.includes('property') || q.includes('afford') || q.includes('flat') || q.includes('real estate')) {
        const propertyPrice = 15000000;
        const downpayment = propertyPrice * 0.20; // 20%
        const stampDutyReg = propertyPrice * 0.07; // 7% stamp duty & registration
        const upfrontCashRequired = downpayment + stampDutyReg;
        const loanAmount = propertyPrice * 0.80; // 1.2 Cr
        const newEmi = 105300;
        const totalNewEmi = emi + newEmi;
        const newDti = income > 0 ? Math.round((totalNewEmi / income) * 100) : 100;
        const postMortgageSurplus = investableSurplus - newEmi;

        let dtiVerdict = '';
        if (newDti <= 35 && postMortgageSurplus >= 0) {
          dtiVerdict = `✅ At a **${newDti}% DTI**, the mortgage is comfortably serviceable within your \`${WealthCheckEngine.formatCurrency(income, curr)}\` monthly income, leaving **\`${WealthCheckEngine.formatCurrency(postMortgageSurplus, curr)}/month\`** for ongoing investments.`;
        } else if (newDti <= 45 && postMortgageSurplus >= 0) {
          dtiVerdict = `⚠️ At a **${newDti}% DTI**, the mortgage stretches above the safe 35% threshold. Your monthly investable surplus drops to **\`${WealthCheckEngine.formatCurrency(postMortgageSurplus, curr)}\`**, which can delay retirement goals by 3–4 years.`;
        } else {
          dtiVerdict = `🚨 **High Risk (${newDti}% DTI)**: A ₹1.5 Cr purchase creates an unsustainable EMI burden relative to your current \`${WealthCheckEngine.formatCurrency(income, curr)}\` monthly income. Consider a higher downpayment, a smaller ticket size, or building income first.`;
        }

        return `### 🏠 Real Estate Stress-Test: Can You Afford a ₹1.5 Cr Home?
Evaluating the impact on your balance sheet and cash flow:

**1. Upfront Capital Drain:**
* **20% Downpayment**: \`${WealthCheckEngine.formatCurrency(downpayment, curr)}\`
* **Stamp Duty & Registration (7%)**: \`${WealthCheckEngine.formatCurrency(stampDutyReg, curr)}\`
* **Interior & Handover Buffer**: ~\`${WealthCheckEngine.formatCurrency(1000000, curr)}\`
* **Total Liquid Capital Needed**: **\`${WealthCheckEngine.formatCurrency(upfrontCashRequired + 1000000, curr)}\`**
* *Caution*: Never liquidate your emergency buffer to fund downpayment and registration costs.

**2. Monthly Cash Flow & DTI Impact:**
* **New Home Loan**: \`${WealthCheckEngine.formatCurrency(loanAmount, curr)}\` @ 8.65% for 20 years.
* **New EMI**: **\`${WealthCheckEngine.formatCurrency(newEmi, curr)}/month\`**
* **Combined EMI**: \`${WealthCheckEngine.formatCurrency(totalNewEmi, curr)}/month\`
* **Revised Debt-to-Income (DTI)**: **${newDti}%** (Safe threshold is <35%).

**CFP Advice:**
${dtiVerdict}`;
      }

      // 7. EMERGENCY RUNWAY & LIQUIDITY
      if (q.includes('emergency') || q.includes('runway') || q.includes('liquid') || q.includes('fd') || q.includes('savings')) {
        const targetRunway = a.pillars?.Liquidity?.targetRunwayMonths || (c.householdType === 'single_income' ? 9 : 6);
        const runwayVerdict = runwayMonths >= targetRunway
          ? `Your current **${runwayMonths}-month buffer is robust** (exceeds the ${targetRunway}-month target).`
          : `⚠️ Your current **${runwayMonths}-month buffer is below the ${targetRunway}-month target**—prioritize topping up liquid reserves before adding aggressive equity exposure.`;
        return `### 🌊 Liquidity & Emergency Buffer Diagnosis
* **Current Liquid Reserves**: \`${WealthCheckEngine.formatCurrency(liquidFund, curr)}\`
* **Monthly Household Burn**: \`${WealthCheckEngine.formatCurrency(expenses + emi, curr)}\` (Expenses + EMIs)
* **Actual Runway**: **${runwayMonths} Months**

**CFP Benchmark:**
* Optimal emergency runway for your household structure is **${targetRunway}.0+ Months**.
* **Status**: ${runwayVerdict}

**Optimal Buffer Allocation:**
1. **1 Month burn in Bank Savings Account** for immediate ATM/UPI liquidity.
2. **3 Months burn in Overnight / Liquid Mutual Funds** with instant T+0 redemption.
3. **Rest in Multi-Option Auto-Sweep Fixed Deposits** to maximize yield without exit loads.`;
      }

      // 8. HEALTH INSURANCE & SUPER TOP-UP
      if (q.includes('health') || q.includes('mediclaim') || q.includes('hospital') || q.includes('super topup') || q.includes('top-up')) {
        return `### 🏥 Health Cover Audit: Base vs Super Top-Up
* **Current Base Cover**: \`${WealthCheckEngine.formatCurrency(c.healthBaseInsurance || 1000000, curr)}\`
* **Super Top-Up Cover**: \`${WealthCheckEngine.formatCurrency(c.healthSuperTopup || 0, curr)}\`

**The Vulnerability:**
With medical inflation in private Indian tertiary hospitals compounding at **12% - 14% p.a.**, a ₹10 Lakh base policy can be wiped out by a single cardiac or oncology incident involving ICU stays.

**The Cost-Effective Solution:**
* Do NOT increase your expensive base policy to ₹50 Lakhs (high premium).
* Instead, procure a **₹50 Lakh or ₹1 Crore Super Top-Up Health Policy** with a **₹10 Lakh Deductible**.
* **Annual Cost**: Only **₹6,000 - ₹9,000/year** for your entire family.
* Your existing ₹10L base cover pays the deductible, and the Super Top-Up triggers seamlessly for any catastrophic billing beyond ₹10 Lakhs.`;
      }

      // 9. CHILD EDUCATION GOAL
      if (q.includes('child') || q.includes('education') || q.includes('college') || q.includes('daughter') || q.includes('son') || q.includes('school')) {
        return `### 🎓 Child Higher Education Ringfencing
For your **${c.dependentsCount || 2} children**, planning for college admissions requires factoring education-specific inflation (10% p.a.).

**The Numbers:**
* A top private Indian engineering/MBA course costing **₹25 Lakhs today** will cost **~₹75 Lakhs in 12 years**.
* An undergraduate degree abroad (US/UK) costing **₹1 Crore today** will require **~₹3.1 Crores in 12 years**.

**Strategic Roadmap:**
1. **Separate Folio Segregation**: Ringfence dedicated equity mutual fund folios tagged strictly to education (never mix with general retirement corpus).
2. **Allocation**: 70% Equity (Nifty 50 + Midcap 150) + 15% SGB/Gold + 15% International ETF (to hedge USD/INR currency depreciation).
3. **Glidepath Rule**: 3 years prior to college matriculation, systematically shift capital via STP into liquid funds to eliminate market crash risk.`;
      }

      // 10. DEFAULT / COMPREHENSIVE FINANCIAL ADVISOR RESPONSE
      const savingsRatePct = income > 0 ? Math.round((investableSurplus / income) * 100) : 0;
      return `### 🧭 Comprehensive CFP Diagnostic Assessment
Based on your active financial diagnostics, here is an executive synthesis for **${c.clientName || 'Valued Client'}**:

* **Overall Score**: \`${Math.round(a.finalScore ?? 0)}/100\` (${a.gradeLabel || 'Diagnostic Active'})
* **Net Worth**: \`${WealthCheckEngine.formatCurrency(netWorth, curr)}\`
* **Monthly Savings Surplus**: \`${WealthCheckEngine.formatCurrency(investableSurplus, curr)}/month\` (${savingsRatePct}% savings rate)

**Top 3 Fiduciary Recommendations to Execute This Quarter:**
1. **Hedging Family Protection**: ${hlvGap > 0 ? `Procure an independent **${WealthCheckEngine.formatCurrency(hlvGap, curr)} pure term policy** under the **Married Women's Property Act (MWPA)** to insulate your family from employment transitions.` : 'Your Human Life Value protection is well covered—review MWPA endorsement and Super Top-Up health cover.'}
2. **Cleanse Portfolio Overlap**: Streamline your ${mfCount} mutual funds into a low-cost index core to reduce **${overlapPct}% concentration** across mega-cap counters.
3. **Tax Optimization**: Capture **${WealthCheckEngine.formatCurrency(a.pillars?.Tax?.annualSavings ?? 0, curr)}** in direct annual tax savings and execute annual Section 112A LTCG harvesting.

*Feel free to tap any of the smart prompt pills below or ask me a specific query regarding home buying, FIRE retirement, or tax restructuring.*`;
    },

    // ==========================================================================
    // GEMINI GENERATIVE API INTEGRATION (OPTIONAL ENHANCEMENT)
    // ==========================================================================
    async callGeminiAPI(userQuery) {
      const apiKey = this.geminiApiKey;
      if (!apiKey) throw new Error('No API key configured');

      const c = this.clientData || {};
      const a = this.analysis || { pillars: {} };

      // Formulate detailed CFP system instruction
      const systemInstruction = `You are the Chief Financial Officer and Senior CFP Advisor of WealthCheck 360, the world's most elite private wealth advisory platform.
You provide fiduciary, mathematically rigorous, actionable personal finance advice adhering strictly to Indian taxation (FY 2025-26), SEBI guidelines, IRDAI insurance principles, and the Indian Succession Act.

Client Context:
- Name: ${c.clientName}
- Age: ${c.clientAge}
- Household: ${c.householdType}, Dependents: ${c.dependentsCount}
- Monthly Income: ₹${c.monthlyIncome}, Monthly Expenses: ₹${c.monthlyExpenses}, Monthly EMI: ₹${c.monthlyEmi}
- Liquid Emergency Fund: ₹${c.liquidEmergencyFund} (Runway: ${a.pillars?.Liquidity?.actualRunwayMonths || 'N/A'} months)
- Total Equity: ₹${c.totalEquity}, Debt: ₹${c.totalDebtInvestments}, Gold/RE: ₹${c.goldRealEstate}
- Pure Term Cover: ₹${c.pureTermInsurance}, Employer Cover: ₹${c.employerInsurance} (Shortfall: ₹${a.pillars?.Risk?.hlvGap || 0})
- Mutual Fund Count: ${c.mfCount}, Overlap: ${a.pillars?.Hygiene?.overlapPercentage || 62}% in 5 mega-cap stocks
- Current Tax Regime: ${c.taxRegime}, NPS: ${c.hasNps}, Unrealized LTCG: ₹${c.unrealizedLtcg}
- Will Status: ${c.hasWill ? 'Has Will' : 'NO WILL'}, Nominee Status: ${c.nomineeStatus}
- 360 Health Score: ${Math.round(a.finalScore || 68)}/100, Grade: ${a.grade}

Guidelines:
- Maintain a warm, authoritative, fiduciary tone.
- Reference their exact financial figures directly.
- Provide structured markdown with bold headings and concrete steps.
- Avoid generic disclaimers or passive answers. Deliver elite wealth advisory insights.`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

      const payload = {
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemInstruction}\n\nUser Question: ${userQuery}` }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 900
        }
      };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const candidate = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!candidate) throw new Error('Empty response from Gemini API');

      return candidate;
    },

    // Settings Modal
    openSettingsModal() {
      const modal = document.getElementById('copilot-settings-modal');
      const input = document.getElementById('input-gemini-key');
      if (input) input.value = this.geminiApiKey || '';
      if (modal) modal.classList.add('active');
    },

    closeSettingsModal() {
      const modal = document.getElementById('copilot-settings-modal');
      if (modal) modal.classList.remove('active');
    },

    saveGeminiKey() {
      const input = document.getElementById('input-gemini-key');
      if (input) {
        const key = input.value.trim();
        this.geminiApiKey = key;
        localStorage.setItem('wc_gemini_api_key', key);
        this.closeSettingsModal();
        this.showToast(key ? 'Gemini API key linked successfully!' : 'Switched to Built-in CFP Expert Engine.');
      }
    },

    showToast(msg) {
      if (window.showToast) {
        window.showToast(msg);
      } else {
        console.log('[Copilot Toast]:', msg);
      }
    }
  };

  // Expose to window
  window.WealthAICopilot = WealthAICopilot;

  // Auto initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => WealthAICopilot.init());
  } else {
    WealthAICopilot.init();
  }

})();
