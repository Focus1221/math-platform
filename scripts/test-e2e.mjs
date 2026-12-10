import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';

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
const BASE_URL = (
  args.find((a) => a.startsWith('--url='))?.slice(6) ||
  process.env.E2E_BASE_URL ||
  'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error('❌ В .env.local не хватает ключей Supabase.');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

let passed = 0;
let failed = 0;
let skipped = 0;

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

// Авторизация через @supabase/ssr, чтобы получить точные cookie, которые читает Next.js
async function signInForCookies(email, password) {
  const jar = new Map();
  const client = createServerClient(SUPABASE_URL, ANON_KEY, {
    cookies: {
      getAll() {
        return Array.from(jar.entries()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          if (!value) jar.delete(name);
          else jar.set(name, value);
        }
      },
    },
  });

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.session) {
    throw new Error(error?.message || 'Не удалось получить JWT-сессию');
  }

  const cookieHeader = Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

  return { cookieHeader, user: data.user };
}

async function req(urlPath, { method = 'GET', cookie, body, redirect = 'follow' } = {}) {
  const headers = {};
  if (cookie) headers['Cookie'] = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect,
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // HTML или пустой ответ
  }

  return {
    status: res.status,
    ok: res.ok,
    json,
    text,
    location: res.headers.get('location'),
  };
}

