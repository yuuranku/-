import assert from 'node:assert/strict';
import test from 'node:test';
import puppeteer from 'puppeteer-core';

import { resolveBrowserExecutable } from '../scripts/palis-browser-runtime.mjs';
import { startPalisTestServer } from './helpers/palis-test-server.mjs';

test('the startup screen stays curved through the handoff and the visible progress bar fills', { timeout: 60_000 }, async (t) => {
  const server = await startPalisTestServer();
  t.after(() => server.close());
  const browser = await puppeteer.launch({ executablePath: resolveBrowserExecutable(), headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument(() => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) Audio.prototype.resume = () => new Promise(() => {});
  });

  const html = await (await fetch(server.url)).text();
  const bootHiddenBeforeStartup = /<section\b[^>]*id="access-boot"[^>]*\bhidden\b/.test(html);
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#access-boot:not([hidden]) .access-boot-terminal');
  await page.keyboard.press('Enter');
  const preview = await page.waitForSelector('#access-login:not([hidden]) #access-preview', { visible: true });
  await preview.click();
  await page.waitForSelector('#access-gate[data-phase="mark-transition"] .access-boot-mark__canvas.is-access-handoff');

  const handoff = await page.evaluate(() => {
    const boot = document.querySelector('#access-boot');
    const mark = document.querySelector('#access-boot-mark');
    return { filter: getComputedStyle(boot).filter, markInBoot: boot.contains(mark) };
  });
  await page.waitForSelector('#access-gate[hidden]');
  const progressScale = () => new DOMMatrixReadOnly(
    getComputedStyle(document.querySelector('.boot-line i span')).transform,
  ).a;
  const first = await page.evaluate(progressScale);
  await page.waitForFunction(
    () => document.querySelector('.capsule-copy').matches('.is-booting, .is-complete'),
    { timeout: 3000 },
  ).catch(() => null);
  const started = await page.evaluate(() => document.querySelector('.capsule-copy').classList.contains('is-booting'));
  const intermediate = await page.waitForFunction(() => {
    const fill = document.querySelector('.boot-line i span');
    const value = new DOMMatrixReadOnly(getComputedStyle(fill).transform).a;
    return value > 0 && value < 1;
  }, { timeout: 1200 }).then(() => true, () => false);
  const complete = Boolean(await page.waitForSelector('.capsule-copy.is-complete', { timeout: 3000 }).catch(() => null));
  const final = await page.evaluate(progressScale);

  assert.deepEqual({
    bootHiddenBeforeStartup,
    curvedDuringHandoff: handoff.filter.includes('#palis-crt-access'),
    markInBoot: handoff.markInBoot,
    startsUnfilled: first < 0.5,
    started,
    intermediate,
    complete,
    final,
  }, {
    bootHiddenBeforeStartup: true,
    curvedDuringHandoff: true,
    markInBoot: false,
    startsUnfilled: true,
    started: true,
    intermediate: true,
    complete: true,
    final: 1,
  });
});
