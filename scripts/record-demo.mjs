import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const videoOutputDir = path.join(rootDir, 'docs', 'assets');
const ffmpegPath = path.join(
  process.env.USERPROFILE || 'C:\\Users\\User',
  'AppData',
  'Local',
  'ms-playwright',
  'ffmpeg-1013',
  'ffmpeg-win64.exe'
);

if (!fs.existsSync(videoOutputDir)) {
  fs.mkdirSync(videoOutputDir, { recursive: true });
}

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain'
};

function createStaticServer(port = 3000) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = req.url?.split('?')[0] || '/';
      if (reqPath === '/' || !path.extname(reqPath)) {
        reqPath = '/index.html';
      }

      const filePath = path.join(distDir, reqPath);
      const ext = path.extname(filePath);
      const contentType = mimeTypes[ext] || 'application/octet-stream';

      fs.readFile(filePath, (err, content) => {
        if (err) {
          if (err.code === 'ENOENT') {
            fs.readFile(path.join(distDir, 'index.html'), (indexErr, indexContent) => {
              if (indexErr) {
                res.writeHead(404);
                res.end('Not found');
              } else {
                res.writeHead(200, { 'Content-Type': 'text/html' });
                res.end(indexContent, 'utf-8');
              }
            });
          } else {
            res.writeHead(500);
            res.end(`Server Error: ${err.code}`);
          }
        } else {
          res.writeHead(200, { 'Content-Type': contentType });
          res.end(content, 'utf-8');
        }
      });
    });

    server.listen(port, () => {
      console.log(`Servidor local pronto em http://localhost:${port}`);
      resolve(server);
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const server = await createStaticServer(3000);

  console.log('Iniciando gravação via Playwright...');
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true
  });

  const tempVideoDir = path.join(videoOutputDir, 'temp_rec');
  if (!fs.existsSync(tempVideoDir)) {
    fs.mkdirSync(tempVideoDir, { recursive: true });
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 768 },
    recordVideo: {
      dir: tempVideoDir,
      size: { width: 1280, height: 768 }
    }
  });

  const page = await context.newPage();

  try {
    console.log('Acessando aplicação...');
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');
    await sleep(2000);

    console.log('Passo 1: Importando produtos.csv...');
    const csvPath = path.join(rootDir, 'examples', 'produtos.csv');
    const fileInput = page.locator('app-upload input[type="file"]');
    await fileInput.setInputFiles(csvPath);
    await sleep(2000);

    const tableCard = page.locator('app-table-config').first();
    await tableCard.waitFor({ state: 'visible' });

    console.log('Passo 2: Configurando tratamento booleano...');
    await tableCard.locator('details[data-section="booleans"] summary').click();
    const boolSelect = tableCard.locator('select[id^="boolean-mode-"]');
    await boolSelect.scrollIntoViewIfNeeded();
    await sleep(800);
    await boolSelect.selectOption('TRUE_FALSE');
    await sleep(1000);

    console.log('Passo 3: Renomeando tabela SQL para tb_produtos...');
    const sqlTableInput = tableCard.locator('input[id^="sql-table-name-"]');
    await sqlTableInput.fill('');
    await sqlTableInput.fill('tb_produtos');
    await sleep(1000);

    console.log('Passo 4: Habilitando ID automático...');
    await tableCard.locator('details[data-section="keys"] summary').click();
    const autoIncCheckbox = tableCard.locator('label:has-text("Habilitar ID automático") input[type="checkbox"]');
    await autoIncCheckbox.scrollIntoViewIfNeeded();
    await autoIncCheckbox.check();
    await sleep(800);

    const autoIncStartInput = tableCard.locator('input[id^="auto-id-start-"]');
    await autoIncStartInput.fill('1001');
    await sleep(1000);

    console.log('Passo 5: Abrindo mapeamento de colunas...');
    const accordionBtn = tableCard.locator('.ui-accordion-header');
    await accordionBtn.scrollIntoViewIfNeeded();
    await accordionBtn.click();
    await sleep(1200);

    console.log('Passo 6: Ajustando tipos e excluindo coluna notas_auditoria...');
    const mappingRows = tableCard.locator('.mapping-row');
    const rowCount = await mappingRows.count();

    for (let i = 0; i < rowCount; i++) {
      const row = mappingRows.nth(i);
      const headerText = (await row.locator('.mapping-source').textContent())?.trim();

      if (headerText === 'preco_unitario') {
        const typeSelect = row.locator('select');
        await typeSelect.selectOption('decimal');
        await sleep(600);
      } else if (headerText === 'estoque_qtd') {
        const typeSelect = row.locator('select');
        await typeSelect.selectOption('int');
        await sleep(600);
      } else if (headerText === 'em_promocao') {
        const typeSelect = row.locator('select');
        await typeSelect.selectOption('bool');
        await sleep(600);
        const sqlColInput = row.locator('input[type="text"]');
        await sqlColInput.fill('promocao_ativa');
        await sleep(600);
      } else if (headerText === 'notas_auditoria') {
        const includeCheckbox = row.locator('input[type="checkbox"]');
        await includeCheckbox.uncheck();
        await sleep(800);
      }
    }

    await sleep(1200);

    console.log('Passo 7: Verificando chave primária codigo_sku...');
    const pkCheckbox = tableCard.locator('label:has-text("codigo_sku") input[type="checkbox"]').first();
    const isChecked = await pkCheckbox.isChecked();
    if (!isChecked) {
      await pkCheckbox.check();
      await sleep(600);
    }

    console.log('Passo 8: Gerando SQL (INSERT)...');
    const generateBtn = page.locator('button.ui-primary-button:has-text("Gerar SQL")');
    await generateBtn.scrollIntoViewIfNeeded();
    await sleep(800);
    await generateBtn.click();
    await sleep(2000);

    console.log('Passo 9: Visualizando SQL gerado no painel...');
    const codePanel = page.locator('.ui-code-panel');
    await codePanel.scrollIntoViewIfNeeded();
    await sleep(3000);

    console.log('Passo 10: Copiando para área de transferência...');
    const copyBtn = page.locator('.ui-code-copy');
    await copyBtn.click();
    await sleep(2000);

    console.log('Passo 11: Alternando para operação UPDATE (Atualizar)...');
    const updateSegmentBtn = page.locator('.ui-segmented button').nth(1);
    await updateSegmentBtn.scrollIntoViewIfNeeded();
    await updateSegmentBtn.click();
    await sleep(1500);

    console.log('Passo 12: Gerando SQL (UPDATE com WHERE de PK)...');
    await generateBtn.click();
    await sleep(2500);

    await codePanel.scrollIntoViewIfNeeded();
    await sleep(3500);

    console.log('Fluxo concluído com êxito!');
  } catch (err) {
    console.error('Erro durante a execução do fluxo:', err);
  } finally {
    const video = page.video();
    await page.close();
    await context.close();
    await browser.close();
    server.close();

    if (video) {
      const tempPath = await video.path();
      const finalWebmPath = path.join(videoOutputDir, 'demo-produtos-fluxo-simples.webm');

      if (fs.existsSync(finalWebmPath)) fs.unlinkSync(finalWebmPath);
      fs.copyFileSync(tempPath, finalWebmPath);
      console.log(`Vídeo final salvo com sucesso em: ${finalWebmPath}`);

      fs.rmSync(tempVideoDir, { recursive: true, force: true });
    }
  }
}

run();

