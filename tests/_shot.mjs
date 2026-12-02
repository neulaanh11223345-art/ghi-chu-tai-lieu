import { chromium } from 'playwright';
const [,, url, out] = process.argv;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto(url); await p.waitForSelector('.login, #main', {timeout: 15000});
for (const k of '111111') { await p.click(`#pinPad button[data-k="${k}"]`); }
await p.waitForSelector('#main .lnc', {timeout: 15000}); await p.waitForTimeout(800);
await p.evaluate(() => document.querySelectorAll('.toast').forEach(x=>x.remove()));
await p.screenshot({ path: out + '-home.png' });
await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(300);
await p.screenshot({ path: out + '-home2.png' });
await b.close();
