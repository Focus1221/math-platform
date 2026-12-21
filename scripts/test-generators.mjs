import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const SRC_ROOT = path.resolve('src');
const moduleCache = new Map();

function resolveTsFile(specifier, fromFile) {
  let basePath;
  if (specifier.startsWith('@/')) {
    basePath = path.join(SRC_ROOT, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    basePath = path.resolve(path.dirname(fromFile), specifier);
  } else {
    throw new Error(`Внешний импорт не поддерживается тестом: ${specifier}`);
  }

  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
  ];

  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return cand;
    }
  }
  throw new Error(`Не найден модуль "${specifier}" из ${fromFile}`);
}

function loadTsModule(filePath) {
  const absPath = path.resolve(filePath);
  if (moduleCache.has(absPath)) {
    return moduleCache.get(absPath).exports;
  }

  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: absPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  moduleCache.set(absPath, mod);

  const localRequire = (specifier) => {
    const target = resolveTsFile(specifier, absPath);
    return loadTsModule(target);
  };

  const fn = new Function(
    'exports',
    'require',
    'module',
    '__filename',
    '__dirname',
    transpiled.outputText
  );
  fn(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

const BAD_TEXT_PATTERNS = [
  { name: 'NaN', re: /\bNaN\b/ },
  { name: 'Infinity', re: /\bInfinity\b/ },
  { name: 'undefined', re: /\bundefined\b/ },
  { name: '[object Object]', re: /\[object Object\]/ },
  { name: 'дробный мусор (1.3333)', re: /\d+\.\d{5,}/ },
  { name: 'опечатка падежа (стопкаа/подарока)', re: /(?:стопкаа|подарока)/i },
  { name: 'согласование "в 5..9 раза"', re: /в\s+\*{0,2}\$?[56789]\$?\s+раза\b/i },
  { name: 'согласование "3 одинаковых блокнотов"', re: /\*{0,2}\$?3\$?\s+одинаковых\s+блокнотов\b/i },
  { name: 'знаменатель 0 в LaTeX', re: /\\frac\{[^}]+\}\{0\}/ },
];

function checkTextQuality(text, fieldName, ctx, errors) {
  if (typeof text !== 'string' || !text.trim()) {
    errors.push(`${ctx}: пустое поле ${fieldName}`);
    return;
  }
  for (const pat of BAD_TEXT_PATTERNS) {
    if (pat.re.test(text)) {
      errors.push(`${ctx}: найдено "${pat.name}" в ${fieldName} -> ${text.slice(0, 120)}`);
    }
  }
}

function run() {
  const generatorsMod = loadTsModule(path.join(SRC_ROOT, 'lib/math/generators/index.ts'));
  const arenaEngineMod = loadTsModule(path.join(SRC_ROOT, 'lib/arena/taskEngine.ts'));
  const hwCheckMod = loadTsModule(path.join(SRC_ROOT, 'lib/homework/checkAnswer.ts'));

  const {
    GENERATOR_LIST,
    generateFreshTask,
    isTaskAnswerCorrect,
  } = generatorsMod;
  const { createArenaDeckState, drawNextArenaCard } = arenaEngineMod;
  const { isHomeworkAnswerMatch } = hwCheckMod;

  const difficulties = ['base', 'standard', 'pro'];
  const seedsPerLevel = 30;
  const errors = [];
  let checkedTasks = 0;

  // 1. Проверка всех 58 генераторов × 3 уровня × 30 сидов
  for (const entry of GENERATOR_LIST) {
    for (const diff of difficulties) {
      for (let seed = 1; seed <= seedsPerLevel; seed++) {
        const ctx = `[${entry.id} | ${diff} | seed=${seed}]`;
        let task;
        try {
          task = generateFreshTask(entry.id, diff, [], seed * 97 + diff.length);
        } catch (err) {
          errors.push(`${ctx}: исключение при генерации -> ${err.message}`);
          continue;
        }

        checkedTasks++;
        checkTextQuality(task.signature, 'signature', ctx, errors);
        checkTextQuality(task.prompt, 'prompt', ctx, errors);
        checkTextQuality(task.answer, 'answer', ctx, errors);
        checkTextQuality(task.hint, 'hint', ctx, errors);

        if (!Array.isArray(task.steps) || task.steps.length === 0) {
          errors.push(`${ctx}: пустой массив steps`);
        } else {
          task.steps.forEach((st, idx) =>
            checkTextQuality(st, `steps[${idx}]`, ctx, errors)
          );
        }

        // Проверка на спойлер решения в диаграмме Эйлера–Венна
        if (task.visual?.kind === 'venn') {
          const allVennText = [
            ...(task.visual.leftItems || []),
            ...(task.visual.bothItems || []),
            ...(task.visual.rightItems || []),
          ].join(' ');
          if (/только:\s*\d+/i.test(allVennText)) {
            errors.push(`${ctx}: спойлер промежуточного решения в venn visual -> ${allVennText}`);
          }
        }

        if (!isTaskAnswerCorrect(task.answer, task)) {
          errors.push(`${ctx}: эталонный ответ "${task.answer}" не проходит isTaskAnswerCorrect`);
        }

        for (const acc of task.acceptedAnswers || []) {
          if (!isTaskAnswerCorrect(acc, task)) {
            errors.push(`${ctx}: acceptedAnswer "${acc}" не проходит isTaskAnswerCorrect`);
          }
        }

        if (task.kind === 'choice') {
          if (!Array.isArray(task.options) || task.options.length < 2) {
            errors.push(`${ctx}: меньше 2 вариантов ответа`);
          } else {
            const seen = new Set();
            let matchCount = 0;
            for (const opt of task.options) {
              checkTextQuality(opt, 'option', ctx, errors);
              const trimmed = String(opt).trim();
              if (seen.has(trimmed)) {
                errors.push(`${ctx}: дубликат варианта "${trimmed}"`);
              }
              seen.add(trimmed);
              if (opt === task.answer || isTaskAnswerCorrect(opt, task)) {
                matchCount++;
              }
            }
            if (matchCount === 0) {
              errors.push(`${ctx}: ни один из options не совпадает с answer "${task.answer}"`);
            }
            if (matchCount > 1) {
              errors.push(`${ctx}: сразу ${matchCount} вариантов проходят как верные для answer "${task.answer}"`);
            }
          }
        }
      }
    }
  }

  // 2. Проверка колоды Арены во всех 3 режимах
  const allIds = GENERATOR_LIST.map((g) => g.id);
  const arenaModes = ['mix', 'blitz', 'classic'];
  let checkedArenaCards = 0;

  for (const formatMode of arenaModes) {
    const deck = createArenaDeckState();
    for (let i = 0; i < 80; i++) {
      const ctx = `[arena | ${formatMode} | card#${i + 1}]`;
      let card;
      try {
        card = drawNextArenaCard({
          topicIds: allIds,
          difficultyMode: 'adaptive',
          formatMode,
          streak: i % 6,
          bossHpPct: Math.max(5, 100 - i),
          deck,
        });
      } catch (err) {
        errors.push(`${ctx}: исключение при выдаче карточки -> ${err.message}`);
        continue;
      }

      checkedArenaCards++;
      checkTextQuality(card.prompt, 'prompt', ctx, errors);
      checkTextQuality(card.hint, 'hint', ctx, errors);

      if (card.format === 'blitz_choice' || card.format === 'native_choice') {
        const choices = card.choices || [];
        if (choices.length < 2) {
          errors.push(`${ctx}: меньше 2 кнопок выбора`);
        }
        const correctCount = choices.filter((c) => c.isCorrect).length;
        if (correctCount !== 1) {
          errors.push(`${ctx}: ожидался ровно 1 верный вариант, найдено ${correctCount}`);
        }
        const labels = new Set();
        for (const ch of choices) {
          checkTextQuality(ch.label, 'choice.label', ctx, errors);
          if (labels.has(ch.label)) {
            errors.push(`${ctx}: дубль метки кнопки "${ch.label}"`);
          }
          labels.add(ch.label);
        }
      } else if (card.format === 'true_false') {
        checkTextQuality(card.claimedLabel, 'claimedLabel', ctx, errors);
        if (typeof card.isClaimTrue !== 'boolean') {
          errors.push(`${ctx}: некорректный isClaimTrue`);
        }
      } else if (card.format === 'numeric_duel') {
        checkTextQuality(card.duelLeftPrompt, 'duelLeftPrompt', ctx, errors);
        checkTextQuality(card.duelRightPrompt, 'duelRightPrompt', ctx, errors);
        if (!['left', 'equal', 'right'].includes(card.duelCorrect)) {
          errors.push(`${ctx}: некорректный duelCorrect`);
        }
      }
    }
  }

  // 3. Проверка строгости единиц измерения (% / °) в тестовых вариантах
  const unitChoiceTask = {
    signature: 'unit-test',
    kind: 'choice',
    prompt: 'Выберите верный ответ',
    options: ['30', '30%', '30°'],
    answer: '30',
    hint: 'hint',
    steps: ['step'],
    skillLabel: 'test',
  };

  if (
    isTaskAnswerCorrect('30%', unitChoiceTask) ||
    isTaskAnswerCorrect('30°', unitChoiceTask)
  ) {
    errors.push(
      '[checkAnswer]: isTaskAnswerCorrect ложно засчитывает "30%"/"30°" для choice-ответа "30"'
    );
  }
  if (
    isHomeworkAnswerMatch('30%', '30', false) ||
    isHomeworkAnswerMatch('30°', '30', false)
  ) {
    errors.push(
      '[checkAnswer]: isHomeworkAnswerMatch (test) ложно засчитывает "30%"/"30°" вместо "30"'
    );
  }

  // 4. Проверка маршрутизации 2-й четверти, метаданных /simulators и тем 51/52/56
  const { resolveGeneratorIdForTopic, getGeneratorTopicMeta } = generatorsMod;
  const routeCases = [
    {
      topic: {
        order_index: 23,
        quarter: 2,
        title: 'Сложение и вычитание обыкновенных дробей с разными знаменателями',
        sim_type: 'fractions_calc',
      },
      expected: 'q2_add_sub_frac',
    },
    {
      topic: {
        order_index: 24,
        quarter: 2,
        title: 'Вычитание дроби из натурального числа',
        sim_type: 'fractions_calc',
      },
      expected: 'q2_sub_mixed',
    },
    {
      topic: {
        order_index: 25,
        quarter: 2,
        title: 'Сложение и вычитание смешанных чисел (СОР №4)',
        sim_type: 'fractions_calc',
      },
      expected: 'q2_mixed_add_sub',
    },
    {
      topic: {
        order_index: 26,
        quarter: 2,
        title: 'Умножение обыкновенных дробей и смешанных чисел. Взаимно обратные числа',
        sim_type: 'fractions_calc',
      },
      expected: 'q2_mul_and_recip',
    },
    {
      topic: {
        order_index: 51,
        quarter: 4,
        title: 'Многоугольник',
        sim_type: 'angles',
      },
      expected: 'q4_polygons',
    },
    {
      topic: {
        order_index: 52,
        quarter: 4,
        title: 'Окружность. Круг. Круговой сектор',
        sim_type: 'angles',
      },
      expected: 'q4_circle_sector',
    },
    {
      topic: {
        order_index: 56,
        quarter: 4,
        title: 'Задачи на разрезание и складывание фигур',
        sim_type: 'angles',
      },
      expected: 'q4_cut_fold',
    },
  ];

  for (const rc of routeCases) {
    const actual = resolveGeneratorIdForTopic(rc.topic);
    if (actual !== rc.expected) {
      errors.push(
        `[routing]: тема №${rc.topic.order_index} "${rc.topic.title}" → "${actual}", ожидалось "${rc.expected}"`
      );
    }
  }

  const metaCases = [
    { id: 'q2_add_mixed', orderIndex: 25, quarter: 2 },
    { id: 'q2_mixed_add_sub', orderIndex: 25, quarter: 2 },
    { id: 'q2_mul_frac', orderIndex: 26, quarter: 2 },
    { id: 'q2_mul_and_recip', orderIndex: 26, quarter: 2 },
    { id: 'q2_reciprocal', orderIndex: 26, quarter: 2 },
  ];
  for (const mc of metaCases) {
    const meta = getGeneratorTopicMeta(mc.id);
    if (!meta || meta.orderIndex !== mc.orderIndex || meta.quarter !== mc.quarter) {
      errors.push(
        `[meta]: getGeneratorTopicMeta("${mc.id}") = ${JSON.stringify(meta)}, ожидалось orderIndex=${mc.orderIndex}, quarter=${mc.quarter}`
      );
    }
  }

  // 5. Проверка extractGeminiText: thought-блоки никогда не возвращаются как финальный ответ
  const geminiMod = loadTsModule(path.join(SRC_ROOT, 'lib/ai/gemini.ts'));
  const thoughtOnly = geminiMod.extractGeminiText({
    candidates: [
      {
        finishReason: 'MAX_TOKENS',
        content: {
          parts: [{ thought: true, text: 'Внутреннее рассуждение: ответ 42' }],
        },
      },
    ],
  });
  if (thoughtOnly !== '') {
    errors.push(
      `[gemini]: extractGeminiText вернул thought-блок вместо пустой строки: "${thoughtOnly}"`
    );
  }
  const mixedOutput = geminiMod.extractGeminiText({
    candidates: [
      {
        finishReason: 'STOP',
        content: {
          parts: [
            { thought: true, text: 'Секретный черновик' },
            { text: 'Наводящий вопрос ученику' },
          ],
        },
      },
    ],
  });
  if (mixedOutput !== 'Наводящий вопрос ученику') {
    errors.push(
      `[gemini]: extractGeminiText не отфильтровал thought-блок: "${mixedOutput}"`
    );
  }

  console.log(`Генераторов проверено: ${GENERATOR_LIST.length}`);
  console.log(`Задач прогнано: ${checkedTasks}`);
  console.log(`Карточек Арены прогнано: ${checkedArenaCards}`);

  if (errors.length > 0) {
    console.error(`\nНайдено ошибок: ${errors.length}`);
    for (const msg of errors.slice(0, 30)) {
      console.error('  ✗ ' + msg);
    }
    if (errors.length > 30) {
      console.error(`  ... и ещё ${errors.length - 30}`);
    }
    process.exit(1);
  }

  console.log('\n✓ Все генераторы, маршрутизация, Gemini-парсер и колода Арены прошли проверку без ошибок!');
}

run();