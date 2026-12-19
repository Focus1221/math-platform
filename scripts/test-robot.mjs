import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { createClient } from '@supabase/supabase-js';

// Читаем .env.local
const envPath = path.resolve('.env.local');
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  for (const line of envText.split(/\r?\n/)) {
    const match = line.trim().match(/^([^#=]+)=(.*)$/);
    if (match && !process.env[match[1].trim()]) {
      process.env[match[1].trim()] = match[2]
        .trim()
        .replace(/^["']|["']$/g, '');
    }
  }
}

const args = process.argv.slice(2);
const SKIP_AI = args.includes('--skip-ai');
const HEADED = args.includes('--headed');
const BASE_URL = (
  args.find((a) => a.startsWith('--url='))?.slice(6) ||
  process.env.E2E_BASE_URL ||
  'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TEACHER_INVITE_CODE = (process.env.TEACHER_INVITE_CODE || '').trim();

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('❌ В .env.local не хватает NEXT_PUBLIC_SUPABASE_URL или SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

const ARTIFACTS_DIR = path.resolve('test-artifacts');

// Минимальный валидный PDF (1 страница)
const TINY_PDF = Buffer.from(
  '%PDF-1.4\n' +
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] >> endobj\n' +
    'xref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
    'trailer << /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF\n',
  'utf8'
);

let passed = 0;
let failed = 0;
let skipped = 0;
const runtimeErrors = [];

function pass(title, detail = '') {
  passed++;
  console.log(`✅ ${title}${detail ? ` — ${detail}` : ''}`);
}

function fail(title, detail = '') {
  failed++;
  console.error(`❌ ${title}${detail ? ` — ${detail}` : ''}`);
}

function skip(title, detail = '') {
  skipped++;
  console.log(`⏭️  ${title}${detail ? ` — ${detail}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function saveFailureShot(page, name) {
  if (!page || page.isClosed()) return;
  try {
    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
    const safe = name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60);
    const file = path.join(ARTIFACTS_DIR, `fail_${safe}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.error(`   📸 Скриншот ошибки: ${path.relative(process.cwd(), file)}`);
  } catch {
    // Игнорируем ошибку скриншота
  }
}

async function step(title, fn, pageForShot = null) {
  try {
    const detail = await fn();
    pass(title, typeof detail === 'string' ? detail : '');
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    fail(title, msg);
    if (pageForShot) await saveFailureShot(pageForShot, title);
    return false;
  }
}

function attachPageGuards(page, label) {
  page.on('pageerror', (err) => {
    runtimeErrors.push(`[${label}] pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (
      /Hydration|did not match|Minified React error|Uncaught/i.test(text)
    ) {
      runtimeErrors.push(`[${label}] console.error: ${text}`);
    }
  });
  page.on('response', (res) => {
    if (res.url().startsWith(BASE_URL) && res.status() >= 500) {
      runtimeErrors.push(`[${label}] HTTP ${res.status()} ${res.url()}`);
    }
  });
}

async function assertNoOverflow(page, routeLabel) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    scrollWidth <= innerWidth + 2,
    `${routeLabel}: горизонтальный скролл (${scrollWidth}px > ${innerWidth}px)`
  );
}

async function assertImagesLoaded(page, selector) {
  const imgs = page.locator(selector);
  const count = await imgs.count();
  assert(count > 0, `Картинки "${selector}" не найдены`);
  for (let i = 0; i < count; i++) {
    const ok = await imgs.nth(i).evaluate((el) => {
      const img = el;
      return Boolean(img.complete && img.naturalWidth > 0);
    });
    assert(ok, `Картинка #${i + 1} (${selector}) не загрузилась`);
  }
  return count;
}

// Рисуем читаемое «рукописное» решение на canvas в браузере (для реального теста сжатия + Vision)
async function buildReadableMathPng(page) {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 300;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);

    // Клетка тетради
    ctx.strokeStyle = '#DCEBFF';
    ctx.lineWidth = 1;
    for (let x = 0; x < c.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }
    for (let y = 0; y < c.height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(c.width, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('Reshenie:', 42, 74);
    ctx.fillText('1) 20 : 5 = 4', 42, 134);
    ctx.fillText('2) 4 * 2 = 8', 42, 192);
    ctx.fillText('Otvet: 8', 42, 250);

    return c.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

async function run() {
  console.log(`=== АВТОНОМНЫЙ PLAYWRIGHT-РОБОТ MATHHUB (${BASE_URL}) ===\n`);

  // 0. Проверяем доступность сервера
  try {
    const res = await fetch(`${BASE_URL}/login`, { signal: AbortSignal.timeout(5000) });
    assert(res.ok, `HTTP ${res.status}`);
  } catch (err) {
    console.error(
      `❌ Сервер не отвечает на ${BASE_URL}.\n` +
        'Запусти собранный проект в первом окне консоли:\n' +
        '  cmd /c "set NODE_TLS_REJECT_UNAUTHORIZED=0&& npm run start"\n' +
        `Причина: ${err.message}`
    );
    process.exit(1);
  }

  const stamp = Date.now();
  const suffix = String(stamp).slice(-4);

  // Ресурсы для гарантированной очистки в finally
  const cleanupUserIds = [];
  const cleanupClassIds = [];
  let tempCourseId = null;
  let regularTopicId = null;
  let examTopicId = null;
  let pdfStoragePath = null;

  let browser = null;
  let webkitBrowser = null;

  try {
    browser = await chromium.launch({ headless: !HEADED });

    /* ========================================================================
       ПОДГОТОВКА ИЗОЛИРОВАННОГО СТЕНДА В БД
       ======================================================================== */
    const teacherEmail = `robot_teacher_${stamp}@mathhub.local`;
    const teacherPassword = `RobotT_${stamp}!`;
    const { data: tAuth, error: tErr } = await admin.auth.admin.createUser({
      email: teacherEmail,
      password: teacherPassword,
      email_confirm: true,
      user_metadata: { full_name: 'Учитель Робот' },
    });
    if (tErr || !tAuth?.user) {
      throw new Error(`Не удалось создать учителя: ${tErr?.message}`);
    }
    const teacherId = tAuth.user.id;
    cleanupUserIds.push(teacherId);

    await admin.from('profiles').upsert({
      id: teacherId,
      full_name: 'Учитель Робот',
      role: 'teacher',
      grade_number: null,
      class_name: '',
    });

    const classACode = `5R1-${suffix}`;
    const classBCode = `5R2-${suffix}`;
    const [{ data: classA }, { data: classB }] = await Promise.all([
      admin
        .from('classrooms')
        .insert({
          name: `5 «Р1-${suffix.slice(-2)}»`,
          grade_number: 5,
          join_code: classACode,
          teacher_id: teacherId,
        })
        .select()
        .single(),
      admin
        .from('classrooms')
        .insert({
          name: `5 «Р2-${suffix.slice(-2)}»`,
          grade_number: 5,
          join_code: classBCode,
          teacher_id: teacherId,
        })
        .select()
        .single(),
    ]);
    cleanupClassIds.push(classA.id, classB.id);

    // Временный курс + 2 темы (обычная со слайдами и PDF + СОР/СОЧ)
    const courseSlug = `robot-course-${stamp}`;
    const { data: courseRow, error: cErr } = await admin
      .from('courses')
      .insert({
        slug: courseSlug,
        grade_number: 5,
        subject: 'Математика',
        title: `Тест Робота ${suffix}`,
        academic_year: '2026-2027',
        total_hours: 2,
        is_published: true,
      })
      .select()
      .single();
    if (cErr || !courseRow) throw new Error(`Ошибка создания курса: ${cErr?.message}`);
    tempCourseId = courseRow.id;

    const [{ data: regTopic }, { data: exTopic }] = await Promise.all([
      admin
        .from('topics')
        .insert({
          course_id: tempCourseId,
          order_index: 1,
          quarter: 1,
          section: 'Раздел Робота',
          title: 'Проверка стенда',
          theory_md: '### Стенд\nТестовый конспект для робота.',
          slides: [
            {
              id: 'rb-s1',
              type: 'intro',
              title: 'Старт проверки',
              body_md: 'Проверяем плеер слайдов и формулу $6 \\cdot 7 = 42$.',
            },
            {
              id: 'rb-s2',
              type: 'quiz',
              title: 'Мини-квиз',
              body_md: 'Сколько будет $6 \\cdot 7$?',
              quiz_options: ['36', '42', '48', '49'],
              quiz_correct_index: 1,
              quiz_explanation: 'Верно: $6 \\cdot 7 = 42$.',
            },
          ],
          sim_type: 'percent_grid',
          is_assessment: false,
          value_key: 'adal',
          value_example: 'В классе 20 учеников, 2/5 из них занимаются шахматами.',
        })
        .select()
        .single(),
      admin
        .from('topics')
        .insert({
          course_id: tempCourseId,
          order_index: 2,
          quarter: 1,
          section: 'Раздел Робота',
          title: 'СОР №1 (Робот)',
          theory_md: 'Проверочная работа.',
          sim_type: 'arithmetic',
          is_assessment: true,
          value_key: 'adal',
          value_example: '',
        })
        .select()
        .single(),
    ]);
    regularTopicId = regTopic.id;
    examTopicId = exTopic.id;

    // Загружаем настоящий PDF в lesson-materials и прикрепляем к уроку
    pdfStoragePath = `${regularTopicId}/robot_doc_${stamp}.pdf`;
    await admin.storage
      .from('lesson-materials')
      .upload(pdfStoragePath, TINY_PDF, { contentType: 'application/pdf' });
    const { data: pdfPub } = admin.storage
      .from('lesson-materials')
      .getPublicUrl(pdfStoragePath);
    await admin.from('materials').insert({
      topic_id: regularTopicId,
      kind: 'pdf',
      title: 'Тестовый PDF-файл',
      description: 'Проверка встроенного PDF-просмотра без sandbox',
      url: pdfPub.publicUrl,
      storage_path: pdfStoragePath,
      file_name: 'robot_doc.pdf',
    });

    // Задания: обычная тема (input + open) и СОР/СОЧ (test + input)
    const [{ data: hwInput }, { data: hwOpen }, { data: exTest }, { data: exInput }] =
      await Promise.all([
        admin
          .from('homework_tasks')
          .insert({
            topic_id: regularTopicId,
            order_index: 1,
            type: 'input',
            difficulty: 'base',
            question_md: 'Вычислите $6 \\cdot 7$',
            options: [],
            points: 2,
          })
          .select()
          .single(),
        admin
          .from('homework_tasks')
          .insert({
            topic_id: regularTopicId,
            order_index: 2,
            type: 'open',
            difficulty: 'pro',
            question_md: 'Найдите $\\frac{2}{5}$ от числа $20$ и прикрепите фото решения.',
            options: [],
            points: 3,
          })
          .select()
          .single(),
        admin
          .from('homework_tasks')
          .insert({
            topic_id: examTopicId,
            order_index: 1,
            type: 'test',
            difficulty: 'base',
            question_md: 'СЕКРЕТ_СОР_1: Чему равно $3 \\cdot 5$?',
            options: ['10', '15', '20', '25'],
            points: 2,
          })
          .select()
          .single(),
        admin
          .from('homework_tasks')
          .insert({
            topic_id: examTopicId,
            order_index: 2,
            type: 'input',
            difficulty: 'standard',
            question_md: 'СЕКРЕТ_СОР_2: Чему равно $6 \\cdot 7$?',
            options: [],
            points: 2,
          })
          .select()
          .single(),
      ]);

    await admin.from('homework_answer_keys').insert([
      { task_id: hwInput.id, correct_answer: '42', solution_hint: 'Таблица умножения.' },
      { task_id: exTest.id, correct_answer: '15', solution_hint: '' },
      { task_id: exInput.id, correct_answer: '42', solution_hint: '' },
    ]);

    // Поднимаем два основных изолированных браузерных контекста: Учитель и Ученик
    const teacherCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      ignoreHTTPSErrors: true,
      acceptDownloads: true,
    });
    const teacherPage = await teacherCtx.newPage();
    attachPageGuards(teacherPage, 'teacher');

    const studentCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      ignoreHTTPSErrors: true,
    });
    const studentPage = await studentCtx.newPage();
    attachPageGuards(studentPage, 'student');

    /* ========================================================================
       БЛОК 1: АВТОРИЗАЦИЯ, РЕГИСТРАЦИЯ, BULK PIN И ПЕРЕВОД МЕЖДУ КЛАССАМИ
       ======================================================================== */
    console.log('--- 1. Вход, регистрация (classCode + inviteCode), QR-PIN и перевод классов ---');

    await step(
      'Вход учителя через UI /login (вкладка Email)',
      async () => {
        await teacherPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await teacherPage.getByRole('button', { name: '📧 Email' }).click();
        await teacherPage
          .locator('input[placeholder="teacher@school.kz"]')
          .fill(teacherEmail);
        await teacherPage
          .locator('input[placeholder="••••••••"]')
          .fill(teacherPassword);
        await teacherPage.getByRole('button', { name: /^Войти$/ }).click();
        await teacherPage.waitForURL('**/today', { timeout: 15000 });
        await teacherPage.getByText('👨‍🏫 Учитель').waitFor({ timeout: 10000 });
        return 'редирект на /today';
      },
      teacherPage
    );

    // Массовое создание 2 учеников через UI журнала (включая тест CSV-инъекции +Формула)
    let studentLogin = '';
    let studentPin = '';
    let studentId = '';

    await step(
      'Создание учеников списком в /teacher/journal (включая имя с "+" для CSV-теста)',
      async () => {
        await teacherPage.goto(`${BASE_URL}/teacher/journal`, {
          waitUntil: 'networkidle',
        });
        await teacherPage.getByRole('button', { name: /Классы и ученики/ }).click();
        const bulkTextarea = teacherPage.locator('textarea[placeholder*="Серикбай"]');
        await bulkTextarea.fill('Тимур Роботов\n+Тест Формула');

        const bulkRespPromise = teacherPage.waitForResponse(
          (r) =>
            r.url().includes('/api/teacher/bulk-students') &&
            r.request().method() === 'POST'
        );
        await teacherPage
          .getByRole('button', { name: /\+ Создать аккаунты и PIN-коды/ })
          .click();
        const bulkResp = await bulkRespPromise;
        assert(bulkResp.status() === 200, `HTTP ${bulkResp.status()}`);
        const bulkJson = await bulkResp.json();
        assert(bulkJson.created?.length === 2, `Ожидалось 2, создано ${bulkJson.created?.length}`);

        for (const st of bulkJson.created) {
          cleanupUserIds.push(st.id);
          if (st.full_name === 'Тимур Роботов') {
            studentId = st.id;
            studentLogin = st.login_username;
            studentPin = st.pin_code;
          }
        }
        assert(studentId && studentLogin && studentPin, 'Не найдены данные Тимура');
        return `логин=${studentLogin}, PIN=${studentPin}`;
      },
      teacherPage
    );

    await step(
      'Перевод ученика в другой класс и обратно через UI (PATCH /api/teacher/classes)',
      async () => {
        const studentRow = teacherPage
          .locator('div.py-3', { hasText: 'Тимур Роботов' })
          .first();
        const clsSelect = studentRow.locator('select');

        const patch1 = teacherPage.waitForResponse(
          (r) =>
            r.url().includes('/api/teacher/classes') &&
            r.request().method() === 'PATCH'
        );
        await clsSelect.selectOption(classB.id);
        const r1 = await patch1;
        assert(r1.status() === 200, `Перевод в B: HTTP ${r1.status()}`);

        const [{ data: profAfter }, { data: cardAfter }] = await Promise.all([
          admin.from('profiles').select('classroom_id').eq('id', studentId).single(),
          admin
            .from('student_access_cards')
            .select('classroom_id')
            .eq('student_id', studentId)
            .single(),
        ]);
        assert(
          profAfter?.classroom_id === classB.id && cardAfter?.classroom_id === classB.id,
          'classroom_id не обновился синхронно в profiles и student_access_cards'
        );

        // Возвращаем в classA (чтобы был на карточках A4)
        const patch2 = teacherPage.waitForResponse(
          (r) =>
            r.url().includes('/api/teacher/classes') &&
            r.request().method() === 'PATCH'
        );
        await clsSelect.selectOption(classA.id);
        assert((await patch2).status() === 200, 'Возврат в A не прошёл');
        return 'profiles + PIN-карточка перенесены синхронно';
      },
      teacherPage
    );

    await step(
      'Самостоятельная регистрация ученика по classCode через UI (/login → ✨ Создать)',
      async () => {
        const regCtx = await browser.newContext({ ignoreHTTPSErrors: true });
        const regPage = await regCtx.newPage();
        attachPageGuards(regPage, 'reg-student');
        try {
          const regEmail = `robot_self_st_${stamp}@example.com`;
          await regPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
          await regPage.getByRole('button', { name: '✨ Создать' }).click();
          await regPage
            .locator('input[placeholder="Имя и фамилия"]')
            .fill('Саморег Алия');
          await regPage.locator('input[placeholder="Email"]').fill(regEmail);
          await regPage
            .locator('input[placeholder="Пароль (минимум 6 символов)"]')
            .fill('Pass123456!');
          await regPage
            .locator('input[placeholder*="Код класса"]')
            .fill(classACode);

          const respPromise = regPage.waitForResponse(
            (r) =>
              r.url().includes('/api/auth/register') &&
              r.request().method() === 'POST'
          );
          await regPage.getByRole('button', { name: 'Зарегистрироваться' }).click();
          const resp = await respPromise;
          const json = await resp.json();
          assert(resp.status() === 200 && json.ok, `HTTP ${resp.status()} ${JSON.stringify(json)}`);

          const { data: prof } = await admin
            .from('profiles')
            .select('id, classroom_id, role')
            .eq('full_name', 'Саморег Алия')
            .eq('classroom_id', classA.id)
            .maybeSingle();
          assert(prof?.id && prof.role === 'student', 'Профиль не привязался к классу по коду');
          cleanupUserIds.push(prof.id);
          return `привязана к ${classA.name} (confirm=${Boolean(json.needsEmailConfirmation)})`;
        } finally {
          await regCtx.close();
        }
      }
    );

    if (TEACHER_INVITE_CODE) {
      await step(
        'Регистрация учителя по TEACHER_INVITE_CODE (неверный → 403, верный → 200)',
        async () => {
          const badRes = await fetch(`${BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fullName: 'Фейк Учитель',
              email: `robot_bad_t_${stamp}@example.com`,
              password: 'Password123!',
              role: 'teacher',
              inviteCode: 'WRONG-INVITE-CODE-000',
            }),
          });
          assert(badRes.status === 403, `На неверный код ожидался 403, получен ${badRes.status}`);

          const goodEmail = `robot_reg_t_${stamp}@example.com`;
          const goodRes = await fetch(`${BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fullName: 'Инвайт Учитель',
              email: goodEmail,
              password: 'Password123!',
              role: 'teacher',
              inviteCode: TEACHER_INVITE_CODE,
            }),
          });
          const goodJson = await goodRes.json();
          assert(
            goodRes.status === 200 && goodJson.ok && goodJson.role === 'teacher',
            `HTTP ${goodRes.status} ${JSON.stringify(goodJson)}`
          );

          const { data: prof } = await admin
            .from('profiles')
            .select('id, role')
            .eq('full_name', 'Инвайт Учитель')
            .eq('role', 'teacher')
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle();
          assert(prof?.id, 'Профиль нового учителя не найден');
          cleanupUserIds.push(prof.id);
          return '403 на чужой код, 200 на верный';
        }
      );
    } else {
      skip('Регистрация учителя по TEACHER_INVITE_CODE', 'код не задан в .env.local');
    }

    await step(
      'Вход ученика по QR-ссылке (/login?u=...) + PIN-код',
      async () => {
        await studentPage.goto(
          `${BASE_URL}/login?u=${encodeURIComponent(studentLogin)}`,
          { waitUntil: 'networkidle' }
        );
        const loginInput = studentPage.locator('input[placeholder="Например: aliya5a"]');
        const prefilled = await loginInput.inputValue();
        assert(
          prefilled === studentLogin,
          `Автоподстановка QR-логина не сработала: "${prefilled}" ≠ "${studentLogin}"`
        );

        await studentPage.locator('input[placeholder="••••"]').fill(studentPin);
        await studentPage.getByRole('button', { name: 'Войти на урок →' }).click();
        await studentPage.waitForURL('**/today', { timeout: 15000 });
        await studentPage.getByText('Привет, Тимур!').waitFor({ timeout: 10000 });
        return 'автоподстановка логина и вход по PIN работают';
      },
      studentPage
    );

    /* ========================================================================
       БЛОК 2: ВСЕ 5 ТЕМ ОФОРМЛЕНИЯ + АУДИТ ВЁРСТКИ (ПК + МОБИЛЬНЫЙ)
       ======================================================================== */
    console.log('\n--- 2. 5 тем оформления и аудит вёрстки (ПК + телефон 390×844) ---');

    await step(
      'Переключение всех 5 тем (ocean, chalk, sunset, comic, cosmos) + сохранение после F5',
      async () => {
        const themes = [
          ['chalk', 'Школьная доска'],
          ['sunset', 'Тёплый закат'],
          ['comic', 'Комикс-зин'],
          ['cosmos', 'Кибер-космос'],
          ['ocean', 'Океанское стекло'],
        ];

        for (const [id, label] of themes) {
          await studentPage.locator('button[title^="Мир оформления:"]').click();
          await studentPage
            .locator('.theme-popover button', { hasText: label })
            .click();
          const attr = await studentPage.evaluate(() =>
            document.documentElement.getAttribute('data-theme')
          );
          assert(attr === id, `Ожидалась тема ${id}, получена ${attr}`);
          await assertNoOverflow(studentPage, `/today (${id})`);
        }

        // Проверяем сохранение cosmos после перезагрузки
        await studentPage.locator('button[title^="Мир оформления:"]').click();
        await studentPage
          .locator('.theme-popover button', { hasText: 'Кибер-космос' })
          .click();
        await studentPage.reload({ waitUntil: 'networkidle' });
        const afterReload = await studentPage.evaluate(() =>
          document.documentElement.getAttribute('data-theme')
        );
        assert(afterReload === 'cosmos', `После F5 тема слетела на ${afterReload}`);

        // Возвращаем ocean
        await studentPage.locator('button[title^="Мир оформления:"]').click();
        await studentPage
          .locator('.theme-popover button', { hasText: 'Океанское стекло' })
          .click();
        return 'все 5 миров переключились без переполнения';
      },
      studentPage
    );

    await step(
      'Мобильная вёрстка (390×844) основных страниц без горизонтального скролла',
      async () => {
        const mobCtx = await browser.newContext({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
          ignoreHTTPSErrors: true,
        });
        const mobPage = await mobCtx.newPage();
        attachPageGuards(mobPage, 'mobile-audit');
        try {
          for (const url of ['/today', '/courses', '/courses/math-5', '/simulators', '/arena']) {
            await mobPage.goto(`${BASE_URL}${url}`, { waitUntil: 'networkidle' });
            await assertNoOverflow(mobPage, `mobile ${url}`);
          }
          return '5 страниц прошли мобильную проверку';
        } finally {
          await mobCtx.close();
        }
      }
    );

    /* ========================================================================
       БЛОК 3: УРОК, СЛАЙДЫ, PDF, МАТ-КЛАВИАТУРА, ФОТО ТЕТРАДИ (STORAGE RLS + VISION)
       ======================================================================== */
    console.log('\n--- 3. Слайды, PDF-просмотр, MathKeyboardDock, фото тетради (RLS + Vision) ---');

    await step(
      'Плеер слайдов (квиз → звезда) + PDF-модалка через <object> без sandbox',
      async () => {
        await studentPage.goto(
          `${BASE_URL}/courses/${courseSlug}?topic=${regularTopicId}`,
          { waitUntil: 'networkidle' }
        );

        // Открываем прикреплённый PDF
        await studentPage.getByRole('button', { name: '👁️ Смотреть здесь' }).click();
        const pdfObj = studentPage.locator('object[type="application/pdf"]');
        await pdfObj.waitFor({ state: 'visible', timeout: 8000 });
        const iframeCount = await studentPage.locator('iframe[sandbox]').count();
        assert(iframeCount === 0, 'PDF открылся в iframe[sandbox] вместо <object>');
        await studentPage.keyboard.press('Escape');
        await pdfObj.waitFor({ state: 'hidden', timeout: 5000 });

        // Листаем слайды → решаем мини-квиз → завершаем слайды
        await studentPage.getByRole('button', { name: 'Дальше →' }).click();
        await studentPage.getByRole('button', { name: /\b42\b/ }).click();
        await studentPage.getByText('🎉 Точно в цель!').waitFor({ timeout: 5000 });
        await studentPage.getByRole('button', { name: '⭐ Завершить слайды' }).click();
        await studentPage
          .getByText('🏆 Звезда за теорию зажжена!')
          .waitFor({ timeout: 8000 });
        return 'PDF <object> + квиз + звезда слайдов';
      },
      studentPage
    );

    await step(
      'MathKeyboardDock (ввод "42", кнопка АБВ → inputmode="text") + автопроверка ДЗ',
      async () => {
        await studentPage
          .locator('nav button', { hasText: /ДЗ/ })
          .first()
          .click();

        const mathInput = studentPage
          .locator('input[placeholder*="Введи ответ"]')
          .first();
        await mathInput.waitFor({ state: 'visible', timeout: 10000 });
        await mathInput.click();

        const dock = studentPage.locator('[data-math-keyboard="true"]');
        await dock.waitFor({ state: 'visible', timeout: 5000 });
        await dock.locator('button', { hasText: /^4$/ }).click();
        await dock.locator('button', { hasText: /^2$/ }).click();
        assert((await mathInput.inputValue()) === '42', 'Клавиатура не ввела "42"');

        // Проверка кнопки АБВ (мгновенное переключение inputmode без setTimeout)
        await dock.locator('button', { hasText: /^АБВ$/ }).click();
        await dock.waitFor({ state: 'hidden', timeout: 5000 });
        const modeAttr = await mathInput.getAttribute('inputmode');
        assert(modeAttr === 'text', `Ожидался inputmode="text", получен "${modeAttr}"`);

        await studentPage.getByRole('button', { name: /^Проверить$/ }).click();
        await studentPage
          .getByText('✓ Верно! Начислено 2 б.')
          .waitFor({ timeout: 10000 });
        return 'виртуальная клавиатура + АБВ + 2/2 б.';
      },
      studentPage
    );

    await step(
      'Загрузка реального PNG-фото от имени ученика (compressImageFile + Storage RLS)',
      async () => {
        const pngBuffer = await buildReadableMathPng(studentPage);
        const fileInput = studentPage.locator('input[type="file"][accept="image/*"]');

        await fileInput.setInputFiles({
          name: 'notebook_solution.png',
          mimeType: 'image/png',
          buffer: pngBuffer,
        });

        await studentPage
          .getByText('⏳ Решение отправлено и ожидает проверки учителя.')
          .waitFor({ timeout: 15000 });
        await studentPage
          .locator('img[alt="Фото решения"]')
          .waitFor({ state: 'visible', timeout: 10000 });
        await assertImagesLoaded(studentPage, 'img[alt="Фото решения"]');

        const { data: sub } = await admin
          .from('submissions')
          .select('id, photo_path, status')
          .eq('task_id', hwOpen.id)
          .eq('student_id', studentId)
          .single();
        assert(
          sub?.photo_path && sub.photo_path.startsWith(`${studentId}/`),
          `Фото не записалось в Storage/БД: ${JSON.stringify(sub)}`
        );
        return `загружено в ${sub.photo_path}`;
      },
      studentPage
    );

    await step(
      'Учитель в /teacher/submissions: просмотр фото + Gemini Vision + выставление балла',
      async () => {
        await teacherPage.goto(`${BASE_URL}/teacher/submissions`, {
          waitUntil: 'networkidle',
        });
        await teacherPage.getByText('Тимур Роботов').waitFor({ timeout: 10000 });
        await assertImagesLoaded(teacherPage, 'img[alt^="Решение "]');

        let aiNote = 'без ИИ (--skip-ai)';
        if (!SKIP_AI) {
          await teacherPage
            .getByRole('button', { name: /Распознать фото с ИИ/ })
            .click();
          await teacherPage
            .getByText('✨ Черновик проверки ИИ')
            .waitFor({ timeout: 55000 });
          await teacherPage
            .getByRole('button', { name: /Подставить балл и комментарий/ })
            .click();
          aiNote = 'Gemini Vision распознал PNG';
        }

        await teacherPage.getByRole('button', { name: /Поставить балл/ }).click();
await teacherPage.getByRole('button', { name: '✓ Проверенные' }).click();
await teacherPage.getByText('✓ Оценено:').waitFor({ timeout: 10000 });
        return `${aiNote} + оценка сохранена`;
      },
      teacherPage
    );

    /* ========================================================================
       БЛОК 4: ПОЛНЫЙ ЦИКЛ СОР / СОЧ В БРАУЗЕРЕ (ГОСТЬ, СТАРТ, АВТОСЕЙВ, F5, СДАЧА)
       ======================================================================== */
    console.log('\n--- 4. СОР/СОЧ в браузере: защита от гостя, таймер, автосейв и F5 ---');

    await step('Защита СОР/СОЧ: гость не видит условия заданий', async () => {
      const guestCtx = await browser.newContext({ ignoreHTTPSErrors: true });
      const guestPage = await guestCtx.newPage();
      attachPageGuards(guestPage, 'guest-exam');
      try {
        await guestPage.goto(
          `${BASE_URL}/courses/${courseSlug}?topic=${examTopicId}&tab=homework`,
          { waitUntil: 'networkidle' }
        );
        await guestPage
          .getByText('Войди в аккаунт класса, чтобы открыть СОР / СОЧ')
          .waitFor({ timeout: 10000 });
        const bodyText = await guestPage.locator('body').innerText();
        assert(!bodyText.includes('СЕКРЕТ_СОР_1'), 'УТЕЧКА: гость видит условие СОР!');
        return 'условия скрыты, показан экран входа';
      } finally {
        await guestCtx.close();
      }
    });

    await step(
      'СОР/СОЧ ученика: скрытие до старта → старт → ввод → автосейв → F5 → сдача → lock',
      async () => {
        await studentPage.goto(
          `${BASE_URL}/courses/${courseSlug}?topic=${examTopicId}&tab=homework`,
          { waitUntil: 'networkidle' }
        );

        const startBtn = studentPage.getByRole('button', { name: /Начать СОР \/ СОЧ/ });
        await startBtn.waitFor({ state: 'visible', timeout: 10000 });
        const beforeText = await studentPage.locator('body').innerText();
        assert(!beforeText.includes('СЕКРЕТ_СОР_1'), 'Условия видны до нажатия старта');

        await startBtn.click();
        await studentPage.getByText('СЕКРЕТ_СОР_1').waitFor({ timeout: 10000 });

        // Отвечаем на оба задания (тест = 15, краткий = 42)
        await studentPage.getByRole('button', { name: /^15$/ }).click();
        const examInput = studentPage.locator('input[placeholder*="Введи ответ"]').first();
        await examInput.fill('42');

        // Ждём облачного автосейва (debounce 2 сек)
        await studentPage.getByText('☁️ Сохранено').waitFor({ timeout: 12000 });

        // Принудительный F5 — таймер и черновики обязаны восстановиться!
        await studentPage.reload({ waitUntil: 'networkidle' });
        await studentPage.getByText('СЕКРЕТ_СОР_1').waitFor({ timeout: 10000 });
        const restoredVal = await studentPage
          .locator('input[placeholder*="Введи ответ"]')
          .first()
          .inputValue();
        assert(
          restoredVal === '42',
          `После F5 черновик не восстановился: "${restoredVal}"`
        );

        // Сдаём работу через кастомный FeedbackHost-диалог
        await studentPage.getByRole('button', { name: /📤 Сдать работу/ }).click();
        const dialog = studentPage.locator('[role="dialog"]');
        await dialog.waitFor({ state: 'visible', timeout: 5000 });
        await dialog.getByRole('button', { name: /Сдать работу/ }).click();

        await studentPage
          .getByText('🏁 Работа СОР / СОЧ успешно сдана!')
          .waitFor({ timeout: 15000 });
        await studentPage.getByText('Итог: 4 / 4 б.').waitFor({ timeout: 8000 });

        const lockedDisabled = await studentPage
          .locator('input[placeholder*="Введи ответ"]')
          .first()
          .isDisabled();
        assert(lockedDisabled, 'После сдачи СОР/СОЧ поле ввода не заблокировалось');
        return 'облачный автосейв + F5 + 4/4 б. + блокировка';
      },
      studentPage
    );

    /* ========================================================================
       БЛОК 5: ИНТЕРАКТИВНАЯ ДОСКА (CANVAS ПИКСЕЛИ, ЛИНЕЙКА, ШТОРКА, СОХРАНЕНИЕ)
       ======================================================================== */
    console.log('\n--- 5. Интерактивная доска (Canvas, приборы, localStorage, экспорт) ---');

    await step(
      'Доска BoardDrawOverlay: рисование на Canvas, линейка, шторка и сохранение в материалы',
      async () => {
        await teacherPage.goto(
          `${BASE_URL}/courses/${courseSlug}?topic=${regularTopicId}`,
          { waitUntil: 'networkidle' }
        );
        await teacherPage.getByRole('button', { name: '🖥️ Доска' }).click();
        await teacherPage.locator('.mathboard-ui').waitFor({ state: 'visible', timeout: 10000 });

        const mainCanvas = teacherPage.locator('.mathboard-ui canvas').nth(0);
        const liveCanvas = teacherPage.locator('.mathboard-ui canvas').nth(1);
        await liveCanvas.waitFor({ state: 'visible', timeout: 8000 });

        const beforeData = await mainCanvas.evaluate((c) => c.toDataURL());
        const box = await liveCanvas.boundingBox();
        assert(box && box.width > 200 && box.height > 200, 'Некорректный размер холста');

        // Рисуем линию по холсту
        await teacherPage.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
        await teacherPage.mouse.down();
        await teacherPage.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, {
          steps: 12,
        });
        await teacherPage.mouse.up();

        // Ждём отрисовки и debounce сохранения (400ms)
        await teacherPage.waitForTimeout(600);
        const afterData = await mainCanvas.evaluate((c) => c.toDataURL());
        assert(beforeData !== afterData, 'Штрих не отрисовался на основном Canvas');

        const storedRaw = await teacherPage.evaluate((tid) => {
          const suffix = `_${tid}`;
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key && key.startsWith('mathhub_board_v3_') && key.endsWith(suffix)) {
              return window.localStorage.getItem(key);
            }
          }
          return null;
        }, regularTopicId);
        const stored = storedRaw ? JSON.parse(storedRaw) : null;
        assert(
          stored?.pages?.[0]?.elements?.length >= 1,
          'Элемент доски не сохранился в localStorage'
        );

        // Проверяем линейку и шторку
        const moreBtn = teacherPage.locator('button[title="Приборы, задача и сохранение"]');
        await moreBtn.click();
        await teacherPage.getByRole('button', { name: 'Линейка' }).click();
        await teacherPage
          .locator('button[title="Убрать линейку"]')
          .waitFor({ state: 'visible', timeout: 5000 });
        await teacherPage.locator('button[title="Убрать линейку"]').click();

        await moreBtn.click();
        await teacherPage.getByRole('button', { name: 'Шторка' }).click();
        await teacherPage.getByText('Скрытая область доски').waitFor({ timeout: 5000 });
        await teacherPage.locator('button[title="Убрать шторку"]').click();

        // Сохраняем лист доски в «Материалы к уроку»
        await moreBtn.click();
        await teacherPage.getByRole('button', { name: /Сохранить в материалы/ }).click();
        await teacherPage
          .getByText('Лист добавлен в «Материалы к уроку»')
          .waitFor({ timeout: 15000 });

        await teacherPage.locator('button[title="Закрыть доску"]').click();
        await teacherPage.locator('.mathboard-ui').waitFor({ state: 'hidden', timeout: 5000 });
        return 'пиксели Canvas + localStorage + приборы + PNG в материалах';
      },
      teacherPage
    );

    /* ========================================================================
       БЛОК 6: ЖИВАЯ АРЕНА В ДВУХ БРАУЗЕРАХ (SUPABASE REALTIME BROADCAST)
       ======================================================================== */
    console.log('\n--- 6. Живая Арена в двух браузерах (Учитель + Ученик Realtime) ---');

    await step(
      'Арена: лобби + QR → вход ученика → бой → синхронизация удара → финал',
      async () => {
        await teacherPage.goto(`${BASE_URL}/arena`, { waitUntil: 'networkidle' });
        await teacherPage.getByRole('button', { name: /Запустить Арену/ }).click();
        await teacherPage.getByRole('button', { name: /Супер-блиц/ }).click();
        await teacherPage.getByRole('button', { name: /Открыть лобби/ }).click();

        await teacherPage.getByText('Эфир активен').waitFor({ timeout: 15000 });
        const codeText = (
          await teacherPage.locator('.font-mono.text-6xl').innerText()
        ).replace(/\D/g, '');
        assert(codeText.length === 4, `Некорректный код Арены: "${codeText}"`);
        await assertImagesLoaded(teacherPage, `img[alt="QR ${codeText}"]`);

        // Ученик входит по коду во втором браузере
        await studentPage.goto(`${BASE_URL}/arena?code=${codeText}`, {
          waitUntil: 'networkidle',
        });
        await studentPage.getByRole('button', { name: /Войти на Арену!/ }).click();
        await studentPage.getByText('Ты в игре!').waitFor({ timeout: 15000 });

        // Учитель видит ученика в комнате и начинает бой
        await teacherPage.getByText('Тимур Роботов').waitFor({ timeout: 15000 });
        await teacherPage.getByRole('button', { name: /Начать бой!/ }).click();

        // Ученик получает карточку и нажимает ответ
        await studentPage.getByText('1 попытка').waitFor({ timeout: 15000 });
        const tfBtn = studentPage.getByRole('button', { name: '✅ Верно!' });
        const duelBtn = studentPage.getByRole('button', { name: '⬅️ А больше' });
        if (await tfBtn.isVisible().catch(() => false)) {
          await tfBtn.click();
        } else if (await duelBtn.isVisible().catch(() => false)) {
          await duelBtn.click();
        } else {
          await studentPage
            .locator('.grid.grid-cols-1.sm\\:grid-cols-2 button')
            .first()
            .click();
        }

        // Проверяем, что событие боя долетело в ленту учителя
        const feedCard = teacherPage.locator('div', { hasText: '💥 Лента боя' }).first();
        await feedCard.getByText('Тимур Роботов').waitFor({ timeout: 12000 });

        // Учитель завершает бой — оба переходят на финал
        await teacherPage.getByRole('button', { name: /^Завершить$/ }).click();
        await teacherPage.getByText(/повержен|Время вышло|Баттл завершён/).waitFor({
          timeout: 10000,
        });
        await studentPage.getByText(/Выйти из Арены/).waitFor({ timeout: 10000 });
        return `комната ${codeText}, Realtime-синхронизация подтверждена`;
      },
      teacherPage
    );

    /* ========================================================================
       БЛОК 7: ТАЧ-ПРОТЯЖКА PERCENTGRIDSIM (CHROMIUM + WEBKIT/SAFARI) И ЖИВЫЕ СЦЕНЫ
       ======================================================================== */
    console.log('\n--- 7. Тач-протяжка PercentGridSim (Chromium + WebKit) и LiveLessonScenes ---');

    async function testPercentTouchDrag(engineBrowser, engineName) {
      const ctx = await engineBrowser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        ignoreHTTPSErrors: true,
      });
      const page = await ctx.newPage();
      attachPageGuards(page, `${engineName}-touch`);
      try {
        await page.goto(`${BASE_URL}/simulators?sim=percent_grid`, {
          waitUntil: 'networkidle',
        });
        await assertNoOverflow(page, `${engineName} /simulators`);
        await page.getByRole('button', { name: 'Очистить' }).click();

        // Непрерывная тач-протяжка по клеткам 0..4 через elementFromPoint
        const painted = await page.evaluate(() => {
          const grid = document.querySelector('.grid.grid-cols-10.touch-none');
          const c0 = document.querySelector('[data-cell-idx="0"]');
          if (!grid || !c0) return -1;

          const r0 = c0.getBoundingClientRect();
          c0.dispatchEvent(
            new PointerEvent('pointerdown', {
              bubbles: true,
              clientX: r0.left + r0.width / 2,
              clientY: r0.top + r0.height / 2,
              pointerType: 'touch',
              pointerId: 1,
              buttons: 1,
            })
          );

          for (let i = 1; i <= 4; i++) {
            const cell = document.querySelector(`[data-cell-idx="${i}"]`);
            if (!cell) continue;
            const r = cell.getBoundingClientRect();
            grid.dispatchEvent(
              new PointerEvent('pointermove', {
                bubbles: true,
                clientX: r.left + r.width / 2,
                clientY: r.top + r.height / 2,
                pointerType: 'touch',
                pointerId: 1,
                buttons: 1,
              })
            );
          }

          window.dispatchEvent(
            new PointerEvent('pointerup', {
              bubbles: true,
              pointerType: 'touch',
              pointerId: 1,
            })
          );
          return 5;
        });

        assert(painted === 5, 'Не найдена сетка 10×10');
        await page.getByText('5%').first().waitFor({ timeout: 5000 });
        return 'протяжка 5 клеток (0→4) = 5%';
      } finally {
        await ctx.close();
      }
    }

    await step('PercentGridSim тач-протяжка (Chromium mobile)', () =>
      testPercentTouchDrag(browser, 'chromium')
    );

    // Проверка на движке Safari (WebKit)
    try {
      webkitBrowser = await webkit.launch({ headless: true });
    } catch {
      webkitBrowser = null;
    }

    if (webkitBrowser) {
      await step('PercentGridSim тач-протяжка + вёрстка (WebKit / движок Safari)', () =>
        testPercentTouchDrag(webkitBrowser, 'webkit')
      );
    } else {
      skip(
        'WebKit (движок Safari)',
        'не установлен (установи: cmd /c "set NODE_TLS_REJECT_UNAUTHORIZED=0&& npx playwright install webkit")'
      );
    }

    await step(
      'Живая сцена урока LiveLessonScenes на реальном курсе /courses/math-5',
      async () => {
        await studentPage.goto(`${BASE_URL}/courses/math-5`, {
          waitUntil: 'networkidle',
        });
        await studentPage.getByText('✨ Живой разбор').waitFor({ timeout: 10000 });
        await studentPage.getByRole('button', { name: 'Дальше →' }).click();
        return 'интерактивная сцена открылась и листается';
      },
      studentPage
    );

    /* ========================================================================
       БЛОК 8: CSV-ЭКСПОРТ (EXCEL-БЕЗОПАСНОСТЬ) + ПЕЧАТЬ КАРТОЧЕК A4 (PDF)
       ======================================================================== */
    console.log('\n--- 8. Экспорт CSV (Excel-защита) и печать карточек A4 (PDF) ---');

    await step(
      'Журнал: скачивание CSV, UTF-8 BOM и экранирование формул (+Тест Формула)',
      async () => {
        await teacherPage.goto(
          `${BASE_URL}/teacher/journal?course=${encodeURIComponent(tempCourseId)}&quarter=1`,
          { waitUntil: 'networkidle' }
        );
        const dlPromise = teacherPage.waitForEvent('download');
        await teacherPage.getByRole('button', { name: /Скачать таблицу/ }).click();
        const download = await dlPromise;
        const tmpFile = await download.path();
        assert(tmpFile, 'Файл CSV не скачался');

        const rawBytes = fs.readFileSync(tmpFile);
        assert(
          rawBytes[0] === 0xef && rawBytes[1] === 0xbb && rawBytes[2] === 0xbf,
          'В CSV отсутствует UTF-8 BOM для Excel'
        );

        const csvText = rawBytes.toString('utf8');
        assert(
          csvText.includes(`"'+Тест Формула"`),
          `CSV-инъекция не экранирована! Содержимое:\n${csvText}`
        );
        assert(
          csvText.includes('из'),
          'Формат баллов "X из Y" (защита от дат Excel) не найден в CSV'
        );
        return 'UTF-8 BOM + экранирование формул + защита от дат Excel';
      },
      teacherPage
    );

    await step(
      'Печать карточек A4 (/teacher/cards/[id]): QR-коды + print:hidden + A4 PDF',
      async () => {
        await teacherPage.goto(`${BASE_URL}/teacher/cards/${classA.id}`, {
          waitUntil: 'networkidle',
        });
        const qrCount = await assertImagesLoaded(teacherPage, 'img[alt^="QR "]');
        assert(qrCount >= 2, `Ожидалось минимум 2 QR-карточки, найдено ${qrCount}`);

        await teacherPage.emulateMedia({ media: 'print' });
        const topBarHidden = await teacherPage
          .locator('.print\\:hidden')
          .first()
          .evaluate((el) => getComputedStyle(el).display === 'none');
        assert(topBarHidden, 'Верхняя панель не скрылась в режиме печати @media print');

        const pdfBuf = await teacherPage.pdf({
          format: 'A4',
          printBackground: true,
        });
        assert(
          pdfBuf.subarray(0, 5).toString('utf8') === '%PDF-' && pdfBuf.length > 5000,
          `Сгенерирован пустой или битый PDF (${pdfBuf.length} байт)`
        );
        return `${qrCount} QR-кодов, A4 PDF (${Math.round(pdfBuf.length / 1024)} КБ)`;
      },
      teacherPage
    );

    /* ========================================================================
       ИТОГОВАЯ ПРОВЕРКА RUNTIME-ОШИБОК БРАУЗЕРА
       ======================================================================== */
    console.log('\n--- 9. Скрытые ошибки браузера (JS, React Hydration, HTTP 5xx) ---');
    if (runtimeErrors.length === 0) {
      pass('Ноль скрытых ошибок во всех браузерных сессиях');
    } else {
      fail(
        `Обнаружено скрытых ошибок: ${runtimeErrors.length}`,
        runtimeErrors.slice(0, 5).join(' | ')
      );
    }

    await teacherCtx.close();
    await studentCtx.close();
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (webkitBrowser) await webkitBrowser.close().catch(() => {});

    // Полная уборка всех тестовых данных и файлов в Storage
    const safe = async (fn) => {
      try {
        await fn();
      } catch {
        // Игнорируем вторичные ошибки очистки
      }
    };

    if (regularTopicId) {
      await safe(async () => {
        const { data: matFiles } = await admin.storage
          .from('lesson-materials')
          .list(regularTopicId, { limit: 100 });
        const paths = (matFiles || [])
          .filter((f) => f.name)
          .map((f) => `${regularTopicId}/${f.name}`);
        if (pdfStoragePath && !paths.includes(pdfStoragePath)) {
          paths.push(pdfStoragePath);
        }
        if (paths.length > 0) {
          await admin.storage.from('lesson-materials').remove(paths);
        }
      });
    }

    for (const uid of cleanupUserIds) {
      await safe(async () => {
        const { data: subFiles } = await admin.storage
          .from('student-submissions')
          .list(uid, { limit: 100 });
        const paths = (subFiles || [])
          .filter((f) => f.name)
          .map((f) => `${uid}/${f.name}`);
        if (paths.length > 0) {
          await admin.storage.from('student-submissions').remove(paths);
        }
      });
      await safe(() => admin.from('lesson_stars').delete().eq('user_id', uid));
      await safe(() => admin.from('topic_progress').delete().eq('student_id', uid));
      await safe(() => admin.from('exam_attempts').delete().eq('student_id', uid));
      await safe(() => admin.from('submissions').delete().eq('student_id', uid));
      await safe(() =>
        admin.from('rate_limits').delete().eq('key', `ai_review:${uid}`)
      );
      await safe(() => admin.auth.admin.deleteUser(uid));
    }

    if (tempCourseId) {
      await safe(() => admin.from('courses').delete().eq('id', tempCourseId));
    }
    for (const cid of cleanupClassIds) {
      await safe(() => admin.from('classrooms').delete().eq('id', cid));
    }
  }

  console.log(
    `\n=== ИТОГ РОБОТА: ✅ ${passed} пройдено · ⏭️  ${skipped} пропущено · ❌ ${failed} ошибок ===`
  );
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Критическая ошибка робота:', err);
  process.exit(1);
});