'use strict';

// Japan Post & Mercari Shipping Rate Engine (Region: JP)
// Rate basis:
// - Japan Post standard/non-standard/Letter Pack/Smart Letter: 2024-10-01 revision
// - Japan Post Click Post (¥240, ≤2kg, 34cm/sum 60cm/post slot) & Yu-Packet (¥360 flat): 2026-10-01 revision
// - Mercari Nekopos (34cm/sum 60cm/3cm/1kg, ¥210): 2025-11-10 expansion, verified 2026-12
// - Mercari Yu-Packet Post mini / Yu-Packet Post / Yu-Packet / Yu-Packet Plus / Takkyubin Compact / Takkyubin / Yu-Pack: verified 2026-12

const RATE_EFFECTIVE_DATE = '2026-10-01';
const EPS = 1e-6;

function round1(n) {
  return Math.round(n * 10) / 10;
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function tierPrice(weight, brackets) {
  for (const [maxW, price] of brackets) {
    if (weight <= maxW + EPS) return price;
  }
  return null;
}

const TEIKEIGAI_KIKAKUNAI_BRACKETS = [
  [50, 140],
  [100, 180],
  [150, 270],
  [250, 320],
  [500, 510],
  [1000, 750]
];

const TEIKEIGAI_KIKAKUGAI_BRACKETS = [
  [50, 260],
  [100, 290],
  [150, 390],
  [250, 450],
  [500, 660],
  [1000, 920],
  [2000, 1350],
  [4000, 1750]
];

const RAKURAKU_PARCEL_TIERS = [
  { size: 60, maxSum: 60, maxWeight: 2000, price: 750 },
  { size: 80, maxSum: 80, maxWeight: 5000, price: 850 },
  { size: 100, maxSum: 100, maxWeight: 10000, price: 1050 },
  { size: 120, maxSum: 120, maxWeight: 15000, price: 1200 },
  { size: 140, maxSum: 140, maxWeight: 20000, price: 1450 },
  { size: 160, maxSum: 160, maxWeight: 25000, price: 1700 }
];

const YUYU_PARCEL_TIERS = [
  { size: 60, maxSum: 60, maxWeight: 25000, price: 750 },
  { size: 80, maxSum: 80, maxWeight: 25000, price: 870 },
  { size: 100, maxSum: 100, maxWeight: 25000, price: 1070 },
  { size: 120, maxSum: 120, maxWeight: 25000, price: 1200 },
  { size: 140, maxSum: 140, maxWeight: 25000, price: 1450 },
  { size: 160, maxSum: 160, maxWeight: 25000, price: 1700 },
  { size: 170, maxSum: 170, maxWeight: 25000, price: 1900 }
];

function normalizeInput(input) {
  const l = Number(input?.l);
  const w = Number(input?.w);
  const h = Number(input?.h);
  const rawG = input?.g === '' || input?.g === null || input?.g === undefined ? null : Number(input.g);
  if (!Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h) || l <= 0 || w <= 0 || h <= 0) {
    return null;
  }
  if (l > 300 || w > 300 || h > 300) return null;
  const weightUnknown = rawG === null;
  const g = weightUnknown ? 1 : rawG;
  if (!Number.isFinite(g) || g <= 0 || g > 50000) return null;

  const sorted = [round3(l), round3(w), round3(h)].sort((a, b) => b - a);
  return {
    d1: sorted[0],
    d2: sorted[1],
    d3: sorted[2],
    sum: round3(sorted[0] + sorted[1] + sorted[2]),
    g: round3(g),
    weightUnknown
  };
}

