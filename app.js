'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG_KEY = 'jp-post-size.language';
const STORAGE_STATE_KEY = 'jp-post-size.state.v1';
const STATE_SCHEMA_VERSION = 1;
const DEFAULT_STATE = { l: '22', w: '15', h: '2.5', g: '150', scope: 'all', includeMaterials: true };

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastMsg = el('toastMsg');
const toastUndo = el('toastUndo');
const dimL = el('dimL');
const dimW = el('dimW');
const dimH = el('dimH');
const weightG = el('weightG');
const includeMaterials = el('includeMaterials');
const shareBtn = el('share');
const fatalBanner = el('fatalBanner');
const fatalRecover = el('fatalRecover');

let toastTimer = 0;
let undoSnapshot = null;
let lastResult = null;
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG_KEY)); } catch {}

const state = loadInitialState();

function safeReadStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeWriteStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function parseHashParams() {
  const hash = location.hash.startsWith('#') ? location.hash.slice(1) : '';
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const next = {};
  let hasAny = false;
  for (const key of ['l', 'w', 'h', 'g']) {
    const v = params.get(key);
    if (v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0) {
      next[key] = v;
      hasAny = true;
    }
  }
  const sc = params.get('scope');
  if (sc && ['all', 'mercari', 'jp-post'].includes(sc)) {
    next.scope = sc;
    hasAny = true;
  }
  const mat = params.get('mat');
  if (mat === '0' || mat === '1') {
    next.includeMaterials = mat === '1';
    hasAny = true;
  }
  return hasAny ? next : null;
}

function loadInitialState() {
  const saved = safeReadStorage(STORAGE_STATE_KEY);
  const base = { ...DEFAULT_STATE };
  if (saved && saved.schemaVersion === STATE_SCHEMA_VERSION) {
    for (const k of ['l', 'w', 'h', 'g']) {
      if (typeof saved[k] === 'string') base[k] = saved[k];
    }
    if (['all', 'mercari', 'jp-post'].includes(saved.scope)) base.scope = saved.scope;
    if (typeof saved.includeMaterials === 'boolean') base.includeMaterials = saved.includeMaterials;
  }
  const fromHash = parseHashParams();
  if (fromHash) {
    return { ...base, ...fromHash };
  }
  return base;
}

function persistState() {
  safeWriteStorage(STORAGE_STATE_KEY, {
    schemaVersion: STATE_SCHEMA_VERSION,
    l: state.l,
    w: state.w,
    h: state.h,
    g: state.g,
    scope: state.scope,
    includeMaterials: state.includeMaterials
  });
}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function dict() {
  return messages[currentLang()] || messages.en;
}

function fmt(template, vars) {
  let out = String(template || '');
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replaceAll('{' + k + '}', String(v));
  }
  return out;
}

function showToast(message, durationMs = 1800, actionLabel = '', onAction = null) {
  if (!toast || !toastMsg) return;
  clearTimeout(toastTimer);
  toastMsg.textContent = String(message ?? '');
  if (actionLabel && typeof onAction === 'function') {
    toastUndo.textContent = actionLabel;
    toastUndo.hidden = false;
    toast.classList.add('has-action');
    toastUndo.onclick = () => {
      hideToast();
      onAction();
    };
  } else {
    toastUndo.hidden = true;
    toast.classList.remove('has-action');
    toastUndo.onclick = null;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  if (!toast) return;
  toast.classList.remove('show', 'has-action');
  if (toastUndo) {
    toastUndo.hidden = true;
    toastUndo.onclick = null;
  }
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function renderRichText(node, text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  const frag = document.createDocumentFragment();
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      frag.append(strong);
    } else {
      frag.append(part);
    }
  }
  node.replaceChildren(frag);
}

function renderHeaderVersion() {
  const verEl = el('version');
  if (!verEl) return;
  const rel = typeof RELEASE === 'string' ? RELEASE : 'v001';
  const verText = document.createTextNode(rel + ' · Beta ');
  const bySpan = document.createElement('span');
  bySpan.className = 'byline';
  bySpan.textContent = 'by TaiOne';
  verEl.replaceChildren(verText, bySpan);
}

