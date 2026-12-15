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
 */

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
    },
  };
}
