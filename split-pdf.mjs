import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { PDFDocument } from 'pdf-lib';

const INPUT_FILE = '';       // Можно вписать имя файла, например 'chat.pdf', или оставить пустым
const OUT_DIR = 'pdf-parts'; // Куда сохранять части
const MAX_PAGES = 150;       // Страниц в одной части

function findChrome() {
  const paths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return paths.find((p) => p && fs.existsSync(p)) || null;
}

function resolveTargetFile() {
  const chosen = process.argv[2] || INPUT_FILE;
  if (chosen) {
    if (!fs.existsSync(chosen)) {
      console.error(`Файл не найден: ${chosen}`);
      process.exit(1);
    }
    return chosen;
  }

  // Если файл не указан — берём первый .pdf в корне проекта
  const rootPdf = fs
    .readdirSync('.', { withFileTypes: true })
    .find((e) => e.isFile() && /\.pdf$/i.test(e.name));

  if (!rootPdf) {
    console.error('В корне проекта не найден .pdf файл.');
    console.error('Положите .pdf в корень или запустите: node split-pdf.mjs "имя_файла.html"');
    process.exit(1);
  }

  return rootPdf.name;
}

function htmlToTempPdf(htmlFile, tempPdfPath) {
  const chrome = findChrome();
  if (!chrome) {
    console.error('Не найден Chrome или Edge для конвертации HTML.');
    process.exit(1);
  }

  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-pdf-'));
  try {
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-pdf-header-footer',
        `--user-data-dir=${tmpProfile}`,
        `--print-to-pdf=${path.resolve(tempPdfPath)}`,
        pathToFileURL(path.resolve(htmlFile)).href,
      ],
      { stdio: 'pipe', maxBuffer: 20 * 1024 * 1024 }
    );
  } finally {
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true });
    } catch {}
  }
}

async function main() {
  const targetFile = resolveTargetFile();
  const ext = path.extname(targetFile).toLowerCase();
  const baseName = path.basename(targetFile, ext);

  if (ext !== '.pdf' && ext !== '.html' && ext !== '.htm') {
    console.error('Поддерживаются только .pdf и .html файлы.');
    process.exit(1);
  }

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const entry of fs.readdirSync(OUT_DIR)) {
  fs.rmSync(path.join(OUT_DIR, entry), { recursive: true, force: true });
}

  let pdfToSplit = targetFile;
  let isTemp = false;

  if (ext === '.html' || ext === '.htm') {
    pdfToSplit = path.join(OUT_DIR, `__tmp_${Date.now()}.pdf`);
    isTemp = true;
    console.log(`Конвертирую ${targetFile} в PDF...`);
    htmlToTempPdf(targetFile, pdfToSplit);
  }

  try {
    const srcDoc = await PDFDocument.load(fs.readFileSync(pdfToSplit));
    const totalPages = srcDoc.getPageCount();
    const totalParts = Math.ceil(totalPages / MAX_PAGES);

    console.log(`Файл: ${targetFile} (${totalPages} стр.) → частей: ${totalParts}`);

    for (let part = 0; part < totalParts; part++) {
      const start = part * MAX_PAGES;
      const end = Math.min(start + MAX_PAGES, totalPages);
      const indices = Array.from({ length: end - start }, (_, i) => start + i);

      const partDoc = await PDFDocument.create();
      const pages = await partDoc.copyPages(srcDoc, indices);
      for (const page of pages) {
        partDoc.addPage(page);
      }

      const outName = `${baseName}_part${part + 1}_p${start + 1}-${end}.pdf`;
      fs.writeFileSync(path.join(OUT_DIR, outName), await partDoc.save());
      console.log(`  ✓ ${outName}`);
    }

    console.log(`Готово! Папка: ${path.resolve(OUT_DIR)}`);
  } finally {
    if (isTemp && fs.existsSync(pdfToSplit)) {
      fs.unlinkSync(pdfToSplit);
    }
  }
}

main();