import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const OUTPUT_DIR = path.join(ROOT_DIR, 'code_dump');
const MAX_LINES_PER_FILE = 10000;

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
]);

// Файлы, которые пропускаем (включая секреты и lock-файлы)
const IGNORE_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'pack-code.mjs',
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

  const savedParts = [];

  function flushPart() {
    if (currentLines.length === 0) return;
    const fileName = `code_part_${String(partIndex).padStart(2, '0')}.txt`;
    const outPath = path.join(OUTPUT_DIR, fileName);
    fs.writeFileSync(outPath, currentLines.join('\n'), 'utf8');
    savedParts.push({ fileName, lines: currentLines.length });
    partIndex++;
    currentLines = [];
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

    // Если файл целиком влезает в лимит, но в текущей части места уже нет — переносим в новую часть целиком
    if (
      block.length <= MAX_LINES_PER_FILE &&
      currentLines.length > 0 &&
      currentLines.length + block.length > MAX_LINES_PER_FILE
    ) {
      flushPart();
    }

    // Если один файл сам больше 10 000 строк — аккуратно режем по частям
    if (block.length > MAX_LINES_PER_FILE) {
      if (currentLines.length > 0) flushPart();
      for (let offset = 0; offset < contentLines.length; offset += MAX_LINES_PER_FILE - 5) {
        const chunk = contentLines.slice(offset, offset + MAX_LINES_PER_FILE - 5);
        const partHeader = [
          '='.repeat(80),
          `FILE: ${relPath} (lines ${offset + 1}-${offset + chunk.length})`,
          '='.repeat(80),
        ];
        currentLines.push(...partHeader, ...chunk);
        flushPart();
      }
      continue;
    }

    currentLines.push(...block);
  }

  flushPart();

  console.log(`\nГотово! Упаковано файлов исходного кода: ${files.length}`);
  console.log(`Результат в папке: ${OUTPUT_DIR}\n`);
  for (const part of savedParts) {
    console.log(`  - ${part.fileName} (${part.lines} строк)`);
  }
}

main();