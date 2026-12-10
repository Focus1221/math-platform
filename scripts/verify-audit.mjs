import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve('.');
const SRC_ROOT = path.join(ROOT, 'src');
const moduleCache = new Map();

function readFile(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Файл не найден: ${relPath}`);
  }
  return fs.readFileSync(abs, 'utf8');
}

function parseAst(relPath) {
  const text = readFile(relPath);
  const kind = relPath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : relPath.endsWith('.ts')
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(
    relPath,
    text,
    ts.ScriptTarget.Latest,
    true,
    kind
  );
  return { sf, text };
}

function lineOf(sf, node) {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

function hasExportModifier(node) {
  const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function walk(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => walk(child, visitor));
}

function findVarDecl(sf, name) {
  let found = null;
  walk(sf, (n) => {
    if (!found && ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === name) {
      found = n;
    }
  });
  return found;
}

function findFnDecl(sf, name) {
  let found = null;
  walk(sf, (n) => {
    if (!found && ts.isFunctionDeclaration(n) && n.name?.text === name) {
      found = n;
    }
  });
  return found;
}

function findInterfaceDecl(sf, name) {
  let found = null;
  walk(sf, (n) => {
    if (!found && ts.isInterfaceDeclaration(n) && n.name.text === name) {
      found = n;
    }
  });
  return found;
}

function resolveTsFile(specifier, fromFile) {
  let basePath;
  if (specifier.startsWith('@/')) {
    basePath = path.join(SRC_ROOT, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    basePath = path.resolve(path.dirname(fromFile), specifier);
  } else {
    throw new Error(`Внешний импорт не поддерживается: ${specifier}`);
  }
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  throw new Error(`Не найден модуль "${specifier}" из ${fromFile}`);
}

function loadTsModule(relPath) {
  const absPath = path.resolve(ROOT, relPath);
  if (moduleCache.has(absPath)) return moduleCache.get(absPath).exports;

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
    return loadTsModule(path.relative(ROOT, target));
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

const results = [];

function check(id, title, fn) {
  try {
    const res = fn();
    results.push({ id, title, ...res });
  } catch (err) {
    results.push({
      id,
      title,
      confirmed: false,
      detail: `Ошибка проверки: ${err.message}`,
    });
  }
}

/* ============================================================================
   1. SlideStudioPanel.tsx: вызов React-хука на верхнем уровне модуля
   ============================================================================ */
check(1, 'SlideStudioPanel.tsx: хук useMemo вне компонента', () => {
  const { sf } = parseAst('src/components/lesson/SlideStudioPanel.tsx');
  const violations = [];

  function visit(node, fnDepth) {
    const isFn =
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node);

    if (
      fnDepth === 0 &&
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      /^use[A-Z]/.test(node.expression.text)
    ) {
      violations.push(`строка ${lineOf(sf, node)}: ${node.getText(sf)}`);
    }

    const nextDepth = isFn ? fnDepth + 1 : fnDepth;
    ts.forEachChild(node, (child) => visit(child, nextDepth));
  }

  visit(sf, 0);
  return {
    confirmed: violations.length > 0,
    detail: violations.length
      ? `Найдено на уровне модуля: ${violations.join('; ')}`
      : 'Хуков вне компонентов не найдено.',
  };
});

/* ============================================================================
   2. CourseWorkspace.tsx + sound.ts: несуществующий экспорт subscribeSound
   ============================================================================ */
check(2, 'CourseWorkspace.tsx ↔ sound.ts: отсутствующий экспорт subscribeSound', () => {
  const cw = parseAst('src/components/lesson/CourseWorkspace.tsx');
  const snd = parseAst('src/lib/audio/sound.ts');

  const imported = [];
  walk(cw.sf, (n) => {
    if (
      ts.isImportDeclaration(n) &&
      ts.isStringLiteral(n.moduleSpecifier) &&
      n.moduleSpecifier.text === '@/lib/audio/sound' &&
      n.importClause?.namedBindings &&
      ts.isNamedImports(n.importClause.namedBindings)
    ) {
      for (const spec of n.importClause.namedBindings.elements) {
        const name = spec.propertyName ? spec.propertyName.text : spec.name.text;
        imported.push({ name, line: lineOf(cw.sf, spec) });
      }
    }
  });

  const exported = new Set();
  walk(snd.sf, (n) => {
    if (ts.isFunctionDeclaration(n) && n.name && hasExportModifier(n)) {
      exported.add(n.name.text);
    } else if (ts.isClassDeclaration(n) && n.name && hasExportModifier(n)) {
      exported.add(n.name.text);
    } else if (ts.isVariableStatement(n) && hasExportModifier(n)) {
      for (const d of n.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) exported.add(d.name.text);
      }
    } else if (
      ts.isExportDeclaration(n) &&
      n.exportClause &&
      ts.isNamedExports(n.exportClause)
    ) {
      for (const el of n.exportClause.elements) {
        exported.add(el.name.text);
      }
    }
  });

  const missing = imported.filter((i) => !exported.has(i.name));
  return {
    confirmed: missing.length > 0,
    detail: missing.length
      ? `Импортировано, но нет в sound.ts: ${missing.map((m) => `${m.name} (стр. ${m.line})`).join(', ')}.`
      : 'Все импорты из sound.ts существуют.',
  };
});

/* ============================================================================
   3. HomeworkTab.tsx: утечка заданий СОР/СОЧ до старта таймера и для гостей
   ============================================================================ */
check(3, 'HomeworkTab.tsx: задания СОР/СОЧ грузятся до старта и видны гостю', () => {
  const { sf } = parseAst('src/components/lesson/HomeworkTab.tsx');
  const isExamVar = findVarDecl(sf, 'isStudentExam');
  const loadFn = findFnDecl(sf, 'load');

  const issues = [];
  if (isExamVar?.initializer) {
    const initText = isExamVar.initializer.getText(sf);
    if (initText.includes('&& profile')) {
      issues.push(
        `стр. ${lineOf(sf, isExamVar)}: isStudentExam требует profile → для гостя режим СОР/СОЧ = false`
      );
    }
  }

  if (loadFn) {
    const loadText = loadFn.getText(sf);
    const hwIdx = loadText.indexOf("from('homework_tasks')");
    const attemptIdx = loadText.indexOf('/api/exam/attempt');
    if (hwIdx !== -1 && (attemptIdx === -1 || hwIdx < attemptIdx)) {
      issues.push(
        `стр. ${lineOf(sf, loadFn)}: load() грузит homework_tasks до проверки /api/exam/attempt`
      );
    }
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Утечка не обнаружена.',
  };
});

/* ============================================================================
   4. journal/page.tsx + JournalClient.tsx: pending_review засчитывается как 0
   ============================================================================ */
check(4, 'Журнал: непроверенные работы (pending_review) попадают в тепловую карту как 0', () => {
  const page = parseAst('src/app/teacher/journal/page.tsx');
  const client = parseAst('src/components/teacher/JournalClient.tsx');

  const fetchSubs = findFnDecl(page.sf, 'fetchSubmissionsForStudents');
  const fetchText = fetchSubs ? fetchSubs.getText(page.sf) : '';
  const selectsStatus = /\bstatus\b/.test(fetchText);

  const scoreIface = findInterfaceDecl(client.sf, 'TopicScoreEntry');
  const props = [];
  if (scoreIface) {
    for (const m of scoreIface.members) {
      if (ts.isPropertySignature(m) && ts.isIdentifier(m.name)) {
        props.push(m.name.text);
      }
    }
  }

  const confirmed = !selectsStatus && !props.includes('status');
  return {
    confirmed,
    detail: confirmed
      ? `journal/page.tsx: select не запрашивает status; TopicScoreEntry поля: [${props.join(', ')}]`
      : 'Поле status учитывается.',
  };
});

/* ============================================================================
   5. Сырой LaTeX в фидбеке (статическая + runtime проверка генераторов)
   ============================================================================ */
check(5, 'Тренажёры/Арена: сырой LaTeX в task.answer выводится обычным текстом', () => {
  const genMod = loadTsModule('src/lib/math/generators/index.ts');
  const latexExamples = [];

  for (const entry of genMod.GENERATOR_LIST) {
    for (const diff of ['base', 'standard', 'pro']) {
      for (let seed = 1; seed <= 8; seed++) {
        const task = genMod.generateFreshTask(entry.id, diff, [], seed * 31 + diff.length);
        if (/\$|\\frac|\\cdot|\\circ/.test(task.answer)) {
          latexExamples.push(`${entry.id}(${diff}): ${task.answer}`);
          break;
        }
      }
      if (latexExamples.length >= 4) break;
    }
    if (latexExamples.length >= 4) break;
  }

  const plainRenderHits = [];
  const targets = [
    { file: 'src/components/arena/ArenaPlayerView.tsx', pattern: /(?<!content=)\{feedback\.text\}/ },
    { file: 'src/components/simulators/TaskGeneratorSim.tsx', pattern: /(?<!content=)\{feedback\.text\}/ },
    { file: 'src/components/lesson/scenes/LiveQuickCheck.tsx', pattern: /(?<!content=)\{task\.answer\}/ },
  ];

  for (const t of targets) {
    const txt = readFile(t.file);
    const m = txt.match(t.pattern);
    if (m) {
      const line = txt.slice(0, m.index).split('\n').length;
      plainRenderHits.push(`${path.basename(t.file)}:${line}`);
    }
  }

  const confirmed = latexExamples.length > 0 && plainRenderHits.length > 0;
  return {
    confirmed,
    detail: confirmed
      ? `Сырой рендер в [${plainRenderHits.join(', ')}]; примеры: ${latexExamples.join(' | ')}`
      : 'Проблема не подтверждена.',
  };
});

/* ============================================================================
   6. MaterialPreviewModal.tsx: iframe sandbox блокирует PDF
   ============================================================================ */
check(6, 'MaterialPreviewModal.tsx: <iframe sandbox=...> без исключения для PDF', () => {
  const { sf } = parseAst('src/components/lesson/MaterialPreviewModal.tsx');
  let sandboxLine = null;

  walk(sf, (n) => {
    if (
      (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
      ts.isIdentifier(n.tagName) &&
      n.tagName.text === 'iframe'
    ) {
      for (const attr of n.attributes.properties) {
        if (ts.isJsxAttribute(attr) && attr.name.text === 'sandbox') {
          sandboxLine = lineOf(sf, attr);
        }
      }
    }
  });

  const resolveFn = findFnDecl(sf, 'resolveEmbed');
  const handlesPdfSeparately = resolveFn ? /\.pdf/.test(resolveFn.getText(sf)) : false;

  const confirmed = sandboxLine !== null && !handlesPdfSeparately;
  return {
    confirmed,
    detail: confirmed
      ? `iframe имеет атрибут sandbox (стр. ${sandboxLine}), а resolveEmbed отправляет PDF в этот же iframe`
      : 'PDF обработан отдельно или sandbox снят.',
  };
});

/* ============================================================================
   7. TodayClient.tsx: activeHomework копит старые ДЗ навсегда
   ============================================================================ */
check(7, 'TodayClient.tsx: activeHomework не отсекает старые просроченные/сданные ДЗ', () => {
  const { sf } = parseAst('src/components/today/TodayClient.tsx');
  const decl = findVarDecl(sf, 'activeHomework');
  const text = decl?.initializer?.getText(sf) || '';

  const hasBareDueDate = /s\.hwDueDate\s*\|\|/.test(text);
  const filtersOldDue = /hwDueDate\s*>=?/.test(text);
  const confirmed = hasBareDueDate && !filtersOldDue;

  return {
    confirmed,
    detail: confirmed
      ? `стр. ${lineOf(sf, decl)}: фильтр проверяет просто наличие s.hwDueDate без ограничения по давности`
      : 'Фильтр срока сдачи ограничен.',
  };
});

/* ============================================================================
   8. BoardDrawOverlay.tsx: синхронный localStorage.setItem на каждый pointermove
   ============================================================================ */
check(8, 'BoardDrawOverlay.tsx: localStorage.setItem без debounce на каждый кадр pointermove', () => {
  const { sf } = parseAst('src/components/lesson/BoardDrawOverlay.tsx');
  let storageEffectLine = null;
  let hasDebounce = false;

  walk(sf, (n) => {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === 'useEffect' &&
      n.arguments.length >= 2
    ) {
      const bodyText = n.arguments[0].getText(sf);
      const depsText = n.arguments[1].getText(sf);
      if (bodyText.includes('localStorage.setItem') && depsText.includes('pages')) {
        storageEffectLine = lineOf(sf, n);
        hasDebounce = bodyText.includes('setTimeout');
      }
    }
  });

  const moveFn = findFnDecl(sf, 'handlePointerMove');
  const mutatesPagesOnMove = Boolean(
    moveFn && moveFn.getText(sf).includes('updateCurrentPageElements')
  );

  const confirmed = storageEffectLine !== null && !hasDebounce && mutatesPagesOnMove;
  return {
    confirmed,
    detail: confirmed
      ? `useEffect (стр. ${storageEffectLine}) синхронно пишет pages в localStorage без debounce`
      : 'Проблема не подтверждена.',
  };
});

/* ============================================================================
   9. Арена: рассинхрон часов (нет hostNow) и потерянный player_join
   ============================================================================ */
check(9, 'Арена: рассинхрон таймера (endsAt - Date.now()) и одноразовый player_join', () => {
  const typesAst = parseAst('src/lib/arena/types.ts');
  const playerAst = parseAst('src/components/arena/ArenaPlayerView.tsx');

  const roomIface = findInterfaceDecl(typesAst.sf, 'ArenaRoomState');
  const roomProps = [];
  if (roomIface) {
    for (const m of roomIface.members) {
      if (ts.isPropertySignature(m) && ts.isIdentifier(m.name)) {
        roomProps.push(m.name.text);
      }
    }
  }

  const issues = [];
  const hasServerClock = roomProps.includes('hostNow') || roomProps.includes('serverNow');
  if (!hasServerClock && playerAst.text.includes('endsAt - Date.now()')) {
    issues.push('ArenaRoomState не передаёт hostNow, а клиент считает endsAt - Date.now()');
  }

  const joinGuard = /else\s+if\s*\(\s*!joinedInRoomRef\.current[\s\S]{0,160}joinedInRoomRef\.current\s*=\s*true/;
  if (joinGuard.test(playerAst.text)) {
    issues.push('joinedInRoomRef ставится в true сразу при отправке player_join');
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Не подтверждено.',
  };
});

/* ============================================================================
   10. Мобильный ввод: PercentGridSim (onPointerEnter) и MathInput (iOS focus)
   ============================================================================ */
check(10, 'Мобильный UX: протяжка в PercentGridSim и setTimeout(focus) в MathInput', () => {
  const gridText = readFile('src/components/simulators/PercentGridSim.tsx');
  const inputAst = parseAst('src/components/ui/MathInput.tsx');

  const issues = [];
  if (gridText.includes('onPointerEnter') && !gridText.includes('elementFromPoint')) {
    issues.push('PercentGridSim использует onPointerEnter без elementFromPoint');
  }

  const switchFn = findVarDecl(inputAst.sf, 'handleSwitchNative');
  if (switchFn && /setTimeout[\s\S]*?\.focus\(\)/.test(switchFn.getText(inputAst.sf))) {
    issues.push(`MathInput.tsx (стр. ${lineOf(inputAst.sf, switchFn)}): el.focus() вызывается внутри setTimeout`);
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Не подтверждено.',
  };
});

/* ============================================================================
   11. Утечки файлов в Storage и незакрытые состояния
   ============================================================================ */
check(11, 'Storage и UI: HomeworkTab, BoardDrawOverlay, TheoryTab', () => {
  const hw = parseAst('src/components/lesson/HomeworkTab.tsx');
  const board = parseAst('src/components/lesson/BoardDrawOverlay.tsx');
  const theory = parseAst('src/components/lesson/TheoryTab.tsx');

  const issues = [];

  const delTaskFn = findFnDecl(hw.sf, 'handleDeleteTask');
  if (delTaskFn) {
    const t = delTaskFn.getText(hw.sf);
    if (t.includes("from('homework_tasks')") && !t.includes('storage') && !t.includes('/api/')) {
      issues.push(`HomeworkTab.tsx:${lineOf(hw.sf, delTaskFn)} handleDeleteTask не чистит фото из student-submissions`);
    }
  }

  const uploadFn = findFnDecl(hw.sf, 'handlePhotoUpload');
  if (uploadFn) {
    let hasFinally = false;
    walk(uploadFn, (n) => {
      if (ts.isTryStatement(n) && n.finallyBlock) hasFinally = true;
    });
    if (!hasFinally) {
      issues.push(`HomeworkTab.tsx:${lineOf(hw.sf, uploadFn)} handlePhotoUpload без try/finally`);
    }
  }

  const saveBoardFn = findFnDecl(board.sf, 'handleSaveToLesson');
  if (saveBoardFn) {
    const t = saveBoardFn.getText(board.sf);
    if (t.includes('.upload(') && !t.includes('.remove(')) {
      issues.push(`BoardDrawOverlay.tsx:${lineOf(board.sf, saveBoardFn)} не удаляет PNG при ошибке insert в materials`);
    }
  }

  const shadeFn = findFnDecl(board.sf, 'handleShadePointerMove');
  if (shadeFn && shadeFn.getText(board.sf).includes("pointerType === 'mouse'")) {
    issues.push(`BoardDrawOverlay.tsx:${lineOf(board.sf, shadeFn)} проверяет buttons===0 только для mouse`);
  }

  let fileInputHasRef = false;
  let fileInputLine = null;
  walk(theory.sf, (n) => {
    if (
      (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
      ts.isIdentifier(n.tagName) &&
      n.tagName.text === 'input'
    ) {
      let isFile = false;
      let hasRef = false;
      for (const attr of n.attributes.properties) {
        if (ts.isJsxAttribute(attr)) {
          if (attr.name.text === 'type' && attr.initializer?.getText(theory.sf) === '"file"') {
            isFile = true;
          }
          if (attr.name.text === 'ref') hasRef = true;
        }
      }
      if (isFile) {
        fileInputLine = lineOf(theory.sf, n);
        fileInputHasRef = hasRef;
      }
    }
  });
  if (fileInputLine && !fileInputHasRef) {
    issues.push(`TheoryTab.tsx:${fileInputLine} <input type="file"> без ref`);
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Не подтверждено.',
  };
});

/* ============================================================================
   12. JournalClient.tsx: экспорт CSV (даты в Excel и CSV-инъекция)
   ============================================================================ */
check(12, 'JournalClient.tsx: CSV пишет "3/5" (Excel→дата) и не экранирует формулы (=,+,-,@)', () => {
  const { sf } = parseAst('src/components/teacher/JournalClient.tsx');
  const fn = findFnDecl(sf, 'exportCsv');
  const txt = fn ? fn.getText(sf) : '';

  const issues = [];
  if (txt.includes('`${sc}/${t.maxPoints}`')) {
    issues.push('баллы пишутся в формате "sc/max"');
  }
  if (!/\[=\+\\-@\]|=\+/.test(txt)) {
    issues.push('esc() не экранирует ведущие =, +, -, @');
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.length
      ? `JournalClient.tsx:${lineOf(sf, fn)}: ${issues.join('; ')}`
      : 'CSV защищён.',
  };
});

/* ============================================================================
   13. import-5b.mjs vs studentLogin.ts: разная нормализация логинов (runtime)
   ============================================================================ */
check(13, 'import-5b.mjs ↔ studentLogin.ts: несовпадение нормализации логинов', () => {
  const importText = readFile('scripts/import-5b.mjs');
  const { normalizeStudentLogin } = loadTsModule('src/lib/auth/studentLogin.ts');

  const usesNormalize = importText.includes('normalizeStudentLogin');
  const testCases = ['ali_5b', 'ivan-5b', 'алия5б'];
  const diffs = [];

  for (const raw of testCases) {
    const asImported = String(raw).trim().toLowerCase();
    const asLoginPage = normalizeStudentLogin(raw);
    if (asImported !== asLoginPage) {
      diffs.push(`"${raw}": import="${asImported}" ≠ login="${asLoginPage}"`);
    }
  }

  const confirmed = !usesNormalize && diffs.length > 0;
  return {
    confirmed,
    detail: confirmed
      ? `import-5b.mjs не использует normalizeStudentLogin → ${diffs.join('; ')}`
      : 'Нормализация совпадает.',
  };
});

/* ============================================================================
   14. Пустой СОР/СОЧ зажигает звезду и проигрывает фанфару
   ============================================================================ */
check(14, 'HomeworkTab.tsx + exam/attempt: пустой СОР/СОЧ (0 б.) начисляет звезду/XP', () => {
  const hw = parseAst('src/components/lesson/HomeworkTab.tsx');
  const api = parseAst('src/app/api/exam/attempt/route.ts');

  const finishVar = findVarDecl(hw.sf, 'finishExam');
  const finishTxt = finishVar ? finishVar.getText(hw.sf) : '';
  const rewardsOnAnySub = /if\s*\(\s*returnedSubs\.length\s*>\s*0\s*\)[\s\S]{0,120}onHomeworkSubmitted/.test(
    finishTxt
  );
  const apiUpsertsEmpty = api.text.includes("status: 'checked'");

  const confirmed = rewardsOnAnySub && apiUpsertsEmpty;
  return {
    confirmed,
    detail: confirmed
      ? `HomeworkTab.tsx:${lineOf(hw.sf, finishVar)} вызывает celebrate + onHomeworkSubmitted при returnedSubs.length > 0`
      : 'Пустые работы отсеиваются.',
  };
});

/* ============================================================================
   15. Мелкие недочёты: SlideStudioPanel max={4} и TheoryTab boardMode
   ============================================================================ */
check(15, 'SlideStudioPanel (max={4} у quiz) и TheoryTab (boardMode с LiveLessonScenes)', () => {
  const studio = parseAst('src/components/lesson/SlideStudioPanel.tsx');
  const theory = parseAst('src/components/lesson/TheoryTab.tsx');
  const issues = [];

  walk(studio.sf, (n) => {
    if (
      (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
      ts.isIdentifier(n.tagName) &&
      n.tagName.text === 'input'
    ) {
      const txt = n.getText(studio.sf);
      if (txt.includes('quiz_correct_index') && /max=\{4\}/.test(txt)) {
        issues.push(`SlideStudioPanel.tsx:${lineOf(studio.sf, n)} max={4} не зависит от quiz_options.length`);
      }
    }
  });

  const liveVar = findVarDecl(theory.sf, 'showingLiveScene');
  if (liveVar && !liveVar.getText(theory.sf).includes('boardMode')) {
    issues.push(`TheoryTab.tsx:${lineOf(theory.sf, liveVar)} showingLiveScene не учитывает !boardMode`);
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Не подтверждено.',
  };
});

/* ============================================================================
   16. SlideStudioPanel & HomeworkTab: контролируемые списки съедают разделители
   ============================================================================ */
check(16, 'SlideStudioPanel / HomeworkTab: .join() + .trim().filter(Boolean) съедает ввод', () => {
  const issues = [];
  for (const rel of [
    'src/components/lesson/SlideStudioPanel.tsx',
    'src/components/lesson/HomeworkTab.tsx',
  ]) {
    const txt = readFile(rel);
    if (
      /\.join\(['"](?:;\s*|\\n|,\s*)['"]\)[\s\S]{0,450}\.split\(['"](?:;|\\n|,)['"]\)[\s\S]{0,140}\.trim\(\)[\s\S]{0,80}\.filter\(Boolean\)/.test(
        txt
      )
    ) {
      issues.push(`${path.basename(rel)} парсит массив прямо в onChange с .trim().filter(Boolean)`);
    }
  }
  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'Контролируемые списки работают без потери разделителей.',
  };
});

/* ============================================================================
   17. Арена: кулдаун хоста больше задержки следующей карточки у игрока
   ============================================================================ */
check(17, 'Арена: PLAYER_HIT_COOLDOWN_MS на хосте больше паузы выдачи карточки у игрока', () => {
  const hostTxt = readFile('src/components/arena/ArenaHostView.tsx');
  const playerTxt = readFile('src/components/arena/ArenaPlayerView.tsx');

  const cooldownMatch = hostTxt.match(/PLAYER_HIT_COOLDOWN_MS\s*=\s*(\d+)/);
  const delayMatch = playerTxt.match(
    /dealNextCard\(latestRoom,\s*nextStreak\);[\s\S]{0,40}\},\s*(\d+)\)/
  );

  const cooldown = cooldownMatch ? Number(cooldownMatch[1]) : 0;
  const playerDelay = delayMatch ? Number(delayMatch[1]) : 0;
  const confirmed = cooldown > 0 && playerDelay > 0 && cooldown > playerDelay;

  return {
    confirmed,
    detail: confirmed
      ? `Хост дропает удары чаще ${cooldown}ms, а клиент выдаёт следующую карточку через ${playerDelay}ms`
      : `Тайминги согласованы (cooldown=${cooldown}ms, delay=${playerDelay}ms).`,
  };
});

/* ============================================================================
   18. HomeworkTab: setPhotoUrls до submitAnswer (битое превью при 403/ошибке)
   ============================================================================ */
check(18, 'HomeworkTab.tsx: setPhotoUrls вызывается до подтверждения submitAnswer', () => {
  const { sf } = parseAst('src/components/lesson/HomeworkTab.tsx');
  const fn = findFnDecl(sf, 'handlePhotoUpload');
  const txt = fn ? fn.getText(sf) : '';
  const setUrlIdx = txt.indexOf('setPhotoUrls');
  const submitIdx = txt.indexOf('submitAnswer(');
  const confirmed = setUrlIdx !== -1 && submitIdx !== -1 && setUrlIdx < submitIdx;

  return {
    confirmed,
    detail: confirmed
      ? `HomeworkTab.tsx:${lineOf(sf, fn)} обновляет превью фото до ответа /api/homework/check`
      : 'Порядок обновления превью корректен.',
  };
});

/* ============================================================================
   19. generate-homework: подмена correct_answer на options[0] без нормализации
   ============================================================================ */
check(19, 'generate-homework: sanitizeTasks подменяет ключ на options[0] при расхождении формата', () => {
  const { sf } = parseAst('src/app/api/teacher/generate-homework/route.ts');
  const fn = findFnDecl(sf, 'sanitizeTasks');
  const txt = fn ? fn.getText(sf) : '';
  const confirmed =
    txt.includes('!options.includes(correct_answer)') &&
    txt.includes('correct_answer = options[0]') &&
    !txt.includes('isHomeworkAnswerMatch');

  return {
    confirmed,
    detail: confirmed
      ? `generate-homework/route.ts:${lineOf(sf, fn)} делает fallback на options[0] без isHomeworkAnswerMatch`
      : 'Сопоставление вариантов использует нормализацию.',
  };
});

/* ============================================================================
   20. MaterialPreviewModal: PDF/Office с якорем #page=2 попадают в sandbox iframe
   ============================================================================ */
check(20, 'MaterialPreviewModal.tsx: регулярка .pdf не учитывает URL-якорь (#)', () => {
  const txt = readFile('src/components/lesson/MaterialPreviewModal.tsx');
  const confirmed = /\\\.pdf\(\\\?\|\$\)/.test(txt);
  return {
    confirmed,
    detail: confirmed
      ? 'Регулярка /\\.pdf(\\?|$)/i отправит URL вида file.pdf#page=2 в <iframe sandbox>'
      : 'URL-якоря обработаны.',
  };
});

/* ============================================================================
   21. TheoryTab: можно создать пустой материал без файла и без ссылки
   ============================================================================ */
check(21, 'TheoryTab.tsx: handleAddMaterial позволяет создать материал без файла и ссылки', () => {
  const { sf } = parseAst('src/components/lesson/TheoryTab.tsx');
  const fn = findFnDecl(sf, 'handleAddMaterial');
  const txt = fn ? fn.getText(sf) : '';
  const checksEither = /!file\s*&&\s*!trimmedUrl/.test(txt);
  return {
    confirmed: !checksEither,
    detail: !checksEither
      ? `TheoryTab.tsx:${lineOf(sf, fn)} не проверяет (!file && !trimmedUrl)`
      : 'Проверка наличия файла или ссылки присутствует.',
  };
});

/* ============================================================================
   22. SubmissionsReviewClient: счётчик pendingCount не учитывает classFilter
   ============================================================================ */
check(22, 'SubmissionsReviewClient.tsx: бейдж «Ждут» игнорирует выбранный класс', () => {
  const { sf } = parseAst('src/components/teacher/SubmissionsReviewClient.tsx');
  const decl = findVarDecl(sf, 'pendingCount');
  const txt = decl ? decl.getText(sf) : '';
  const confirmed = !txt.includes('classFilter');
  return {
    confirmed,
    detail: confirmed
      ? `SubmissionsReviewClient.tsx:${lineOf(sf, decl)} считает pendingCount по всем items без classFilter`
      : 'pendingCount учитывает фильтр класса.',
  };
});

/* ============================================================================
   23. schema.json: опасные RLS-политики на submissions, homework_tasks, profiles
   ============================================================================ */
check(23, 'schema.json: дыры в RLS (submissions write, hw_tasks_read=true, profiles xp)', () => {
  const schema = JSON.parse(readFile('schema.json'));
  const policies = Array.isArray(schema.policies) ? schema.policies : [];
  const issues = [];

  if (
    policies.some(
      (p) =>
        p.table === 'submissions' &&
        p.cmd === 'INSERT' &&
        String(p.with_check).includes('auth.uid()')
    )
  ) {
    issues.push('submissions позволяет ученику прямой INSERT');
  }
  if (
    policies.some(
      (p) =>
        p.table === 'submissions' &&
        p.cmd === 'UPDATE' &&
        String(p.qual).includes('auth.uid()')
    )
  ) {
    issues.push('submissions позволяет ученику прямой UPDATE (перезапись score/status)');
  }
  if (
    policies.some(
      (p) =>
        p.table === 'homework_tasks' &&
        p.cmd === 'SELECT' &&
        String(p.qual).trim() === 'true'
    )
  ) {
    issues.push('homework_tasks открыты всем (qual: true), включая СОР/СОЧ до старта');
  }
  const profUpd = policies.find((p) => p.table === 'profiles' && p.cmd === 'UPDATE');
  if (profUpd && !String(profUpd.with_check).includes('xp')) {
    issues.push('profiles_update_own не защищает xp/badges/classroom_id от перезаписи');
  }

  return {
    confirmed: issues.length > 0,
    detail: issues.join(' | ') || 'RLS-политики в schema.json защищены.',
  };
});

/* ============================================================================
   24. courses/[slug]/page.tsx: CourseWorkspace без key={course.id}
   ============================================================================ */
check(24, 'courses/[slug]/page.tsx: <CourseWorkspace> без key={course.id} при смене курса', () => {
  const { sf } = parseAst('src/app/courses/[slug]/page.tsx');
  let workspaceLine = null;
  let hasKey = false;

  walk(sf, (n) => {
    if (
      (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
      ts.isIdentifier(n.tagName) &&
      n.tagName.text === 'CourseWorkspace'
    ) {
      workspaceLine = lineOf(sf, n);
      for (const attr of n.attributes.properties) {
        if (ts.isJsxAttribute(attr) && attr.name.text === 'key') {
          hasKey = true;
        }
      }
    }
  });

  const confirmed = workspaceLine !== null && !hasKey;
  return {
    confirmed,
    detail: confirmed
      ? `courses/[slug]/page.tsx:${workspaceLine} рендерит <CourseWorkspace> без key={course.id} (state тем не сбрасывается)`
      : 'CourseWorkspace имеет key.',
  };
});

/* ============================================================================
   ИТОГОВЫЙ ОТЧЁТ
   ============================================================================ */
let confirmedCount = 0;
console.log('=== ПРОВЕРКА АУДИТА MATHHUB ===\n');

for (const r of results) {
  const icon = r.confirmed ? '🔴 ПОДТВЕРЖДЕНО' : '🟢 НЕ НАЙДЕНО';
  if (r.confirmed) confirmedCount++;
  console.log(`${icon} [#${r.id}] ${r.title}`);
  console.log(`   → ${r.detail}\n`);
}

console.log(`Итого подтверждено: ${confirmedCount} из ${results.length}`);
process.exit(confirmedCount > 0 ? 1 : 0);