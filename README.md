# astro-hitsteps

See who is on your site right now, where they came from and which pages they open. Click heatmaps show you what gets their attention.

Hitsteps web analytics for [Astro](https://astro.build). Adds the Hitsteps
tracker to every page of your site with your Hitsteps site code — one option,
no build-time network calls.

![Hitsteps live visitors and visitor journey, example data](https://raw.githubusercontent.com/Hitsteps/astro-hitsteps/main/docs/images/live-visitors.png)

![Hitsteps click heatmap on a page, example data](https://raw.githubusercontent.com/Hitsteps/astro-hitsteps/main/docs/images/click-heatmap.png)

See each step for Astro, including how to check your first visit, in the [Astro install guide](https://www.hitsteps.com/plugin/?type=astro).

New to Hitsteps? [Create your Hitsteps account](https://www.hitsteps.com/register.php?utm_source=astro&utm_medium=plugin&utm_campaign=astro_integration)
and add your website in Setup. Choose a plan and confirm your card to start
a seven-day trial and unlock the dashboard. Billing starts after the trial unless you cancel before it ends.

## Install

Choose one installation method. Remove any existing manual Hitsteps loader
from your layouts so the tracker loads exactly once.

### Astro add

From your Astro project directory, run:

```sh
npx astro add astro-hitsteps
```

This installs the package and adds it to your Astro configuration. Configure
that existing integration entry with your site code as shown below.

### Manual installation

Alternatively, install the package yourself:

```sh
npm install astro-hitsteps
```

Add the import and integration entry to `astro.config.mjs` as shown below.

### Configure your site code

Copy the public site code (the value after `code=` in the tracking snippet)
from the tracking-code page in Setup, or from **Settings → Tracking code**
if you have dashboard access. Use the site code rather than your API key.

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

Keep your other integrations and include `hitsteps(...)` only once.

## Verify your first visit

1. Restart your development server after editing the config. Rebuild and deploy
   your site (`npm run build` if you use the standard Astro build script).
2. View the source of a published page and search for `hitsteps.dev/code`.
   You should see a single Hitsteps loader. This checks the build and loader
   presence. Loading the code alone does not confirm a visit.
3. Open a public page in a private browser window, respecting your site's
   consent settings for the test visit.
4. Check for the recorded visit in Hitsteps:

   - Signed up directly and still waiting to start your trial? Within seven days
     of signup, return to the tracking-code page in Setup, select Verify
     installation and look for **First visit recorded**.
   - If the seven days since signup have elapsed and your trial is still pending,
     choose a plan and confirm your card to start the trial. Then make a fresh
     test visit and check the live dashboard.
   - Already have dashboard access? Open the live dashboard and look for your
     visit. For a site using Astro's `<ClientRouter />`, open one page, follow an
     internal link to a second page, then press Back. Check that the first and
     second pages and the return to the first page are counted. The static build
     check alone cannot verify client-side navigation.

For more details, see the [Astro installation guide](https://www.hitsteps.com/plugin/?type=astro).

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

## Cloudflare Rocket Loader

If your site is behind Cloudflare with Rocket Loader enabled, the built pages
carry `data-cfasync="false"` on the injected loader script, so Rocket Loader
does not defer it and short visits are still counted. The attribute is added
to the built HTML of every generated page after the build; it has no effect
on sites without Rocket Loader.

For pure-SSR sites (an Astro adapter in server mode with no prerendered
pages) the injected tag cannot carry the attribute, because it is rendered
per request rather than written to disk. In that case, paste the official
snippet with `data-cfasync="false"` into your layout instead: Astro prints
inline scripts from `.astro` files as-is, so the attribute survives.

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