function buildRules() {
  return [
    {
      id: 'teikei',
      carrier: 'jp-post',
      tracking: false,
      anonymous: false,
      dropoff: 'postOrCounter',
      materialFee: 0,
      maxWeight: 50,
      limitSummary: '23.5×12×1cm · ≤50g',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 23.5 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 23.5 });
        if (pkg.d2 > 12 + EPS) reasons.push({ code: 'maxWidth', actual: pkg.d2, limit: 12 });
        if (pkg.d3 > 1 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 1 });
        if (pkg.g > 50 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 50 });
        const cautions = [];
        if (!reasons.length && (pkg.d1 < 14 - EPS || pkg.d2 < 9 - EPS)) {
          cautions.push('minFlat14x9');
        }
        return { eligible: reasons.length === 0, baseFee: 110, reasons, cautions };
      }
    },
    {
      id: 'yupacket-post-mini',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'postOnly',
      materialFee: 20,
      maxWeight: 2000,
      limitSummary: '21.1×16.8cm · ≤2kg',
      evaluate(pkg) {
        const reasons = [];
        // Dedicated paper pouch 21.1 x 16.8 cm; thickness consumes envelope width/length
        if (pkg.d3 > 4.0 + EPS) reasons.push({ code: 'postSlot', actual: pkg.d3, limit: 4.0 });
        if (pkg.d1 + pkg.d3 > 21.1 + EPS) reasons.push({ code: 'pouchLength', actual: round1(pkg.d1 + pkg.d3), limit: 21.1 });
        if (pkg.d2 + pkg.d3 > 16.8 + EPS) reasons.push({ code: 'pouchWidth', actual: round1(pkg.d2 + pkg.d3), limit: 16.8 });
        if (pkg.g > 2000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 2000 });
        const cautions = [];
        if (!reasons.length && pkg.d3 > 3.0 + EPS) cautions.push('postSlotCheck');
        return { eligible: reasons.length === 0, baseFee: 160, reasons, cautions };
      }
    },
    {
      id: 'smart-letter',
      carrier: 'jp-post',
      tracking: false,
      anonymous: false,
      dropoff: 'postOrCounter',
      materialFee: 0, // envelope included in ¥210
      envelopeIncluded: true,
      maxWeight: 1000,
      limitSummary: '25×17×2cm · ≤1kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 25 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 25 });
        if (pkg.d2 > 17 + EPS) reasons.push({ code: 'maxWidth', actual: pkg.d2, limit: 17 });
        if (pkg.d3 > 2 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 2 });
        if (pkg.g > 1000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 1000 });
        return { eligible: reasons.length === 0, baseFee: 210, reasons, cautions: [] };
      }
    },
    {
      id: 'nekopos',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'yamatoOrCvs',
      materialFee: 0,
      maxWeight: 1000,
      limitSummary: '≤34cm · 計60cm · 厚3cm · ≤1kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.sum > 60 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 60 });
        if (pkg.d3 > 3 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 3 });
        if (pkg.g > 1000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 1000 });
        const cautions = [];
        if (!reasons.length && (pkg.d1 < 23 - EPS || pkg.d2 < 11.5 - EPS)) {
          cautions.push('minNekopos23x115');
        }
        return { eligible: reasons.length === 0, baseFee: 210, reasons, cautions };
      }
    },
    {
      id: 'yupacket-post',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'postOnly',
      materialFee: 5,
      maxWeight: 2000,
      limitSummary: '≤34cm · 計60cm · ポスト · ≤2kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.sum > 60 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 60 });
        if (pkg.d3 > 4.0 + EPS) reasons.push({ code: 'postSlot', actual: pkg.d3, limit: 4.0 });
        if (pkg.g > 2000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 2000 });
        const cautions = [];
        if (!reasons.length && pkg.d3 > 3.0 + EPS) cautions.push('postSlotCheck');
        return { eligible: reasons.length === 0, baseFee: 215, reasons, cautions };
      }
    },
    {
      id: 'yupacket-mercari',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'postOfficeOrLawson',
      materialFee: 0,
      maxWeight: 1000,
      limitSummary: '≤34cm · 計60cm · 厚3cm · ≤1kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.sum > 60 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 60 });
        if (pkg.d3 > 3 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 3 });
        if (pkg.g > 1000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 1000 });
        return { eligible: reasons.length === 0, baseFee: 230, reasons, cautions: [] };
      }
    },
    {
      id: 'teikeigai-kikakunai',
      carrier: 'jp-post',
      tracking: false,
      anonymous: false,
      dropoff: 'postOrCounter',
      materialFee: 0,
      maxWeight: 1000,
      limitSummary: '34×25×3cm · ≤1kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.d2 > 25 + EPS) reasons.push({ code: 'maxWidth', actual: pkg.d2, limit: 25 });
        if (pkg.d3 > 3 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 3 });
        if (pkg.g > 1000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 1000 });
        const baseFee = tierPrice(pkg.g, TEIKEIGAI_KIKAKUNAI_BRACKETS);
        const cautions = [];
        if (!reasons.length && (pkg.d1 < 14 - EPS || pkg.d2 < 9 - EPS)) {
          cautions.push('minFlat14x9');
        }
        return { eligible: reasons.length === 0 && baseFee !== null, baseFee: baseFee ?? 750, reasons, cautions };
      }
    },
    {
      id: 'click-post',
      carrier: 'jp-post',
      tracking: true,
      anonymous: false,
      dropoff: 'postOnly',
      materialFee: 0,
      maxWeight: 2000,
      limitSummary: '≤34cm · 計60cm · ポスト · ≤2kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.sum > 60 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 60 });
        if (pkg.d3 > 4.0 + EPS) reasons.push({ code: 'postSlot', actual: pkg.d3, limit: 4.0 });
        if (pkg.g > 2000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 2000 });
        const cautions = [];
        if (!reasons.length && pkg.d3 > 3.0 + EPS) cautions.push('postSlotCheck');
        if (!reasons.length && (pkg.d1 < 14 - EPS || pkg.d2 < 9 - EPS)) cautions.push('minLabel14x9');
        return { eligible: reasons.length === 0, baseFee: 240, reasons, cautions };
      }
    },
    {
      id: 'teikeigai-kikakugai',
      carrier: 'jp-post',
      tracking: false,
      anonymous: false,
      dropoff: 'counterOrLargePost',
      materialFee: 0,
      maxWeight: 4000,
      limitSummary: '≤60cm · 計90cm · ≤4kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 60 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 60 });
        if (pkg.sum > 90 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 90 });
        if (pkg.g > 4000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 4000 });
        const baseFee = tierPrice(pkg.g, TEIKEIGAI_KIKAKUGAI_BRACKETS);
        return { eligible: reasons.length === 0 && baseFee !== null, baseFee: baseFee ?? 1750, reasons, cautions: [] };
      }
    },
    {
      id: 'yupacket-jp',
      carrier: 'jp-post',
      tracking: true,
      anonymous: false,
      dropoff: 'postOrCounter',
      materialFee: 0,
      maxWeight: 1000,
      limitSummary: '≤34cm · 計60cm · 厚3cm · ≤1kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.sum > 60 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 60 });
        if (pkg.d3 > 3 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 3 });
        if (pkg.g > 1000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 1000 });
        return { eligible: reasons.length === 0, baseFee: 360, reasons, cautions: [] };
      }
    },
    {
      id: 'letterpack-light',
      carrier: 'jp-post',
      tracking: true,
      anonymous: false,
      dropoff: 'postOrCounter',
      materialFee: 0,
      envelopeIncluded: true,
      maxWeight: 4000,
      limitSummary: '34×24.8×3cm · ≤4kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 34 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 34 });
        if (pkg.d2 > 24.8 + EPS) reasons.push({ code: 'maxWidth', actual: pkg.d2, limit: 24.8 });
        if (pkg.d3 > 3 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 3 });
        if (pkg.g > 4000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 4000 });
        return { eligible: reasons.length === 0, baseFee: 430, reasons, cautions: [] };
      }
    },
    {
      id: 'yupacket-plus',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'postOfficeOrLawson',
      materialFee: 65,
      maxWeight: 2000,
      limitSummary: '24×17×7cm · ≤2kg',
      evaluate(pkg) {
        const reasons = [];
        if (pkg.d1 > 24 + EPS) reasons.push({ code: 'maxLength', actual: pkg.d1, limit: 24 });
        if (pkg.d2 > 17 + EPS) reasons.push({ code: 'maxWidth', actual: pkg.d2, limit: 17 });
        if (pkg.d3 > 7 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 7 });
        if (pkg.g > 2000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 2000 });
        return { eligible: reasons.length === 0, baseFee: 450, reasons, cautions: [] };
      }
    },
    {
      id: 'takkyubin-compact',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'yamatoOrCvs',
      materialFee: 70,
      maxWeight: null,
      limitSummary: '箱25×20×5cm / 薄型34×24.8cm',
      evaluate(pkg) {
        const fitsBox = pkg.d1 <= 25 + EPS && pkg.d2 <= 20 + EPS && pkg.d3 <= 5 + EPS;
        const extra = Math.max(0, pkg.d3 - 2);
        const fitsThin = pkg.d3 <= 4.0 + EPS && pkg.d1 + extra <= 34 + EPS && pkg.d2 + extra <= 24.8 + EPS;
        if (fitsBox || fitsThin) {
          const variant = fitsBox ? 'compactBox' : 'compactThin';
          const cautions = !fitsBox && pkg.d3 > 3.0 + EPS ? ['thinBoxBulge'] : [];
          return { eligible: true, baseFee: 450, reasons: [], cautions, variant };
        }
        const reasons = [];
        if (pkg.d3 > 5 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 5 });
        else reasons.push({ code: 'compactSize', actual: pkg.d1, limit: 25 });
        return { eligible: false, baseFee: 450, reasons, cautions: [] };
      }
    },
    {
      id: 'letterpack-plus',
      carrier: 'jp-post',
      tracking: true,
      anonymous: false,
      dropoff: 'faceToFace',
      materialFee: 0,
      envelopeIncluded: true,
      maxWeight: 4000,
      limitSummary: '34×24.8cm (マチ可) · ≤4kg',
      evaluate(pkg) {
        const reasons = [];
        const gusset = Math.max(0, pkg.d3 - 3);
        if (pkg.d3 > 12 + EPS) reasons.push({ code: 'maxThickness', actual: pkg.d3, limit: 12 });
        if (pkg.d1 + gusset > 34 + EPS) reasons.push({ code: 'pouchLength', actual: round1(pkg.d1 + gusset), limit: 34 });
        if (pkg.d2 + gusset > 24.8 + EPS) reasons.push({ code: 'pouchWidth', actual: round1(pkg.d2 + gusset), limit: 24.8 });
        if (pkg.g > 4000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 4000 });
        const cautions = [];
        if (!reasons.length && pkg.d3 > 3 + EPS) cautions.push('gussetFold');
        return { eligible: reasons.length === 0, baseFee: 600, reasons, cautions };
      }
    },
    {
      id: 'rakuraku-takkyubin',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'yamatoOrCvs',
      materialFee: 0,
      maxWeight: 25000,
      limitSummary: '計60〜160cm · ≤25kg',
      evaluate(pkg) {
        const tier = RAKURAKU_PARCEL_TIERS.find(t => pkg.sum <= t.maxSum + EPS && pkg.g <= t.maxWeight + EPS);
        if (tier) {
          return {
            eligible: true,
            baseFee: tier.price,
            reasons: [],
            cautions: [],
            tierSize: tier.size
          };
        }
        const reasons = [];
        if (pkg.sum > 160 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 160 });
        if (pkg.g > 25000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 25000 });
        return { eligible: false, baseFee: 1700, reasons, cautions: [] };
      }
    },
    {
      id: 'yuyu-yupack',
      carrier: 'mercari',
      tracking: true,
      anonymous: true,
      dropoff: 'postOfficeOrLawson',
      materialFee: 0,
      maxWeight: 25000,
      limitSummary: '計60〜170cm · ≤25kg',
      evaluate(pkg) {
        const tier = YUYU_PARCEL_TIERS.find(t => pkg.sum <= t.maxSum + EPS && pkg.g <= t.maxWeight + EPS);
        if (tier) {
          const cautions = tier.size >= 120 ? ['postOfficeOnly120'] : [];
          return {
            eligible: true,
            baseFee: tier.price,
            reasons: [],
            cautions,
            tierSize: tier.size
          };
        }
        const reasons = [];
        if (pkg.sum > 170 + EPS) reasons.push({ code: 'maxSum', actual: pkg.sum, limit: 170 });
        if (pkg.g > 25000 + EPS) reasons.push({ code: 'maxWeight', actual: pkg.g, limit: 25000 });
        return { eligible: false, baseFee: 1900, reasons, cautions: [] };
      }
    }
  ];
}

