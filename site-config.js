/**
 * onebase. — Launch Site Configuration
 * Update these fields with your live custom domain, TestFlight / App Store & Google Play links,
 * and PostHog (or optional Clarity / GA4) analytics keys.
 */
window.ONEBASE_CONFIG = {
  // Registered custom domain
  domain: 'https://onebasepay.com',

  // Canonical brand identity (always lowercase with trailing mint dot)
  appName: 'onebase.',

  // Default visitor language for dev preview when no static /ar/ route or ?lang= is present ("en" or "ar")
  defaultLang: 'en',

  // Flip to false once App Store & Google Play official store links are approved and live
  betaMode: true,

  // Official store URLs (used automatically when betaMode is false)
  appStoreUrl: '',
  playStoreUrl: '',

  // iOS TestFlight public beta invite URL (App Store Connect App ID: 6838113894)
  testflightUrl: 'https://testflight.apple.com/join/1kDxydzP',

  // Google Group URL linked to Google Play Closed Testing (Step 1 for Android testers)
  androidGoogleGroupUrl: 'https://groups.google.com/g/onebase-android-testers',

  // Google Play Closed Testing opt-in URL (Step 2 for Android testers — com.onebase.ledger)
  androidPlayTestingUrl: 'https://play.google.com/apps/testing/com.onebase.ledger',

  // Analytics — PostHog EU Cloud (Project ID: 386386)
  // Automatically tracks CTA clicks, section scroll depth, How-It-Works tabs, FAQ opens, Lightbox zooms, language switches & email signups
  posthogKey: 'phc_sLzs5qYtYdALTgPAP73EFp4D3fWFvjdsKhZt67BQyRRT',
  posthogHost: 'https://eu.i.posthog.com',

  // Optional secondary analytics (leave blank if using PostHog only)
  clarityId: '',
  ga4Id: '',
};
