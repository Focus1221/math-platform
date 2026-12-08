import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const OUTPUT_DIR = path.join(ROOT_DIR, 'code_dump');
const MAX_LINES_PER_FILE = 9000;
const MAX_CHARS_PER_FILE = 300000;

// Папки, которые пропускаем
const IGNORE_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  '.vercel',
  '.vscode',
  'dist',
  'build',
  'out',
  'coverage',
  'code_dump',
  'html-to-pdf',
  'pdf-parts',
]);

// Файлы, которые пропускаем (включая секреты, утилиты и lock-файлы)
const IGNORE_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'pack-code.mjs',
  'split-pdf.mjs',
  'next-env.d.ts',
  'README.md',
  'AGENTS.md',
  '5.html',
]);

// Расширения исходников, которые включаем в сборку
const ALLOWED_EXTS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.css',
  '.scss',
  '.json',
  '.sql',
  '.md',
  '.html',
]);

function isIgnoredFile(fileName) {
  if (IGNORE_FILES.has(fileName)) return true;
  if (fileName.startsWith('.env')) return true; // защита ключей Supabase/API
  if (fileName.endsWith('.local.json')) return true; // защита локальных списков учеников и PIN
  return false;
}

function collectFiles(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        results.push(...collectFiles(fullPath));
      }
    } else if (entry.isFile()) {
      if (isIgnoredFile(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function countChars(lines) {
  return lines.reduce((sum, line) => sum + line.length + 1, 0);
}

function main() {
  const files = collectFiles(ROOT_DIR);

  if (files.length === 0) {
    console.log('Подходящие файлы не найдены.');
    return;
  }

  // Пересоздаём папку code_dump, чтобы не осталось старых частей
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const relPaths = files.map((f) =>
    path.relative(ROOT_DIR, f).replace(/\\/g, '/')
  );

  // Начинаем 1-й файл со списка всех файлов проекта
  let partIndex = 1;
  let currentLines = [
    '='.repeat(80),
    `PROJECT FILES (${relPaths.length})`,
    '='.repeat(80),
    ...relPaths,
    '',
  ];
  let currentChars = countChars(currentLines);

  const savedParts = [];

  function flushPart() {
    if (currentLines.length === 0) return;
    const fileName = `code_part_${String(partIndex).padStart(2, '0')}.txt`;
    const outPath = path.join(OUTPUT_DIR, fileName);
    const content = currentLines.join('\n');
    fs.writeFileSync(outPath, content, 'utf8');
    savedParts.push({
      fileName,
      lines: currentLines.length,
      sizeKb: Math.round(Buffer.byteLength(content, 'utf8') / 1024),
    });
    partIndex++;
    currentLines = [];
    currentChars = 0;
  }

  for (let i = 0; i < files.length; i++) {
    const fullPath = files[i];
    const relPath = relPaths[i];
    const raw = fs.readFileSync(fullPath, 'utf8').replace(/\r\n/g, '\n');
    const contentLines = raw.split('\n');

    const header = [
      '',
      '='.repeat(80),
      `FILE: ${relPath}`,
      '='.repeat(80),
    ];

    const block = [...header, ...contentLines];
    const blockChars = countChars(block);

    const fitsInSinglePart =
      block.length <= MAX_LINES_PER_FILE && blockChars <= MAX_CHARS_PER_FILE;

    // Если файл целиком влезает в лимит, но в текущей части места уже нет — переносим в новую часть
    if (
      fitsInSinglePart &&
      currentLines.length > 0 &&
      (currentLines.length + block.length > MAX_LINES_PER_FILE ||
        currentChars + blockChars > MAX_CHARS_PER_FILE)
    ) {
      flushPart();
    }

    // Если один файл сам превышает лимиты — режем его на куски по строкам и символам
    if (!fitsInSinglePart) {
      if (currentLines.length > 0) flushPart();

      let startLine = 0;
      while (startLine < contentLines.length) {
        const chunk = [];
        let chunkChars = 250; // запас под заголовок части

        while (
          startLine + chunk.length < contentLines.length &&
          chunk.length < MAX_LINES_PER_FILE - 5
        ) {
          const nextLine = contentLines[startLine + chunk.length];
          if (chunk.length > 0 && chunkChars + nextLine.length + 1 > MAX_CHARS_PER_FILE) {
            break;
          }
          chunk.push(nextLine);
          chunkChars += nextLine.length + 1;
        }

        const endLine = startLine + chunk.length;
        const partHeader = [
          '='.repeat(80),
          `FILE: ${relPath} (lines ${startLine + 1}-${endLine})`,
          '='.repeat(80),
        ];
        currentLines.push(...partHeader, ...chunk);
        currentChars = countChars(currentLines);
        flushPart();
        startLine = endLine;
      }
      continue;
    }

    currentLines.push(...block);
    currentChars += blockChars;
  }

  flushPart();

  console.log(`\nГотово! Упаковано файлов исходного кода: ${files.length}`);
  console.log(`Результат в папке: ${OUTPUT_DIR}\n`);
  for (const part of savedParts) {
    console.log(`  - ${part.fileName} (${part.lines} строк, ${part.sizeKb} КБ)`);
  }

  if (savedParts.length > 10) {
    console.warn(
      `\n⚠ Получилось ${savedParts.length} частей (больше 10). Увеличь MAX_CHARS_PER_FILE или отправляй за 2 сообщения.`
    );
  }
}

main();