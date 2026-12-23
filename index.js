/**
 * astro-hitsteps — Hitsteps web analytics integration for Astro.
 *
 * Injects the Hitsteps tracking loader (the same loader as the snippet from
 * Settings -> Tracking code, with automatic SPA detection) into the
 * <head> of every page via Astro's `injectScript('head-inline', ...)` API.
 *
 * Design limits, on purpose:
 * - The only options are `siteCode` and `enabled`.
 * - No network calls at build time: the integration only builds a static
 *   string. The tracker itself loads in the visitor's browser, exactly like
 *   the manual install.
 * - No extra tracking, cookies or storage of its own.
 *
 * Cloudflare Rocket Loader: Astro renders `injectScript('head-inline', ...)`
 * output with hardcoded empty props, so the `data-cfasync="false"` opt-out
 * cannot ride along at injection time. An `astro:build:done` hook rewrites
 * the built HTML of every generated page instead, adding the attribute to
 * this integration's own loader script and to nothing else.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Canonical Hitsteps tracker loader origin (same host as the live snippet). */
const TRACKER_BASE = 'https://hitsteps.dev/code';

/**
 * Site codes are alphanumeric with dashes/underscores. The pattern also
 * guarantees the code can never break out of the injected script string
 * (no quotes, angle brackets, whitespace or HTML-sensitive characters).
 */
const SITE_CODE_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Validate and normalize integration options.
 *
 * @param {{ siteCode?: string, enabled?: boolean }} [options]
 * @returns {{ siteCode: string, enabled: boolean }} normalized options
 * @throws {TypeError} on missing/invalid options while enabled
 */
export function normalizeOptions(options = {}) {
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    throw new TypeError('astro-hitsteps: options must be an object');
  }

  const enabled = options.enabled === undefined ? true : options.enabled;
  if (typeof enabled !== 'boolean') {
    throw new TypeError('astro-hitsteps: "enabled" must be a boolean');
  }

  if (!enabled) {
    // Disabled: nothing is injected, so no site code is needed.
    return { siteCode: '', enabled: false };
  }

  const siteCode = typeof options.siteCode === 'string' ? options.siteCode.trim() : '';
  if (!SITE_CODE_PATTERN.test(siteCode)) {
    throw new TypeError(
      'astro-hitsteps: "siteCode" is required and must match ' +
        '/^[A-Za-z0-9_-]{1,128}$/ (the code from your Hitsteps ' +
        'Settings -> Tracking code)',
    );
  }

  return { siteCode, enabled: true };
}

/**
 * Build the async loader script injected into every page.
 *
 * Matches the current standard Hitsteps loader. Its default SPA mode detects
 * client-side navigation without counting query-only changes as page views.
 *
 * @param {string} siteCode validated site code
 * @returns {string} pure JavaScript, safe inside a <script> element
 */
export function buildLoaderScript(siteCode) {
  const { siteCode: code } = normalizeOptions({ siteCode });
  return (
    "(function(){var hstc=document.createElement('script'); hstc.src='" +
    TRACKER_BASE +
    '?code=' +
    code +
    '\';hstc.async=true;' +
    'var htssc = document.getElementsByTagName(\'script\')[0];' +
    'htssc.parentNode.insertBefore(hstc, htssc);})();'
  );
}

/**
 * Add the Cloudflare Rocket Loader opt-out to this integration's own loader
 * script in built HTML.
 *
 * Rewrites every `<script>` element whose body contains the loader marker
 * and whose open tag does not already carry `data-cfasync`. Scripts without
 * the marker (manual installs, other site codes) are never touched, and a
 * tag that already carries the attribute is left exactly as it is.
 *
 * @param {string} html built page HTML
 * @param {string} marker loader marker, e.g. hitsteps.dev/code?code=<siteCode>
 * @returns {string|null} rewritten HTML, or null when nothing changed
 */
export function addRocketLoaderOptOut(html, marker) {
  let changed = false;
  const out = String(html).replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (whole, attrs, body) => {
      if (!body.includes(marker)) return whole;
      if (/(^|\s)data-cfasync\s*=/i.test(attrs)) return whole;
      changed = true;
      return '<script data-cfasync="false"' + attrs + '>' + body + '</script>';
    },
  );
  return changed ? out : null;
}

/**
 * Astro integration factory.
 *
 * @param {{ siteCode?: string, enabled?: boolean }} [options]
 * @returns {import('astro').AstroIntegration}
 */
export default function hitstepsAstro(options = {}) {
  const normalized = normalizeOptions(options);

  return {
    name: 'astro-hitsteps',
    hooks: {
      'astro:config:setup': ({ injectScript, logger }) => {
        if (!normalized.enabled) {
          if (logger) logger.info('Hitsteps tracking is disabled; no snippet injected.');
          return;
        }
        injectScript('head-inline', buildLoaderScript(normalized.siteCode));
      },
      'astro:build:done': ({ pages, dir, logger }) => {
        if (!normalized.enabled) {
          return;
        }
        // Astro 7 renders head-inline scripts with hardcoded empty props,
        // so the opt-out attribute is added to the built HTML here instead.
        const marker = 'hitsteps.dev/code?code=' + normalized.siteCode;
        const dirPath = typeof dir === 'string' ? dir : fileURLToPath(dir);
        let rewritten = 0;
        for (const page of pages) {
          const pathname = typeof page.pathname === 'string' ? page.pathname : '/';
          // Both trailing-slash layouts: the page directory
          // (<pathname>/index.html) and the flattened file (<pathname>.html).
          const rel = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
          const candidates =
            rel === ''
              ? [join(dirPath, 'index.html')]
              : [join(dirPath, rel, 'index.html'), join(dirPath, rel + '.html')];
          for (const file of candidates) {
            if (!existsSync(file)) continue;
            let html;
            try {
              html = readFileSync(file, 'utf8');
            } catch {
              continue; // not a readable text page: leave it alone
            }
            const out = addRocketLoaderOptOut(html, marker);
            if (out !== null) {
              writeFileSync(file, out);
              rewritten += 1;
            }
            break; // first existing candidate is this page's built file
          }
        }
        if (logger && rewritten > 0) {
          logger.info(
            'Hitsteps: Cloudflare Rocket Loader opt-out added to ' + rewritten + ' built page(s).',
          );
        }
      },
    },
  };
}
