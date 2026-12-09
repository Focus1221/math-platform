import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
const CYRILLIC_MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh',
  з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu',
  я: 'ya',
  ә: 'a', ғ: 'g', қ: 'k', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i',
};

function normalizeStudentLogin(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .split('')
    .map((ch) => CYRILLIC_MAP[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]/g, '');
}
// Читаем .env.local
const envText = fs.readFileSync(path.resolve('.env.local'), 'utf8');
for (const line of envText.split(/\r?\n/)) {
  const match = line.trim().match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2]
      .trim()
      .replace(/^["']|["']$/g, '');
  }
}

const args = process.argv.slice(2);
const wipeRequested = args.includes('--wipe-students');
const wipeConfirmed = args.includes('--confirm-wipe');
const jsonArg = args.find((a) => !a.startsWith('--'));
const dataFilePath = path.resolve(jsonArg || 'scripts/students-5b.local.json');

if (wipeRequested && !wipeConfirmed) {
  console.error(
    'Защита от случайного удаления: чтобы очистить старые аккаунты учеников, передайте оба флага:\n' +
      '  node scripts/import-5b.mjs --wipe-students --confirm-wipe'
  );
  process.exit(1);
}

if (!fs.existsSync(dataFilePath)) {
  console.error(`Файл со списком учеников не найден: ${dataFilePath}`);
  console.error(
    'Создайте локальный JSON (и добавьте *.local.json в .gitignore) в формате:\n' +
      '{\n' +
      '  "className": "5 «Б»",\n' +
      '  "gradeNumber": 5,\n' +
      '  "students": [\n' +
      '    { "fullName": "Фамилия Имя", "login": "imya5b", "pin": "1234" }\n' +
      '  ]\n' +
      '}'
  );
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(dataFilePath, 'utf8'));
const CLASS_NAME = String(config.className || '5 «Б»').trim();
const GRADE_NUMBER = Number(config.gradeNumber || 5);
const STUDENTS = Array.isArray(config.students) ? config.students : [];
const EMAIL_DOMAIN = 'student.mathhub.local';

if (STUDENTS.length === 0) {
  console.error('В JSON-файле пустой массив "students".');
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

async function run() {
  // 1. Проверяем наличие учителя
  const { data: teachers, error: tErr } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'teacher');

  if (tErr) throw tErr;
  if (!teachers || teachers.length === 0) {
    throw new Error('Учитель в profiles не найден — операция отменена!');
  }

  const teacherIds = new Set(teachers.map((t) => t.id));
  console.log(
    `Найдено учителей (неприкосновенны): ${teachers
      .map((t) => t.full_name || t.id)
      .join(', ')}`
  );

  // 2. Удаление старых учеников — только при явном подтверждении флагами
  if (wipeRequested && wipeConfirmed) {
    let page = 1;
    let deletedCount = 0;

    while (true) {
      const { data, error } = await supabase.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error) throw error;
      const users = data?.users || [];
      if (users.length === 0) break;

      for (const u of users) {
        if (teacherIds.has(u.id)) continue;
        const { error: delErr } = await supabase.auth.admin.deleteUser(u.id);
        if (delErr) {
          console.error(`Не удалось удалить ${u.email}:`, delErr.message);
        } else {
          deletedCount++;
        }
      }

      if (users.length < 1000) break;
      page++;
    }
    console.log(`Удалено старых аккаунтов учеников: ${deletedCount}`);
  } else {
    console.log('Режим безопасного добавления: существующие аккаунты не удаляются.');
  }

  // 3. Ищем или создаём класс
  let { data: classroom } = await supabase
    .from('classrooms')
    .select('id, name, grade_number')
    .eq('name', CLASS_NAME)
    .maybeSingle();

  if (!classroom) {
    const joinCode = `${GRADE_NUMBER}KL-${Math.floor(1000 + Math.random() * 9000)}`;
    const { data: createdCls, error: clsErr } = await supabase
      .from('classrooms')
      .insert({
        name: CLASS_NAME,
        grade_number: GRADE_NUMBER,
        join_code: joinCode,
        teacher_id: teachers[0].id,
      })
      .select('id, name, grade_number')
      .single();

    if (clsErr || !createdCls) throw clsErr;
    classroom = createdCls;
    console.log(`Создан класс ${classroom.name} (код: ${joinCode})`);
  } else {
    console.log(`Используем существующий класс: ${classroom.name}`);
  }

  // 4. Создаём учеников с логином и PIN-кодом
  let createdCount = 0;
  for (const st of STUDENTS) {
    const fullName = String(st.fullName || '').trim();
   const rawLogin = String(st.login || '').trim();
const login = normalizeStudentLogin(rawLogin);
if (rawLogin && login !== rawLogin.toLowerCase()) {
  console.warn(`! Логин "${rawLogin}" нормализован -> "${login}"`);
}
    const pin = String(st.pin || '').trim();

    if (!fullName || !login || pin.length < 4) {
      console.error('Пропущена некорректная запись:', st);
      continue;
    }

    const email = `${login}@${EMAIL_DOMAIN}`;
    const password = `pin-${pin}`;

    const { data: authData, error: authErr } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (authErr || !authData.user) {
      console.error(`Ошибка создания ${fullName} (${login}):`, authErr?.message);
      continue;
    }

    const studentId = authData.user.id;

    const { error: profErr } = await supabase.from('profiles').upsert({
      id: studentId,
      full_name: fullName,
      role: 'student',
      grade_number: classroom.grade_number,
      class_name: classroom.name,
      classroom_id: classroom.id,
    });
    if (profErr) console.error(`Ошибка profiles (${fullName}):`, profErr.message);

    const { error: cardErr } = await supabase
      .from('student_access_cards')
      .upsert({
        student_id: studentId,
        classroom_id: classroom.id,
        login_username: login,
        pin_code: pin,
        updated_at: new Date().toISOString(),
      });
    if (cardErr) console.error(`Ошибка cards (${fullName}):`, cardErr.message);

    createdCount++;
    console.log(`✓ ${fullName} -> ${login}`);
  }

  console.log(`\nГотово! Создано учеников: ${createdCount} из ${STUDENTS.length}.`);
}

run().catch((err) => {
  console.error('Ошибка скрипта:', err);
  process.exit(1);
});