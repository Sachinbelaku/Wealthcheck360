// ==============================================================================
// WEALTHCHECK 360 - PRODUCTION GOOGLE FIREBASE CLIENT & AUTH MODULE
// Direct Firebase Auth + Cloud Firestore with Multi-tab Offline Persistence
// ==============================================================================

// Safe storage helper for browser & test environments
const safeStorage = {
  getItem(key) {
    if (typeof localStorage !== 'undefined') {
      try { return safeStorage.getItem(key); } catch (e) { return null; }
    }
    return null;
  },
  setItem(key, val) {
    if (typeof localStorage !== 'undefined') {
      try { safeStorage.setItem(key, val); } catch (e) {}
    }
  },
  removeItem(key) {
    if (typeof localStorage !== 'undefined') {
      try { safeStorage.removeItem(key); } catch (e) {}
    }
  }
};

const FirebaseSync = {
  config: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    measurementId: '',
    isConfigured: false
  },

  currentUser: null,
  app: null,
  auth: null,
  db: null,
  isInitialized: false,

  init() {
    // 1. Read configuration from window.FIREBASE_CONFIG or localStorage
    let storedConfig = null;
    try {
      const raw = safeStorage.getItem('wc_firebase_config');
      if (raw) storedConfig = JSON.parse(raw);
    } catch (e) {
      console.warn('[Firebase] Error reading stored config:', e);
    }

    const envConfig = (typeof window !== 'undefined' ? window.FIREBASE_CONFIG : null) || {};
    const cfg = storedConfig || envConfig;

    this.config = {
      apiKey: (cfg.apiKey || '').trim(),
      authDomain: (cfg.authDomain || '').trim(),
      projectId: (cfg.projectId || '').trim(),
      storageBucket: (cfg.storageBucket || '').trim(),
      messagingSenderId: (cfg.messagingSenderId || '').trim(),
      appId: (cfg.appId || '').trim(),
      measurementId: (cfg.measurementId || '').trim(),
      isConfigured: Boolean(cfg.apiKey && cfg.projectId)
    };

    // 2. Initialize Firebase SDK if available
    if (this.config.isConfigured && typeof firebase !== 'undefined') {
      try {
        if (!firebase.apps || firebase.apps.length === 0) {
          this.app = firebase.initializeApp(this.config);
        } else {
          this.app = firebase.app();
        }

        this.auth = firebase.auth();
        this.db = firebase.firestore();

        // Enable multi-tab offline Firestore cache
        this.db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
          if (err.code === 'failed-precondition') {
            console.warn('[Firebase] Firestore multi-tab persistence failed (multiple tabs open)');
          } else if (err.code === 'unimplemented') {
            console.warn('[Firebase] Firestore persistence not supported in this browser environment');
          }
        });

        // Listen for live Firebase Auth state changes
        this.auth.onAuthStateChanged(async (firebaseUser) => {
          if (firebaseUser) {
            let userProfile = {
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              fullName: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Client'),
              tier: 'free',
              status: 'active',
              isLoggedIn: true
            };

            // Retrieve tier & custom profile from Firestore if exists
            try {
              const doc = await this.db.collection('users').doc(firebaseUser.uid).get();
              if (doc.exists) {
                const data = doc.data();
                userProfile.tier = data.tier || userProfile.tier;
                userProfile.fullName = data.fullName || userProfile.fullName;
              } else {
                // Auto-create initial profile document
                await this.db.collection('users').doc(firebaseUser.uid).set({
                  uid: firebaseUser.uid,
                  email: userProfile.email,
                  fullName: userProfile.fullName,
                  tier: 'free',
                  createdAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
              }
            } catch (e) {
              console.warn('[Firebase] Could not fetch user profile doc:', e);
            }

            this.currentUser = userProfile;
            safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
            this.updateUserUI();

            // Load latest assessment on login
            this.loadCloudAssessment();
          } else {
            // Signed out in Firebase
            if (this.config.isConfigured) {
              this.currentUser = null;
              safeStorage.removeItem('wc_current_user');
              this.updateUserUI();
            }
          }
        });

        this.isInitialized = true;
        console.log('[Firebase] Initialized with Cloud Firestore & Auth. Project ID:', this.config.projectId);
      } catch (err) {
        console.warn('[Firebase] Initialization error:', err);
      }
    } else {
      console.log('[Firebase] Running in Local Offline Mode. Cloud sync unconfigured.');
    }

    // 3. Restore session from localStorage if Firebase Auth hasn't loaded yet or offline
    if (!this.currentUser) {
      const savedUser = safeStorage.getItem('wc_current_user');
      if (savedUser) {
        try {
          this.currentUser = JSON.parse(savedUser);
        } catch {
          this.currentUser = null;
        }
      }
    }

    this.updateStatusUI();
    this.updateUserUI();
  },

  // Save new Firebase credentials and re-initialize
  async saveCredentials(rawInput) {
    let parsed = {};

    if (typeof rawInput === 'string') {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        // Disconnect and switch to offline mode
        safeStorage.removeItem('wc_firebase_config');
        this.config = { isConfigured: false };
        this.updateStatusUI();
        return { success: true, message: 'Switched to Local Offline Mode' };
      }

      // Try parsing as JSON or JS object
      try {
        parsed = JSON.parse(trimmed);
      } catch (e) {
        // Try regex match for common firebaseConfig keys if user pasted JS code
        const apiKeyMatch = trimmed.match(/apiKey["']?\s*:\s*["']([^"']+)["']/);
        const authDomainMatch = trimmed.match(/authDomain["']?\s*:\s*["']([^"']+)["']/);
        const projectIdMatch = trimmed.match(/projectId["']?\s*:\s*["']([^"']+)["']/);
        const storageBucketMatch = trimmed.match(/storageBucket["']?\s*:\s*["']([^"']+)["']/);
        const messagingSenderIdMatch = trimmed.match(/messagingSenderId["']?\s*:\s*["']([^"']+)["']/);
        const appIdMatch = trimmed.match(/appId["']?\s*:\s*["']([^"']+)["']/);

        if (apiKeyMatch && projectIdMatch) {
          parsed = {
            apiKey: apiKeyMatch[1],
            authDomain: authDomainMatch ? authDomainMatch[1] : '',
            projectId: projectIdMatch[1],
            storageBucket: storageBucketMatch ? storageBucketMatch[1] : '',
            messagingSenderId: messagingSenderIdMatch ? messagingSenderIdMatch[1] : '',
            appId: appIdMatch ? appIdMatch[1] : ''
          };
        } else {
          return { success: false, message: 'Invalid configuration format. Please paste valid JSON or individual keys.' };
        }
      }
    } else if (typeof rawInput === 'object' && rawInput !== null) {
      parsed = rawInput;
    }

    const cleanConfig = {
      apiKey: (parsed.apiKey || '').trim(),
      authDomain: (parsed.authDomain || '').trim(),
      projectId: (parsed.projectId || '').trim(),
      storageBucket: (parsed.storageBucket || '').trim(),
      messagingSenderId: (parsed.messagingSenderId || '').trim(),
      appId: (parsed.appId || '').trim(),
      measurementId: (parsed.measurementId || '').trim(),
    };

    if (!cleanConfig.apiKey || !cleanConfig.projectId) {
      return { success: false, message: 'Both "apiKey" and "projectId" are required for Firebase Cloud Sync.' };
    }

    try {
      safeStorage.setItem('wc_firebase_config', JSON.stringify(cleanConfig));
      this.init();
      return { success: true, message: `Successfully connected to Firebase project "${cleanConfig.projectId}"!` };
    } catch (err) {
      return { success: false, message: `Firebase setup error: ${err.message}` };
    }
  },

  updateStatusUI() {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('firebase-status-pill') || document.getElementById('supabase-status-pill');
    if (!badge) return;

    if (this.config.isConfigured) {
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Firebase: ${this.config.projectId}`;
      badge.className = "px-3 py-1 text-xs rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-2 cursor-pointer hover:bg-emerald-500/20 transition";
      badge.title = `Connected to Firebase Cloud Firestore (${this.config.projectId})`;
    } else {
      badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span> Connect Firebase`;
      badge.className = "px-3 py-1 text-xs rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-2 cursor-pointer hover:bg-amber-500/20 transition";
      badge.title = "Click to configure your Google Firebase Cloud Firestore Project";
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

  async setSubscription(tier) {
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

    safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));

    // Update in Firestore if connected
    if (this.config.isConfigured && this.db && this.currentUser.id) {
      try {
        await this.db.collection('users').doc(this.currentUser.id).set({
          tier: tier,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      } catch (e) {
        console.warn('[Firebase] Could not sync subscription update to Firestore:', e);
      }
    }

    this.updateUserUI();
    return this.currentUser;
  },

  // Firebase Authentication: Sign Up
  async signUp(email, password, fullName = 'Client') {
    const cleanEmail = email.trim();
    const cleanName = (fullName || 'Client').trim();

    if (this.config.isConfigured && this.auth) {
      const credential = await this.auth.createUserWithEmailAndPassword(cleanEmail, password);
      const user = credential.user;

      if (user && cleanName) {
        await user.updateProfile({ displayName: cleanName });
      }

      const userProfile = {
        id: user.uid,
        email: cleanEmail,
        fullName: cleanName,
        tier: 'free',
        status: 'active',
        isLoggedIn: true
      };

      if (this.db) {
        await this.db.collection('users').doc(user.uid).set({
          uid: user.uid,
          email: cleanEmail,
          fullName: cleanName,
          tier: 'free',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }

      this.currentUser = userProfile;
      safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    } else {
      // Local authenticated mode
      this.currentUser = {
        id: 'usr_' + Date.now(),
        email: cleanEmail,
        fullName: cleanName,
        tier: 'free',
        status: 'active',
        isLoggedIn: true
      };
      safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    }
  },

  // Firebase Authentication: Sign In
  async signIn(email, password) {
    const cleanEmail = email.trim();

    if (this.config.isConfigured && this.auth) {
      const credential = await this.auth.signInWithEmailAndPassword(cleanEmail, password);
      const user = credential.user;

      let tier = 'free';
      let fullName = user.displayName || cleanEmail.split('@')[0];

      if (this.db) {
        try {
          const doc = await this.db.collection('users').doc(user.uid).get();
          if (doc.exists) {
            const data = doc.data();
            tier = data.tier || tier;
            fullName = data.fullName || fullName;
          }
        } catch (e) {
          console.warn('[Firebase] Profile fetch warning:', e);
        }
      }

      this.currentUser = {
        id: user.uid,
        email: user.email,
        fullName: fullName,
        tier: tier,
        status: 'active',
        isLoggedIn: true
      };

      safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();

      await this.loadCloudAssessment();
      return this.currentUser;
    } else {
      // Local authenticated mode
      this.currentUser = {
        id: 'usr_' + Date.now(),
        email: cleanEmail,
        fullName: cleanEmail.split('@')[0],
        tier: 'free',
        status: 'active',
        isLoggedIn: true
      };
      safeStorage.setItem('wc_current_user', JSON.stringify(this.currentUser));
      this.updateUserUI();
      return this.currentUser;
    }
  },

  // Sign Out
  async signOut() {
    if (this.config.isConfigured && this.auth) {
      try {
        await this.auth.signOut();
      } catch (e) {
        console.warn('[Firebase] SignOut warning:', e);
      }
    }

    this.currentUser = null;
    safeStorage.removeItem('wc_current_user');
    this.updateUserUI();
  },

  updateUserUI() {
    if (typeof document === 'undefined') return;
    const u = this.currentUser;
    const authContainer = document.getElementById('header-auth-container');
    if (!authContainer) return;

    if (u && u.isLoggedIn) {
      let tierBadge = '';
      if (u.tier === 'private_client') {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">👑 PRIVATE CLIENT</span>';
      } else if (u.tier === 'pro') {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-primary/20 text-gold-light border border-gold-primary/40">⭐ PRO REPORT</span>';
      } else {
        tierBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-300 border border-slate-500/40">FREE PREVIEW</span>';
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

  // Load Latest Assessment from Firestore (no composite index required)
  async loadCloudAssessment() {
    if (!this.config.isConfigured || !this.db || !this.auth?.currentUser) return null;

    try {
      const uid = this.auth.currentUser.uid;
      const snapshot = await this.db.collection('assessments')
        .where('userId', '==', uid)
        .limit(25)
        .get();

      if (!snapshot.empty) {
        const docs = snapshot.docs.map(d => ({ id: d.id, data: d.data() }));
        docs.sort((a, b) => String(b.data.timestamp || '').localeCompare(String(a.data.timestamp || '')));
        const latest = docs[0];
        if (latest.data.rawPayload?.client && typeof window.onCloudAssessmentLoaded === 'function') {
          console.log('[Firebase] Loaded cloud assessment from Firestore:', latest.id);
          window.onCloudAssessmentLoaded(latest.data.rawPayload.client);
        }
        return latest.data;
      }
    } catch (e) {
      console.warn('[Firebase] Could not load cloud assessment from Firestore:', e);
    }
    return null;
  },

  // Save full Assessment & Computed Wealth Report to Firestore & LocalStorage
  async saveAssessmentAndReport(clientData, analysisResult) {
    const localId = 'assessment_' + Date.now();
    const payload = {
      id: localId,
      timestamp: new Date().toISOString(),
      user: this.currentUser,
      client: clientData,
      report: analysisResult
    };

    // 1. Persist to LocalStorage for instant offline availability
    try {
      const history = JSON.parse(safeStorage.getItem('wc_assessment_history') || '[]');
      history.unshift(payload);
      safeStorage.setItem('wc_assessment_history', JSON.stringify(history.slice(0, 15)));
      safeStorage.setItem('wc_latest_assessment', JSON.stringify(payload));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    // 2. Sync to Firebase Cloud Firestore only when user is authenticated
    const authedUid = this.auth?.currentUser?.uid;
    if (this.config.isConfigured && this.db && authedUid) {
      try {
        console.log('[Firebase] Syncing assessment to Cloud Firestore...');
        const assessmentRecord = {
          userId: authedUid,
          clientName: clientData.clientName || 'Client',
          clientAge: clientData.clientAge || 0,
          householdType: clientData.householdType || 'Double Income With Kids',
          dependentsCount: clientData.dependentsCount || 0,
          monthlyIncome: clientData.monthlyIncome || 0,
          monthlyExpenses: clientData.monthlyExpenses || 0,
          monthlyEmi: clientData.monthlyEmi || 0,
          liquidEmergencyFund: clientData.liquidEmergencyFund || 0,
          totalEquity: clientData.totalEquity || 0,
          totalDebtInvestments: clientData.totalDebtInvestments || 0,
          goldRealEstate: clientData.goldRealEstate || 0,
          pureTermInsurance: clientData.pureTermInsurance || 0,
          employerInsurance: clientData.employerInsurance || 0,
          healthBaseInsurance: clientData.healthBaseInsurance || 0,
          healthSuperTopup: clientData.healthSuperTopup || 0,
          mfCount: clientData.mfCount || 0,
          hasBluechipOverlap: clientData.hasBluechipOverlap || false,
          taxRegime: clientData.taxRegime || 'new',
          unrealizedLtcg: clientData.unrealizedLtcg || 0,
          hasNps: clientData.hasNps || false,
          nomineeStatus: clientData.nomineeStatus || 'Pending Review',
          hasWill: clientData.hasWill || false,
          isWillRegistered: clientData.isWillRegistered || false,
          rawPayload: payload,
          timestamp: new Date().toISOString(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        const assessmentRef = await this.db.collection('assessments').add(assessmentRecord);

        const reportRecord = {
          assessmentId: assessmentRef.id,
          userId: authedUid,
          overallScore: analysisResult.finalScore || 0,
          grade: analysisResult.grade || 'C',
          gradeLabel: analysisResult.gradeLabel || 'Moderate Health',
          pillarScores: analysisResult.pillarScores || {},
          emergencyRunwayMonths: analysisResult.pillars?.Liquidity?.actualRunwayMonths || 0,
          dtiRatio: analysisResult.pillars?.Debt?.dtiRatioPct || 0,
          isDebtTrap: analysisResult.pillars?.Debt?.isDebtTrap || false,
          humanLifeValueGap: analysisResult.pillars?.Risk?.hlvGap || 0,
          annualTaxSavingsOpportunity: analysisResult.pillars?.Tax?.annualSavings || 0,
          crisisSimulator: analysisResult.crisisSimulation || null,
          leakageAudit: analysisResult.leakageAudit || null,
          prioritizedRoadmap: analysisResult.roadmap || [],
          fullReport: analysisResult,
          timestamp: new Date().toISOString(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        await this.db.collection('wealth_reports').add(reportRecord);

        console.log('[Firebase] Successfully stored assessment & diagnostic report in Firestore!');
        return { success: true, mode: 'cloud' };
      } catch (err) {
        console.warn('[Firebase] Firestore sync warning:', err);
        return { success: true, mode: 'local', error: err.message };
      }
    }

    return { success: true, mode: 'local' };
  },

  // Account Aggregator Data Handshake
  async fetchMockAccountAggregatorData(bankName = 'HDFC Bank & CAMS (Verified)') {
    if (!this.hasFeatureAccess('account_aggregator')) {
      throw new Error('FEATURE_LOCKED: Account Aggregator is restricted to Private Client Tier');
    }

    // Realistic API delay simulation
    await new Promise(r => setTimeout(r, 1200));

    return {
      bankName: bankName,
      consentHandle: 'AA-CONSENT-99281-SEBI',
      timestamp: new Date().toISOString(),
      verifiedData: {
        liquidEmergencyFund: 1500000,
        monthlyIncome: 450000,
        monthlyExpenses: 120000,
        monthlyEmi: 65000,
        totalEquity: 9500000,
        totalDebtInvestments: 2500000,
        pureTermInsurance: 40000000,
        healthBaseInsurance: 1500000,
        healthSuperTopup: 5000000,
        mfCount: 8,
        hasBluechipOverlap: true
      }
    };
  }
};

// Global assignments for zero friction & backward compatibility
if (typeof window !== 'undefined') {
  window.FirebaseSync = FirebaseSync;
  window.SupabaseSync = FirebaseSync; // Backward compatibility alias
}
if (typeof module !== 'undefined') {
  module.exports = FirebaseSync;
}