const RULES = buildRules();

function evaluateShipping(input, options = {}) {
  const pkg = normalizeInput(input);
  if (!pkg) return { valid: false, pkg: null, eligible: [], ineligible: [] };

  const scope = options.scope || 'all';
  const includeMaterials = options.includeMaterials !== false;
  const eligible = [];
  const ineligible = [];

  for (const rule of RULES) {
    if (scope !== 'all' && rule.carrier !== scope) continue;
    const res = rule.evaluate(pkg);
    const matFee = includeMaterials ? rule.materialFee : 0;
    const totalPrice = res.baseFee + matFee;
    const item = {
      id: rule.id,
      carrier: rule.carrier,
      tracking: rule.tracking,
      anonymous: rule.anonymous,
      dropoff: rule.dropoff,
      baseFee: res.baseFee,
      materialFee: rule.materialFee,
      totalPrice,
      envelopeIncluded: Boolean(rule.envelopeIncluded),
      limitSummary: rule.limitSummary,
      eligible: res.eligible,
      reasons: res.reasons,
      cautions: res.cautions,
      variant: res.variant || null,
      tierSize: res.tierSize || null
    };
    if (res.eligible) eligible.push(item);
    else ineligible.push(item);
  }

  eligible.sort((a, b) => {
    if (a.totalPrice !== b.totalPrice) return a.totalPrice - b.totalPrice;
    if (a.tracking !== b.tracking) return a.tracking ? -1 : 1;
    if (a.anonymous !== b.anonymous) return a.anonymous ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  ineligible.sort((a, b) => a.totalPrice - b.totalPrice);

  return {
    valid: true,
    rateEffectiveDate: RATE_EFFECTIVE_DATE,
    pkg,
    eligible,
    ineligible
  };
}

if (typeof module !== 'undefined') {
  module.exports = { RATE_EFFECTIVE_DATE, evaluateShipping, normalizeInput };
}
