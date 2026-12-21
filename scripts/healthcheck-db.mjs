import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Читаем .env.local
const envPath = path.resolve('.env.local');
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const match = line.trim().match(/^([^#=]+)=(.*)$/);
    if (match && !process.env[match[1].trim()]) {
      process.env[match[1].trim()] = match[2]
        .trim()
        .replace(/^["']|["']$/g, '');
    }
  }
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  console.error(
    '❌ В .env.local не хватает NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY или SUPABASE_SERVICE_ROLE_KEY'
  );
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

const anon = createClient(SUPABASE_URL, ANON_KEY, {
  auth: { persistSession: false },
});

// Валидный 1x1 PNG (67 байт)
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const TABLE_COLUMNS = {
  profiles:
    'id, full_name, role, grade_number, class_name, classroom_id, xp, streak_days, best_streak, last_active_date, badges',
  classrooms: 'id, name, grade_number, join_code, teacher_id',
  student_access_cards:
    'student_id, classroom_id, login_username, pin_code, updated_at',
  courses:
    'id, slug, grade_number, subject, title, academic_year, total_hours, is_published',
  topics:
    'id, course_id, order_index, quarter, section, title, dates, hours, objectives, theory_md, slides, sim_type, badges, is_assessment, value_key, value_example, teacher_notes',
  materials:
    'id, topic_id, kind, title, description, url, storage_path, file_name, created_at',
  homework_tasks:
    'id, topic_id, order_index, type, difficulty, question_md, options, points',
  homework_answer_keys: 'task_id, correct_answer, solution_hint',
  submissions:
    'id, task_id, student_id, answer_text, photo_path, is_correct, score, status, teacher_comment, updated_at',
  topic_progress:
    'student_id, topic_id, completed, sim_correct_count, sim_streak, updated_at',
  lesson_stars:
    'user_id, topic_id, slides_done, practice_done, practice_solved, homework_done',
  class_schedule: 'id, classroom_id, topic_id, lesson_date, hw_due_date, note',
  exam_attempts:
    'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers, updated_at',
};

let passed = 0;
let failed = 0;
let warned = 0;

function pass(title, detail = '') {
  passed++;
  console.log(`✅ ${title}${detail ? ` — ${detail}` : ''}`);
}

function fail(title, detail = '') {
  failed++;
  console.error(`❌ ${title}${detail ? ` — ${detail}` : ''}`);
}

function warn(title, detail = '') {
  warned++;
  console.warn(`⚠️  ${title}${detail ? ` — ${detail}` : ''}`);
}

async function run() {
  console.log('=== ПРОВЕРКА БАЗЫ ДАННЫХ И КОМПОНЕНТОВ MATHHUB ===\n');

  // 1. Проверка дополнительных секретов окружения
  if (process.env.GEMINI_API_KEY?.trim()) {
    pass('ENV: GEMINI_API_KEY задан', 'ИИ-тьютор, слайды и ИИ-проверка фото активны');
  } else {
    warn('ENV: GEMINI_API_KEY пустой', 'ИИ-функции будут возвращать 500');
  }

  if (process.env.TEACHER_INVITE_CODE?.trim()) {
    pass('ENV: TEACHER_INVITE_CODE задан', 'регистрация учителей настроена');
  } else {
    warn('ENV: TEACHER_INVITE_CODE пустой', 'самостоятельная регистрация учителей отключена');
  }

  // 2. Проверка всех 13 таблиц и их колонок
  console.log('\n--- 1. Схема таблиц и колонки ---');
  for (const [table, cols] of Object.entries(TABLE_COLUMNS)) {
    const { error } = await admin.from(table).select(cols).limit(1);
    if (error) {
      fail(`Таблица "${table}"`, error.message);
    } else {
      pass(`Таблица "${table}"`, 'все колонки на месте');
    }
  }

  // 3. Проверка контента и целостности связей
  console.log('\n--- 2. Целостность данных и контента ---');
  const [
    { data: courses },
    { data: topics },
    { data: tasks },
    { data: keys },
    { data: profiles },
    { data: classrooms },
  ] = await Promise.all([
    admin.from('courses').select('id, slug, title, is_published'),
    admin
      .from('topics')
      .select('id, course_id, order_index, title, slides, is_assessment, sim_type'),
    admin
      .from('homework_tasks')
      .select('id, topic_id, type, options, question_md'),
    admin.from('homework_answer_keys').select('task_id, correct_answer'),
    admin.from('profiles').select('id, role'),
    admin.from('classrooms').select('id, name, teacher_id'),
  ]);

  const courseList = courses || [];
  const topicList = topics || [];
  const taskList = tasks || [];
  const keyMap = new Map((keys || []).map((k) => [String(k.task_id), k]));
  const profileList = profiles || [];
  const teacherCount = profileList.filter((p) => p.role === 'teacher').length;
  const studentCount = profileList.filter((p) => p.role === 'student').length;

  if (courseList.length > 0 && topicList.length > 0) {
    pass(
      'Курсы и темы загружены',
      `курсов: ${courseList.length}, тем: ${topicList.length}`
    );
  } else {
    warn(
      'Курсы или темы пустые',
      `курсов: ${courseList.length}, тем: ${topicList.length} (возможно, не запускался seed)`
    );
  }

  pass(
    'Профили и классы',
    `учителей: ${teacherCount}, учеников: ${studentCount}, классов: ${(classrooms || []).length}`
  );

  let missingKeys = 0;
  let badTestOptions = 0;
  for (const t of taskList) {
    if (t.type !== 'open') {
      const k = keyMap.get(String(t.id));
      if (!k || !String(k.correct_answer || '').trim()) {
        missingKeys++;
      } else if (
        t.type === 'test' &&
        Array.isArray(t.options) &&
        !t.options.includes(k.correct_answer)
      ) {
        badTestOptions++;
      }
    }
  }

  if (missingKeys === 0) {
    pass('Ключи ответов ДЗ', `проверено заданий: ${taskList.length}`);
  } else {
    fail(
      'Задания без ключей ответа',
      `найдено ${missingKeys} заданий (test/input) без записи в homework_answer_keys`
    );
  }

  if (badTestOptions === 0) {
    pass('Варианты ответов в тестах', 'все ключи совпадают с options');
  } else {
    warn(
      'Несовпадение вариантов в тестах',
      `у ${badTestOptions} тестов correct_answer не входит в options`
    );
  }

  const badSlides = topicList.filter(
    (t) => t.slides !== null && t.slides !== undefined && !Array.isArray(t.slides)
  );
  if (badSlides.length === 0) {
    pass('Формат поля topics.slides', 'корректен');
  } else {
    fail('Повреждённый JSON в topics.slides', `тем с ошибкой: ${badSlides.length}`);
  }

  // Проверка на дубли order_index внутри курса (мусорные темы)
  const seenOrder = new Set();
  const dupTopics = [];
  for (const t of topicList) {
    const key = `${t.course_id}:${t.order_index}`;
    if (seenOrder.has(key)) dupTopics.push(`#${t.order_index} "${t.title}"`);
    seenOrder.add(key);
  }
  if (dupTopics.length === 0) {
    pass('Уникальность order_index в topics', 'дублей нет');
  } else {
    fail('Дубли order_index в topics', dupTopics.join(', '));
  }

  // Проверка наличия sim_type для отдельных тренажёров
  const simTypesInDb = new Set(topicList.map((t) => t.sim_type));
  const missingSimTypes = ['percent_grid', 'diagrams'].filter(
    (s) => !simTypesInDb.has(s)
  );
  if (missingSimTypes.length === 0) {
    pass(
      'Маппинг sim_type для тренажёров',
      'percent_grid и diagrams привязаны к темам'
    );
  } else {
    fail(
      'Непривязанные sim_type в topics',
      `в БД нет тем с sim_type: ${missingSimTypes.join(', ')} (прогресс уходит в тему №1)`
    );
  }

  // 4. Проверка Storage-бакетов
  console.log('\n--- 3. Storage-бакеты (загрузка, URL, скачивание, удаление) ---');
  const stamp = Date.now();
  const matPath = `_healthcheck/test_${stamp}.png`;
  const subPath = `_healthcheck/test_${stamp}.png`;

  try {
    const { error: upMatErr } = await admin.storage
      .from('lesson-materials')
      .upload(matPath, TINY_PNG, { contentType: 'image/png' });
    if (upMatErr) {
      fail('Бакет "lesson-materials"', upMatErr.message);
    } else {
      const { data: pub } = admin.storage
        .from('lesson-materials')
        .getPublicUrl(matPath);
      await admin.storage.from('lesson-materials').remove([matPath]);
      if (pub?.publicUrl) {
        pass('Бакет "lesson-materials"', 'upload + publicUrl + remove работают');
      } else {
        fail('Бакет "lesson-materials"', 'не удалось получить publicUrl');
      }
    }
  } catch (err) {
    fail('Бакет "lesson-materials"', err.message);
  }

  try {
    const { error: upSubErr } = await admin.storage
      .from('student-submissions')
      .upload(subPath, TINY_PNG, { contentType: 'image/png' });
    if (upSubErr) {
      fail('Бакет "student-submissions"', upSubErr.message);
    } else {
      const [{ data: signed, error: signErr }, { data: blob, error: dlErr }] =
        await Promise.all([
          admin.storage.from('student-submissions').createSignedUrl(subPath, 60),
          admin.storage.from('student-submissions').download(subPath),
        ]);
      await admin.storage.from('student-submissions').remove([subPath]);

      if (!signErr && signed?.signedUrl && !dlErr && blob) {
        pass(
          'Бакет "student-submissions"',
          'upload + createSignedUrl + download + remove работают'
        );
      } else {
        fail(
          'Бакет "student-submissions"',
          signErr?.message || dlErr?.message || 'ошибка signedUrl/download'
        );
      }
    }
  } catch (err) {
    fail('Бакет "student-submissions"', err.message);
  }

  // 5. Сквозной тест RPC-функций, Auth и RLS-политик
  console.log('\n--- 4. RPC-функции, Auth и RLS-безопасность ---');
  let tempUserId = null;
  let tempTeacherId = null;
  let tempCourseId = null;
  let tempTopicId = null;
  const rateKey = `__healthcheck_rate_${stamp}`;

  try {
    // 5.1 RPC check_rate_limit
    const { data: rateData, error: rateErr } = await admin.rpc(
      'check_rate_limit',
      {
        p_key: rateKey,
        p_limit: 5,
        p_window_seconds: 60,
      }
    );
    if (rateErr || !rateData || rateData.allowed !== true) {
      fail(
        'RPC check_rate_limit',
        rateErr?.message || `неожиданный ответ: ${JSON.stringify(rateData)}`
      );
    } else {
      pass('RPC check_rate_limit', 'работает');
    }

    // Создаём временного тестового ученика
    const testEmail = `hc_${stamp}@student.mathhub.local`;
    const testPassword = `HcPass_${stamp}!`;
    const { data: createdAuth, error: authErr } =
      await admin.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Тест Диагностики' },
      });

    if (authErr || !createdAuth?.user) {
      fail('Auth createUser', authErr?.message || 'не удалось создать тестового пользователя');
      return;
    }

    tempUserId = createdAuth.user.id;
    await admin.from('profiles').upsert({
      id: tempUserId,
      full_name: 'Тест Диагностики',
      role: 'student',
      grade_number: 5,
      class_name: 'Тест',
    });

    // Берём существующую тему или создаём временную
    let targetTopicId = topicList[0]?.id ? String(topicList[0].id) : null;
    if (!targetTopicId) {
      const { data: cRow } = await admin
        .from('courses')
        .insert({
          slug: `hc-course-${stamp}`,
          grade_number: 5,
          subject: 'Математика',
          title: 'Тестовый курс',
          academic_year: '2026-2027',
          total_hours: 1,
          is_published: false,
        })
        .select('id')
        .single();
      tempCourseId = cRow?.id || null;

      if (tempCourseId) {
        const { data: tRow } = await admin
          .from('topics')
          .insert({
            course_id: tempCourseId,
            order_index: 1,
            quarter: 1,
            section: 'Тест',
            title: 'Тестовая тема',
            theory_md: 'Тест',
          })
          .select('id')
          .single();
        tempTopicId = tRow?.id || null;
        targetTopicId = tempTopicId;
      }
    }

    if (targetTopicId) {
      // 5.2 RPC increment_topic_sim_progress
      const { data: simRpc, error: simErr } = await admin.rpc(
        'increment_topic_sim_progress',
        {
          p_student_id: tempUserId,
          p_topic_id: targetTopicId,
          p_is_correct: true,
        }
      );
      const simRow = Array.isArray(simRpc) ? simRpc[0] : simRpc;
      if (simErr || Number(simRow?.sim_correct_count || 0) < 1) {
        fail(
          'RPC increment_topic_sim_progress',
          simErr?.message || `неожиданный ответ: ${JSON.stringify(simRpc)}`
        );
      } else {
        pass('RPC increment_topic_sim_progress', 'прогресс тренажёра обновляется');
      }

      // 5.3 RPC record_gamification_action
      const { data: gamRpc, error: gamErr } = await admin.rpc(
        'record_gamification_action',
        {
          p_user_id: tempUserId,
          p_topic_id: targetTopicId,
          p_action: 'slides_done',
          p_today: '2026-12-09',
          p_yesterday: '2026-12-08',
        }
      );
      if (gamErr || gamRpc?.error || Number(gamRpc?.awardedXp || 0) <= 0) {
        fail(
          'RPC record_gamification_action',
          gamErr?.message || `неожиданный ответ: ${JSON.stringify(gamRpc)}`
        );
      } else {
        pass(
          'RPC record_gamification_action',
          `XP (+${gamRpc.awardedXp}) и звёзды урока начисляются`
        );
      }
    } else {
      warn('RPC тренажёров и геймификации', 'пропущено (не удалось получить topic_id)');
    }

    // 5.4 Проверка входа ученика и RLS-ограничений
    const { data: signInData, error: signInErr } =
      await anon.auth.signInWithPassword({
        email: testEmail,
        password: testPassword,
      });

    if (signInErr || !signInData.session) {
      fail('Вход ученика (signInWithPassword)', signInErr?.message || 'нет сессии');
    } else {
      pass('Вход ученика (signInWithPassword)', 'JWT-сессия выдана');

      // Проверка RLS: ученик НЕ должен видеть homework_answer_keys
      const { data: leakedKeys, error: keyRlsErr } = await anon
        .from('homework_answer_keys')
        .select('task_id, correct_answer')
        .limit(1);

      if (!keyRlsErr && Array.isArray(leakedKeys) && leakedKeys.length > 0) {
        fail(
          'RLS на homework_answer_keys',
          'УТЕЧКА: ученик смог прочитать правильные ответы напрямую из БД!'
        );
      } else {
        pass(
          'RLS на homework_answer_keys',
          'ключи ответов закрыты от прямого чтения учеником'
        );
      }

      // Проверка RLS: ученик НЕ должен видеть чужие PIN-карточки
      const { data: leakedCards } = await anon
        .from('student_access_cards')
        .select('student_id, pin_code')
        .neq('student_id', tempUserId)
        .limit(1);

      if (Array.isArray(leakedCards) && leakedCards.length > 0) {
        fail(
          'RLS на student_access_cards',
          'УТЕЧКА: ученик видит чужие логины и PIN-коды!'
        );
      } else {
        pass(
          'RLS на student_access_cards',
          'чужие PIN-карточки защищены политикой доступа'
        );
      }

      // Проверка RLS: ученик МОЖЕТ читать курсы
      const { error: readCourseErr } = await anon
        .from('courses')
        .select('id, title')
        .limit(1);
      if (readCourseErr) {
        fail('RLS на courses (чтение)', readCourseErr.message);
      } else {
        pass('RLS на courses (чтение)', 'ученик видит список курсов');
      }

      // Проверка RLS: ученик НЕ может напрямую писать оценки в submissions
      const anyTaskId = taskList[0]?.id ? String(taskList[0].id) : null;
      if (anyTaskId) {
        const { error: subWriteErr } = await anon.from('submissions').upsert(
          {
            task_id: anyTaskId,
            student_id: tempUserId,
            answer_text: 'rls_hack',
            is_correct: true,
            score: 999,
            status: 'graded',
          },
          { onConflict: 'task_id,student_id' }
        );
        if (!subWriteErr) {
          fail(
            'RLS на submissions (прямая запись учеником)',
            'УТЕЧКА: ученик смог сам записать score=999 и status=graded напрямую в БД!'
          );
        } else {
          pass('RLS на submissions (прямая запись)', 'запись напрямую заблокирована');
        }
      }

      // Проверка RLS: ученик НЕ может читать задания СОР/СОЧ до старта exam_attempts
      const taskTopicIds = new Set(taskList.map((t) => String(t.topic_id)));
      const assessmentTopic = topicList.find(
        (t) => t.is_assessment && taskTopicIds.has(String(t.id))
      );
      if (assessmentTopic) {
        const { data: leakedExamTasks, error: examRlsErr } = await anon
          .from('homework_tasks')
          .select('id, question_md')
          .eq('topic_id', assessmentTopic.id)
          .limit(1);

        if (
          !examRlsErr &&
          Array.isArray(leakedExamTasks) &&
          leakedExamTasks.length > 0
        ) {
          fail(
            'RLS на homework_tasks (СОР/СОЧ до старта)',
            'УТЕЧКА: ученик прочитал условия СОР/СОЧ напрямую из БД без запуска таймера!'
          );
        } else {
          pass('RLS на homework_tasks (СОР/СОЧ)', 'условия скрыты на уровне БД');
        }
      }

      // Проверка RLS: ученик НЕ может накрутить себе XP/badges или сменить classroom_id
      const foreignClassId = (classrooms || [])[0]?.id || null;
      await anon
        .from('profiles')
        .update({
          xp: 99999,
          badges: ['xp_500'],
          ...(foreignClassId ? { classroom_id: foreignClassId } : {}),
        })
        .eq('id', tempUserId);

      const { data: hackedProf } = await admin
        .from('profiles')
        .select('xp, classroom_id')
        .eq('id', tempUserId)
        .single();

      if (
        Number(hackedProf?.xp || 0) >= 99999 ||
        (foreignClassId && hackedProf?.classroom_id === foreignClassId)
      ) {
        fail(
          'RLS на profiles (защита XP и classroom_id)',
          `УТЕЧКА: ученик изменил себе xp=${hackedProf?.xp}, classroom_id=${hackedProf?.classroom_id}`
        );
      } else {
        pass('RLS на profiles (защита XP и classroom_id)', 'служебные поля защищены');
      }

      await anon.auth.signOut();
    }

    // 5.5 Проверка RLS-изоляции между учителями (чужие классы, PIN-коды, расписание, сдачи)
    const foreignClassrooms = (classrooms || []).filter((c) => Boolean(c.teacher_id));
    if (foreignClassrooms.length > 0) {
      const teacherEmail = `hc_t2_${stamp}@teacher.mathhub.local`;
      const teacherPassword = `HcTeach_${stamp}!`;
      const { data: createdTeacher, error: tAuthErr } =
        await admin.auth.admin.createUser({
          email: teacherEmail,
          password: teacherPassword,
          email_confirm: true,
          user_metadata: { full_name: 'Тест Второй Учитель' },
        });

      if (!tAuthErr && createdTeacher?.user) {
        tempTeacherId = createdTeacher.user.id;
        await admin.from('profiles').upsert({
          id: tempTeacherId,
          full_name: 'Тест Второй Учитель',
          role: 'teacher',
        });

        const { data: tSignIn } = await anon.auth.signInWithPassword({
          email: teacherEmail,
          password: teacherPassword,
        });

        if (tSignIn?.session) {
          const [
            { data: leakedClasses },
            { data: leakedTeacherCards },
            { data: leakedSchedules },
            { data: leakedSubs },
          ] = await Promise.all([
            anon.from('classrooms').select('id, join_code').limit(1),
            anon.from('student_access_cards').select('student_id, pin_code').limit(1),
            anon.from('class_schedule').select('id, classroom_id').limit(1),
            anon.from('submissions').select('id, student_id').limit(1),
          ]);

          const leaks = [];
          if (Array.isArray(leakedClasses) && leakedClasses.length > 0) {
            leaks.push('classrooms');
          }
          if (Array.isArray(leakedTeacherCards) && leakedTeacherCards.length > 0) {
            leaks.push('student_access_cards (PIN)');
          }
          if (Array.isArray(leakedSchedules) && leakedSchedules.length > 0) {
            leaks.push('class_schedule');
          }
          if (Array.isArray(leakedSubs) && leakedSubs.length > 0) {
            leaks.push('submissions');
          }

          if (leaks.length > 0) {
            fail(
              'RLS-изоляция между учителями',
              `УТЕЧКА: второй учитель видит чужие таблицы: ${leaks.join(', ')}`
            );
          } else {
            pass(
              'RLS-изоляция между учителями',
              'чужие классы, PIN-коды, расписание и сдачи изолированы'
            );
          }

          await anon.auth.signOut();
        }
      }
    }
  } finally {
    // Полная уборка временных тестовых данных
    if (tempTeacherId) {
      await admin.auth.admin.deleteUser(tempTeacherId);
    }
    if (tempUserId) {
      await admin.from('lesson_stars').delete().eq('user_id', tempUserId);
      await admin.from('topic_progress').delete().eq('student_id', tempUserId);
      await admin.from('exam_attempts').delete().eq('student_id', tempUserId);
      await admin.from('submissions').delete().eq('student_id', tempUserId);
      await admin.auth.admin.deleteUser(tempUserId);
    }
    if (tempTopicId) {
      await admin.from('topics').delete().eq('id', tempTopicId);
    }
    if (tempCourseId) {
      await admin.from('courses').delete().eq('id', tempCourseId);
    }
    await admin.from('rate_limits').delete().eq('key', rateKey);
  }

  console.log(
    `\n=== ИТОГ: ✅ ${passed} пройдено · ⚠️ ${warned} предупреждений · ❌ ${failed} ошибок ===`
  );
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Критическая ошибка диагностики:', err);
  process.exit(1);
});