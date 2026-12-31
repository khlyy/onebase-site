/**
 * onebase. v8 (v14) — Conversion-Focused AI Cashbook Bootstrap
 * - Zero scroll-syncing: interactive click tabs in #ai-flow + static real screens.
 * - Supports pre-rendered static SEO pages (/ and /en/) AND live ?lang= preview in website/v8/.
 * - Wires 6-event PostHog/Clarity conversion funnel + UTM capture into Supabase public.waitlist_leads.
 * - Supports 1-flag Store launch switch (window.ONEBASE_CONFIG.betaMode = false).
 */
import { I18N } from './i18n.js?v=28';
import { initAnalytics, observeSections, setAnalyticsLang, track } from './analytics.js?v=28';

const DEFAULT_WAITLIST_ENDPOINT = 'https://seowiyqzgdopdrojxbih.supabase.co/rest/v1/waitlist_leads';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_XO2fRi-i8GFi8s21FqdSiQ_q1fvdy3q';

const STATUS_SVG =
  '<svg class="status-svg" viewBox="0 0 300 30" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
  '<text x="20" y="20" direction="ltr" text-anchor="start" font-size="13.5" font-weight="600" fill="currentColor" font-family="IBM Plex Sans, sans-serif">9:41</text>' +
  '<rect x="110" y="5" width="80" height="20" rx="10" fill="#0F1A15"/>' +
  '<rect x="240" y="14" width="3" height="6" rx="1" fill="currentColor"/>' +
  '<rect x="245" y="12" width="3" height="8" rx="1" fill="currentColor"/>' +
  '<rect x="250" y="9" width="3" height="11" rx="1" fill="currentColor"/>' +
  '<rect x="255" y="7" width="3" height="13" rx="1" fill="currentColor"/>' +
  '<rect x="264" y="8" width="21" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
  '<rect x="266.5" y="10.5" width="15" height="7" rx="1.4" fill="currentColor"/>' +
  '</svg>';

const CHECK_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

const WARN_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="12" x2="18" y2="12"/></svg>';

const CROSS_SVG =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

const SHARE_SVG =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';

const PLUS_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';

const TRUST_ICONS = {
  shield:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>',
  users:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  clock:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
};

const USE_CASE_ICONS = {
  brand:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  site:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 13v.01"/><path d="M9 17v.01"/></svg>',
  office:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  shop:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
};

const METHOD_ICONS = {
  mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  share: SHARE_SVG,
  camera: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  check: CHECK_SVG,
};

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getByPath(obj, path) {
  return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
}

function assetPrefix() {
  return (document.documentElement.dataset.assetPrefix || '../assets').replace(/\/+$/, '');
}

function initialLang() {
  const staticLang = document.documentElement.dataset.staticLang;
  if (staticLang === 'ar' || staticLang === 'en') return staticLang;

  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'ar' || q === 'en') return q;
    const saved = localStorage.getItem('onebase_lang');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // ignore storage access issues
  }
  return window.ONEBASE_CONFIG?.defaultLang === 'en' ? 'en' : 'ar';
}

function detectPlatform() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return 'ios';
}

function buildLeadSource(base) {
  try {
    const params = new URLSearchParams(location.search);
    const parts = [];
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach((key) => {
      const val = (params.get(key) || '').trim();
      if (val) parts.push(`${key}=${val.slice(0, 40)}`);
    });
    return parts.length ? `${base}|${parts.join('&')}` : base;
  } catch {
    return base;
  }
}

let lang = initialLang();
let activeMethodIdx = 0;
let activeDemoId = 'generic';
let pricingCurrency = 'EGP';
let pricingCycle = 'monthly';
let lightboxIndex = -1;
let lastFocus = null;
let lastSubmission = null;
let platformInitialized = false;

const ASSET_VERSION = '28';

function shotPath(shot) {
  return `${assetPrefix()}/screenshots/${lang}/${shot}?v=${ASSET_VERSION}`;
}

function phoneMarkup({ shot, top = 'canvas', alt, caption = '', zoomHint, eager = false }) {
  const label = caption ? `${zoomHint}: ${caption}` : `${zoomHint}: ${alt}`;
  const figcap = caption ? `<figcaption class="phone-caption">${esc(caption)}</figcaption>` : '';
  return `
    <figure class="phone-figure">
      <button
        type="button"
        class="phone-frame"
        data-top="${esc(top)}"
        data-lightbox-shot="${esc(shot)}"
        aria-label="${esc(label)}"
      >
        <span class="phone-screen">
          <span class="phone-status-bar">${STATUS_SVG}</span>
          <img
            src="${shotPath(shot)}"
            alt="${esc(alt)}"
            width="786"
            height="1704"
            loading="${eager ? 'eager' : 'lazy'}"
          />
        </span>
      </button>
      ${figcap}
    </figure>`;
}