function tierDisplayName(item, t) {
  const raw = t['name_' + item.id] || item.id;
  return item.tierSize ? fmt(raw, { size: item.tierSize }) : raw;
}

function reasonText(r, t) {
  const map = {
    maxLength: 'reasonMaxLength',
    maxWidth: 'reasonMaxWidth',
    maxThickness: 'reasonMaxThickness',
    maxSum: 'reasonMaxSum',
    maxWeight: 'reasonMaxWeight',
    postSlot: 'reasonPostSlot',
    pouchLength: 'reasonPouchLength',
    pouchWidth: 'reasonPouchWidth',
    compactSize: 'reasonCompactSize'
  };
  return fmt(t[map[r.code]] || r.code, { actual: r.actual, limit: r.limit });
}

function cautionText(code, t) {
  const map = {
    minFlat14x9: 'cautionMinFlat14x9',
    minLabel14x9: 'cautionMinLabel14x9',
    minNekopos23x115: 'cautionMinNekopos23x115',
    postSlotCheck: 'cautionPostSlotCheck',
    thinBoxBulge: 'cautionThinBoxBulge',
    gussetFold: 'cautionGussetFold',
    postOfficeOnly120: 'cautionPostOfficeOnly120'
  };
  return t[map[code]] || code;
}

function dropoffText(code, t) {
  const key = 'dropoff' + code[0].toUpperCase() + code.slice(1);
  return t[key] || code;
}

function yen(n) {
  return '¥' + Number(n).toLocaleString('en-US');
}

