// Responsive smoke test (UI-16). Run with the app on PORT (default 3001).
// Checks: no horizontal page overflow, mobile nav reachable, primary content visible.
// Usage: node tests/ui/responsive-smoke.mjs [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = `http://localhost:${process.env.PORT ?? 3001}`;
const OUT = process.argv[2] ?? 'tests/ui/screenshots';
const WIDTHS = [360, 390, 768, 1024, 1440];
const ROUTES = ['/admin/login', '/dashboard', '/events', '/roster', '/finance', '/secretariat/papers'];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];

const SCHEMES = ['light', 'dark'];
for (const [width, scheme] of WIDTHS.flatMap((w) => SCHEMES.map((sc) => [w, sc]))) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    deviceScaleFactor: 1,
    isMobile: width < 768,
    hasTouch: width < 768,
    colorScheme: scheme,
  });
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    const resp = await page.goto(BASE + route, { waitUntil: 'networkidle' });
    const status = resp?.status() ?? 0;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    // Some pages show one of several forms at a time, so accept any visible main, form or input.
    const hasMain = (await page.locator('main:visible, form:visible, input:visible').count()) > 0;
    const navVisible = width >= 1024
      ? await page.locator('#app-sidebar').isVisible().catch(() => false)
      : await page.getByRole('button', { name: /open navigation|navigation/i }).first().isVisible().catch(() => false);
    const name = `${route.replace(/\//g, '_') || 'root'}_${width}_${scheme}.png`;
    await page.screenshot({ path: path.join(OUT, name), fullPage: false });

    if (status >= 500) failures.push(`${route}@${width}: HTTP ${status}`);
    if (overflow > 0) failures.push(`${route}@${width}: horizontal overflow ${overflow}px`);
    if (!hasMain) failures.push(`${route}@${width}: no main content visible`);
    if (route !== '/admin/login' && !navVisible) failures.push(`${route}@${width}: navigation not reachable`);
  }
  await ctx.close();
}

await browser.close();
console.log(failures.length ? failures.join('\n') : `PASS: ${ROUTES.length} routes x ${WIDTHS.length} widths x ${SCHEMES.length} schemes`);
process.exitCode = failures.length ? 1 : 0;