function hydrateLinks() {
  const cfg = window.ONEBASE_CONFIG || {};
  const isStoreLive = cfg.betaMode === false;
  const iosUrl = (isStoreLive ? cfg.appStoreUrl : cfg.testflightUrl || '').trim();
  const playDirectUrl = (isStoreLive ? cfg.playStoreUrl : '').trim();
  const groupUrl = (cfg.androidGoogleGroupUrl || '').trim();
  const playTestUrl = (cfg.androidPlayTestingUrl || '').trim();

  if (iosUrl) {
    ['btn-hero-ios', 'btn-mid-ios', 'btn-cta-ios'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = iosUrl;
    });
  }
  if (playDirectUrl) {
    ['btn-hero-android', 'btn-mid-android'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.href = playDirectUrl;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }
    });
  }
  if (groupUrl) {
    const el = document.getElementById('btn-android-group');
    if (el) el.href = groupUrl;
  }
  if (playTestUrl) {
    const el = document.getElementById('btn-android-play');
    if (el) el.href = playTestUrl;
  }

  // Flip beta copy to official Store copy automatically when betaMode === false
  if (isStoreLive && I18N[lang].storeMode) {
    const sm = I18N[lang].storeMode;
    document.querySelectorAll('[data-i18n="nav.cta"]').forEach((el) => (el.textContent = sm.navCta));
    document.querySelectorAll('[data-i18n="hero.badgeSmall"]').forEach((el) => (el.textContent = sm.badgeSmall));
    document.querySelectorAll('[data-i18n="hero.ctaIosLong"]').forEach((el) => (el.textContent = sm.ctaIosLong));
    document.querySelectorAll('[data-i18n="hero.ctaAndroidLong"]').forEach((el) => (el.textContent = sm.ctaAndroidLong));
    document.querySelectorAll('[data-i18n="hero.betaNote"]').forEach((el) => (el.textContent = sm.betaNote));
    document.querySelectorAll('[data-i18n="cta.heading"]').forEach((el) => (el.textContent = sm.ctaHeading));
    document.querySelectorAll('[data-i18n="cta.lead"]').forEach((el) => (el.textContent = sm.ctaLead));
    document.querySelectorAll('[data-i18n="cta.btnIosTitle"]').forEach((el) => (el.textContent = sm.btnIosTitle));
    document.querySelectorAll('[data-i18n="cta.btnIosSub"]').forEach((el) => (el.textContent = sm.btnIosSub));
    document.querySelectorAll('[data-i18n="cta.btnAndroidTitle"]').forEach((el) => (el.textContent = sm.btnAndroidTitle));
    document.querySelectorAll('[data-i18n="cta.btnAndroidSub"]').forEach((el) => (el.textContent = sm.btnAndroidSub));
  }
}

function fillSelect(el, options) {
  if (!el) return;
  const prev = el.value;
  el.innerHTML = options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
  if (prev && options.some((o) => o.value === prev)) {
    el.value = prev;
  } else if (!platformInitialized) {
    const detected = detectPlatform();
    if (options.some((o) => o.value === detected)) el.value = detected;
    platformInitialized = true;
  }
}

function renderStatic() {
  const dict = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.meta.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', dict.meta.description);

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = getByPath(dict, el.dataset.i18n);
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const v = getByPath(dict, el.dataset.i18nPlaceholder);
    if (typeof v === 'string') el.setAttribute('placeholder', v);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const v = getByPath(dict, el.dataset.i18nAria);
    if (typeof v === 'string') el.setAttribute('aria-label', v);
  });

  const langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.textContent = dict.nav.langToggle;
    langBtn.setAttribute('aria-label', dict.nav.langAria);
  }

  const menuToggle = document.getElementById('btn-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (menuToggle) {
    const isOpen = drawer?.classList.contains('is-open');
    menuToggle.setAttribute('aria-label', isOpen ? dict.nav.menuClose : dict.nav.menuOpen);
  }

  fillSelect(document.getElementById('f-platform'), dict.cta.platformOptions);
}