function syncControlsFromState() {
  dimL.value = state.l;
  dimW.value = state.w;
  dimH.value = state.h;
  weightG.value = state.g;
  includeMaterials.checked = state.includeMaterials;
  for (const btn of document.querySelectorAll('.seg[data-scope]')) {
    const active = btn.dataset.scope === state.scope;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  const currentSignature = [state.l, state.w, state.h, state.g].join(',');
  for (const chip of document.querySelectorAll('.chip[data-preset]')) {
    chip.classList.toggle('active', chip.dataset.preset === currentSignature);
  }
}

function renderResults() {
  const t = dict();
  const res = evaluateShipping(
    { l: state.l, w: state.w, h: state.h, g: state.g },
    { scope: state.scope, includeMaterials: state.includeMaterials }
  );
  lastResult = res;

  const summarySpec = el('summarySpec');
  const cheapestBanner = el('cheapestBanner');
  const cheapestName = el('cheapestName');
  const cheapestDetail = el('cheapestDetail');
  const cheapestPrice = el('cheapestPrice');
  const eligibleList = el('eligibleList');
  const ineligibleDetails = el('ineligibleDetails');
  const ineligibleSummary = el('ineligibleSummary');
  const ineligibleList = el('ineligibleList');
  const emptyMsg = el('emptyMsg');

  if (!res.valid) {
    summarySpec.textContent = t.summaryEmpty;
    cheapestBanner.hidden = true;
    eligibleList.replaceChildren();
    ineligibleDetails.hidden = true;
    emptyMsg.hidden = true;
    shareBtn.disabled = true;
    return;
  }

  const pkg = res.pkg;
  const weightText = pkg.weightUnknown ? t.weightUnknownTag : pkg.g + ' g';
  summarySpec.textContent = fmt(t.summarySpec, {
    d1: pkg.d1,
    d2: pkg.d2,
    d3: pkg.d3,
    sum: pkg.sum,
    weight: weightText
  });

  if (res.eligible.length === 0) {
    cheapestBanner.hidden = true;
    eligibleList.replaceChildren();
    emptyMsg.textContent = t.noMatches;
    emptyMsg.hidden = false;
    shareBtn.disabled = true;
  } else {
    emptyMsg.hidden = true;
    shareBtn.disabled = false;
    const top = res.eligible[0];
    cheapestBanner.hidden = false;
    cheapestName.textContent = tierDisplayName(top, t);
    const metaBits = [
      top.carrier === 'mercari' ? t.carrierMercari : t.carrierJpPost,
      top.tracking ? t.tagTracking : t.tagNoTracking,
      top.anonymous ? t.tagAnonymous : null,
      dropoffText(top.dropoff, t)
    ].filter(Boolean);
    cheapestDetail.textContent = metaBits.join(' · ');
    cheapestPrice.textContent = yen(top.totalPrice);

    const frag = document.createDocumentFragment();
    res.eligible.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'tier-card' + (idx === 0 ? ' is-top' : '');

      const main = document.createElement('div');
      main.className = 'tier-main';

      const titleLine = document.createElement('div');
      titleLine.className = 'tier-title-line';
      const rank = document.createElement('span');
      rank.className = 'tier-rank';
      rank.textContent = '#' + (idx + 1);
      const carrier = document.createElement('span');
      carrier.className = 'carrier-tag ' + (item.carrier === 'mercari' ? 'is-mercari' : 'is-jp');
      carrier.textContent = item.carrier === 'mercari' ? t.carrierMercari : t.carrierJpPost;
      const name = document.createElement('span');
      name.className = 'tier-name';
      name.textContent = tierDisplayName(item, t);
      titleLine.append(rank, carrier, name);

      const tags = document.createElement('div');
      tags.className = 'tier-tags';
      const addPill = (text, good = false) => {
        const s = document.createElement('span');
        s.className = 'tag-pill' + (good ? ' is-good' : '');
        s.textContent = text;
        tags.append(s);
      };
      addPill(item.tracking ? t.tagTracking : t.tagNoTracking, item.tracking);
      if (item.anonymous) addPill(t.tagAnonymous, true);
      addPill(dropoffText(item.dropoff, t));
      addPill(item.limitSummary);
      if (item.variant === 'compactBox') addPill(t.variantCompactBox);
      else if (item.variant === 'compactThin') addPill(t.variantCompactThin);

      main.append(titleLine, tags);

      for (const c of item.cautions) {
        const warn = document.createElement('div');
        warn.className = 'tier-caution';
        warn.textContent = cautionText(c, t);
        main.append(warn);
      }

      const priceCol = document.createElement('div');
      priceCol.className = 'tier-price-col';
      const price = document.createElement('div');
      price.className = 'tier-price';
      price.dir = 'ltr';
      price.textContent = yen(item.totalPrice);
      priceCol.append(price);

      if (item.materialFee > 0) {
        const sub = document.createElement('div');
        sub.className = 'tier-subprice';
        sub.dir = 'ltr';
        sub.textContent = state.includeMaterials
          ? fmt(t.tagMaterialFee, { base: item.baseFee, mat: item.materialFee })
          : fmt(t.tagBaseOnly, { base: item.baseFee });
        priceCol.append(sub);
      } else if (item.envelopeIncluded) {
        const sub = document.createElement('div');
        sub.className = 'tier-subprice';
        sub.textContent = t.tagEnvelopeIncluded;
        priceCol.append(sub);
      }

      li.append(main, priceCol);
      frag.append(li);
    });
    eligibleList.replaceChildren(frag);
  }

  if (res.ineligible.length > 0) {
    ineligibleDetails.hidden = false;
    ineligibleSummary.textContent = fmt(t.ineligibleHeading, { count: res.ineligible.length });
    const inFrag = document.createDocumentFragment();
    for (const item of res.ineligible) {
      const li = document.createElement('li');
      li.className = 'ineligible-item';
      const title = document.createElement('strong');
      title.textContent = tierDisplayName(item, t) + ' (' + yen(item.totalPrice) + ')';
      const reason = document.createElement('span');
      reason.className = 'ineligible-reason';
      reason.textContent = item.reasons.map(r => reasonText(r, t)).join(' · ');
      li.append(title, reason);
      inFrag.append(li);
    }
    ineligibleList.replaceChildren(inFrag);
  } else {
    ineligibleDetails.hidden = true;
    ineligibleList.replaceChildren();
  }
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-rich]')) {
    renderRichText(node, t[node.dataset.rich]);
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'jp-post-size', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderResults();
}

