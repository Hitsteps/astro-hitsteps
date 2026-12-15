# astro-hitsteps

Hitsteps web analytics for [Astro](https://astro.build). Adds the Hitsteps
tracker to every page of your site with your Hitsteps site code — one option,
no build-time network calls.

New to Hitsteps? [Start your 7-day Pro trial](https://www.hitsteps.com/register.php?utm_source=astro&utm_medium=plugin&utm_campaign=astro_integration),
add your website and copy its tracking code from **Settings → Tracking code**.

## Install

```sh
npm install astro-hitsteps
```

Remove any existing manual Hitsteps loader from your layouts before enabling
the integration, so the tracker loads exactly once.

Then add the integration to `astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import hitsteps from 'astro-hitsteps';

export default defineConfig({
  integrations: [
    hitsteps({
      siteCode: 'YOUR_SITE_CODE',
    }),
  ],
});
```

Find your site code in Hitsteps under **Settings → Tracking code** (it is the
`code=` value of the tracking snippet there).

## Options

| Option     | Type    | Default | Description                                      |
| ---------- | ------- | ------- | ------------------------------------------------ |
| `siteCode` | string  | —       | Your Hitsteps site code, required while enabled. |
| `enabled`  | boolean | `true`  | Set to `false` to stop injecting the tracker.    |

`enabled: false` keeps the integration installed but injects nothing, which is
the quick way to pause tracking without touching the config structure.

## What it injects

The same async loader as the Hitsteps manual tracking snippet, pointing at
`https://hitsteps.dev/code?code=<your code>`, injected into the `<head>`
of every page through Astro's `injectScript('head-inline', ...)` API.

The loader uses Hitsteps' automatic SPA route detection, so client-side
navigation (including Astro's `<ClientRouter />` view transitions) is counted
without extra configuration.

The manual snippet you paste into a CMS also carries an identification comment
and a `<noscript>` 1×1 image fallback. Those are properties of the paste-in
snippet; Astro integrations inject scripts through the integrations API, so
this package injects the loader script itself.

## Privacy and build behaviour

- No network calls at build time: the integration builds a static string from
  your options. The integration makes no HTTP requests during an Astro build.
- No extra tracking: only the standard Hitsteps tracker loads in the visitor's
  browser, exactly as with a manual install.
- The site code is validated against `^[A-Za-z0-9_-]{1,128}$`, so it can never
  break out of the injected script string.

## Compatibility

Verified against Astro 7.5.1 on Node.js 24: static pages, ClientRouter
(view-transitions) pages, `enabled: false` and uninstall. Requires Node.js
18.17.1 or newer.

## Uninstall

Remove the import and integration entry from `astro.config.mjs`, then run
`npm uninstall astro-hitsteps` and rebuild your site.

## License

MIT © Hitsteps. See [LICENSE](LICENSE).