function floatPill(p, cls) {
  const amount = p.amount ? ` <span class="float-amount">\u2066${esc(p.amount)}\u2069 ${esc(p.currency)}</span>` : '';
  return `
    <div class="float-pill ${cls}">
      <span class="float-icon">${METHOD_ICONS[p.icon] || METHOD_ICONS.check}</span>
      <span class="float-text"><small>${esc(p.label)}</small><strong>${esc(p.title)}${amount}</strong></span>
    </div>`;
}

function renderHero() {
  const h = I18N[lang].hero;
  const wrap = document.getElementById('hero-shot');
  if (wrap) {
    const shot = h.phones.find((p) => p.shot === h.heroShot) || h.phones[0];
    wrap.innerHTML =
      phoneMarkup({ shot: shot.shot, top: shot.top, alt: shot.alt, zoomHint: h.zoomHint, eager: true }) +
      floatPill(h.pills[0], 'float-pill--a') +
      floatPill(h.pills[1], 'float-pill--b');
  }
}

function renderTrust() {
  const list = document.getElementById('trust-list');
  if (!list) return;
  const items = I18N[lang].trust || [];
  list.innerHTML = items
    .map(
      (item) => `
      <li class="trust-item">
        <span class="trust-icon" aria-hidden="true">${TRUST_ICONS[item.icon] || TRUST_ICONS.shield}</span>
        <span>${esc(item.text)}</span>
      </li>`
    )
    .join('');
}

function renderAiFlow() {
  const ai = I18N[lang].aiFlow;
  const zoomHint = I18N[lang].hero.zoomHint;
  const methods = ai.methods || [];
  if (activeMethodIdx >= methods.length) activeMethodIdx = 0;

  const list = document.getElementById('how-methods');
  if (list) {
    list.innerHTML = methods
      .map((m, i) => {
        const active = i === activeMethodIdx;
        return `
        <button
          type="button"
          role="tab"
          aria-selected="${active ? 'true' : 'false'}"
          class="how-method-btn${active ? ' is-active' : ''}"
          data-method-index="${i}"
        >
          <span class="method-icon">${METHOD_ICONS[m.icon] || ''}</span>
          <span class="method-text">
            <strong class="method-title-full">${esc(m.title)}</strong>
            <strong class="method-title-short">${esc(m.shortTitle || m.title)}</strong>
            <span>${esc(m.text)}</span>
          </span>
        </button>`;
      })
      .join('');
  }

  const current = methods[activeMethodIdx] || methods[0];
  const activeDesc = document.getElementById('how-active-desc');
  if (activeDesc && current) {
    activeDesc.textContent = current.text;
  }

  const wrap = document.getElementById('how-shot');
  if (wrap && current) {
    wrap.innerHTML =
      phoneMarkup({ shot: current.shot, top: current.top, alt: current.alt, zoomHint }) +
      floatPill(current.pill, 'float-pill--how');
    wrap.classList.remove('is-swapping');
    void wrap.offsetWidth;
    wrap.classList.add('is-swapping');
  }
}

function renderUseCases() {
  const uc = I18N[lang].useCases;
  const grid = document.getElementById('use-cases-grid');
  if (!grid) return;

  grid.innerHTML = uc.cards
    .map((card) => {
      const tags = card.tags
        .map((t) => `<span class="ledger-chip ledger-chip--${esc(t.tone)}">${esc(t.label)}</span>`)
        .join('');
      const example = card.example
        ? `<div class="use-case-example">
            <span class="use-case-example-icon" aria-hidden="true">${METHOD_ICONS[card.exampleIcon] || METHOD_ICONS.mic}</span>
            <span>${esc(card.example)}</span>
          </div>`
        : '';
      const demoBtn = card.demoId && uc.demoCta
        ? `<button type="button" class="use-case-demo-link" data-jump-demo="${esc(card.demoId)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
            <span>${esc(uc.demoCta)}</span>
          </button>`
        : '';
      return `
        <article class="use-case-card">
          <div class="use-case-head">
            <span class="use-case-icon">${USE_CASE_ICONS[card.icon] || USE_CASE_ICONS.brand}</span>
            <h3>${esc(card.title)}</h3>
          </div>
          <p class="use-case-pain">${esc(card.pain)}</p>
          <p class="use-case-fix">${esc(card.fix)}</p>
          ${example}
          <div class="use-case-foot">
            <div class="use-case-tags">${tags}</div>
            ${demoBtn}
          </div>
        </article>`;
    })
    .join('');
}

