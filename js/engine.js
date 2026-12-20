// ==============================================================================
// WEALTHCHECK 360 - WORLD-CLASS FINANCIAL DIAGNOSTIC & SCORING ENGINE
// Authored with Private Wealth Management & Comprehensive Financial Planning Standards
// ==============================================================================

const WealthCheckEngine = {
  // Wealth Tier Classifications & Peer Benchmarks
  WEALTH_TIERS: {
    middle_class: {
      name: "Middle Class",
      rangeINR: "₹6L - ₹24L / year",
      peerSavingsRate: 22,
      optimalSavingsRate: 30,
      peerEmergencyMonths: 4.0,
      optimalEmergencyMonths: 6.0,
      focus: "Debt containment, emergency runway, pure term insurance, and disciplined SIP creation."
    },
    upper_middle: {
      name: "Upper Middle Class",
      rangeINR: "₹24L - ₹65L / year",
      peerSavingsRate: 28,
      optimalSavingsRate: 35,
      peerEmergencyMonths: 6.0,
      optimalEmergencyMonths: 8.0,
      focus: "Tax regime optimization, bluechip fund consolidation, Super Top-Up health cover, and child education goals."
    },
    emerging_affluent: {
      name: "Emerging Affluent",
      rangeINR: "₹65L - ₹1.5Cr / year",
      peerSavingsRate: 32,
      optimalSavingsRate: 42,
      peerEmergencyMonths: 7.0,
      optimalEmergencyMonths: 10.0,
      focus: "Lifestyle creep prevention, LTCG tax harvesting, nominee & estate governance, and 70/20/10 asset allocation."
    },
    hnw: {
      name: "High Net Worth (HNW)",
      rangeINR: "₹1.5Cr - ₹5Cr / year",
      peerSavingsRate: 40,
      optimalSavingsRate: 50,
      peerEmergencyMonths: 9.0,
      optimalEmergencyMonths: 12.0,
      focus: "Wealth preservation, multi-asset diversification, registered estate wills, private trusts, and generational legacy."
    },
    uhnw: {
      name: "Ultra High Net Worth (UHNW)",
      rangeINR: "> ₹5Cr / year",
      peerSavingsRate: 48,
      optimalSavingsRate: 60,
      peerEmergencyMonths: 12.0,
      optimalEmergencyMonths: 18.0,
      focus: "Family office structuring, cross-border tax planning, private equity/alternatives, and philanthropic governance."
    }
  },

  // Currency configuration
  CURRENCIES: {
    INR: { symbol: "₹", factor: 1, isLakhSystem: true, name: "Indian Rupee (₹)" },
    USD: { symbol: "$", factor: 0.012, isLakhSystem: false, name: "US Dollar ($)" },
    EUR: { symbol: "€", factor: 0.011, isLakhSystem: false, name: "Euro (€)" },
    GBP: { symbol: "£", factor: 0.0095, isLakhSystem: false, name: "British Pound (£)" },
    AED: { symbol: "AED ", factor: 0.044, isLakhSystem: false, name: "UAE Dirham (AED)" },
    SGD: { symbol: "S$", factor: 0.016, isLakhSystem: false, name: "Singapore Dollar (S$)" }
  },

  // Format currency numbers nicely
  formatCurrency(amount, currencyCode = 'INR') {
    const curr = this.CURRENCIES[currencyCode] || this.CURRENCIES.INR;
    const val = Number(amount) || 0;
    
    if (curr.isLakhSystem) {
      if (Math.abs(val) >= 10000000) {
        return `${curr.symbol}${(val / 10000000).toFixed(2)} Cr`;
      }
      if (Math.abs(val) >= 100000) {
        return `${curr.symbol}${(val / 100000).toFixed(2)} Lakhs`;
      }
      return `${curr.symbol}${val.toLocaleString('en-IN')}`;
    } else {
      if (Math.abs(val) >= 1000000000) {
        return `${curr.symbol}${(val / 1000000000).toFixed(2)}B`;
      }
      if (Math.abs(val) >= 1000000) {
        return `${curr.symbol}${(val / 1000000).toFixed(2)}M`;
      }
      if (Math.abs(val) >= 1000) {
        return `${curr.symbol}${(val / 1000).toFixed(1)}k`;
      }
      return `${curr.symbol}${val.toLocaleString('en-US')}`;
    }
  },

  // Determine Wealth Tier based on annual income
  determineTier(annualIncome) {
    if (annualIncome <= 2400000) return 'middle_class';
    if (annualIncome <= 6500000) return 'upper_middle';
    if (annualIncome <= 15000000) return 'emerging_affluent';
    if (annualIncome <= 50000000) return 'hnw';
    return 'uhnw';
  },

  // Normalize and sanitize client inputs (preserves legitimate 0 values)
  normalizeInputs(input = {}) {
    const num = (val, fallback = 0) => (
      val !== undefined && val !== null && val !== '' && !Number.isNaN(Number(val))
        ? Math.max(0, Number(val))
        : fallback
    );

    return {
      clientName: input.clientName || 'Valued Client',
      clientAge: num(input.clientAge, 35) || 35,
      householdType: input.householdType || 'dual_income',
      dependentsCount: num(input.dependentsCount, 1),
      currency: input.currency || 'INR',

      monthlyIncome: num(input.monthlyIncome, 0),
      monthlyExpenses: num(input.monthlyExpenses, 0),
      monthlyEmi: num(input.monthlyEmi, 0),

      liquidEmergencyFund: num(input.liquidEmergencyFund, 0),
      totalEquity: num(input.totalEquity, 0),
      totalDebtInvestments: num(input.totalDebtInvestments, 0),
      goldRealEstate: num(input.goldRealEstate, 0),

      pureTermInsurance: num(input.pureTermInsurance, 0),
      employerInsurance: num(input.employerInsurance, 0),
      healthBaseInsurance: num(input.healthBaseInsurance, 0),
      healthSuperTopup: num(input.healthSuperTopup, 0),

      mfCount: num(input.mfCount, 0),
      hasBluechipOverlap: input.hasBluechipOverlap !== undefined ? Boolean(input.hasBluechipOverlap) : false,

      taxRegime: input.taxRegime || 'new',
      hasNps: Boolean(input.hasNps),
      unrealizedLtcg: num(input.unrealizedLtcg, 0),

      nomineeStatus: input.nomineeStatus || 'complete',
      hasWill: Boolean(input.hasWill),
      isWillRegistered: Boolean(input.isWillRegistered)
    };
  },

  // ============================================================================
  // MASTER DIAGNOSTIC ENGINE (Calculates 360 Score & Diagnostic Insights)
  // ============================================================================
  analyze(input) {
    const data = this.normalizeInputs(input);

    const annualIncome = data.monthlyIncome * 12;
    const tierKey = this.determineTier(annualIncome);
    const tier = this.WEALTH_TIERS[tierKey];

    // --------------------------------------------------------------------------
    // 1. LIQUIDITY & EMERGENCY RUNWAY DIAGNOSTIC
    // --------------------------------------------------------------------------
    const targetRunwayMonths = data.householdType === 'dual_income' ? 6 : 9;
    const targetBufferAmount = data.monthlyExpenses * targetRunwayMonths;
    const actualRunwayMonths = data.monthlyExpenses > 0
      ? (data.liquidEmergencyFund / data.monthlyExpenses)
      : (data.liquidEmergencyFund > 0 ? 12 : 0);
    
    let runwayZone = 'Red';
    let liquidityScore = 0;
    if (actualRunwayMonths >= targetRunwayMonths) {
      runwayZone = 'Green';
      // High score, with mild penalty if excessive idle cash (>24 months) causing cash drag
      if (actualRunwayMonths > 24) {
        liquidityScore = 90; // cash drag leakage
      } else {
        liquidityScore = Math.min(100, 85 + (actualRunwayMonths / targetRunwayMonths) * 15);
      }
    } else if (actualRunwayMonths >= targetRunwayMonths * 0.5) {
      runwayZone = 'Amber';
      liquidityScore = Math.round((actualRunwayMonths / targetRunwayMonths) * 75);
    } else {
      runwayZone = 'Red';
      liquidityScore = Math.round((actualRunwayMonths / targetRunwayMonths) * 50);
    }
    liquidityScore = Math.max(10, Math.min(100, Math.round(liquidityScore)));

    const liquidityInsight = {
      actualRunwayMonths: Number(actualRunwayMonths.toFixed(1)),
      targetRunwayMonths,
      targetBufferAmount,
      runwayZone,
      score: liquidityScore,
      headline: runwayZone === 'Green' 
        ? `Green Zone (${actualRunwayMonths.toFixed(1)} Months Runway)` 
        : (runwayZone === 'Amber' 
            ? `Amber Zone (${actualRunwayMonths.toFixed(1)} Months - Vulnerable)` 
            : `Critical Red Zone (${actualRunwayMonths.toFixed(1)} Months Buffer)`),
      statusText: runwayZone === 'Green'
        ? `Comfortably exceeds the ${targetRunwayMonths}-month benchmark for ${data.householdType.replace('_', ' ')} households.`
        : `Deficit of ${this.formatCurrency(Math.max(0, targetBufferAmount - data.liquidEmergencyFund), data.currency)}. In an emergency, assets would need to be liquidated distressingly.`
    };

    // --------------------------------------------------------------------------
    // 2. DEBT & SOLVENCY HEALTH DIAGNOSTIC
    // --------------------------------------------------------------------------
    const dtiRatio = data.monthlyIncome > 0
      ? (data.monthlyEmi / data.monthlyIncome)
      : (data.monthlyEmi > 0 ? 1.0 : 0);
    const isDebtTrap = dtiRatio > 0.40;
    const isDtiElevated = dtiRatio > 0.30 && dtiRatio <= 0.40;

    let debtScore = 100;
    if (dtiRatio <= 0.20) {
      debtScore = 100;
    } else if (dtiRatio <= 0.30) {
      debtScore = 90;
    } else if (dtiRatio <= 0.35) {
      debtScore = 70;
    } else if (dtiRatio <= 0.40) {
      debtScore = 50;
    } else {
      debtScore = Math.max(10, Math.round(100 - (dtiRatio * 150)));
    }

    const debtInsight = {
      dtiRatioPct: Number((dtiRatio * 100).toFixed(1)),
      isDebtTrap,
      isDtiElevated,
      score: debtScore,
      headline: isDebtTrap 
        ? `Debt Trap Alert! (DTI: ${(dtiRatio * 100).toFixed(1)}%)`
        : (isDtiElevated ? `Elevated EMI Load (${(dtiRatio * 100).toFixed(1)}%)` : `Healthy Solvency (${(dtiRatio * 100).toFixed(1)}%)`),
      statusText: isDebtTrap
        ? "Warning: Over 40% of net monthly income goes toward EMIs. Prioritize aggressive high-interest debt paydown."
        : (isDtiElevated 
            ? "Your debt commitments absorb nearly a third of your income, curbing flexibility and compounding speed."
            : "Comfortably within the safe < 30% financial threshold.")
    };

    // --------------------------------------------------------------------------
    // 3. RISK PROTECTION & HUMAN LIFE VALUE (HLV) DIAGNOSTIC
    // --------------------------------------------------------------------------
    // True HLV Formula: 15x annual income + liabilities - liquid savings
    // Or Income Replacement to Age 60: (60 - age) * annualIncome * 0.7 + debt
    const workingYearsLeft = Math.max(5, 60 - data.clientAge);
    const requiredHlv = Math.round(annualIncome * Math.min(20, Math.max(12, workingYearsLeft * 0.65)));
    
    // Employer group cover has 50% discount value because it vanishes if fired/resigning!
    const effectiveEmployerCover = data.employerInsurance * 0.40;
    const effectiveLifeCover = data.pureTermInsurance + effectiveEmployerCover;
    const hlvGap = Math.max(0, requiredHlv - effectiveLifeCover);
    const hlvCoverageRatio = requiredHlv > 0 ? (effectiveLifeCover / requiredHlv) : 1;

    // Health cover check
    const isHealthInadequate = (data.healthBaseInsurance + data.healthSuperTopup) < 2500000;
    const hasSuperTopup = data.healthSuperTopup > 0;

    let riskScore = Math.round(hlvCoverageRatio * 70);
    if (data.pureTermInsurance >= (requiredHlv * 0.8)) riskScore += 15;
    if (hasSuperTopup) riskScore += 15;
    riskScore = Math.max(10, Math.min(100, riskScore));

    const riskInsight = {
      requiredHlv,
      effectiveLifeCover,
      hlvGap,
      hlvCoverageRatioPct: Number((hlvCoverageRatio * 100).toFixed(1)),
      isHealthInadequate,
      hasSuperTopup,
      score: riskScore,
      headline: hlvGap > 0 
        ? `Protection Shortfall: ${this.formatCurrency(hlvGap, data.currency)}`
        : "Fully Protected via Human Life Value",
      statusText: hlvGap > 0
        ? `Your family faces an unhedged shortfall of ${this.formatCurrency(hlvGap, data.currency)}. Relying primarily on corporate group term insurance exposes your dependents to catastrophic vulnerability between job switches.`
        : "Your dependents are securely insulated against loss of breadwinner earnings."
    };

    // --------------------------------------------------------------------------
    // 4. INVESTMENT HYGIENE & PORTFOLIO OVERLAP DIAGNOSTIC
    // --------------------------------------------------------------------------
    const totalPortfolio = data.totalEquity + data.totalDebtInvestments + data.goldRealEstate;
    const equityPct = totalPortfolio > 0 ? Math.round((data.totalEquity / totalPortfolio) * 100) : 70;
    const debtPct = totalPortfolio > 0 ? Math.round((data.totalDebtInvestments / totalPortfolio) * 100) : 20;
    const goldPct = totalPortfolio > 0 ? Math.round((data.goldRealEstate / totalPortfolio) * 100) : 10;

    // Recommended age split: (100 - age) in equity
    const targetEquityPct = Math.max(40, Math.min(85, 100 - data.clientAge));
    const targetDebtPct = Math.round((100 - targetEquityPct) * 0.7);
    const targetGoldPct = 100 - targetEquityPct - targetDebtPct;

    let hygieneScore = 100;
    // Overlap penalty
    if (data.mfCount > 5) hygieneScore -= 20;
    if (data.hasBluechipOverlap) hygieneScore -= 20;
    // Over-allocation penalty (e.g. 85%+ equity with zero debt/gold hedging)
    if (Math.abs(equityPct - targetEquityPct) > 15) hygieneScore -= 15;
    hygieneScore = Math.max(20, Math.min(100, hygieneScore));

    const hygieneInsight = {
      mfCount: data.mfCount,
      hasBluechipOverlap: data.hasBluechipOverlap,
      equityPct,
      debtPct,
      goldPct,
      targetEquityPct,
      targetDebtPct,
      targetGoldPct,
      score: hygieneScore,
      topOverlapStocks: ["HDFC Bank", "Reliance Industries", "ICICI Bank", "TCS", "Infosys"],
      overlapPercentage: data.hasBluechipOverlap ? 62 : 24,
      headline: data.hasBluechipOverlap && data.mfCount > 4
        ? `Overlap Alert: 62% Capital in 5 Mega-Cap Stocks`
        : (data.mfCount > 5 ? `Portfolio Clutter (${data.mfCount} Mutual Funds)` : `Balanced & Streamlined Portfolio`),
      statusText: data.hasBluechipOverlap
        ? `Holding ${data.mfCount} Bluechip mutual funds creates an "Illusion of Diversification". Multiple fund managers are making identical bets, concentrating 62% of your wealth in just 5 mega-cap names while charging overlapping expense ratios.`
        : `Your portfolio exhibits clean asset diversification across equity, fixed income, and hedging assets.`
    };

    // --------------------------------------------------------------------------
    // 5. TAX OPTIMIZATION & CAPITAL GAINS HARVESTING DIAGNOSTIC
    // --------------------------------------------------------------------------
    // Old vs New Regime calculation for Indian Taxation (FY 2025-26 benchmarks)
    // In Old: standard ded (50k) + 80C (1.5L) + 80D (25k) + NPS (50k) = ~2.75L deductions
    // In New: standard ded (75k) + lower slab rates + rebate up to 7L/12L
    let taxSavingsOpportunity = 0;
    let recommendedRegime = 'new';
    
    if (annualIncome >= 1500000 && data.taxRegime === 'old') {
      // Switching to New Regime typically saves 45k - 85k per year for high earners without massive home loans
      taxSavingsOpportunity += 84500;
      recommendedRegime = 'new';
    } else if (annualIncome >= 1200000 && annualIncome < 1500000 && data.taxRegime === 'old') {
      taxSavingsOpportunity += 62000;
      recommendedRegime = 'new';
    } else if (annualIncome > 700000 && annualIncome < 1200000 && data.taxRegime === 'old') {
      taxSavingsOpportunity += 42000;
      recommendedRegime = 'new';
    }

    // NPS 80CCD opportunity
    if (!data.hasNps && annualIncome > 1000000) {
      taxSavingsOpportunity += 15600; // 31.2% tax bracket on 50k
    }

    // LTCG Tax Harvesting (Section 112A exempts up to ₹1.25 Lakhs per year!)
    const harvestableLtcg = Math.min(125000, data.unrealizedLtcg);
    const harvestTaxSaved = Math.round(harvestableLtcg * 0.125); // 12.5% LTCG tax
    taxSavingsOpportunity += harvestTaxSaved;

    const tenYearCompoundedTaxBenefit = Math.round(taxSavingsOpportunity * 14.4); // 10 years at 8% CAGR

    let taxScore = 65;
    if (taxSavingsOpportunity === 0) taxScore = 95;
    else if (taxSavingsOpportunity <= 25000) taxScore = 80;
    else if (taxSavingsOpportunity <= 60000) taxScore = 60;
    else taxScore = 45;

    const taxInsight = {
      currentRegime: data.taxRegime,
      recommendedRegime,
      annualSavings: taxSavingsOpportunity,
      tenYearCompoundedTaxBenefit,
      harvestableLtcg,
      harvestTaxSaved,
      score: taxScore,
      headline: taxSavingsOpportunity > 0
        ? `Tax Give-Back: ${this.formatCurrency(taxSavingsOpportunity, data.currency)} / year Left on Table`
        : "Tax Structure Optimally Streamlined",
      statusText: taxSavingsOpportunity > 0
        ? `By switching to the New Tax Regime, utilizing Section 80CCD NPS, and harvesting ${this.formatCurrency(harvestableLtcg, data.currency)} in LTCG annually, you can reclaim ${this.formatCurrency(taxSavingsOpportunity, data.currency)} each year (${this.formatCurrency(tenYearCompoundedTaxBenefit, data.currency)} 10-year compounding value).`
        : "Your tax outflows are minimized across deductions and capital gains brackets."
    };

    // --------------------------------------------------------------------------
    // 6. ESTATE PLANNING & LEGACY FRICTION DIAGNOSTIC
    // --------------------------------------------------------------------------
    let legacyScore = 20;
    let probateRiskMonths = '18 - 24 months';

    if (data.hasWill && data.isWillRegistered && data.nomineeStatus === 'complete') {
      legacyScore = 100;
      probateRiskMonths = 'Instant (0 - 30 days)';
    } else if (data.hasWill && data.nomineeStatus === 'complete') {
      legacyScore = 80;
      probateRiskMonths = '2 - 4 months';
    } else if (data.nomineeStatus === 'complete' && !data.hasWill) {
      legacyScore = 50;
      probateRiskMonths = '6 - 12 months';
    } else if (data.nomineeStatus === 'partial' || data.nomineeStatus === 'outdated') {
      legacyScore = 30;
      probateRiskMonths = '12 - 18 months';
    } else {
      legacyScore = 10;
      probateRiskMonths = '18 - 24+ months';
    }

    const legacyInsight = {
      nomineeStatus: data.nomineeStatus,
      hasWill: data.hasWill,
      isWillRegistered: data.isWillRegistered,
      probateRiskMonths,
      score: legacyScore,
      headline: legacyScore < 60 
        ? `Asset Freeze Hazard: ${probateRiskMonths} Court Probate Delay`
        : "Comprehensive Estate & Succession Protection",
      statusText: legacyScore < 60
        ? `Without an updated Will and verified cross-institution nominees (Bank, Demat, Mutual Funds), surviving dependents face 18-24 months of legal succession suits, frozen bank accounts, and asset liquidation gridlock.`
        : "Clear succession mandates ensure frictionless, tax-efficient transfer of wealth to your heirs."
    };

    // --------------------------------------------------------------------------
    // WEIGHTED OVERALL 360 HEALTH SCORE CALCULATION
    // --------------------------------------------------------------------------
    // Weights: Liquidity (20%), Debt (20%), Protection (20%), Hygiene (15%), Tax (15%), Legacy (10%)
    const weightedScore = (
      (liquidityScore * 0.20) +
      (debtScore * 0.20) +
      (riskScore * 0.20) +
      (hygieneScore * 0.15) +
      (taxScore * 0.15) +
      (legacyScore * 0.10)
    );
    const finalScore = Number(weightedScore.toFixed(1));

    // Grade classification
    let grade = 'B-';
    let gradeLabel = 'Solid with Strategic Gaps';
    let gradeColor = '#6366F1'; // Electric Indigo
    if (finalScore >= 90) {
      grade = 'AAA';
      gradeLabel = 'Elite Financial Fortress';
      gradeColor = '#10B981'; // Emerald
    } else if (finalScore >= 80) {
      grade = 'A';
      gradeLabel = 'Strong & Resilient Foundation';
      gradeColor = '#22D3EE'; // Cool Cyan
    } else if (finalScore >= 70) {
      grade = 'B-';
      gradeLabel = 'Solid Momentum with Critical Vulnerabilities';
      gradeColor = '#818CF8'; // Soft Indigo
    } else if (finalScore >= 55) {
      grade = 'C';
      gradeLabel = 'Moderate Fragility & Leakage';
      gradeColor = '#F97316'; // Orange
    } else {
      grade = 'D';
      gradeLabel = 'Critical Risk: Immediate Restructuring Required';
      gradeColor = '#EF4444'; // Red
    }

    // Savings rate analysis & Lifestyle creep check
    const currentSavingsAmount = Math.max(0, data.monthlyIncome - data.monthlyExpenses - data.monthlyEmi);
    const currentSavingsRate = data.monthlyIncome > 0 ? Math.round((currentSavingsAmount / data.monthlyIncome) * 100) : 0;
    const isLifestyleCreepDetected = currentSavingsRate < tier.peerSavingsRate;

    // --------------------------------------------------------------------------
    // PRIORITIZED 360 ACTION ROADMAP GENERATION
    // --------------------------------------------------------------------------
    const roadmap = [];

    // 1. Term Insurance Gap
    if (hlvGap > 0) {
      roadmap.push({
        id: 'action_term_insurance',
        priority: 'HIGH',
        pillar: 'Risk Protection',
        title: `Procure ${this.formatCurrency(hlvGap, data.currency)} Independent Pure Term Cover`,
        timeline: 'Within 30 days',
        effort: '2-3 hours (Application & medicals)',
        impact: `Eliminates catastrophic ${this.formatCurrency(hlvGap, data.currency)} family shortfall`,
        status: 'pending'
      });
    }

    // 2. Tax Optimization
    if (taxSavingsOpportunity > 0) {
      roadmap.push({
        id: 'action_tax_switch',
        priority: 'HIGH',
        pillar: 'Tax Optimization',
        title: `Switch to New Tax Regime & Harvest ${this.formatCurrency(harvestableLtcg, data.currency)} LTCG`,
        timeline: 'Before April 1st',
        effort: '1-2 hours (HR declaration & portal)',
        impact: `Reclaims ${this.formatCurrency(taxSavingsOpportunity, data.currency)} in annual net cashflow`,
        status: 'pending'
      });
    }

    // 3. Mutual Fund Consolidation & Overlap Cleansing
    if (data.mfCount > 4 || data.hasBluechipOverlap) {
      roadmap.push({
        id: 'action_portfolio_declutter',
        priority: 'MEDIUM',
        pillar: 'Investment Hygiene',
        title: `Consolidate ${data.mfCount} Overlapping Funds into 2 Core Index / Flexicap Funds`,
        timeline: 'Within 60 days',
        effort: '3-4 hours (STP / rebalancing)',
        impact: 'Removes 62% mega-cap concentration and cuts expense ratio leakage',
        status: 'pending'
      });
    }

    // 4. Estate Will & Nominee Cleansing
    if (!data.hasWill || data.nomineeStatus !== 'complete') {
      roadmap.push({
        id: 'action_nominee_will',
        priority: 'MEDIUM',
        pillar: 'Estate & Legacy',
        title: 'Update Cross-Platform Nominees & Draft Registered Will',
        timeline: 'Within 45 days',
        effort: '2-3 hours with estate legal expert',
        impact: 'Prevents 18-24 months probate freeze and court intervention for heirs',
        status: 'pending'
      });
    }

    // 5. Emergency Buffer Top-up (if red or amber)
    if (runwayZone !== 'Green') {
      roadmap.push({
        id: 'action_emergency_topup',
        priority: 'HIGH',
        pillar: 'Liquidity',
        title: `Inject ${this.formatCurrency(Math.max(0, targetBufferAmount - data.liquidEmergencyFund), data.currency)} into Liquid Reserves`,
        timeline: 'Within 90 days',
        effort: 'Set automated monthly sweep',
        impact: `Elevates financial runway from ${actualRunwayMonths.toFixed(1)} to ${targetRunwayMonths} safe months`,
        status: 'pending'
      });
    }

    // 6. Super Top-Up Health Cover
    if (!hasSuperTopup) {
      roadmap.push({
        id: 'action_super_topup',
        priority: 'LOW',
        pillar: 'Risk Protection',
        title: `Add ${this.formatCurrency(2500000, data.currency)} Super Top-up Health Cover`,
        timeline: 'Within 90 days',
        effort: '30 minutes online',
        impact: 'Protects against multi-lakh hospitalization expenses at negligible ₹3k-₹5k premium',
        status: 'pending'
      });
    }

    return {
      client: data,
      tier,
      tierKey,
      finalScore,
      grade,
      gradeLabel,
      gradeColor,
      savings: {
        currentSavingsAmount,
        currentSavingsRate,
        peerSavingsRate: tier.peerSavingsRate,
        optimalSavingsRate: tier.optimalSavingsRate,
        isLifestyleCreepDetected
      },
      pillars: {
        Liquidity: liquidityInsight,
        Debt: debtInsight,
        Risk: riskInsight,
        Hygiene: hygieneInsight,
        Tax: taxInsight,
        Legacy: legacyInsight
      },
      pillarScores: {
        Liquidity: liquidityScore,
        Debt: debtScore,
        Risk: riskScore,
        Hygiene: hygieneScore,
        Tax: taxScore,
        Legacy: legacyScore
      },
      roadmap
    };
  },

  // ============================================================================
  // WHAT-IF SCENARIO PROJECTION SIMULATOR
  // ============================================================================
  simulateProjections(baseAnalysis, adjustments = {}) {
    const {
      savingsBoost = 0,         // Additional monthly savings (e.g. + ₹10,000)
      emiReduction = 0,         // Reduced monthly EMI (e.g. refinancing / prepaying)
      addTermInsurance = false, // Has purchased required term insurance
      doTaxHarvesting = false,  // Has implemented LTCG tax harvesting
      draftWill = false         // Has executed estate will
    } = adjustments;

    const modifiedInput = { ...baseAnalysis.client };
    
    // Apply simulated adjustments
    if (savingsBoost > 0) {
      modifiedInput.monthlyExpenses = Math.max(10000, modifiedInput.monthlyExpenses - savingsBoost);
      modifiedInput.liquidEmergencyFund += (savingsBoost * 6);
    }
    if (emiReduction > 0) {
      modifiedInput.monthlyEmi = Math.max(0, modifiedInput.monthlyEmi - emiReduction);
    }
    if (addTermInsurance) {
      modifiedInput.pureTermInsurance = baseAnalysis.pillars.Risk.requiredHlv;
    }
    if (doTaxHarvesting) {
      modifiedInput.unrealizedLtcg = Math.max(0, modifiedInput.unrealizedLtcg - 125000);
      modifiedInput.taxRegime = 'new';
    }
    if (draftWill) {
      modifiedInput.hasWill = true;
      modifiedInput.isWillRegistered = true;
      modifiedInput.nomineeStatus = 'complete';
    }

    // Recompute score under new conditions
    const simulatedAnalysis = this.analyze(modifiedInput);

    // Compute month-by-month net worth trajectory (12 months)
    const baseSurplus = baseAnalysis.client.monthlyIncome - baseAnalysis.client.monthlyExpenses - baseAnalysis.client.monthlyEmi;
    const simSurplus = modifiedInput.monthlyIncome - modifiedInput.monthlyExpenses - modifiedInput.monthlyEmi;
    const startingWealth = baseAnalysis.client.liquidEmergencyFund + baseAnalysis.client.totalEquity + baseAnalysis.client.totalDebtInvestments + baseAnalysis.client.goldRealEstate;

    const monthlyTrajectory = [];
    for (let m = 0; m <= 12; m++) {
      // 10% annualized equity/compounding growth on invested corpus + cumulative monthly surplus
      const monthlyReturnRate = 0.008; // ~10% annual
      const baseWealth = startingWealth * Math.pow(1 + monthlyReturnRate, m) + (baseSurplus * m);
      const optimizedWealth = startingWealth * Math.pow(1 + monthlyReturnRate, m) + (simSurplus * m);
      
      monthlyTrajectory.push({
        month: m,
        baseWealth: Math.round(baseWealth),
        optimizedWealth: Math.round(optimizedWealth),
        wealthAlpha: Math.round(optimizedWealth - baseWealth)
      });
    }

    return {
      baseScore: baseAnalysis.finalScore,
      simulatedScore: simulatedAnalysis.finalScore,
      scoreDelta: Number((simulatedAnalysis.finalScore - baseAnalysis.finalScore).toFixed(1)),
      monthlyTrajectory,
      simulatedAnalysis
    };
  },

  // ============================================================================
  // FLAGSHIP USP 1: THE BLACK SWAN FINANCIAL FIRE-DRILL STRESS-TESTER
  // Evaluates household survivability across 4 catastrophic life/market shocks
  // ============================================================================
  simulateCrisis(clientData, appliedShields = {}) {
    const data = this.normalizeInputs(clientData);
    const curr = data.currency;
    const monthlyBurn = data.monthlyExpenses + data.monthlyEmi;

    // Apply shield modifications if client enabled them in simulation
    const effectiveLiquid = data.liquidEmergencyFund + (appliedShields.boostRunway ? monthlyBurn * 4 : 0);
    const effectiveTermCover = (data.pureTermInsurance + (data.employerInsurance * 0.4)) + (appliedShields.addTerm ? 35000000 : 0);
    const effectiveHealthCover = (data.healthBaseInsurance + data.healthSuperTopup) + (appliedShields.addSuperTopup ? 5000000 : 0);

    // 1. Scenario: Sudden Breadwinner Job Loss (12 Months duration)
    const jobLossBurn12M = monthlyBurn * 12;
    const jobLossDeficit = Math.max(0, jobLossBurn12M - effectiveLiquid);
    const jobLossRunwayMonths = monthlyBurn > 0 ? Number((effectiveLiquid / monthlyBurn).toFixed(1)) : 0;

    // 2. Scenario: Severe Market Crash (-35% Equity Decline)
    const equityCrashLoss = data.totalEquity * 0.35;
    const crashedEquity = data.totalEquity * 0.65;
    const preNetWorth = effectiveLiquid + data.totalEquity + data.totalDebtInvestments + data.goldRealEstate;
    const postCrashNetWorth = effectiveLiquid + crashedEquity + data.totalDebtInvestments + data.goldRealEstate;
    const netWorthDropPct = preNetWorth > 0 ? Math.round((equityCrashLoss / preNetWorth) * 100) : 0;

    // 3. Scenario: Critical Illness / Medical Catastrophe (₹25 Lakhs sudden billing)
    const medicalCost = 2500000;
    const outOfPocketMedical = Math.max(0, medicalCost - effectiveHealthCover);
    const medicalCrisisSurvives = effectiveHealthCover >= medicalCost;

    // 4. Scenario: Premature Demise of Primary Earner
    const requiredHlv = monthlyBurn * 12 * 20; // 20 years replacement
    const demiseDeficit = Math.max(0, requiredHlv - effectiveTermCover);
    const demiseCoveragePct = requiredHlv > 0 ? Math.min(100, Math.round((effectiveTermCover / requiredHlv) * 100)) : 100;

    // Overall Crisis Resilience Score (0 - 100)
    let resilienceScore = 0;
    // Job loss weight: 30 pts (need at least 8 months runway)
    resilienceScore += Math.min(30, Math.round((jobLossRunwayMonths / 8.0) * 30));
    // Medical cover weight: 25 pts
    resilienceScore += medicalCrisisSurvives ? 25 : Math.round((effectiveHealthCover / medicalCost) * 25);
    // Demise/HLV weight: 30 pts
    resilienceScore += Math.round((demiseCoveragePct / 100) * 30);
    // Diversification/Crash buffer: 15 pts (debt/gold buffer cushion)
    const safetyAssets = effectiveLiquid + data.totalDebtInvestments + data.goldRealEstate;
    const safetyBufferRatio = preNetWorth > 0 ? (safetyAssets / preNetWorth) : 0;
    resilienceScore += Math.min(15, Math.round(safetyBufferRatio * 50));

    resilienceScore = Math.max(10, Math.min(100, Math.round(resilienceScore)));

    let grade = 'MODERATE';
    let gradeColor = '#FBBF24';
    if (resilienceScore >= 80) { grade = 'FORTRESS'; gradeColor = '#10B981'; }
    else if (resilienceScore <= 50) { grade = 'HIGH VULNERABILITY'; gradeColor = '#EF4444'; }

    return {
      resilienceScore,
      grade,
      gradeColor,
      scenarios: [
        {
          id: 'job_loss',
          name: '12-Month Job Loss & Recession',
          severity: jobLossRunwayMonths >= 8 ? 'SAFE' : (jobLossRunwayMonths >= 5 ? 'VULNERABLE' : 'CRITICAL'),
          color: jobLossRunwayMonths >= 8 ? '#10B981' : (jobLossRunwayMonths >= 5 ? '#FBBF24' : '#EF4444'),
          runwayMonths: jobLossRunwayMonths,
          deficit: jobLossDeficit,
          detail: `Your emergency buffer provides ${jobLossRunwayMonths} months of burn against a 12-month recessionary job transition. ${jobLossDeficit > 0 ? `Deficit of ${this.formatCurrency(jobLossDeficit, curr)}.` : '100% cushioned.'}`
        },
        {
          id: 'market_crash',
          name: 'Severe -35% Market Crash',
          severity: netWorthDropPct > 30 ? 'HIGH DRAWDOWN' : 'BUFFERED',
          color: netWorthDropPct > 30 ? '#F97316' : '#10B981',
          lossAmount: equityCrashLoss,
          remainingNetWorth: postCrashNetWorth,
          netWorthDropPct,
          detail: `A 35% equity drawdown erodes ${this.formatCurrency(equityCrashLoss, curr)} (-${netWorthDropPct}% of total net worth). Safe fixed-income & liquid assets provide a cushion.`
        },
        {
          id: 'critical_illness',
          name: '₹25 Lakh Critical Illness Shock',
          severity: medicalCrisisSurvives ? 'FULLY INSULATED' : 'DRAINS RESERVES',
          color: medicalCrisisSurvives ? '#10B981' : '#EF4444',
          outOfPocket: outOfPocketMedical,
          detail: medicalCrisisSurvives 
            ? 'Super Top-Up coverage insulates 100% of the hospital bill with zero out-of-pocket capital drain.' 
            : `Current insurance leaves a ${this.formatCurrency(outOfPocketMedical, curr)} gap, consuming ${Math.round((outOfPocketMedical / (effectiveLiquid || 1)) * 100)}% of your emergency cash.`
        },
        {
          id: 'demise_breadwinner',
          name: 'Premature Loss of Primary Breadwinner',
          severity: demiseCoveragePct >= 85 ? 'SECURED' : (demiseCoveragePct >= 50 ? 'PARTIAL COVER' : 'UNHEDGED CATASTROPHE'),
          color: demiseCoveragePct >= 85 ? '#10B981' : (demiseCoveragePct >= 50 ? '#FBBF24' : '#EF4444'),
          coveragePct: demiseCoveragePct,
          shortfall: demiseDeficit,
          detail: demiseCoveragePct >= 85
            ? 'Family living expenses and loan liabilities are completely insulated via dedicated term cover.'
            : `Your dependents face a ${this.formatCurrency(demiseDeficit, curr)} shortfall. Corporate cover expires immediately upon cessation of employment.`
        }
      ]
    };
  },

  // ============================================================================
  // FLAGSHIP USP 2: HIDDEN WEALTH LEAKAGE SCANNER (FEE & FRICTION AUDIT)
  // Quantifies unforced financial drags that steal compounding alpha
  // ============================================================================
  auditWealthLeakage(clientData) {
    const data = this.normalizeInputs(clientData);
    const curr = data.currency;

    // 1. Regular vs Direct Mutual Fund Commission Drag (0.90% avg)
    const annualMfCommissionDrag = Math.round(data.totalEquity * 0.009);
    const fifteenYearMfLoss = Math.round(data.totalEquity * (Math.pow(1.11, 15) - Math.pow(1.101, 15)));

    // 2. Overlapping Expense Ratio Drag (Paying 1.8% active vs 0.10% index core)
    const overlappingEquity = data.totalEquity * (data.hasBluechipOverlap ? 0.62 : 0.20);
    const annualOverlapFeeWaste = Math.round(overlappingEquity * 0.015);

    // 3. Lazy Cash Drag (Excess cash in 2.75% savings vs 6.8% auto-sweep FD / liquid fund)
    const monthlyBurn = data.monthlyExpenses + data.monthlyEmi;
    const excessCash = Math.max(0, data.liquidEmergencyFund - (monthlyBurn * 2));
    const annualLazyCashLoss = Math.round(excessCash * (0.068 - 0.0275));

    // 4. Missed Section 112A LTCG Tax Harvesting (First ₹1.25L tax-free)
    const harvestableGains = Math.min(125000, data.unrealizedLtcg);
    const annualTaxHarvestingLoss = Math.round(harvestableGains * 0.125);

    // 5. Tax Regime Inefficiency
    let annualTaxRegimeDrag = 0;
    const annualIncome = data.monthlyIncome * 12;
    if (annualIncome >= 1500000 && data.taxRegime === 'old') {
      annualTaxRegimeDrag = 84500;
    }

    const totalAnnualLeakage = annualMfCommissionDrag + annualOverlapFeeWaste + annualLazyCashLoss + annualTaxHarvestingLoss + annualTaxRegimeDrag;
    const fifteenYearCompoundedDrain = Math.round(totalAnnualLeakage * 28.5);

    const allLeakageItems = [
      {
        id: 'regular_mf_commission',
        title: 'Distributor Mutual Fund Commissions',
        annualDrag: annualMfCommissionDrag,
        fifteenYearDrag: fifteenYearMfLoss,
        description: `Paying ~0.90% extra distributor commission on your ${this.formatCurrency(data.totalEquity, curr)} equity holdings instead of Direct Plans.`,
        fixAction: 'Switch to Zero-Commission Direct Mutual Fund Plans via MF Central or AMC portals.'
      },
      {
        id: 'overlap_fee_waste',
        title: 'Overlapping Active Fund Expense Ratios',
        annualDrag: annualOverlapFeeWaste,
        fifteenYearDrag: Math.round(annualOverlapFeeWaste * 28.5),
        description: `Paying active 1.8% management fees on ${this.formatCurrency(overlappingEquity, curr)} across ${data.mfCount || 'multiple'} funds that hold identical top-5 mega caps.`,
        fixAction: 'Replace duplicate large-cap schemes with a single Nifty 50 Index Fund (TER 0.08%).'
      },
      {
        id: 'lazy_cash_yield',
        title: 'Lazy Bank Account Cash Drag',
        annualDrag: annualLazyCashLoss,
        fifteenYearDrag: Math.round(annualLazyCashLoss * 28.5),
        description: `Holding ${this.formatCurrency(excessCash, curr)} in standard 2.75% savings accounts instead of 6.8% auto-sweep FDs or liquid funds.`,
        fixAction: 'Activate auto-sweep MOD (Multi-Option Deposit) on primary bank accounts.'
      },
      {
        id: 'missed_tax_harvesting',
        title: 'Unclaimed Section 112A LTCG Exemption',
        annualDrag: annualTaxHarvestingLoss,
        fifteenYearDrag: Math.round(annualTaxHarvestingLoss * 28.5),
        description: `Failing to reset your capital gains cost basis before March 31 forfeits the ₹1.25L annual tax-free allowance.`,
        fixAction: 'Execute annual March LTCG tax harvesting by redeeming and immediately rebuying equity.'
      },
      ...(annualTaxRegimeDrag > 0 ? [{
        id: 'tax_regime_inefficiency',
        title: 'Old Tax Regime Surcharge Inefficiency',
        annualDrag: annualTaxRegimeDrag,
        fifteenYearDrag: Math.round(annualTaxRegimeDrag * 28.5),
        description: `Higher tax brackets under Old Regime leak ₹84,500/yr compared to FY 2025-26 New Regime slabs.`,
        fixAction: 'Submit Form 10-IEA or elect New Tax Regime during annual employer declaration.'
      }] : [])
    ];

    return {
      totalAnnualLeakage,
      fifteenYearCompoundedDrain,
      leakageItems: allLeakageItems.filter(item => item.annualDrag > 0)
    };
  }
};

// Export to window or node environment
if (typeof window !== 'undefined') {
  window.WealthCheckEngine = WealthCheckEngine;
}
if (typeof module !== 'undefined') {
  module.exports = WealthCheckEngine;
}
if (typeof global !== 'undefined') {
  global.WealthCheckEngine = WealthCheckEngine;
}
