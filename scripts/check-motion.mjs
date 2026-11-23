import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = path.resolve(process.env.CSV_SQL_EVIDENCE_DIR || path.join(root, 'docs/design/editor'));
const baseline = process.argv.includes('--baseline');
const dist = path.join(root, 'dist');
const output = path.join(evidence, 'motion', baseline ? 'before' : 'after');
await fs.mkdir(output, { recursive: true });
const index = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
const assets = [...new Set([...index.matchAll(/(?:src|href)="([^"<>]+\.(?:js|css))"/g)].map(m => m[1]))];
const initialBytes = (await Promise.all(assets.map(file => fs.stat(path.join(dist, file))))).reduce((sum, stat) => sum + stat.size, 0);
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403).end(); return; }
  try { res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(await fs.readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const systemChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath = process.env.CSV_SQL_CHROME || (existsSync(systemChrome) ? systemChrome : undefined);
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
const report = { date: new Date().toISOString(), passed: false, baseline, initialBytes, browser: browser.version(), samples: [], cases: [], errors: [] };
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
async function pageFor(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light', locale: 'pt-BR', ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => report.errors.push(error.message));
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function upload(page) {
  await page.locator('input[type=file]').setInputFiles(path.join(root, 'examples/departamentos.csv'));
  await page.locator('app-table-config').waitFor();
}
async function go(page, step) {
  await page.locator('.pipeline-step-item').nth(step - 1).click();
  await page.locator(`#step-${step}-heading`).waitFor();
}
async function settle(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
}
async function check(name, task) { await task(); report.cases.push(name); console.log(`OK: ${name}`); }
try {
  await check('Três etapas, dois temas, movimento normal e reduzido', async () => {
    const page = await pageFor();
    await upload(page);
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.locator('.theme-toggle-btn').click();
      for (const reducedMotion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion });
        for (const step of [1, 2, 3]) {
          await go(page, step);
          await settle(page);
          await page.screenshot({ path: path.join(output, `${theme}-${reducedMotion}-${step}.png`), fullPage: true });
        }
      }
    }
    await page.close();
  });
  await check('Cinco medições com 100 mil linhas e SQL integral', async () => {
    const buffer = Buffer.from('id,name\n' + Array.from({ length: 100000 }, (_, i) => `${i},name_${i}`).join('\n'));
    for (let run = 0; run < 5; run++) {
      const page = await pageFor();
      const start = performance.now();
      await page.locator('input[type=file]').setInputFiles({ name: 'benchmark.csv', mimeType: 'text/csv', buffer });
      await page.locator('app-table-config').waitFor();
      const importMs = performance.now() - start;
      const generating = performance.now();
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      const generationMs = performance.now() - generating;
      assert.equal(await page.locator('pre').evaluate(e => (e.textContent.match(/INSERT INTO/g) || []).length), 100000);
      report.samples.push({ importMs: Math.round(importMs), generationMs: Math.round(generationMs) });
      await page.close();
    }
    report.medians = { importMs: median(report.samples.map(s => s.importMs)), generationMs: median(report.samples.map(s => s.generationMs)) };
  });
  if (!baseline) {
    const previous = JSON.parse(await fs.readFile(path.join(root, 'docs/design/editor/baseline.json'), 'utf8'));
    report.comparison = { addedBytes: initialBytes - previous.initialBytes, importRatio: report.medians.importMs / previous.medians.importMs, generationRatio: report.medians.generationMs / previous.medians.generationMs };
    assert.ok(report.comparison.addedBytes <= 10000, 'Motion exceeded 10 kB');
    report.comparison.needsPerformanceInvestigation = report.comparison.importRatio > 1.1 || report.comparison.generationRatio > 1.1;
    await check('Motivo persistente, poses e confirmação por tentativa; 20 ciclos sem acúmulo', async () => {
      const page = await pageFor();
      await settle(page);
      await page.evaluate(() => {
        window.motif = document.querySelector('.data-transform');
        window.signatures = [];
        document.addEventListener('animationstart', e => {
          if (['fragment-align', 'fragment-lock'].includes(e.animationName)) window.signatures.push(e.animationName);
        });
      });
      await upload(page);
      await page.waitForFunction(() => window.signatures.length >= 6);
      await settle(page);
      assert.equal(await page.locator('.data-transform').getAttribute('data-pose'), 'structure');
      assert.equal(await page.evaluate(() => window.motif === document.querySelector('.data-transform')), true);
      assert.equal(await page.evaluate(() => window.signatures.filter(n => n === 'fragment-align').length), 6);
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      await settle(page);
      assert.equal(await page.locator('.data-transform').getAttribute('data-pose'), 'result');
      assert.equal(await page.evaluate(() => window.signatures.filter(n => n === 'fragment-lock').length), 6);
      await page.evaluate(() => { window.lastParts = document.querySelector('.transform-parts'); });
      await page.locator('.result-tools .ui-primary-button').click();
      await page.waitForFunction(() => window.lastParts !== document.querySelector('.transform-parts'));
      await settle(page);
      assert.equal(await page.evaluate(() => window.signatures.filter(n => n === 'fragment-lock').length), 12);
      await page.locator('.theme-toggle-btn').click();
      await page.locator('.language-select').selectOption('en');
      for (let i = 0; i < 20; i++) {
        await go(page, 1);
        await go(page, 2);
        await go(page, 3);
      }
      await settle(page);
      assert.equal(await page.evaluate(() => window.signatures.length), 18);
      assert.equal(await page.evaluate(() => window.motif === document.querySelector('.data-transform')), true);
      assert.equal(await page.locator('.completion-status').count(), 0);
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      assert.equal(await page.locator('.data-cell').count(), 6);
      report.retainedAnimationsAfter20Cycles = 0;
      await page.close();
    });
    await check('Importação parcial sem assinatura de sucesso integral', async () => {
      const page = await pageFor();
      await settle(page);
      await page.evaluate(() => {
        const original = FileReader.prototype.readAsArrayBuffer;
        FileReader.prototype.readAsArrayBuffer = function(file) {
          if (file.name === 'failed.csv') { queueMicrotask(() => this.dispatchEvent(new ProgressEvent('error'))); return; }
          original.call(this, file);
        };
      });
      await page.locator('input[type=file]').setInputFiles([
        { name: 'valid.csv', mimeType: 'text/csv', buffer: Buffer.from('id,name\n1,A') },
        { name: 'failed.csv', mimeType: 'text/csv', buffer: Buffer.from('id\n1') }
      ]);
      await page.locator('#step-2-issues .ui-alert-error').waitFor();
      assert.equal(await page.locator('app-table-config').count(), 1);
      assert.equal(await page.locator('.completion-status').count(), 0);
      assert.equal(await page.locator('[data-cue=import]').count(), 0);
      await page.waitForFunction(() => document.activeElement.id === 'step-2-issues');
      await page.screenshot({ path: path.join(output, 'partial-import.png'), fullPage: true });
      await page.close();
    });
    await check('Falha de regeneração mantém SQL anterior e foca o resumo no resultado', async () => {
      const page = await pageFor();
      await upload(page);
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      const sql = await page.locator('pre').textContent();
      await page.evaluate(() => {
        window.Worker = class {
          terminate() {}
          postMessage() { queueMicrotask(() => this.onerror({ message: 'Expected motion test failure' })); }
        };
      });
      await page.locator('.result-tools .ui-primary-button').click();
      await page.locator('#step-3-issues .previous-sql').waitFor();
      await page.waitForFunction(() => document.activeElement.id === 'step-3-issues');
      assert.equal(await page.locator('pre').textContent(), sql);
      assert.ok(await page.locator('.ui-code-download').isEnabled());
      assert.equal(await page.locator('.completion-status').count(), 0);
      assert.equal(await page.locator('[data-cue=generation]').count(), 0);
      await page.close();
    });
    await check('Redução de movimento durante confirmação; reativação sem repetição', async () => {
      const page = await pageFor();
      await upload(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await settle(page);
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      await settle(page);
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.close();
    });
    await check('Avisos preservam conclusão válida; teclado e interrupção imediata', async () => {
      const page = await pageFor();
      await page.locator('input[type=file]').setInputFiles({ name: 'zeros.csv', mimeType: 'text/csv', buffer: Buffer.from('id,name\n001,A') });
      await page.locator('app-table-config').waitFor();
      await page.locator('.ui-accordion-header').first().focus();
      await page.keyboard.press('Enter');
      const valueType = page.getByLabel('Tipo de dados da coluna id', { exact: true });
      await valueType.selectOption('int');
      await page.locator('.action-row .ui-primary-button').focus();
      await page.keyboard.press('Enter');
      await page.locator('pre').waitFor();
      await page.locator('#step-3-issues .ui-alert-warning').waitFor();
      assert.equal(await page.locator('.completion-status').count(), 1);
      assert.equal(await page.locator('[data-cue=generation]').count(), 1);
      await page.locator('.pipeline-step-item').first().focus();
      await page.keyboard.press('Enter');
      await page.locator('#step-1-heading').waitFor();
      await page.waitForFunction(() => document.activeElement.id === 'step-1-heading');
      assert.equal(await page.locator('[data-cue=generation]').count(), 0);
      await settle(page);
      await go(page, 3);
      await settle(page);
      assert.equal(await page.locator('.completion-status').count(), 0);
      assert.equal(await page.locator('#step-3-issues .ui-alert-warning').count(), 1);
      await page.close();
    });
    await check('Texto estável e tarefas longas durante coreografia isolada', async () => {
      const page = await pageFor();
      await upload(page);
      await settle(page);
      await page.evaluate(() => {
        window.Worker = class {
          terminate() {}
          postMessage() { queueMicrotask(() => this.onmessage({ data: { ok: true, sql: 'SELECT 1;', issues: [] } })); }
        };
      });
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      await settle(page);
      report.motionTrace = await page.evaluate(async () => {
        const tasks = [];
        const observer = new PerformanceObserver(list => tasks.push(...list.getEntries().map(e => ({ start: e.startTime, duration: e.duration }))));
        observer.observe({ type: 'longtask' });
        const positions = [];
        const started = performance.now();
        document.querySelector('.result-tools .ui-primary-button').click();
        await new Promise(resolve => {
          function sample() {
            const rect = document.querySelector('#step-3-heading').getBoundingClientRect();
            positions.push([rect.x, rect.y]);
            if (performance.now() - started < 650) requestAnimationFrame(sample); else resolve();
          }
          requestAnimationFrame(sample);
        });
        observer.disconnect();
        return { tasks, samples: positions.length, uniquePositions: [...new Set(positions.map(p => p.join(',')))] };
      });
      assert.equal(report.motionTrace.uniquePositions.length, 1);
      assert.deepEqual(report.motionTrace.tasks, []);
      await page.close();
    });
    await check('Storyboard em três tempos e vídeo em velocidade normal', async () => {
      const page = await pageFor({ recordVideo: { dir: path.join(output, 'video'), size: { width: 1440, height: 1000 } } });
      await settle(page);
      await upload(page);
      await settle(page);
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('pre').waitFor();
      await settle(page);
      await go(page, 2);
      await go(page, 3);
      await settle(page);
      const video = page.video();
      await page.close();
      await video.saveAs(path.join(output, 'motion-flow.webm'));
      await video.delete();
      const frames = await pageFor();
      await settle(frames);
      await frames.evaluate(() => {
        document.addEventListener('animationstart', e => {
          if (e.animationName === 'motion-lifetime' && e.target.classList.contains('transform-confirm')) {
            window.signatureAnimations = e.target.getAnimations({ subtree: true });
            for (const animation of window.signatureAnimations) { animation.pause(); animation.currentTime = 0; }
          }
        });
      });
      await upload(frames);
      await frames.waitForFunction(() => window.signatureAnimations?.length > 0);
      for (const time of [0, 160, 480]) {
        await frames.evaluate(time => { for (const animation of window.signatureAnimations) animation.currentTime = time; }, time);
        await frames.locator('.pipeline-workbench').screenshot({ path: path.join(output, `import-${time}ms.png`), animations: 'allow' });
      }
      await frames.evaluate(() => { for (const animation of window.signatureAnimations) animation.finish(); window.signatureAnimations = null; });
      await frames.locator('.action-row .ui-primary-button').click();
      await frames.locator('pre').waitFor();
      await frames.waitForFunction(() => window.signatureAnimations?.length > 0);
      for (const time of [0, 160, 480]) {
        await frames.evaluate(time => { for (const animation of window.signatureAnimations) animation.currentTime = time; }, time);
        await frames.locator('.pipeline-workbench').screenshot({ path: path.join(output, `generation-${time}ms.png`), animations: 'allow' });
      }
      await frames.close();
    });
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
console.log(JSON.stringify(report));
