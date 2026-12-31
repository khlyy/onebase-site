/**
 * onebase. Lightweight Conversion Analytics (PostHog-first + optional Clarity / GA4)
 * - Zero-op when no key is set in window.ONEBASE_CONFIG or on localhost preview.
 * - Persists first-touch UTM & click-ID attribution in localStorage across pages & language switches.
 * - Strips sensitive query params (e.g. ?token= on /join/) before sending URL/path properties.
 */

const ATTRIBUTION_STORAGE_KEY = 'onebase_first_touch_attribution';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const CLICK_ID_KEYS = ['fbclid', 'gclid', 'ttclid'];
const SENSITIVE_PARAMS = new Set([
  'token',
  'invite',
  'access_token',
  'refresh_token',
  'code',
  'secret',
  'key',
]);

let initialized = false;
let currentLang = 'en';
let posthogReady = false;

function isLocalPreview() {
  const h = location.hostname || '';
  return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || location.protocol === 'file:';
}

export function sanitizePath(rawPath) {
  const path = String(rawPath || '/');
  // Redact invite token path segments like /join/<token> -> /join/
  if (/^\/join\/(?!index\.html(?:\/|$))[^/?#]+/i.test(path)) {
    return '/join/';
  }
  return path;
}

export function sanitizeUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const base = location.origin && location.origin !== 'null' ? location.origin : 'https://onebasepay.com';
    const u = new URL(String(rawUrl), base);
    u.pathname = sanitizePath(u.pathname);
    const toDelete = [];
    u.searchParams.forEach((_, key) => {
      if (SENSITIVE_PARAMS.has(key.toLowerCase())) {
        toDelete.push(key);
      }
    });
    toDelete.forEach((key) => u.searchParams.delete(key));
    return u.toString();
  } catch {
    return sanitizePath(location.pathname);
  }
}

