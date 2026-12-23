# Changelog

All notable changes to this project are documented in this file.

## 0.1.1 - 2026-12-23

- Added the Cloudflare Rocket Loader opt-out (`data-cfasync="false"`) to the Hitsteps tracking tag.

## 0.1.0 - 2026-12-15

- Initial release of the Hitsteps web analytics integration for Astro.
- Injects the standard Hitsteps async loader (automatic SPA route detection)
  into the `<head>` of every page via `injectScript('head-inline', ...)`.
- Options: `siteCode` (required while enabled) and `enabled` (default `true`).
- No build-time network calls; zero runtime dependencies.
- Verified against Astro 7.5.1 on Node.js 24: enabled, `enabled: false` and
  uninstall cases on static and ClientRouter (view-transitions) pages.