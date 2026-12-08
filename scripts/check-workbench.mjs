import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = path.resolve(process.env.CSV_SQL_EVIDENCE_DIR || path.join(root, 'docs/design/editor'));
const dist = path.join(root, 'dist');
const output = path.join(evidence, 'screenshots');
const builtIndex = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
const initialFiles = [...new Set([...builtIndex.matchAll(/(?:src|href)="([^"<>]+\.(?:js|css))"/g)].map(match => match[1]))];
const initialBytes = (await Promise.all(initialFiles.map(file => fs.stat(path.join(dist, file))))).reduce((total, file) => total + file.size, 0);
await fs.mkdir(output, { recursive: true });
const mime = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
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
const fontNames = (await fs.readdir(path.join(dist, 'assets/fonts'))).filter(file => file.endsWith('.woff2'));
const fontBytes = (await Promise.all(fontNames.map(file => fs.stat(path.join(dist, 'assets/fonts', file))))).reduce((total, file) => total + file.size, 0);
const report = { date: new Date().toISOString(), cases: [], layouts: [], benchmark: null, errors: [], consoleErrors: [], externalRequests: [],
  assets: { fontBytes },
  bundle: { baselineInitialKB: 277.57, initialKB: +(initialBytes / 1000).toFixed(2), growthPercent: +((initialBytes / 277570 - 1) * 100).toFixed(2) },
  baselineBenchmark: { rows: 100000, inputBytes: 1677787, importMs: 1216, generationAndDisplayMs: 1263, sqlChars: 6477889 }
};

async function pageFor() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'pt-BR' });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push({ text: message.text(), expected: Boolean(page.expectedReadError || page.expectedWorkerError) }); });
  page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(url)) report.externalRequests.push(request.url()); });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function test(name, task) { await task(); report.cases.push(name); console.log(`OK: ${name}`); }
async function upload(page, files) {
  await page.locator('input[type=file]').setInputFiles(files.map(file => path.join(root, 'examples', file)));
  await page.locator('app-table-config:visible').waitFor();
}
async function go(page, step) {
  await page.locator('.pipeline-step-item').nth(step - 1).click();
  await page.locator(`#step-${step}-heading`).waitFor();
}
async function openFile(page, name) {
  const button = page.locator('.file-item').filter({ has: page.getByText(name, { exact: true }) });
  await button.click();
  const table = page.locator('#' + await button.getAttribute('aria-controls'));
  await table.waitFor();
  return table;
}
async function reveal(table, section) {
  const details = table.locator(`details[data-section="${section}"]`);
  if (await details.getAttribute('open') === null) await details.locator('summary').click();
}
async function generate(page) {
  const before = await page.locator('pre').count() ? await page.locator('pre').textContent() : null;
  await page.locator('button.ui-primary-button').click();
  await page.waitForFunction(previous => {
    const pre = document.querySelector('pre');
    return (pre && pre.textContent !== previous) || Boolean(document.querySelector('.ui-alert-error'));
  }, before);
}
async function screenshot(page, name) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.screenshot({ path: path.join(output, name), fullPage: true });
}

