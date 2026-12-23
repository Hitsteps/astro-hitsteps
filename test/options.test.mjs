import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import hitstepsAstro, {
  normalizeOptions,
  buildLoaderScript,
  addRocketLoaderOptOut,
} from '../index.js';

const CODE = 'hitsteps-astro-fixture-22747';

// Byte-parity gate: the live Hitsteps loader from Settings -> Tracking code
// (stats/setting.php trackingcode_snippet, mirrored in the /plugin/ guides),
// with the fixture site code and standard automatic SPA mode.
const LIVE_LOADER_GOLDEN =
  "(function(){var hstc=document.createElement('script'); hstc.src='https://hitsteps.dev/code?code=" +
  CODE +
  "';hstc.async=true;var htssc = document.getElementsByTagName('script')[0];" +
  "htssc.parentNode.insertBefore(hstc, htssc);})();";

test('normalizeOptions: defaults and trimming', () => {
  assert.deepEqual(normalizeOptions({ siteCode: CODE }), { siteCode: CODE, enabled: true });
  assert.equal(normalizeOptions({ siteCode: `  ${CODE} ` }).siteCode, CODE);
  assert.equal(normalizeOptions({ siteCode: CODE, enabled: true }).enabled, true);
});

test('normalizeOptions: enabled=false needs no site code and injects nothing later', () => {
  assert.deepEqual(normalizeOptions({ enabled: false }), { siteCode: '', enabled: false });
  // When disabled, a provided siteCode is ignored (nothing is injected).
  assert.deepEqual(normalizeOptions({ siteCode: CODE, enabled: false }).siteCode, '');
});

test('normalizeOptions: missing or invalid siteCode throws while enabled', () => {
  for (const bad of [undefined, '', '   ', 42, {}, 'a b', "a'b", 'a"b', 'a<b', 'a>b', 'a&b', 'a/b', 'a\\b', 'a\nb', 'a;alert(1)', 'x'.repeat(129)]) {
    assert.throws(() => normalizeOptions({ siteCode: bad }), TypeError, `expected throw for ${String(bad)}`);
  }
  assert.throws(() => normalizeOptions(), TypeError);
});

test('normalizeOptions: invalid enabled throws', () => {
  for (const bad of ['yes', 'no', 1, 0, null]) {
    assert.throws(() => normalizeOptions({ siteCode: CODE, enabled: bad }), TypeError);
  }
  assert.throws(() => normalizeOptions([]), TypeError);
  assert.throws(() => normalizeOptions(null), TypeError);
});

test('normalizeOptions: valid code shapes pass', () => {
  for (const good of ['0123456789abcdef0123456789abcdef', CODE, 'ABC-123_x', 'a']) {
    assert.equal(normalizeOptions({ siteCode: good }).siteCode, good);
  }
});

test('buildLoaderScript: byte-identical to the live standard loader shape', () => {
  assert.equal(buildLoaderScript(CODE), LIVE_LOADER_GOLDEN);
});

