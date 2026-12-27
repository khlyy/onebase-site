/**
 * onebase. Legal Page Controller & Dead-End In-App Guard (?source=app)
 * - Runs immediately (Zero inline <script> required; strict CSP script-src 'self' safe).
 * - When opened from the native iOS/Android app (?source=app), strips href from
 *   .brand-lockup and hides #nav-home plus any links to / or /billing/ so in-app
 *   SFSafariViewController / Custom Tabs have ZERO escape path to #pricing or /billing/.
 */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search || '');
  var querySourceApp = params.get('source') === 'app';
  var storedSourceApp = false;

  try {
    if (querySourceApp) {
      window.sessionStorage.setItem('onebase_legal_app_source', 'app');
    }
    storedSourceApp = window.sessionStorage.getItem('onebase_legal_app_source') === 'app';
  } catch (_) {
    // sessionStorage unavailable in restricted WebViews
  }

  var isAppSource = querySourceApp || storedSourceApp;
  var html = document.documentElement;

  if (isAppSource) {
    html.setAttribute('data-app-source', 'true');
  }

  var lang = params.get('lang') === 'ar' ? 'ar' : 'en';
  html.lang = lang;
  html.dir = lang === 'ar' ? 'rtl' : 'ltr';

  function enforceAppDeadEndGuard(currentLang) {
    if (!isAppSource) return;

    var lockups = document.querySelectorAll('.brand-lockup');
    for (var i = 0; i < lockups.length; i += 1) {
      lockups[i].removeAttribute('href');
      lockups[i].removeAttribute('aria-label');
      lockups[i].setAttribute('role', 'presentation');
    }

    var navHome = document.getElementById('nav-home');
    if (navHome) {
      navHome.hidden = true;
      navHome.removeAttribute('href');
    }

    var webOnlyNodes = document.querySelectorAll('[data-web-only]');
    for (var j = 0; j < webOnlyNodes.length; j += 1) {
      webOnlyNodes[j].hidden = true;
      if (webOnlyNodes[j].tagName === 'A') {
        webOnlyNodes[j].removeAttribute('href');
      }
    }

    var anchors = document.querySelectorAll('a[href]');
    for (var k = 0; k < anchors.length; k += 1) {
      var a = anchors[k];
      var rawHref = (a.getAttribute('href') || '').trim();
      if (!rawHref) continue;

      if (rawHref.indexOf('mailto:') === 0) {
        continue;
      }

      if (rawHref.charAt(0) === '#' && rawHref.toLowerCase().indexOf('pricing') === -1) {
        continue;
      }

      // Allow cross-linking strictly between /privacy/ and /terms/ ONLY with ?source=app preserved
      var isSiblingLegal =
        rawHref.indexOf('../privacy') === 0 ||
        rawHref.indexOf('../terms') === 0 ||
        rawHref.indexOf('/privacy') === 0 ||
        rawHref.indexOf('/terms') === 0;

      if (isSiblingLegal) {
        var base = rawHref.split('?')[0].split('#')[0];
        a.setAttribute('href', base + '?source=app&lang=' + encodeURIComponent(currentLang));
        continue;
      }

      // Strip any remaining link that could lead to homepage (/), #pricing, or /billing/
      a.removeAttribute('href');
      a.hidden = true;
    }
  }

  function initLegalPage() {
    var pageKind = html.getAttribute('data-legal-page') || 'privacy';
    var enEl = document.getElementById('content-en');
    var arEl = document.getElementById('content-ar');
    var btnLang = document.getElementById('btn-lang');
    var navHome = document.getElementById('nav-home');
    var footerCopy = document.getElementById('footer-copy');
    var siblingLinks = document.querySelectorAll('[data-legal-sibling]');

    function applyLang(next) {
      lang = next === 'ar' ? 'ar' : 'en';
      html.lang = lang;
      html.dir = lang === 'ar' ? 'rtl' : 'ltr';

      if (enEl) enEl.hidden = lang === 'ar';
      if (arEl) arEl.hidden = lang !== 'ar';

      if (btnLang) {
        btnLang.textContent = lang === 'ar' ? 'English' : 'العربية';
        btnLang.setAttribute(
          'aria-label',
          lang === 'ar' ? 'Switch language to English' : 'التبديل إلى العربية'
        );
      }

      if (navHome) {
        if (isAppSource) {
          navHome.hidden = true;
          navHome.removeAttribute('href');
        } else {
          navHome.hidden = false;
          navHome.textContent = lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home';
          navHome.setAttribute('href', lang === 'ar' ? '../' : '../en/');
        }
      }

      for (var i = 0; i < siblingLinks.length; i += 1) {
        var link = siblingLinks[i];
        var targetSlug = link.getAttribute('data-legal-sibling');
        if (targetSlug === 'terms' || targetSlug === 'privacy') {
          var qs = isAppSource
            ? '?source=app&lang=' + lang
            : lang === 'ar'
              ? '?lang=ar'
              : '';
          link.setAttribute('href', '../' + targetSlug + '/' + qs);
          if (link.hasAttribute('data-footer-sibling')) {
            link.textContent =
              targetSlug === 'terms'
                ? lang === 'ar'
                  ? 'شروط الاستخدام'
                  : 'Terms of Service'
                : lang === 'ar'
                  ? 'سياسة الخصوصية'
                  : 'Privacy Policy';
          }
        }
      }

      if (footerCopy) {
        footerCopy.textContent =
          lang === 'ar'
            ? '© 2026 Onebase. جميع الحقوق محفوظة.'
            : '© 2026 Onebase. All rights reserved.';
      }

      if (pageKind === 'terms') {
        document.title =
          lang === 'ar'
            ? 'شروط الاستخدام والاشتراكات — onebase.'
            : 'Terms of Service & Refund Policy — onebase.';
      } else {
        document.title =
          lang === 'ar' ? 'سياسة الخصوصية — onebase.' : 'Privacy Policy — onebase.';
      }

      enforceAppDeadEndGuard(lang);
    }

    if (btnLang) {
      btnLang.addEventListener('click', function () {
        var next = lang === 'ar' ? 'en' : 'ar';
        applyLang(next);
        try {
          var url = new URL(window.location.href);
          url.searchParams.set('lang', next);
          if (isAppSource) {
            url.searchParams.set('source', 'app');
          }
          window.history.replaceState({}, '', url.toString());
        } catch (_) {
          // ignore history errors
        }
      });
    }

    applyLang(lang);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLegalPage);
  } else {
    initLegalPage();
  }
})();