function renderFeatures() {
  const f = I18N[lang].features;
  const zoomHint = I18N[lang].hero.zoomHint;
  const root = document.getElementById('features-rows');
  if (!root) return;

  root.innerHTML = f.rows
    .map((row) => {
      const bandClass = row.highlighted
        ? 'feature-band feature-band--highlighted'
        : row.tinted
          ? 'feature-band feature-band--tinted'
          : 'feature-band';
      const rowClasses = [
        'feature-row',
        row.phones.length === 1 ? 'feature-row--single' : '',
        row.phones.length === 3 ? 'feature-row--stacked' : '',
        row.reverse ? 'feature-row--reverse' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const eyebrow = row.eyebrow
        ? `<span class="feature-eyebrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><span>${esc(row.eyebrow)}</span></span>`
        : '';

      const bullets =
        Array.isArray(row.bullets) && row.bullets.length
          ? `<ul class="feature-bullets">${row.bullets
              .map(
                (b) =>
                  `<li><span class="bullet-check" aria-hidden="true">${CHECK_SVG}</span><span><strong>${esc(b.title)}:</strong> ${esc(b.text)}</span></li>`
              )
              .join('')}</ul>`
          : '';

      const callout = row.calloutText
        ? `<div class="feature-callout">
            <strong>${esc(row.calloutLabel)}</strong>
            <p>${esc(row.calloutText)}</p>
          </div>`
        : '';

      const actionBtn =
        row.actionLabel && row.actionShot
          ? `<div class="feature-action-wrap">
              <button type="button" class="manual-link-btn" data-lightbox-shot="${esc(row.actionShot)}">
                ${esc(row.actionLabel)}
              </button>
            </div>`
          : '';

      const phones = row.phones
        .map((p) =>
          phoneMarkup({
            shot: p.shot,
            top: p.top,
            alt: p.alt,
            caption: p.caption,
            zoomHint,
          })
        )
        .join('');

      return `
        <div class="${bandClass}" id="feature-${esc(row.id)}">
          <div class="container">
            <div class="${rowClasses}">
              <div class="feature-copy">
                ${eyebrow}
                <h2 class="feature-title">${esc(row.title)}</h2>
                <p class="feature-body">${esc(row.body)}</p>
                ${bullets}
                ${callout}
                ${actionBtn}
              </div>
              <div class="feature-media feature-media--${row.phones.length}">
                ${phones}
              </div>
            </div>
          </div>
        </div>`;
    })
    .join('');
}

function statusCellMarkup(cell) {
  const icon = cell.tone === 'ok' ? CHECK_SVG : cell.tone === 'warn' ? WARN_SVG : CROSS_SVG;
  return `
    <span class="diff-status">
      <span class="status-icon status-icon--${esc(cell.tone)}" aria-hidden="true">${icon}</span>
      <span>${esc(cell.text)}</span>
    </span>`;
}

function renderDifference() {
  const d = I18N[lang].difference;
  const table = document.getElementById('diff-table');
  if (!table) return;

  const head = `
    <thead>
      <tr>
        <th scope="col">${esc(d.columns[0])}</th>
        <th scope="col" class="col-onebase">${esc(d.columns[1])}</th>
        <th scope="col">${esc(d.columns[2])}</th>
        <th scope="col">${esc(d.columns[3])}</th>
      </tr>
    </thead>`;

  const body = d.rows
    .map(
      (r) => `
      <tr>
        <td class="diff-feature-name" data-label="${esc(d.columns[0])}">${esc(r.feature)}</td>
        <td class="col-onebase" data-label="${esc(d.columns[1])}">${statusCellMarkup(r.onebase)}</td>
        <td class="diff-muted" data-label="${esc(d.columns[2])}">${statusCellMarkup(r.whatsapp)}</td>
        <td class="diff-muted" data-label="${esc(d.columns[3])}">${statusCellMarkup(r.accounting)}</td>
      </tr>`
    )
    .join('');

  table.innerHTML = `${head}<tbody>${body}</tbody>`;
}

function billingRoutePath() {
  const isNestedLangDir = document.documentElement.dataset.staticLang === 'en';
  const base = isNestedLangDir ? '../billing/' : './billing/';
  return lang === 'en' ? `${base}?lang=en` : base;
}

function renderPricing() {
  const p = I18N[lang].pricing;
  if (!p) return;

  const curWrap = document.getElementById('pricing-currencies');
  if (curWrap) {
    if (!p.currencies || p.currencies.length <= 1) {
      curWrap.hidden = true;
      curWrap.innerHTML = '';
    } else {
      curWrap.hidden = false;
      curWrap.innerHTML = p.currencies
        .map(
          (c) =>
            `<button type="button" role="tab" aria-selected="${
              c.id === pricingCurrency ? 'true' : 'false'
            }" class="pricing-cur-btn${
              c.id === pricingCurrency ? ' is-active' : ''
            }" data-pricing-currency="${esc(c.id)}">${esc(c.label)}</button>`
        )
        .join('');
    }
  }

  const cycleWrap = document.getElementById('pricing-cycles');
  if (cycleWrap) {
    const isAnnual = pricingCycle === 'annual';
    cycleWrap.innerHTML = `
      <button type="button" class="pricing-cycle-btn${
        !isAnnual ? ' is-active' : ''
      }" data-pricing-cycle="monthly">${esc(p.cycleMonthly)}</button>
      <button type="button" class="pricing-cycle-btn${
        isAnnual ? ' is-active' : ''
      }" data-pricing-cycle="annual"><span>${esc(p.cycleAnnual)}</span><span class="pricing-save-pill">${esc(
      p.saveBadge
    )}</span></button>`;
  }

  const grid = document.getElementById('pricing-grid');
  if (grid) {
    const billingHref = billingRoutePath();
    grid.innerHTML = p.tiers
      .map((tier) => {
        const pr = tier.prices[pricingCurrency] || tier.prices.EGP;
        const amount = pricingCycle === 'annual' ? pr.annual : pr.monthly;
        const unit =
          tier.id === 'free'
            ? p.unitForever
            : pricingCycle === 'annual'
              ? p.unitYear
              : p.unitMonth;
        const cls = tier.hero ? 'pricing-card pricing-card--hero' : 'pricing-card';
        const badge = tier.hero
          ? `<span class="pricing-popular-pill">${esc(p.popularBadge)}</span>`
          : '';
        const billingLive = Boolean(
          window.ONEBASE_CONFIG && window.ONEBASE_CONFIG.billingPortalLive
        );
        const ctaHref =
          !billingLive || tier.id === 'free' ? '#early-access' : billingHref;
        const ctaLabel =
          tier.id === 'free'
            ? p.ctaFree
            : billingLive
              ? p.ctaPaid
              : p.ctaTrial || p.ctaFree;
        const ctaClass = tier.hero
          ? 'btn btn--mint btn--full'
          : tier.id === 'free'
            ? 'btn btn--outline btn--full'
            : 'btn btn--brand btn--full';
        const feats = tier.features
          .map(
            (f) =>
              `<li><span class="pricing-check" aria-hidden="true">${CHECK_SVG}</span><span>${esc(
                f
              )}</span></li>`
          )
          .join('');
        const highlightPill = tier.highlight
          ? `<div class="pricing-value-pill">${esc(tier.highlight)}</div>`
          : '';
        return `
          <article class="${cls}">
            <div class="pricing-card-top">
              <div class="pricing-title-row">
                <h3>${esc(tier.name)}</h3>
                ${badge}
              </div>
              ${highlightPill}
              <p class="pricing-desc">${esc(tier.desc)}</p>
            </div>
            <div class="pricing-price-block">
              <div class="pricing-price-line">
                <strong class="pricing-amount"><bdi>${esc(amount)}</bdi></strong>
                <span class="pricing-unit"><bdi>${esc(unit)}</bdi></span>
              </div>
              <span class="pricing-subnote">${esc(pr.sub)}</span>
            </div>
            <ul class="pricing-features">${feats}</ul>
            <a class="${ctaClass}" href="${esc(ctaHref)}" data-track-cta="pricing_${esc(
          tier.id
        )}">${esc(ctaLabel)}</a>
          </article>`;
      })
      .join('');
  }

  const ent = document.getElementById('pricing-enterprise');
  if (ent && p.enterprise) {
    ent.innerHTML = `
      <div class="pricing-enterprise-copy">
        <strong>${esc(p.enterprise.heading)}</strong>
        <p>${esc(p.enterprise.desc)}</p>
      </div>
      <a class="btn btn--outline" href="mailto:support@onebasepay.com?subject=Onebase%20Enterprise%20Plan" data-track-cta="pricing_enterprise">${esc(
        p.enterprise.cta
      )}</a>`;
  }
}

function renderFaq() {
  const fq = I18N[lang].faq;
  const list = document.getElementById('faq-list');
  if (!list) return;

  list.innerHTML = fq.items
    .map(
      (item, idx) => `
      <details class="faq-item" data-faq-index="${idx}">
        <summary>
          <span>${esc(item.q)}</span>
          <span class="faq-plus" aria-hidden="true">${PLUS_SVG}</span>
        </summary>
        <p class="faq-answer">${esc(item.a)}</p>
      </details>`
    )
    .join('');
}

function syncHeader() {
  const header = document.getElementById('site-header');
  if (!header) return;
  header.classList.toggle('site-header--scrolled', window.scrollY > 16);
}

function renderDemos() {
  const d = I18N[lang].demos;
  const tabsEl = document.getElementById('demo-tabs');
  const stageEl = document.getElementById('demo-stage');
  if (!d || !tabsEl || !stageEl) return;

  const items = d.items || [];
  const current = items.find((item) => item.id === activeDemoId) || items[0];
  if (!current) return;
  activeDemoId = current.id;

  tabsEl.innerHTML = items
    .map((item) => {
      const active = item.id === activeDemoId;
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${active ? 'true' : 'false'}"
          class="demo-tab-btn${active ? ' is-active' : ''}"
          data-demo-id="${esc(item.id)}"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>${esc(item.tab)}</span>
        </button>`;
    })
    .join('');

  const pointsHtml = (current.points || [])
    .map(
      (pt) =>
        `<li><span class="bullet-check" aria-hidden="true">${CHECK_SVG}</span><span>${esc(pt)}</span></li>`
    )
    .join('');

  const videoSrc = `${assetPrefix()}/demos/${current.file}?v=${ASSET_VERSION}`;
  stageEl.innerHTML = `
    <div class="demo-video-shell">
      <video
        id="demo-video-player"
        class="demo-video"
        controls
        playsinline
        preload="metadata"
        src="${videoSrc}"
      ></video>
    </div>
    <div class="demo-meta">
      <span class="feature-eyebrow">${esc(d.eyebrow)}</span>
      <h3 class="demo-meta-title">${esc(current.title)}</h3>
      <p class="demo-meta-summary">${esc(current.summary)}</p>
      <ul class="feature-bullets demo-points">${pointsHtml}</ul>
    </div>`;
}

function renderAll() {
  renderStatic();
  renderHero();
  renderTrust();
  renderAiFlow();
  renderUseCases();
  renderDemos();
  renderFeatures();
  renderDifference();
  renderPricing();
  renderFaq();
  hydrateLinks();
  syncHeader();
  if (lastSubmission) renderSuccess();
  if (lightboxIndex !== -1) openLightbox(lightboxIndex);
}

function setLang(next) {
  const target = next === 'ar' ? 'ar' : 'en';
  track('language_switch', { from: lang, to: target });
  try {
    localStorage.setItem('onebase_lang', target);
  } catch {
    // ignore storage errors
  }

  // On pre-rendered static SEO pages (/ and /en/), navigate to the canonical language URL
  const staticSwitchUrl = document.documentElement.dataset.langSwitchUrl;
  if (staticSwitchUrl && target !== document.documentElement.dataset.staticLang) {
    const qs = location.search || '';
    const hash = location.hash || '';
    window.location.href = `${staticSwitchUrl}${qs}${hash}`;
    return;
  }

  lang = target;
  setAnalyticsLang(lang);
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', lang);
    window.history.replaceState({}, '', url);
  } catch {
    // ignore history errors
  }
  renderAll();
}

/* ---------------------------------------------------------------- Mobile Drawer */
function closeDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const toggle = document.getElementById('btn-menu-toggle');
  if (!drawer || !drawer.classList.contains('is-open')) return;
  drawer.classList.remove('is-open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', I18N[lang].nav.menuOpen);
}

/* ---------------------------------------------------------------- Lightbox */
function gallery() {
  return I18N[lang].lightbox.gallery;
}

function openLightbox(index, trackOpen = false) {
  const list = gallery();
  if (index < 0 || index >= list.length) return;
  const modal = document.getElementById('lightbox');
  const wasClosed = modal.hidden;
  if (wasClosed) lastFocus = document.activeElement;
  lightboxIndex = index;

  document.getElementById('lightbox-title').textContent = list[index].title;
  const img = document.getElementById('lightbox-img');
  img.src = shotPath(list[index].shot);
  img.alt = list[index].title;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  if (wasClosed) document.getElementById('lb-close').focus();
  if (trackOpen) track('lightbox_open', { shot: list[index].shot });
}

function closeLightbox() {
  const modal = document.getElementById('lightbox');
  if (modal.hidden) return;
  modal.hidden = true;
  lightboxIndex = -1;
  document.body.style.overflow = '';
  lastFocus?.focus?.();
}

function stepLightbox(delta) {
  if (lightboxIndex === -1) return;
  const n = gallery().length;
  openLightbox((lightboxIndex + delta + n) % n, false);
}

/* ---------------------------------------------------------------- Launch Notify Submission (Supabase) */
function validEmail(val) {
  const s = String(val || '').trim();
  return s.length >= 5 && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

async function submitLaunchLead(payload) {
  const cfg = window.ONEBASE_CONFIG || {};
  const url = (cfg.waitlistEndpoint || '').trim() || DEFAULT_WAITLIST_ENDPOINT;
  const key = (cfg.supabasePublishableKey || '').trim() || DEFAULT_SUPABASE_KEY;

  const row = {
    email: payload.email.trim().toLowerCase(),
    name: null,
    whatsapp: null,
    use_case: 'launch_notify',
    platform: payload.platform || 'ios',
    language: lang,
    source: buildLeadSource(payload.source || 'website-v8-launch-notify'),
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    });

    if (res.status === 201 || res.status === 204 || res.ok) {
      return { status: 'ok' };
    }
    if (res.status === 409) {
      return { status: 'duplicate' };
    }
    try {
      const errData = await res.json();
      if (errData?.code === '23505') return { status: 'duplicate' };
    } catch {
      // ignore json parse failure
    }
    return { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}

function clearFormErrors() {
  ['err-email', 'err-submit'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  document.getElementById('f-email')?.classList.remove('is-error');
}

function renderSuccess() {
  if (!lastSubmission) return;
  const c = I18N[lang].cta;
  const platform =
    c.platformOptions.find((o) => o.value === lastSubmission.platform)?.label || lastSubmission.platform;
  const isDup = lastSubmission.status === 'duplicate';
  document.getElementById('success-title').textContent = isDup ? c.duplicateTitle : c.successTitle;
  const template = isDup ? c.duplicateBody : c.successBody;
  document.getElementById('success-body').textContent = template
    .replace('{email}', lastSubmission.email)
    .replace('{platform}', platform);
  document.getElementById('btn-reset').textContent = c.reset;
}

/* ---------------------------------------------------------------- Events */
function bind() {
  window.addEventListener('scroll', syncHeader, { passive: true });

  document.getElementById('btn-lang')?.addEventListener('click', () => setLang(lang === 'en' ? 'ar' : 'en'));
  document.getElementById('btn-lang-footer')?.addEventListener('click', () => setLang(lang === 'en' ? 'ar' : 'en'));

  const toggle = document.getElementById('btn-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  toggle?.addEventListener('click', () => {
    if (!drawer) return;
    const willOpen = !drawer.classList.contains('is-open');
    drawer.classList.toggle('is-open', willOpen);
    toggle.setAttribute('aria-expanded', String(willOpen));
    toggle.setAttribute('aria-label', willOpen ? I18N[lang].nav.menuClose : I18N[lang].nav.menuOpen);
  });
  drawer?.addEventListener('click', (e) => {
    if (e.target.closest('a')) closeDrawer();
  });

  // Track CTA clicks & handle interactive method tabs + Lightbox
  document.addEventListener('click', (e) => {
    const trackedCta = e.target.closest('[data-track-cta]');
    if (trackedCta) {
      track('cta_click', { placement: trackedCta.dataset.trackCta });
    }

    const methodBtn = e.target.closest('[data-method-index]');
    if (methodBtn) {
      const idx = Number(methodBtn.dataset.methodIndex);
      if (!Number.isNaN(idx) && idx !== activeMethodIdx) {
        activeMethodIdx = idx;
        renderAiFlow();
        const method = I18N[lang].aiFlow.methods[idx];
        if (method) track('how_tab_select', { method: method.id });
      }
      return;
    }

    const demoBtn = e.target.closest('[data-demo-id]');
    if (demoBtn) {
      const nextDemo = demoBtn.dataset.demoId;
      if (nextDemo && nextDemo !== activeDemoId) {
        activeDemoId = nextDemo;
        renderDemos();
        track('demo_tab_select', { demo: nextDemo });
      }
      return;
    }

    const jumpDemoBtn = e.target.closest('[data-jump-demo]');
    if (jumpDemoBtn) {
      const targetDemo = jumpDemoBtn.dataset.jumpDemo;
      if (targetDemo) {
        activeDemoId = targetDemo;
        renderDemos();
        track('use_case_demo_jump', { demo: targetDemo });
        document.getElementById('demos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    const curBtn = e.target.closest('[data-pricing-currency]');
    if (curBtn) {
      const nextCur = curBtn.dataset.pricingCurrency;
      if (nextCur && nextCur !== pricingCurrency) {
        pricingCurrency = nextCur;
        renderPricing();
        track('pricing_currency_select', { currency: nextCur });
      }
      return;
    }

    const cycleBtn = e.target.closest('[data-pricing-cycle]');
    if (cycleBtn) {
      const nextCycle = cycleBtn.dataset.pricingCycle;
      if (nextCycle && nextCycle !== pricingCycle) {
        pricingCycle = nextCycle;
        renderPricing();
        track('pricing_cycle_select', { cycle: nextCycle });
      }
      return;
    }

    const trigger = e.target.closest('[data-lightbox-shot]');
    if (trigger) {
      const idx = gallery().findIndex((item) => item.shot === trigger.dataset.lightboxShot);
      openLightbox(idx >= 0 ? idx : 0, true);
    }
  });

  // Track FAQ opens (capture phase because <details> toggle does not bubble)
  document.getElementById('faq-list')?.addEventListener(
    'toggle',
    (e) => {
      const details = e.target;
      if (details?.tagName === 'DETAILS' && details.open) {
        const idx = Number(details.dataset.faqIndex);
        const item = I18N[lang].faq.items[idx];
        track('faq_open', { question_index: idx, question: item?.q?.slice(0, 80) || '' });
      }
    },
    true
  );

  document.getElementById('lb-close')?.addEventListener('click', closeLightbox);
  document.getElementById('lb-prev')?.addEventListener('click', () => stepLightbox(-1));
  document.getElementById('lb-next')?.addEventListener('click', () => stepLightbox(1));
  document.getElementById('lightbox')?.addEventListener('click', (e) => {
    if (e.target.id === 'lightbox') closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeLightbox();
      return;
    }
    if (lightboxIndex === -1) return;
    if (e.key === 'ArrowLeft') stepLightbox(lang === 'ar' ? 1 : -1);
    else if (e.key === 'ArrowRight') stepLightbox(lang === 'ar' ? -1 : 1);
    else if (e.key === 'Tab') {
      const focusables = ['lb-prev', 'lb-next', 'lb-close'].map((id) => document.getElementById(id));
      const idx = focusables.indexOf(document.activeElement);
      if (e.shiftKey && idx <= 0) {
        e.preventDefault();
        focusables[focusables.length - 1].focus();
      } else if (!e.shiftKey && idx === focusables.length - 1) {
        e.preventDefault();
        focusables[0].focus();
      }
    }
  });

  const form = document.getElementById('beta-form');
  document.getElementById('f-email')?.addEventListener('input', clearFormErrors);

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors();
    const c = I18N[lang].cta;
    const emailEl = document.getElementById('f-email');
    const email = (emailEl?.value || '').trim();

    if (!validEmail(email)) {
      document.getElementById('err-email').textContent = c.errEmail;
      emailEl?.classList.add('is-error');
      emailEl?.focus();
      return;
    }

    const btn = document.getElementById('btn-submit');
    btn.disabled = true;
    btn.textContent = c.submitting;

    const platformVal = document.getElementById('f-platform')?.value || 'ios';
    const result = await submitLaunchLead({
      email,
      platform: platformVal,
      source: 'website-v8-launch-notify',
    });

    btn.disabled = false;
    btn.textContent = c.submit;
    track('launch_notify_submit', { platform: platformVal, status: result.status });

    if (result.status === 'error') {
      document.getElementById('err-submit').textContent = c.errEndpoint;
      return;
    }

    lastSubmission = { email, platform: platformVal, status: result.status };
    form.hidden = true;
    renderSuccess();
    document.getElementById('form-success').hidden = false;
  });

  document.getElementById('btn-reset')?.addEventListener('click', () => {
    lastSubmission = null;
    document.getElementById('form-success').hidden = true;
    form.hidden = false;
    form.reset();
    clearFormErrors();
    document.getElementById('f-email')?.focus();
  });
}

initAnalytics(lang);
bind();
renderAll();
observeSections(['ai-flow', 'use-cases', 'demos', 'features', 'difference', 'pricing', 'faq', 'early-access']);