test('buildLoaderScript: output is pure JS and cannot break out of a script tag', () => {
  const script = buildLoaderScript(CODE);
  assert.ok(!/[<>]/.test(script), 'injected script must not contain < or >');
  assert.ok(script.startsWith("(function(){var hstc=document.createElement('script');"));
  assert.ok(script.includes("?code=" + CODE + "'"));
  assert.equal((script.match(/https?:\/\//g) || []).length, 1, 'exactly one URL, the tracker loader');
});

test('buildLoaderScript: rejects invalid codes', () => {
  assert.throws(() => buildLoaderScript('a"b'), TypeError);
  assert.throws(() => buildLoaderScript(''), TypeError);
});

test('integration: name and enabled injection via injectScript', () => {
  const integration = hitstepsAstro({ siteCode: CODE });
  assert.equal(integration.name, 'astro-hitsteps');
  assert.equal(typeof integration.hooks['astro:config:setup'], 'function');

  const calls = [];
  const infos = [];
  integration.hooks['astro:config:setup']({
    injectScript: (stage, content) => calls.push([stage, content]),
    logger: { info: (m) => infos.push(m) },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'head-inline');
  assert.equal(calls[0][1], LIVE_LOADER_GOLDEN);
  assert.equal(infos.length, 0);
});

test('integration: disabled injects nothing but stays a valid integration', () => {
  const integration = hitstepsAstro({ enabled: false });
  assert.equal(integration.name, 'astro-hitsteps');

  const calls = [];
  const infos = [];
  assert.doesNotThrow(() =>
    integration.hooks['astro:config:setup']({
      injectScript: (stage, content) => calls.push([stage, content]),
      logger: { info: (m) => infos.push(m) },
    }),
  );
  assert.equal(calls.length, 0);
  assert.equal(infos.length, 1);
});

test('integration: invalid options fail fast at config load', () => {
  assert.throws(() => hitstepsAstro(), TypeError);
  assert.throws(() => hitstepsAstro({ siteCode: 'bad"code' }), TypeError);
});

test('no build-time network: module source carries no fetch/http surface', () => {
  const src = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  // Scan real code only: strip block and line comments (JSDoc type references
  // such as {import('astro').AstroIntegration} are not executable imports).
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/fetch\s*\(/.test(code), 'no fetch() call');
  assert.ok(!/node:(https?|fetch)/.test(code), 'no http(s)/fetch import');
  assert.ok(!/XMLHttpRequest|import\s*\(/.test(code), 'no XHR or dynamic import');
  const urls = src.match(/https?:\/\/[^\s'"]+/g) || [];
  assert.deepEqual(urls, ['https://hitsteps.dev/code'], 'only the tracker loader URL constant');
});

// --- Cloudflare Rocket Loader opt-out ---------------------------------------

const MARKER = 'hitsteps.dev/code?code=' + CODE;
const LOADER_HTML =
  '<!doctype html><html><head><script>' + LIVE_LOADER_GOLDEN + '</script></head><body></body></html>';

function fixtureDir() {
  return mkdtempSync(join(tmpdir(), 'astro-hitsteps-'));
}

function runBuildDone(integration, dir, pages) {
  integration.hooks['astro:build:done']({
    pages,
    dir: pathToFileURL(join(dir, '') + '/'),
    logger: { info: () => {} },
  });
}

test('addRocketLoaderOptOut opts out the marker script and nothing else', () => {
  const out = addRocketLoaderOptOut(LOADER_HTML, MARKER);
  assert.ok(
    out.startsWith('<!doctype html><html><head><script data-cfasync="false">(function(){var hstc='),
    'the loader tag must carry the opt-out attribute',
  );
  // A script without this integration's marker is never touched.
  const other =
    "<script>(function(){var hstc=document.createElement('script'); hstc.src='https://hitsteps.dev/code?code=manualonly';})();</script>";
  assert.equal(addRocketLoaderOptOut('<head>' + other + '</head>', MARKER), null);
  // A tag that already carries the attribute is left exactly as it is.
  const done = '<script data-cfasync="false">' + LIVE_LOADER_GOLDEN + '</script>';
  assert.equal(addRocketLoaderOptOut(done, MARKER), null);
});

test('astro:build:done rewrites built pages in both trailing-slash layouts', () => {
  const dir = fixtureDir();
  mkdirSync(join(dir, 'about'));
  const manual = LOADER_HTML.replace(
    LIVE_LOADER_GOLDEN,
    "(function(){var hstc=document.createElement('script'); hstc.src='https://hitsteps.dev/code?code=manualonly';})();",
  );
  const files = {
    'index.html': LOADER_HTML,
    'about/index.html': LOADER_HTML,
    'contact.html': LOADER_HTML,
    'manual.html': manual,
  };
  for (const [rel, html] of Object.entries(files)) writeFileSync(join(dir, rel), html);

  const integration = hitstepsAstro({ siteCode: CODE });
  runBuildDone(integration, dir, [
    { pathname: '/' },
    { pathname: '/about/' },
    { pathname: '/contact' },
    { pathname: '/manual' },
  ]);

  const optedOut = '<script data-cfasync="false">' + LIVE_LOADER_GOLDEN + '</script>';
  assert.ok(readFileSync(join(dir, 'index.html'), 'utf8').includes(optedOut));
  assert.ok(readFileSync(join(dir, 'about/index.html'), 'utf8').includes(optedOut));
  assert.ok(readFileSync(join(dir, 'contact.html'), 'utf8').includes(optedOut));
  // Manual installs stay alone.
  assert.ok(!readFileSync(join(dir, 'manual.html'), 'utf8').includes('data-cfasync'));

  // Idempotent: a second pass adds no second attribute.
  runBuildDone(integration, dir, [{ pathname: '/' }]);
  assert.equal(
    readFileSync(join(dir, 'index.html'), 'utf8').split('data-cfasync').length - 1,
    1,
  );
});

test('astro:build:done is a no-op when disabled', () => {
  const dir = fixtureDir();
  writeFileSync(join(dir, 'index.html'), LOADER_HTML);
  const integration = hitstepsAstro({ enabled: false });
  assert.doesNotThrow(() => runBuildDone(integration, dir, [{ pathname: '/' }]));
  assert.ok(!readFileSync(join(dir, 'index.html'), 'utf8').includes('data-cfasync'));
});