try {
  await test('Upload por teclado, foco após navegação e acordeões recolhidos inertes', async () => {
    const page = await pageFor();
    await page.locator('input[type=file]').focus();
    const picker = page.waitForEvent('filechooser');
    await page.keyboard.press('Space');
    await (await picker).setFiles(path.join(root, 'examples/departamentos.csv'));
    await page.locator('app-table-config').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'step-2-heading');
    assert.equal(await page.locator('#step-2-heading').evaluate(element => getComputedStyle(element).outlineStyle), 'solid');
    const accordion = page.locator('.ui-accordion-header').first();
    assert.equal(await accordion.getAttribute('aria-expanded'), 'false');
    const region = page.locator('.ui-accordion-grid').first();
    assert.equal(await region.getAttribute('inert'), '');
    assert.equal(await region.evaluate(e => e.getBoundingClientRect().height), 0);
    await region.locator('input[type=text]').first().focus();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'step-2-heading');
    await accordion.click();
    await page.locator('.ui-accordion-header[aria-expanded=true]').waitFor();
    assert.equal(await accordion.getAttribute('aria-expanded'), 'true');
    assert.equal(await region.getAttribute('inert'), null);
    await page.close();
  });

  await test('CSV simples, INSERT/UPDATE/DELETE, falha de preflight e SQL anterior', async () => {
    const page = await pageFor();
    await upload(page, ['departamentos.csv']);
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    assert.match(await page.locator('pre').textContent(), /INSERT INTO departamentos/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'step-3-heading');
    assert.equal(await page.locator('.completion-status').count(), 1);
    for (const operation of ['UPDATE', 'DELETE']) {
      await page.getByRole('button', { name: operation, exact: true }).click();
      await generate(page);
      assert.match(await page.locator('pre').textContent(), new RegExp(operation + '(?: FROM)? departamentos'));
    }
    const previous = await page.locator('pre').textContent();
    await page.getByRole('button', { name: '← Configuração', exact: true }).click();
    await reveal(page.locator('app-table-config'), 'keys');
    await page.locator('app-table-config').getByLabel('codigo', { exact: true }).uncheck();
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('#step-2-issues .previous-sql').waitFor();
    assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').innerText(), '02');
    assert.equal(await page.locator('app-sql-output').count(), 0);
    await page.waitForFunction(() => document.activeElement.id === 'step-2-issues');
    assert.equal(await page.locator('app-table-config').getByLabel('codigo', { exact: true }).isChecked(), false);
    await go(page, 3);
    assert.equal(await page.locator('pre').textContent(), previous);
    assert.equal(await page.locator('.completion-status').count(), 0);
    await page.close();
  });

  await test('Delimitador ;, tipos, renomeação e exclusão de coluna', async () => {
    const page = await pageFor();
    await upload(page, ['produtos.csv']);
    const table = page.locator('app-table-config');
    assert.equal(await table.locator('select[id^=delimiter]').inputValue(), ';');
    await table.locator('input[id^=sql-table-name]').fill('tb_produtos');
    await reveal(table, 'booleans');
    await table.locator('select[id^=boolean-mode]').selectOption('TRUE_FALSE');
    await table.locator('.ui-accordion-header').click();
    for (const [column, type] of [['preco_unitario', 'decimal'], ['estoque_qtd', 'int'], ['em_promocao', 'bool']]) {
      await table.getByLabel(`Tipo de dados da coluna ${column}`, { exact: true }).selectOption(type);
    }
    await table.getByLabel('Nome SQL da coluna em_promocao', { exact: true }).fill('promocao_ativa');
    await table.getByLabel('Incluir coluna notas_auditoria', { exact: true }).uncheck();
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    const sql = await page.locator('pre').textContent();
    assert.match(sql, /INSERT INTO tb_produtos/);
    assert.match(sql, /promocao_ativa/);
    assert.match(sql, /249\.9/);
    assert.doesNotMatch(sql, /notas_auditoria/);
    await page.close();
  });

  await test('PK composta, ID automático, pai/filha e FK entre arquivos com validação bloqueante', async () => {
    const page = await pageFor();
    await upload(page, ['assinaturas.csv']);
    const parent = page.locator('app-table-config');
    await parent.locator('input[id^=sql-table-name]').fill('assinaturas');
    await reveal(parent, 'keys');
    for (const key of ['conta_codigo', 'plano_codigo']) await parent.getByLabel(key, { exact: true }).check();
    await parent.getByLabel('Habilitar ID automático', { exact: true }).check();
    await reveal(parent, 'relationships');
    await parent.getByLabel('Gerar tabela filha a partir deste mesmo CSV', { exact: true }).check();
    await parent.locator('input[id^=child-table-name]').fill('assinatura_cobrancas');
    await parent.locator('input[id^=same-file-fk]').fill('assinatura_id');
    await parent.locator('.ui-accordion-header').nth(1).click();
    const childRegion = parent.locator('[id^=child-mapping]');
    for (const key of ['item_codigo', 'valor_cobranca', 'recorrente']) await childRegion.getByLabel(`Incluir coluna ${key}`, { exact: true }).check();
    await childRegion.getByLabel('Tipo de dados da coluna valor_cobranca', { exact: true }).selectOption('decimal');
    await childRegion.getByLabel('Tipo de dados da coluna recorrente', { exact: true }).selectOption('bool');
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    assert.match(await page.locator('pre').textContent(), /INSERT INTO assinatura_cobrancas/);
    assert.match(await page.locator('pre').textContent(), /assinatura_id/);
    await go(page, 1);
    await upload(page, ['descontos-assinatura.csv']);
    const child = await openFile(page, 'descontos-assinatura');
    await reveal(child, 'relationships');
    await child.locator('select[id^=external-parent]').selectOption({ label: 'assinaturas' });
    const mappings = child.locator('select[id^=external-source]');
    for (const [index, key] of ['competencia', 'conta_codigo', 'plano_codigo'].entries()) await mappings.nth(index).selectOption({ label: key });
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    const validSql = await page.locator('pre').textContent();
    assert.match(validSql, /INSERT INTO descontos_assinatura/);
    await go(page, 1);
    await upload(page, ['descontos-assinatura-invalido.csv']);
    const invalid = await openFile(page, 'descontos-assinatura-invalido');
    await reveal(invalid, 'relationships');
    await invalid.locator('select[id^=external-parent]').selectOption({ label: 'assinaturas' });
    for (const [index, key] of ['competencia', 'conta_codigo', 'plano_codigo'].entries()) await invalid.locator('select[id^=external-source]').nth(index).selectOption({ label: key });
    await openFile(page, 'assinaturas');
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('#step-2-issues .previous-sql').waitFor();
    assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').innerText(), '02');
    assert.equal(await page.locator('app-table-config').count(), 3);
    assert.match(await page.locator('.file-item[aria-pressed=true]').innerText(), /^assinaturas/);
    await page.waitForFunction(() => document.activeElement.id === 'step-2-issues');
    await go(page, 3);
    assert.equal(await page.locator('pre').textContent(), validSql);
    assert.equal(await page.locator('.completion-status').count(), 0);
    assert.match(await page.locator('.ui-alert-error').innerText(), /pai/);
    await page.close();
  });

  await test('Clipboard, rejeição acessível e exportação do SQL completo', async () => {
    const page = await pageFor();
    await upload(page, ['departamentos.csv']);
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    const sql = await page.locator('pre').textContent();
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.copiedSql = value; } } }));
    await page.locator('.ui-code-copy').click();
    assert.equal(await page.evaluate(() => window.copiedSql), sql);
    await page.locator('.output-feedback').filter({ hasText: 'copiado' }).waitFor();
    assert.match(await page.locator('.output-feedback').innerText(), /copiado/);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } }));
    await page.locator('.ui-code-copy').click();
    await page.locator('.ui-alert-error').waitFor();
    assert.match(await page.locator('.ui-alert-error').innerText(), /Não foi possível copiar/);
    const pending = page.waitForEvent('download');
    await page.locator('.ui-code-download').click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), 'departamentos.sql');
    assert.equal(await fs.readFile(await download.path(), 'utf8'), sql);
    await page.locator('.output-feedback').filter({ hasText: 'solicitada' }).waitFor();
    assert.match(await page.locator('.output-feedback').innerText(), /solicitada/);
    await page.close();
  });

  await test('Leitura lenta, falha de leitura e navegação após conclusão', async () => {
    const page = await pageFor();
    await page.evaluate(() => {
      const original = FileReader.prototype.readAsArrayBuffer;
      FileReader.prototype.readAsArrayBuffer = function(file) {
        if (file.name === 'failed.csv') { queueMicrotask(() => this.dispatchEvent(new ProgressEvent('error'))); return; }
        setTimeout(() => original.call(this, file), 900);
      };
    });
    await page.locator('input[type=file]').setInputFiles({ name: 'slow.csv', mimeType: 'text/csv', buffer: Buffer.from('id,name\n1,A') });
    assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').innerText(), '01');
    assert.equal(await page.locator('input[type=file]').isDisabled(), true);
    await page.locator('app-table-config').waitFor();
    assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').innerText(), '02');
    await go(page, 1);
    page.expectedReadError = true;
    await page.locator('input[type=file]').setInputFiles({ name: 'failed.csv', mimeType: 'text/csv', buffer: Buffer.from('id\n1') });
    await page.locator('#step-1-issues').waitFor();
    assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').textContent(), '01');
    await page.waitForFunction(() => document.activeElement.id === 'step-1-issues');
    await page.close();
  });

  await test('Geração demorada: overlay, foco, conteúdo inerte e movimento reduzido', async () => {
    const page = await pageFor();
    await upload(page, ['departamentos.csv']);
    await page.route('**/worker-*.js', async route => { const response = await route.fetch(); await new Promise(resolve => setTimeout(resolve, 1000)); await route.fulfill({ response }); });
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('.loading-backdrop').waitFor();
    assert.equal(await page.locator('.app-shell').getAttribute('inert'), '');
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-loading-focus')), true);
    assert.equal(await page.locator('.activity-track span').count(), 1);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.locator('.activity-track.is-paused').waitFor();
    assert.equal(await page.locator('.activity-track span').evaluate(e => getComputedStyle(e).animationPlayState), 'paused');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('.activity-track span').evaluate(e => getComputedStyle(e).animationName), 'none');
    await page.locator('pre').waitFor();
    assert.equal(await page.locator('.loading-backdrop').count(), 0);
    assert.equal(await page.locator('.app-shell').getAttribute('inert'), null);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'step-3-heading');
    await go(page, 2);
    await go(page, 3);
    assert.equal(await page.locator('.completion-status').count(), 0);
    await page.close();
  });

  await test('Layout, temas, idiomas, zoom e capturas da aplicação', async () => {
    const page = await pageFor();
    await screenshot(page, 'app-import-light.png');
    await upload(page, ['departamentos.csv']);
    await screenshot(page, 'app-config-light.png');
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    await screenshot(page, 'app-result-light.png');
    await page.locator('.theme-toggle-btn').click();
    await screenshot(page, 'app-result-dark.png');
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.locator('.theme-toggle-btn').click();
      for (const locale of ['pt-BR', 'en']) {
        await page.locator('.language-select').selectOption(locale);
        for (const width of [320, 390, 768, 1440]) {
          await page.setViewportSize({ width, height: 1000 });
          for (const step of [1, 2, 3]) {
            await go(page, step);
            if (step === 2) await page.locator('.ui-accordion-header').first().click();
            const layout = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
            assert.equal(layout.scroll <= width, true, JSON.stringify({ theme, locale, step, ...layout }));
            report.layouts.push({ theme, locale, step, ...layout });
          }
        }
      }
    }
    await page.locator('.language-select').selectOption('pt-BR');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() => { document.body.style.zoom = '2'; });
    for (const step of [1, 2, 3]) {
      await go(page, step);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at 200% zoom in step ${step}`);
    }
    await page.evaluate(() => { document.body.style.zoom = ''; });
    await page.locator('.theme-toggle-btn').click();
    await page.setViewportSize({ width: 390, height: 820 });
    await screenshot(page, 'app-result-mobile.png');
    await go(page, 2);
    await page.evaluate(() => window.scrollTo(0, 0));
    const generateButton = await page.locator('.action-row .ui-primary-button').boundingBox();
    assert.ok(generateButton.y >= 0 && generateButton.y + generateButton.height <= 820, 'Generate SQL must be visible without scrolling');
    report.mobileGenerateTop = Math.round(generateButton.y);
    const operations = await page.locator('.ui-segmented-button').evaluateAll(buttons => buttons.map(button => button.offsetTop));
    assert.deepEqual([...new Set(operations)].map(top => operations.filter(value => value === top).length), [2, 2]);
    await screenshot(page, 'app-config-mobile.png');
    await page.close();
  });

  await test('Arrastar arquivos, remoção e geração rápida sem flash de overlay', async () => {
    const page = await pageFor();
    await page.evaluate(() => {
      const surface = document.querySelector('.upload-surface');
      const files = new DataTransfer();
      files.items.add(new File(['id,name\n1,A'], 'drop.csv', { type: 'text/csv' }));
      surface.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: files }));
    });
    await page.locator('.upload-surface.is-dragover').waitFor();
    await page.evaluate(() => {
      const files = new DataTransfer();
      files.items.add(new File(['id,name\n1,A'], 'drop.csv', { type: 'text/csv' }));
      document.querySelector('.upload-surface').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }));
    });
    await page.locator('app-table-config').waitFor();
    await page.evaluate(() => {
      window.loadingShown = false;
      new MutationObserver(() => { if (document.querySelector('.loading-backdrop')) window.loadingShown = true; }).observe(document.body, { childList: true, subtree: true });
      window.Worker = class {
        terminate() {}
        postMessage() { queueMicrotask(() => this.onmessage({ data: { ok: true, sql: 'SELECT 1;', issues: [] } })); }
      };
    });
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    assert.equal(await page.evaluate(() => window.loadingShown), false);
    await go(page, 2);
    await page.locator('app-table-config').getByRole('button', { name: 'Remover', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('app-table-config'));
    assert.equal(await page.locator('.action-row .ui-primary-button').isDisabled(), true);
    await page.close();
  });

  await test('Erros de preflight, worker e execução permanecem na etapa 2 sem SQL anterior', async () => {
    for (const kind of ['preflight', 'worker', 'runtime']) {
      const page = await pageFor();
      if (kind === 'worker') {
        await page.locator('input[type=file]').setInputFiles({ name: 'typed_invalid.csv', mimeType: 'text/csv', buffer: Buffer.from('codigo,nome\ninvalid,A') });
        await page.locator('app-table-config').waitFor();
        await page.locator('.ui-accordion-header').first().click();
        await page.getByLabel('Tipo de dados da coluna codigo', { exact: true }).selectOption('int');
      } else {
        await upload(page, ['departamentos.csv']);
      }
      if (kind === 'preflight') {
        await page.getByRole('button', { name: 'UPDATE', exact: true }).click();
        await reveal(page.locator('app-table-config'), 'keys');
        await page.locator('app-table-config').getByLabel('codigo', { exact: true }).uncheck();
      }
      if (kind === 'runtime') {
        page.expectedWorkerError = true;
        await page.evaluate(() => {
          window.Worker = class {
            terminate() {}
            postMessage() { queueMicrotask(() => this.onerror({ message: 'Simulated worker runtime failure' })); }
          };
        });
      }
      await page.locator('.action-row .ui-primary-button').click();
      await page.locator('#step-2-issues .ui-alert-error').waitFor();
      assert.equal(await page.locator('app-sql-output').count(), 0);
      assert.equal(await page.locator('.pipeline-step-item[aria-current=step] .pipeline-step-number').innerText(), '02');
      await page.waitForFunction(() => document.activeElement.id === 'step-2-issues');
      await screenshot(page, 'app-config-error-' + kind + '.png');
      if (kind === 'preflight') {
        await page.locator('app-table-config').getByLabel('codigo', { exact: true }).check();
        await page.locator('.action-row .ui-primary-button').click();
        await page.locator('pre').waitFor();
        assert.match(await page.locator('pre').textContent(), /UPDATE departamentos/);
        assert.equal(await page.locator('.ui-alert-error').count(), 0);
      }
      await page.close();
    }
  });

  await test('Ficha ativa, inclusão, preservação de edições e foco após remover arquivo', async () => {
    const page = await pageFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await upload(page, ['departamentos.csv', 'produtos.csv', 'assinaturas.csv']);
    assert.equal(await page.locator('.file-item').first().getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('app-table-config:visible').count(), 1);
    const original = await openFile(page, 'departamentos');
    await original.locator('input[id^=sql-table-name]').fill('departamentos_revisados');
    await original.getByLabel('Incluir no lote').uncheck();
    assert.match(await page.locator('.file-item[aria-pressed=true]').innerText(), /Fora do lote/);
    await openFile(page, 'produtos');
    assert.ok(await page.locator('app-table-config:visible').getByLabel('Incluir no lote').isChecked());
    await openFile(page, 'departamentos');
    assert.equal(await original.locator('input[id^=sql-table-name]').inputValue(), 'departamentos_revisados');
    await go(page, 1);
    await go(page, 2);
    assert.match(await page.locator('.file-item[aria-pressed=true]').innerText(), /departamentos/);
    const table = await openFile(page, 'produtos');
    await table.locator('.ui-accordion-header').first().click();
    const mapping = await table.evaluate(table => {
      const header = [...table.querySelector('.mapping-head').children];
      const row = [...table.querySelector('.mapping-row').children];
      return header.map((cell, index) => ({ header: cell.getBoundingClientRect().left, row: row[index].getBoundingClientRect().left }));
    });
    for (const pair of mapping) assert.ok(Math.abs(pair.header - pair.row) < 1, 'Misaligned mapping column');
    await screenshot(page, 'app-config-aligned-desktop.png');
    await page.setViewportSize({ width: 390, height: 820 });
    await screenshot(page, 'app-config-aligned-mobile.png');
    for (const selection of ['middle', 'last']) {
      const item = selection === 'middle' ? page.locator('.file-item').nth(1) : page.locator('.file-item').last();
      await item.click();
      const activeItems = await page.locator('.file-item').evaluateAll(buttons => buttons.map(button => button.id));
      const expectedFocus = activeItems[selection === 'middle' ? 2 : 0];
      const currentSheet = page.locator('#' + await item.getAttribute('aria-controls'));
      await currentSheet.getByRole('button', { name: 'Remover', exact: true }).click();
      await page.waitForFunction(id => document.activeElement.id === id, expectedFocus);
      assert.equal(await page.locator('.file-item[aria-pressed=true]').getAttribute('id'), expectedFocus);
    }
    await page.close();
  });

  await test('Resultado exige SQL válido, CREATE TABLE e INSERT com DDL', async () => {
    const page = await pageFor();
    await upload(page, ['departamentos.csv']);
    const result = page.locator('.pipeline-step-item').nth(2);
    assert.ok(await result.isDisabled());
    await page.getByRole('button', { name: 'CREATE TABLE', exact: true }).click();
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    const ddl = await page.locator('pre').textContent();
    assert.match(ddl, /CREATE TABLE IF NOT EXISTS departamentos/);
    assert.doesNotMatch(ddl, /INSERT INTO/);
    assert.ok(await result.isEnabled());
    await page.getByRole('button', { name: 'INSERT', exact: true }).click();
    await page.getByLabel('Incluir CREATE TABLE antes do INSERT').check();
    await generate(page);
    const insert = await page.locator('pre').textContent();
    assert.ok(insert.indexOf('CREATE TABLE') >= 0 && insert.indexOf('CREATE TABLE') < insert.indexOf('INSERT INTO'));
    await page.close();
  });

  await test('100 mil linhas: importação, geração e apresentação', async () => {
    const page = await pageFor();
    const buffer = Buffer.from('id,name\n' + Array.from({ length: 100000 }, (_, i) => `${i},name_${i}`).join('\n'));
    const started = performance.now();
    await page.locator('input[type=file]').setInputFiles({ name: 'benchmark.csv', mimeType: 'text/csv', buffer });
    await page.locator('app-table-config').waitFor();
    const importMs = Math.round(performance.now() - started);
    const generationStarted = performance.now();
    await page.locator('.action-row .ui-primary-button').click();
    await page.locator('pre').waitFor();
    report.benchmark = { rows: 100000, inputBytes: buffer.length, importMs, generationAndDisplayMs: Math.round(performance.now() - generationStarted), sqlChars: await page.locator('pre').evaluate(e => e.textContent.length) };
    assert.equal((await page.locator('pre').textContent()).match(/INSERT INTO/g).length, 100000);
    await page.close();
  });

  assert.ok(report.bundle.growthPercent <= 5, 'Initial JS/CSS budget exceeded');
  assert.ok(fontBytes <= 160000, 'Font budget exceeded');
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.consoleErrors.filter(error => !error.expected), []);
  assert.deepEqual(report.externalRequests, []);
  console.log(JSON.stringify({ passed: report.cases.length, layouts: report.layouts.length, benchmark: report.benchmark }));
} finally {
  await fs.writeFile(path.join(evidence, 'validation.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