function buildShareUrl() {
  const base = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/jp-post-size/'
    : location.origin + location.pathname;
  const params = new URLSearchParams({
    l: state.l,
    w: state.w,
    h: state.h,
    g: state.g || '',
    scope: state.scope,
    mat: state.includeMaterials ? '1' : '0'
  });
  return base + '#' + params.toString();
}

function buildSharePayload() {
  const t = dict();
  const top = lastResult?.eligible?.[0];
  if (!top) return null;
  const pkg = lastResult.pkg;
  const weightText = pkg.weightUnknown ? t.weightUnknownTag : pkg.g + 'g';
  const lines = [
    t.appTitle + ' (' + pkg.d1 + '×' + pkg.d2 + '×' + pkg.d3 + 'cm / ' + weightText + ')',
    t.cheapestLabel + ': ' + tierDisplayName(top, t) + ' — ' + yen(top.totalPrice),
    buildShareUrl()
  ];
  return {
    title: t.appTitle,
    text: lines.join('\n'),
    url: buildShareUrl()
  };
}

async function handleShare() {
  const payload = buildSharePayload();
  const t = dict();
  if (!payload) return;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: payload.title, text: payload.text });
      showToast(t.sharedToast);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(payload.text);
      showToast(t.copiedToast);
      return;
    }
  } catch {}
  showToast(payload.url, 3200);
}

function updateAndRender() {
  persistState();
  syncControlsFromState();
  renderResults();
}

// Wire controls
renderHeaderVersion();
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  language.add(new Option(text.name, code));
}
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_LANG_KEY, choice);
    else localStorage.removeItem(STORAGE_LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!choice) translate(); });

el('help').onclick = () => dialog.showModal();

for (const [inputEl, key] of [[dimL, 'l'], [dimW, 'w'], [dimH, 'h'], [weightG, 'g']]) {
  inputEl.addEventListener('focus', () => {
    try { inputEl.select(); } catch {}
  });
  inputEl.addEventListener('input', () => {
    state[key] = inputEl.value;
    updateAndRender();
  });
}

for (const chip of document.querySelectorAll('.chip[data-preset]')) {
  chip.addEventListener('click', () => {
    const [l, w, h, g] = chip.dataset.preset.split(',');
    state.l = l;
    state.w = w;
    state.h = h;
    state.g = g;
    updateAndRender();
  });
}

for (const btn of document.querySelectorAll('.seg[data-scope]')) {
  btn.addEventListener('click', () => {
    state.scope = btn.dataset.scope;
    updateAndRender();
  });
}

includeMaterials.addEventListener('change', () => {
  state.includeMaterials = includeMaterials.checked;
  updateAndRender();
});

el('reset').addEventListener('click', () => {
  const t = dict();
  undoSnapshot = { ...state };
  state.l = '';
  state.w = '';
  state.h = '';
  state.g = '';
  updateAndRender();
  showToast(t.resetToast, 4500, t.undo, () => {
    if (!undoSnapshot) return;
    Object.assign(state, undoSnapshot);
    undoSnapshot = null;
    updateAndRender();
    showToast(dict().restoredToast);
  });
});

shareBtn.addEventListener('click', handleShare);

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '?' && !dialog.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    dialog.showModal();
  }
});

// Global error escape hatch
function showFatalBanner() {
  if (fatalBanner) fatalBanner.hidden = false;
}
window.addEventListener('error', showFatalBanner);
window.addEventListener('unhandledrejection', showFatalBanner);
if (fatalRecover) {
  fatalRecover.addEventListener('click', () => {
    try { localStorage.removeItem(STORAGE_STATE_KEY); } catch {}
    try { localStorage.removeItem(STORAGE_LANG_KEY); } catch {}
    Object.assign(state, DEFAULT_STATE);
    choice = undefined;
    fatalBanner.hidden = true;
    syncControlsFromState();
    translate();
  });
}

syncControlsFromState();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
