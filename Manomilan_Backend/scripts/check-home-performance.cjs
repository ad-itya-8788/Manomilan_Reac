// Run with PLAYWRIGHT_MODULE pointing to an installed Playwright package.
// Uses the local Chrome installation; no browser or package downloads.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:8000';
  const output = path.resolve('storage/app/performance');
  fs.mkdirSync(output, { recursive: true });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      const failures = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400) failures.push({ url: response.url(), status: response.status() });
      });
      await page.addInitScript(() => {
        window.__lastLcp = 0;
        new PerformanceObserver(list => {
          window.__lastLcp = list.getEntries().at(-1).startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      const start = Date.now();
      await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.locator('.mmh-hero-title').waitFor({ timeout: 20000 });
      const heroVisibleMs = Date.now() - start;
      await page.waitForFunction(() => {
        const logo = document.querySelector('.mmh-hero-logo');
        return logo?.complete && logo.naturalWidth > 0;
      });
      await page.screenshot({ path: path.join(output, `home-${width}.png`), fullPage: false });
      const timing = await page.evaluate(() => ({
        firstByteMs: Math.round(performance.getEntriesByType('navigation')[0].responseStart),
        fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
        lcpMs: Math.round(window.__lastLcp),
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        downloadedBytes: performance.getEntriesByType('resource').reduce((sum, r) => sum + r.transferSize, 0),
        missingImages: [...document.querySelectorAll('img')].filter(img => img.complete && !img.naturalWidth).map(img => img.getAttribute('src')),
      }));
      await page.getByRole('button', { name: 'Next Event Highlights reel', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.mmh-reel-controls span')?.textContent === '2 / 7');
      console.log(JSON.stringify({ width, heroVisibleMs, ...timing, reelNavigation: 'passed', errors, failures }));
      if (errors.length || timing.horizontalOverflow || timing.missingImages.length) process.exitCode = 1;
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