async function run() {
  console.log(`=== СКВОЗНОЙ E2E-ТЕСТ MATHHUB (${BASE_URL}) ===\n`);

  // 0. Проверяем, что сервер запущен
  try {
    await fetch(`${BASE_URL}/login`, { signal: AbortSignal.timeout(5000) });
  } catch (err) {
    console.error(
      `❌ Сервер не отвечает на ${BASE_URL}.\n` +
        'Сначала запусти проект в первом окне консоли:\n' +
        '  cmd /c "set NODE_TLS_REJECT_UNAUTHORIZED=0&& npm run start"\n' +
        `Причина: ${err.message}`
    );
    process.exit(1);
  }

  const stamp = Date.now();
  let teacherId = null;
  let teacherCookie = '';
  let classroomId = null;
  let studentId = null;
  let studentCookie = '';
  let tempCourseId = null;
  let regularTopicId = null;
  let examTopicId = null;
  let inputTaskId = null;
  let openTaskId = null;
  let examTaskId = null;
  let openSubmissionId = null;

  try {
    // 1. Создаём временного учителя и получаем его cookie
    const teacherEmail = `e2e_teacher_${stamp}@mathhub.local`;
    const teacherPassword = `E2eTeacher_${stamp}!`;
    const { data: tAuth, error: tAuthErr } = await admin.auth.admin.createUser({
      email: teacherEmail,
      password: teacherPassword,
      email_confirm: true,
      user_metadata: { full_name: 'Учитель E2E' },
    });
    if (tAuthErr || !tAuth?.user) {
      throw new Error(`Не удалось создать временного учителя: ${tAuthErr?.message}`);
    }
    teacherId = tAuth.user.id;
    await admin.from('profiles').upsert({
      id: teacherId,
      full_name: 'Учитель E2E',
      role: 'teacher',
      grade_number: null,
      class_name: '',
    });

    ({ cookieHeader: teacherCookie } = await signInForCookies(
      teacherEmail,
      teacherPassword
    ));

    // Создаём временный неопубликованный курс (grade_number=11, чтобы не мешать поиску math-5 в /api/simulators/progress)
    const { data: cRow, error: cErr } = await admin
      .from('courses')
      .insert({
        slug: `e2e-math-${stamp}`,
        grade_number: 11,
        subject: 'Математика',
        title: 'E2E Тест',
        academic_year: '2026-2027',
        total_hours: 2,
        is_published: false,
      })
      .select('id, slug')
      .single();
    if (cErr || !cRow) throw new Error(`Ошибка создания тестового курса: ${cErr?.message}`);
    tempCourseId = cRow.id;

    const [{ data: tReg }, { data: tExam }] = await Promise.all([
      admin
        .from('topics')
        .insert({
          course_id: tempCourseId,
          order_index: 1,
          quarter: 1,
          section: '5.1А Тест',
          title: 'Дробь от числа (E2E)',
          theory_md: '### Правило\nЧтобы найти дробь от числа, разделите на знаменатель и умножьте на числитель.',
          objectives: ['5.1.2.24 находить часть числа'],
          sim_type: 'fractions_calc',
          is_assessment: false,
          value_key: 'adal',
          value_example: 'В классе 20 учеников, 2/5 из них занимаются шахматами.',
        })
        .select('id')
        .single(),
      admin
        .from('topics')
        .insert({
          course_id: tempCourseId,
          order_index: 2,
          quarter: 1,
          section: '5.1А Тест',
          title: 'СОР №1 (E2E)',
          theory_md: 'Суммативное оценивание за раздел.',
          objectives: ['5.1.2.24'],
          sim_type: 'arithmetic',
          is_assessment: true,
          value_key: 'adal',
          value_example: '',
        })
        .select('id')
        .single(),
    ]);
    regularTopicId = tReg.id;
    examTopicId = tExam.id;

    // Создаём тестовые задания (обычное input + open, и 1 задание в СОР)
    const [{ data: hwInput }, { data: hwOpen }, { data: hwExam }] =
      await Promise.all([
        admin
          .from('homework_tasks')
          .insert({
            topic_id: regularTopicId,
            order_index: 1,
            type: 'input',
            difficulty: 'base',
            question_md: 'Найдите $6 \\cdot 7$',
            options: [],
            points: 2,
          })
          .select('id')
          .single(),
        admin
          .from('homework_tasks')
          .insert({
            topic_id: regularTopicId,
            order_index: 2,
            type: 'open',
            difficulty: 'pro',
            question_md: 'Найдите $\\frac{2}{5}$ от числа $20$. Запишите ход решения.',
            options: [],
            points: 3,
          })
          .select('id')
          .single(),
        admin
          .from('homework_tasks')
          .insert({
            topic_id: examTopicId,
            order_index: 1,
            type: 'input',
            difficulty: 'standard',
            question_md: 'Вычислите $3 \\cdot 5$',
            options: [],
            points: 2,
          })
          .select('id')
          .single(),
      ]);

    inputTaskId = hwInput.id;
    openTaskId = hwOpen.id;
    examTaskId = hwExam.id;

    await admin.from('homework_answer_keys').insert([
      {
        task_id: inputTaskId,
        correct_answer: '42',
        solution_hint: 'Вспомни таблицу умножения на 6.',
      },
      {
        task_id: examTaskId,
        correct_answer: '15',
        solution_hint: '3 умножить на 5.',
      },
    ]);

    /* ========================================================================
       БЛОК 1: ЗАЩИТА API И БАЗОВЫЕ СТРАНИЦЫ (SSR)
       ======================================================================== */
    console.log('--- 1. SSR-страницы и защита API ---');

    const rootRes = await req('/', { redirect: 'manual' });
    if (
      (rootRes.status === 307 || rootRes.status === 302) &&
      rootRes.location?.includes('/today')
    ) {
      pass('Редирект / → /today', `HTTP ${rootRes.status}`);
    } else {
      fail('Редирект / → /today', `HTTP ${rootRes.status}, location=${rootRes.location}`);
    }

    const { data: realCourse } = await admin
      .from('courses')
      .select('slug')
      .eq('is_published', true)
      .order('grade_number', { ascending: true })
      .limit(1)
      .maybeSingle();

    const pagesToCheck = [
      ['/login', undefined],
      ['/today', teacherCookie],
      ['/courses', teacherCookie],
      [realCourse?.slug ? `/courses/${realCourse.slug}` : `/courses/${cRow.slug}`, teacherCookie],
      ['/simulators', teacherCookie],
      ['/arena', teacherCookie],
      ['/teacher/journal', teacherCookie],
      ['/teacher/submissions', teacherCookie],
    ];

    for (const [pageUrl, ck] of pagesToCheck) {
      const r = await req(pageUrl, { cookie: ck });
      if (r.status === 200 && r.text.includes('<!DOCTYPE html>')) {
        pass(`SSR ${pageUrl}`, 'HTTP 200');
      } else {
        fail(`SSR ${pageUrl}`, `HTTP ${r.status}`);
      }
    }

    const unauthCheck = await req('/api/homework/check', {
      method: 'POST',
      body: { taskId: inputTaskId, answerText: '42' },
    });
    const unauthTeacher = await req('/api/teacher/classes', {
      method: 'POST',
      body: { name: 'Хакер 5А' },
    });
    const badRegister = await req('/api/auth/register', {
      method: 'POST',
      body: { fullName: 'A', email: 'bad', password: '123' },
    });

    if (unauthCheck.status === 401 && unauthTeacher.status === 403 && badRegister.status === 400) {
      pass('Базовая защита API', '401 для гостя в ДЗ, 403 в учительском API, 400 при невалидной регистрации');
    } else {
      fail(
        'Базовая защита API',
        `homework=${unauthCheck.status}, teacher=${unauthTeacher.status}, register=${badRegister.status}`
      );
    }

    /* ========================================================================
       БЛОК 2: КАБИНЕТ УЧИТЕЛЯ (КЛАССЫ, BULK PIN, RESET PIN, ПЕРЕИМЕНОВАНИЕ, РАСПИСАНИЕ)
       ======================================================================== */
    console.log('\n--- 2. Кабинет учителя: классы, ученики, PIN, расписание ---');

    const clsRes = await req('/api/teacher/classes', {
      method: 'POST',
      cookie: teacherCookie,
      body: { name: `5 «Т${String(stamp).slice(-2)}»`, gradeNumber: 5 },
    });
    if (clsRes.status === 200 && clsRes.json?.classroom?.id) {
      classroomId = clsRes.json.classroom.id;
      pass('POST /api/teacher/classes', `создан класс ${clsRes.json.classroom.name}`);
    } else {
      fail('POST /api/teacher/classes', `${clsRes.status} ${JSON.stringify(clsRes.json)}`);
      throw new Error('Остановка: не создан тестовый класс');
    }

    const cardsPage = await req(`/teacher/cards/${classroomId}`, {
      cookie: teacherCookie,
    });
    if (cardsPage.status === 200) {
      pass(`SSR /teacher/cards/${classroomId}`, 'HTTP 200');
    } else {
      fail(`SSR /teacher/cards/${classroomId}`, `HTTP ${cardsPage.status}`);
    }

    const bulkRes = await req('/api/teacher/bulk-students', {
      method: 'POST',
      cookie: teacherCookie,
      body: { classroomId, namesText: 'Тестов Арман' },
    });
    const createdStudent = bulkRes.json?.created?.[0];
    if (bulkRes.status === 200 && createdStudent?.id && createdStudent?.pin_code) {
      studentId = createdStudent.id;
      pass(
        'POST /api/teacher/bulk-students',
        `логин=${createdStudent.login_username}, PIN=${createdStudent.pin_code}`
      );
    } else {
      fail('POST /api/teacher/bulk-students', `${bulkRes.status} ${JSON.stringify(bulkRes.json)}`);
      throw new Error('Остановка: не создан тестовый ученик');
    }

    // Реальный вход ученика по логину + PIN
    const studentEmail = `${createdStudent.login_username}@student.mathhub.local`;
    ({ cookieHeader: studentCookie } = await signInForCookies(
      studentEmail,
      `pin-${createdStudent.pin_code}`
    ));
    pass('Вход ученика по логину + PIN', 'успешно');

    // Проверка, что ученику закрыты учительские маршруты
    const studentAsTeacher = await req('/api/teacher/classes', {
      method: 'POST',
      cookie: studentCookie,
      body: { name: 'Чужой класс' },
    });
    if (studentAsTeacher.status === 403) {
      pass('Ролевая защита (ученик → API учителя)', 'HTTP 403');
    } else {
      fail('Ролевая защита (ученик → API учителя)', `ожидался 403, получен ${studentAsTeacher.status}`);
    }

    // Сброс PIN и повторный вход с новым PIN
    const resetRes = await req('/api/teacher/reset-password', {
      method: 'POST',
      cookie: teacherCookie,
      body: { studentId },
    });
    if (resetRes.status === 200 && resetRes.json?.isPin && resetRes.json?.tempPassword) {
      ({ cookieHeader: studentCookie } = await signInForCookies(
        studentEmail,
        `pin-${resetRes.json.tempPassword}`
      ));
      pass('POST /api/teacher/reset-password', `новый PIN ${resetRes.json.tempPassword} работает`);
    } else {
      fail('POST /api/teacher/reset-password', `${resetRes.status} ${JSON.stringify(resetRes.json)}`);
    }

    // Переименование ученика
    const renameRes = await req('/api/teacher/students', {
      method: 'PATCH',
      cookie: teacherCookie,
      body: { studentId, fullName: 'Тестов Арман (Обновлён)' },
    });
    if (renameRes.status === 200 && renameRes.json?.ok) {
      pass('PATCH /api/teacher/students', 'переименование работает');
    } else {
      fail('PATCH /api/teacher/students', `${renameRes.status} ${JSON.stringify(renameRes.json)}`);
    }

    // Расписание: добавить и удалить
    const schPost = await req('/api/teacher/schedule', {
      method: 'POST',
      cookie: teacherCookie,
      body: {
        classroomId,
        topicId: regularTopicId,
        lessonDate: '2026-12-09',
        hwDueDate: '2026-12-10',
        note: 'E2E урок',
      },
    });
    const schDel = await req(
      `/api/teacher/schedule?classroomId=${encodeURIComponent(classroomId)}&topicId=${encodeURIComponent(regularTopicId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    if (schPost.status === 200 && schDel.status === 200) {
      pass('POST + DELETE /api/teacher/schedule', 'расписание сохраняется и удаляется');
    } else {
      fail('API /api/teacher/schedule', `POST=${schPost.status}, DELETE=${schDel.status}`);
    }

    /* ========================================================================
       БЛОК 3: УЧЕНИК — ТРЕНАЖЁРЫ, ГЕЙМИФИКАЦИЯ, ДЗ И ОЦЕНКА УЧИТЕЛЯ
       ======================================================================== */
    console.log('\n--- 3. Ученик: тренажёры, XP/звёзды, ДЗ и проверка учителем ---');

    const simRes = await req('/api/simulators/progress', {
      method: 'POST',
      cookie: studentCookie,
      body: { topicId: regularTopicId, isCorrect: true },
    });
    if (simRes.status === 200 && simRes.json?.ok && simRes.json?.nextCorrect >= 1) {
      pass('POST /api/simulators/progress', `nextCorrect=${simRes.json.nextCorrect}`);
    } else {
      fail('POST /api/simulators/progress', `${simRes.status} ${JSON.stringify(simRes.json)}`);
    }

    // Проверка ветки отдельной лаборатории /simulators без topicId (не должна падать в тему №1)
    for (const simId of ['percent_grid', 'diagrams']) {
      const labSimRes = await req('/api/simulators/progress', {
        method: 'POST',
        cookie: studentCookie,
        body: { simId, isCorrect: true },
      });
      const resolvedId = labSimRes.json?.topicId;
      const { data: resolvedTopic } = resolvedId
        ? await admin
            .from('topics')
            .select('order_index, sim_type, title')
            .eq('id', resolvedId)
            .maybeSingle()
        : { data: null };

      if (
        labSimRes.status === 200 &&
        resolvedTopic &&
        resolvedTopic.sim_type === simId &&
        resolvedTopic.order_index !== 1
      ) {
        pass(
          `POST /api/simulators/progress (lab: ${simId})`,
          `привязан к теме №${resolvedTopic.order_index} (${resolvedTopic.title})`
        );
      } else {
        fail(
          `POST /api/simulators/progress (lab: ${simId})`,
          `упал в fallback: topic=${JSON.stringify(resolvedTopic)}`
        );
      }
    }

    const gamPost = await req('/api/student/gamification', {
      method: 'POST',
      cookie: studentCookie,
      body: { topicId: regularTopicId, action: 'slides_done' },
    });
    const gamGet = await req('/api/student/gamification', {
      cookie: studentCookie,
    });
    if (
      gamPost.status === 200 &&
      gamPost.json?.awardedXp === 25 &&
      gamGet.status === 200 &&
      gamGet.json?.starsMap?.[regularTopicId]?.slides_done === true
    ) {
      pass('GET + POST /api/student/gamification', '+25 XP, звезда слайдов зажжена');
    } else {
      fail(
        'API /api/student/gamification',
        `POST=${gamPost.status} (${JSON.stringify(gamPost.json)}), GET=${gamGet.status}`
      );
    }

    // Обычное ДЗ: сначала неверный ответ, потом верный
    const hwWrong = await req('/api/homework/check', {
      method: 'POST',
      cookie: studentCookie,
      body: { taskId: inputTaskId, answerText: '99' },
    });
    const hwRight = await req('/api/homework/check', {
      method: 'POST',
      cookie: studentCookie,
      body: { taskId: inputTaskId, answerText: '42' },
    });
    if (
      hwWrong.status === 200 &&
      hwWrong.json?.submission?.is_correct === false &&
      hwRight.status === 200 &&
      hwRight.json?.submission?.is_correct === true &&
      hwRight.json?.submission?.score === 2
    ) {
      pass('POST /api/homework/check (input)', 'неверный=0 б. + подсказка, верный=2 б.');
    } else {
      fail('POST /api/homework/check (input)', `wrong=${hwWrong.status}, right=${hwRight.status}`);
    }

    // Развёрнутая задача (open)
    const hwOpenSub = await req('/api/homework/check', {
      method: 'POST',
      cookie: studentCookie,
      body: {
        taskId: openTaskId,
        answerText: '1) 20 : 5 = 4 (одна пятая)\n2) 4 * 2 = 8. Ответ: 8.',
      },
    });
    if (
      hwOpenSub.status === 200 &&
      hwOpenSub.json?.submission?.status === 'pending_review'
    ) {
      openSubmissionId = hwOpenSub.json.submission.id;
      pass('POST /api/homework/check (open)', 'отправлено на проверку учителю');
    } else {
      fail('POST /api/homework/check (open)', `${hwOpenSub.status} ${JSON.stringify(hwOpenSub.json)}`);
    }

    /* ========================================================================
       БЛОК 4: ПОЛНЫЙ ЦИКЛ СОР / СОЧ (ТАЙМЕР, АВТОСЕЙВ, СДАЧА, БЛОКИРОВКИ)
       ======================================================================== */
    console.log('\n--- 4. Полный цикл СОР / СОЧ ---');

    const examGetBefore = await req(
      `/api/exam/attempt?topicId=${encodeURIComponent(examTopicId)}`,
      { cookie: studentCookie }
    );
    if (
      examGetBefore.status === 200 &&
      examGetBefore.json?.attempt === null &&
      Array.isArray(examGetBefore.json?.tasks) &&
      examGetBefore.json.tasks.length === 0 &&
      examGetBefore.json?.taskCount === 1
    ) {
      pass('GET /api/exam/attempt до старта', 'условия скрыты (tasks=[]), счётчик=1');
    } else {
      fail('GET /api/exam/attempt до старта', `${examGetBefore.status} ${JSON.stringify(examGetBefore.json)}`);
    }

    const hwBeforeExamStart = await req('/api/homework/check', {
      method: 'POST',
      cookie: studentCookie,
      body: { taskId: examTaskId, answerText: '15' },
    });
    if (hwBeforeExamStart.status === 403) {
      pass('Защита СОР/СОЧ: сдача до старта таймера', 'заблокирована (HTTP 403)');
    } else {
      fail('Защита СОР/СОЧ: сдача до старта таймера', `ожидался 403, получен ${hwBeforeExamStart.status}`);
    }

    const tutorOnExam = await req('/api/tutor', {
      method: 'POST',
      cookie: studentCookie,
      body: {
        topicId: examTopicId,
        problem: 'Сколько будет 3 * 5?',
        attempt: 'Думаю 15',
        mode: 'socratic',
      },
    });
    if (tutorOnExam.status === 403) {
      pass('Защита «Адал азамат»: Сократ на СОР/СОЧ', 'заблокирован (HTTP 403)');
    } else {
      fail('Защита «Адал азамат»: Сократ на СОР/СОЧ', `ожидался 403, получен ${tutorOnExam.status}`);
    }

    const examStart = await req('/api/exam/attempt', {
      method: 'POST',
      cookie: studentCookie,
      body: { topicId: examTopicId, action: 'start' },
    });
    const examSave = await req('/api/exam/attempt', {
      method: 'POST',
      cookie: studentCookie,
      body: {
        topicId: examTopicId,
        action: 'save',
        answers: { [examTaskId]: '15' },
      },
    });
    const examFinish = await req('/api/exam/attempt', {
      method: 'POST',
      cookie: studentCookie,
      body: {
        topicId: examTopicId,
        action: 'finish',
        answers: { [examTaskId]: '15' },
      },
    });
    const examSaveAfter = await req('/api/exam/attempt', {
      method: 'POST',
      cookie: studentCookie,
      body: {
        topicId: examTopicId,
        action: 'save',
        answers: { [examTaskId]: '99' },
      },
    });

    if (
      examStart.status === 200 &&
      examStart.json?.tasks?.length === 1 &&
      examSave.status === 200 &&
      examFinish.status === 200 &&
      examFinish.json?.hasAnswered === true &&
      examFinish.json?.submissions?.[0]?.score === 2 &&
      examSaveAfter.status === 409
    ) {
      pass('Цикл СОР/СОЧ (start → save → finish → lock)', 'все 4 шага отработали чётко');
    } else {
      fail(
        'Цикл СОР/СОЧ',
        `start=${examStart.status}, save=${examSave.status}, finish=${examFinish.status}, after=${examSaveAfter.status}`
      );
    }

    /* ========================================================================
       БЛОК 5: ЖИВЫЕ ЗАПРОСЫ К GEMINI API (4 МАРШРУТА)
       ======================================================================== */
    console.log('\n--- 5. Живые ИИ-маршруты (Gemini API) ---');

    if (SKIP_AI) {
      skip('ИИ-маршруты Gemini', 'пропущено флагом --skip-ai');
    } else {
      // 5.1 Сократ (/api/tutor)
      const tutorRes = await req('/api/tutor', {
        method: 'POST',
        cookie: studentCookie,
        body: {
          topicId: regularTopicId,
          problem: 'Найдите 2/5 от числа 20.',
          attempt: 'Я разделил 20 на 5 и получил 4, что делать дальше?',
          mode: 'socratic',
        },
      });
      if (tutorRes.status === 200 && tutorRes.json?.reply?.length > 10) {
        pass('POST /api/tutor (Сократ)', `ответ получен (${tutorRes.json.reply.length} симв.)`);
      } else {
        fail('POST /api/tutor (Сократ)', `${tutorRes.status} ${JSON.stringify(tutorRes.json)}`);
      }

      // 5.2 ИИ-проверка работы ученика (/api/teacher/ai-review-submission)
      if (openSubmissionId) {
        const aiRevRes = await req('/api/teacher/ai-review-submission', {
          method: 'POST',
          cookie: teacherCookie,
          body: { submissionId: openSubmissionId },
        });
        if (aiRevRes.status === 200 && aiRevRes.json?.review?.verdict) {
          pass(
            'POST /api/teacher/ai-review-submission',
            `вердикт=${aiRevRes.json.review.verdict}, балл=${aiRevRes.json.review.suggested_score}/3`
          );
        } else {
          fail(
            'POST /api/teacher/ai-review-submission',
            `${aiRevRes.status} ${JSON.stringify(aiRevRes.json)}`
          );
        }
      }

      // 5.3 ИИ-генератор ДЗ (/api/teacher/generate-homework)
      const genHwRes = await req('/api/teacher/generate-homework', {
        method: 'POST',
        cookie: teacherCookie,
        body: {
          topicId: regularTopicId,
          count: 3,
          extraWish: 'Сделай короткие понятные условия.',
        },
      });
      const genTasks = genHwRes.json?.tasks || [];
      const brokenTasks = genTasks.filter(
        (t) =>
          (t.type === 'test' &&
            (!Array.isArray(t.options) ||
              t.options.length < 2 ||
              !t.options.includes(t.correct_answer))) ||
          (t.type === 'input' && !String(t.correct_answer || '').trim())
      );
      if (genHwRes.status === 200 && genTasks.length > 0 && brokenTasks.length === 0) {
        pass(
          'POST /api/teacher/generate-homework',
          `сгенерировано заданий: ${genTasks.length}, все ключи валидны`
        );
      } else {
        fail(
          'POST /api/teacher/generate-homework',
          `${genHwRes.status} brokenTasks=${brokenTasks.length} ${JSON.stringify(genHwRes.json)}`
        );
      }

      // 5.4 ИИ-генератор слайдов (/api/teacher/generate-slides)
      const genSlidesRes = await req('/api/teacher/generate-slides', {
        method: 'POST',
        cookie: teacherCookie,
        body: {
          topicId: regularTopicId,
          extraWish: 'Кратко и наглядно.',
        },
      });
      if (genSlidesRes.status === 200 && genSlidesRes.json?.slides?.length > 0) {
        pass(
          'POST /api/teacher/generate-slides',
          `сгенерировано слайдов: ${genSlidesRes.json.slides.length}`
        );
      } else {
        fail(
          'POST /api/teacher/generate-slides',
          `${genSlidesRes.status} ${JSON.stringify(genSlidesRes.json)}`
        );
      }
    }

    /* ========================================================================
       БЛОК 6: ОЦЕНКА УЧИТЕЛЯ + УДАЛЕНИЕ ЗАДАНИЙ/ТЕМ/УЧЕНИКА/КЛАССА ЧЕРЕЗ API
       ======================================================================== */
    console.log('\n--- 6. Оценка открытой работы и чистка через API ---');

    if (openSubmissionId) {
      const gradeRes = await req('/api/teacher/grade-submission', {
        method: 'POST',
        cookie: teacherCookie,
        body: {
          submissionId: openSubmissionId,
          score: 3,
          teacherComment: 'Отличное решение!',
        },
      });
      const retryAfterGrade = await req('/api/homework/check', {
        method: 'POST',
        cookie: studentCookie,
        body: { taskId: openTaskId, answerText: 'Пытаюсь перезаписать' },
      });

      if (
        gradeRes.status === 200 &&
        gradeRes.json?.score === 3 &&
        retryAfterGrade.status === 403
      ) {
        pass(
          'POST /api/teacher/grade-submission + блокировка',
          'балл 3/3 сохранён, перезапись учеником закрыта (403)'
        );
      } else {
        fail(
          'POST /api/teacher/grade-submission',
          `grade=${gradeRes.status}, retry=${retryAfterGrade.status}`
        );
      }
    }

    // Проверка DELETE /api/teacher/homework
    const delHwRes = await req(
      `/api/teacher/homework?id=${encodeURIComponent(inputTaskId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    if (delHwRes.status === 200 && delHwRes.json?.ok) {
      inputTaskId = null;
      pass('DELETE /api/teacher/homework', 'задание удалено через API');
    } else {
      fail('DELETE /api/teacher/homework', `${delHwRes.status} ${JSON.stringify(delHwRes.json)}`);
    }

    // Удаление обеих тестовых тем через API
    const delTopic1 = await req(
      `/api/teacher/topics?id=${encodeURIComponent(regularTopicId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    const delTopic2 = await req(
      `/api/teacher/topics?id=${encodeURIComponent(examTopicId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    if (delTopic1.status === 200 && delTopic2.status === 200) {
      regularTopicId = null;
      examTopicId = null;
      pass('DELETE /api/teacher/topics', 'обе темы удалены вместе со связями');
    } else {
      fail('DELETE /api/teacher/topics', `t1=${delTopic1.status}, t2=${delTopic2.status}`);
    }

    // Удаление ученика и класса через API
    const delStudRes = await req(
      `/api/teacher/students?id=${encodeURIComponent(studentId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    if (delStudRes.status === 200 && delStudRes.json?.ok) {
      studentId = null;
      pass('DELETE /api/teacher/students', 'аккаунт тестового ученика удалён');
    } else {
      fail('DELETE /api/teacher/students', `${delStudRes.status} ${JSON.stringify(delStudRes.json)}`);
    }

    const delClsRes = await req(
      `/api/teacher/classes?id=${encodeURIComponent(classroomId)}`,
      { method: 'DELETE', cookie: teacherCookie }
    );
    if (delClsRes.status === 200 && delClsRes.json?.ok) {
      classroomId = null;
      pass('DELETE /api/teacher/classes', 'тестовый класс удалён');
    } else {
      fail('DELETE /api/teacher/classes', `${delClsRes.status} ${JSON.stringify(delClsRes.json)}`);
    }
  } finally {
    // Страховочная уборка, если какой-то шаг упал посередине
    const cleanup = async (fn) => {
      try {
        await fn();
      } catch {
        // Игнорируем вторичные ошибки уборки
      }
    };

    if (regularTopicId) {
      await cleanup(() => admin.from('topics').delete().eq('id', regularTopicId));
    }
    if (examTopicId) {
      await cleanup(() => admin.from('topics').delete().eq('id', examTopicId));
    }
    if (tempCourseId) {
      await cleanup(() => admin.from('courses').delete().eq('id', tempCourseId));
    }
    if (studentId) {
      await cleanup(() => admin.from('topic_progress').delete().eq('student_id', studentId));
      await cleanup(() => admin.from('lesson_stars').delete().eq('user_id', studentId));
      await cleanup(() => admin.auth.admin.deleteUser(studentId));
    }
    if (classroomId) {
      await cleanup(() => admin.from('classrooms').delete().eq('id', classroomId));
    }
    if (teacherId) {
      await cleanup(() =>
        admin
          .from('rate_limits')
          .delete()
          .in('key', [
            `ai_review:${teacherId}`,
            `gen_hw:${teacherId}`,
            `gen_slides:${teacherId}`,
          ])
      );
      await cleanup(() => admin.auth.admin.deleteUser(teacherId));
    }
  }

  console.log(
    `\n=== ИТОГ E2E: ✅ ${passed} пройдено · ⏭️  ${skipped} пропущено · ❌ ${failed} ошибок ===`
  );
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Критическая ошибка E2E:', err);
  process.exit(1);
});