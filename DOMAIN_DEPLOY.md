# Launching & Hardening `onebase.` (`onebasepay.com`)

`onebase-site` is a zero-build static site (`index.html`, `en/index.html`, `billing/`, `privacy/`, `terms/`, `join/`, `styles.css`, `app.js`, `i18n.js`, `analytics.js`, `site-config.js`, and `assets/`).

---

## 1. Before You Go Live — Verify `site-config.js`

Open [`site-config.js`](./site-config.js) and confirm your live values:

- **`domain`**: `https://onebasepay.com`
- **`testflightUrl`**: Public TestFlight beta invite link (App Store Connect App ID `6838113894`).
- **`androidGoogleGroupUrl` & `androidPlayTestingUrl`**: Google Play Closed Testing opt-in links (`com.onebase.ledger`).
- **`betaMode`**: Flip to `false` and populate `appStoreUrl` / `playStoreUrl` once official Store listings go live.

---

## 2. Mandatory Cloudflare Security Headers Rule for `/billing*`

> **CRITICAL:** GitHub Pages ignores `_headers` and `vercel.json` at runtime. Because `onebasepay.com` sits behind Cloudflare DNS/Proxy, you **MUST** configure a **Cloudflare Response Header Transform Rule** on the `onebasepay.com` zone before enabling `/billing` in production (or deploy directly to **Cloudflare Pages**, which enforces [`_headers`](./_headers) automatically).

### Step-by-Step Cloudflare Dashboard Setup (2 Minutes)

1. Open **Cloudflare Dashboard → `onebasepay.com` → Rules → Transform Rules → Modify Response Header → Create rule**.
2. **Rule name**: `Harden /billing Portal (CSP + Anti-Clickjacking + No-Store)`
3. **When incoming requests match** (select *Custom filter expression* → *Edit expression*):
   ```txt
   (http.host eq "onebasepay.com" and starts_with(http.request.uri.path, "/billing"))
   ```
4. Under **Then → Modify response header**, add the following **Set static** operations:

| Operation | Header Name | Value |
| :--- | :--- | :--- |
| **Set static** | `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://seowiyqzgdopdrojxbih.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com https://pay.stripe.com https://accept.paymob.com;` |
| **Set static** | `X-Frame-Options` | `DENY` |
| **Set static** | `Cache-Control` | `no-store, max-age=0` |
| **Set static** | `Referrer-Policy` | `no-referrer` |
| **Set static** | `X-Content-Type-Options` | `nosniff` |
| **Set static** | `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` |

5. Click **Deploy** and verify from terminal:
   ```bash
   curl -sI https://onebasepay.com/billing/ | grep -iE 'content-security-policy|x-frame-options|cache-control|referrer-policy'
   ```

### Why `script-src 'self'` & `style-src 'self'` Work Cleanly on `/billing/`
- `@supabase/supabase-js` (`2.118.0`) is vendored locally at [`assets/vendor/supabase.min.js`](./assets/vendor/supabase.min.js) with SHA-384 Subresource Integrity (`integrity="sha384-TcHRA3zBbn+Lexh5n+Oil4guNPOS3rjNDpGRAN46u/s/mB2IZ50ceC6TYDU2yvgK"`).
- [`billing/index.html`](./billing/index.html) contains **zero** inline `<script>` or `<style>` blocks and **zero** third-party analytics trackers.
- Billing auth sessions are scoped strictly to `window.sessionStorage` (`sb-onebase-billing-session`) and never touch `window.localStorage`.

---

## 3. Deploy Options

### Option A: Cloudflare Pages (Recommended — Native `_headers` + Fastest MENA Edge)
1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Set **Build command**: *(leave blank)* · **Build output directory**: `/`.
3. Attach `onebasepay.com` under **Custom domains**. [`_headers`](./_headers) and [`_redirects`](./_redirects) apply automatically.

### Option B: GitHub Pages + Cloudflare Proxy
1. Keep GitHub Pages connected to `main` with [`CNAME`](./CNAME) (`onebasepay.com`).
2. Ensure Cloudflare DNS proxy (orange cloud) is enabled and the Section 2 Transform Rule above is active.

### Option C: Vercel
1. Import repository with **Framework Preset**: `Other` (no build command).
2. [`vercel.json`](./vercel.json) applies `/billing/*` security headers, `/assets/*` immutable caching, and `/ar` redirects automatically.