function readStoredAttribution() {
  try {
    const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredAttribution(data) {
  try {
    localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota / private mode errors
  }
}

function extractCurrentAttribution(lang) {
  const fresh = {};
  try {
    const params = new URLSearchParams(location.search);
    UTM_KEYS.forEach((k) => {
      const v = (params.get(k) || '').trim();
      if (v) fresh[k] = v.slice(0, 80);
    });
    CLICK_ID_KEYS.forEach((k) => {
      const v = (params.get(k) || '').trim();
      if (v) fresh[k] = v.slice(0, 160);
    });
  } catch {
    // ignore URL parsing errors
  }

  if (document.referrer) {
    try {
      const refHost = new URL(document.referrer).hostname;
      if (refHost && refHost !== location.hostname) fresh.referrer_host = refHost;
    } catch {
      // ignore invalid referrer
    }
  }

  if (lang === 'ar' || lang === 'en') {
    fresh.landing_lang = lang;
  }

  return fresh;
}

export function getUtmProps() {
  const stored = readStoredAttribution();
  const fresh = extractCurrentAttribution(currentLang);

  // First-touch wins: keep already-persisted keys and fill in any newly observed keys
  const merged = { ...fresh, ...stored };

  // Persist if we gained any new attribution keys
  const storedKeys = Object.keys(stored);
  const mergedKeys = Object.keys(merged);
  if (mergedKeys.length > storedKeys.length) {
    writeStoredAttribution(merged);
  }

  return merged;
}

function sanitizeEventProps(properties) {
  if (!properties || typeof properties !== 'object') return properties;
  const urlKeys = ['$current_url', '$referrer', '$initial_current_url', '$initial_referrer', 'url', 'referrer'];
  urlKeys.forEach((k) => {
    if (typeof properties[k] === 'string' && properties[k]) {
      properties[k] = sanitizeUrl(properties[k]);
    }
  });
  if (typeof properties.$pathname === 'string') {
    properties.$pathname = sanitizePath(properties.$pathname);
  }
  if (typeof properties.path === 'string') {
    properties.path = sanitizePath(properties.path);
  }
  SENSITIVE_PARAMS.forEach((k) => {
    if (k in properties) delete properties[k];
  });
  if (properties.$set && typeof properties.$set === 'object') {
    sanitizeEventProps(properties.$set);
  }
  if (properties.$set_once && typeof properties.$set_once === 'object') {
    sanitizeEventProps(properties.$set_once);
  }
  return properties;
}

function loadPostHog(key, host) {
  if (!key || window.posthog?.__SV) return;
  const apiHost = (host || 'https://eu.i.posthog.com').replace(/\/+$/, '');

  /* eslint-disable */
  !(function (t, e) {
    var o, n, p, r;
    e.__SV ||
      ((window.posthog = e),
      (e._i = []),
      (e.init = function (i, s, a) {
        function g(t, e) {
          var o = e.split('.');
          2 == o.length && ((t = t[o[0]]), (e = o[1])),
            (t[e] = function () {
              t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
            });
        }
        ((p = t.createElement('script')).type = 'text/javascript'),
          (p.crossOrigin = 'anonymous'),
          (p.async = !0),
          (p.src = s.api_host.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js'),
          (r = t.getElementsByTagName('script')[0]).parentNode.insertBefore(p, r);
        var u = e;
        for (
          void 0 !== a ? (u = e[a] = []) : (a = 'posthog'),
            u.people = u.people || [],
            u.toString = function (t) {
              var e = 'posthog';
              return 'posthog' !== a && (e += '.' + a), t || (e += ' (stub)'), e;
            },
            u.people.toString = function () {
              return u.toString(1) + '.people (stub)';
            },
            o = 'init capture register unregister identify reset alias opt_in_capturing opt_out_capturing has_opted_out_capturing startSessionRecording stopSessionRecording'.split(
              ' '
            ),
            n = 0;
          n < o.length;
          n++
        )
          g(u, o[n]);
        e._i.push([i, s, a]);
      }),
      (e.__SV = 1));
  })(document, window.posthog || []);
  /* eslint-enable */

  window.posthog.init(key, {
    api_host: apiHost,
    person_profiles: 'identified_only',
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: false,
    property_denylist: ['token', 'invite'],
    sanitize_properties: sanitizeEventProps,
  });
  posthogReady = true;
}

function loadClarity(clarityId) {
  if (!clarityId || window.clarity) return;
  (function (c, l, a, r, i, t, y) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    t = l.createElement(r);
    t.async = 1;
    t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0];
    y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', clarityId);
}

function loadGa4(ga4Id) {
  if (!ga4Id || window.gtag) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', ga4Id, {
    anonymize_ip: true,
    page_location: sanitizeUrl(location.href),
    page_path: sanitizePath(location.pathname),
  });
}

export function setAnalyticsLang(lang) {
  currentLang = lang === 'ar' ? 'ar' : 'en';
  if (posthogReady && window.posthog?.register) {
    window.posthog.register({ site_lang: currentLang });
  }
}

export function initAnalytics(lang) {
  currentLang = lang === 'ar' ? 'ar' : 'en';
  if (initialized) return;
  initialized = true;

  // Always persist first-touch UTMs/attribution even on local preview
  const attribution = getUtmProps();

  const cfg = window.ONEBASE_CONFIG || {};
  const allowLocal = Boolean(cfg.analyticsDebugLocal);
  if (isLocalPreview() && !allowLocal) return;

  const phKey = (cfg.posthogKey || '').trim();
  const phHost = (cfg.posthogHost || 'https://eu.i.posthog.com').trim();
  const clarityId = (cfg.clarityId || '').trim();
  const ga4Id = (cfg.ga4Id || '').trim();

  if (phKey) {
    loadPostHog(phKey, phHost);
    window.posthog?.register?.({ site_lang: currentLang, ...attribution });
  }
  if (clarityId) loadClarity(clarityId);
  if (ga4Id) loadGa4(ga4Id);
}

export function track(eventName, props = {}) {
  const payload = sanitizeEventProps({
    lang: currentLang,
    path: sanitizePath(location.pathname),
    $current_url: sanitizeUrl(location.href),
    $pathname: sanitizePath(location.pathname),
    ...getUtmProps(),
    ...props,
  });

  try {
    if (window.posthog?.capture) {
      window.posthog.capture(eventName, payload);
    }
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, payload);
    }
    if (typeof window.clarity === 'function') {
      window.clarity('event', eventName);
    }
  } catch {
    // never let analytics break UX
  }
}

export function observeSections(sectionIds) {
  if (typeof IntersectionObserver !== 'function') return;
  const seen = new Set();
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.target.id && !seen.has(entry.target.id)) {
          seen.add(entry.target.id);
          track('section_view', { section: entry.target.id });
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.3 }
  );

  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}
