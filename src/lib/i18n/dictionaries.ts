import type { Locale } from './locale';

export interface UiDictionary {
  brandSubTeacher: string;
  brandSubStudent: string;
  navToday: string;
  navCourses: string;
  navCoursesShort: string;
  navSimulators: string;
  navSimulatorsShort: string;
  navArena: string;
  navCabinet: string;
  navJournalShort: string;
  teacherJournalTitle: string;
  teacherJournalDesc: string;
  teacherFoTitle: string;
  teacherFoDesc: string;
  teacherSubmissionsTitle: string;
  teacherSubmissionsDesc: string;
  teacherWorksheetsTitle: string;
  teacherWorksheetsDesc: string;
  login: string;
  logout: string;
  glossaryTitle: string;
  glossarySub: string;
  glossarySearchPlaceholder: string;
  todayHello: string;
  todayWelcome: string;
  todaySectionNow: string;
  todaySectionHw: string;
  todaySectionFo: string;
  todaySectionUpcoming: string;
  todaySectionPractice: string;
  simLabTitle: string;
  simLabSub: string;
  arenaHeroBadge: string;
  arenaHeroTitle: string;
  offlineBanner: string;
}

export const UI_DICT: Record<Locale, UiDictionary> = {
  ru: {
    brandSubTeacher: 'Студия учителя',
    brandSubStudent: 'Живая математика',
    navToday: 'Сегодня',
    navCourses: 'Карта тем',
    navCoursesShort: 'Карта',
    navSimulators: 'Тренажёры',
    navSimulatorsShort: 'Игры',
    navArena: 'Арена',
    navCabinet: 'Кабинет',
    navJournalShort: 'Журнал',
    teacherJournalTitle: 'Журнал и классы',
    teacherJournalDesc: 'PIN-карточки, оценки, итоги РК',
    teacherFoTitle: 'Оценивание по КСП',
    teacherFoDesc: 'Дескрипторы, ФО 1–10 б., группы',
    teacherSubmissionsTitle: 'Проверка ДЗ',
    teacherSubmissionsDesc: 'Фото тетрадей по классам',
    teacherWorksheetsTitle: 'Карточки и СОР (A4)',
    teacherWorksheetsDesc: 'Варианты на печать и ключи',
    login: 'Войти',
    logout: 'Выйти',
    glossaryTitle: 'Словарь терминов RU ⇄ ҚАЗ',
    glossarySub: 'Основные математические термины 5–6 классов и оценивания РК',
    glossarySearchPlaceholder: 'Поиск по-русски или по-казахски...',
    todayHello: 'Привет',
    todayWelcome: 'Добро пожаловать в MathHub',
    todaySectionNow: 'На сегодня',
    todaySectionHw: 'Домашние задания',
    todaySectionFo: 'Оценки на уроках (ФО)',
    todaySectionUpcoming: 'На завтра и скоро',
    todaySectionPractice: 'Потренироваться прямо сейчас',
    simLabTitle: 'Лаборатория тренажёров',
    simLabSub: 'Выбирай симулятор, тренируй 5–6 класс и закрывай ошибки',
    arenaHeroBadge: '⚔️ Живая игра на весь класс',
    arenaHeroTitle: 'Математическая Арена',
    offlineBanner:
      'Нет интернета — доступны сохранённые страницы и офлайн-тренажёры',
  },
  kk: {
    brandSubTeacher: 'Мұғалім студиясы',
    brandSubStudent: 'Тірі математика',
    navToday: 'Бүгін',
    navCourses: 'Тақырыптар',
    navCoursesShort: 'Карта',
    navSimulators: 'Тренажерлер',
    navSimulatorsShort: 'Ойын',
    navArena: 'Арена',
    navCabinet: 'Кабинет',
    navJournalShort: 'Журнал',
    teacherJournalTitle: 'Журнал және сыныптар',
    teacherJournalDesc: 'PIN-карталар, бағалар, тоқсан ҚР',
    teacherFoTitle: 'ҚМЖ бойынша бағалау',
    teacherFoDesc: 'Дескрипторлар, ҚБ 1–10 б., топтар',
    teacherSubmissionsTitle: 'Үй жұмысын тексеру',
    teacherSubmissionsDesc: 'Дәптер фотолары (сынып бойынша)',
    teacherWorksheetsTitle: 'Карточкалар мен БЖБ (A4)',
    teacherWorksheetsDesc: 'Баспаға арналған нұсқалар мен кілттер',
    login: 'Кіру',
    logout: 'Шығу',
    glossaryTitle: 'Терминдер сөздігі RU ⇄ ҚАЗ',
    glossarySub: '5–6 сынып математика терминдері және ҚР бағалау жүйесі',
    glossarySearchPlaceholder: 'Орысша немесе қазақша іздеу...',
    todayHello: 'Сәлем',
    todayWelcome: 'MathHub платформасына қош келдің',
    todaySectionNow: 'Бүгінгі сабақ',
    todaySectionHw: 'Үй тапсырмалары',
    todaySectionFo: 'Сабақтағы бағалар (ҚБ)',
    todaySectionUpcoming: 'Ертең және жақында',
    todaySectionPractice: 'Қазір жаттығу жасау',
    simLabTitle: 'Тренажерлер зертханасы',
    simLabSub: '5–6 сынып тренажерлерін таңда және қателермен жұмыс істе',
    arenaHeroBadge: '⚔️ Бүкіл сыныпқа арналған тірі ойын',
    arenaHeroTitle: 'Математикалық Арена',
    offlineBanner:
      'Интернет жоқ — сақталған беттер мен офлайн-тренажерлер жұмыс істейді',
  },
};

export interface GlossaryEntry {
  ru: string;
  kk: string;
  category: 'Числа / Сандар' | 'Алгебра' | 'Геометрия' | 'Оценивание / Бағалау';
  example: string;
}

export const MATH_GLOSSARY: GlossaryEntry[] = [
  { ru: 'Натуральное число', kk: 'Натурал сан', category: 'Числа / Сандар', example: '1, 2, 3, 15, ...' },
  { ru: 'Делитель', kk: 'Бөлгіш', category: 'Числа / Сандар', example: 'Делители 12: 1, 2, 3, 4, 6, 12' },
  { ru: 'Кратное', kk: 'Еселік', category: 'Числа / Сандар', example: 'Кратные 5: 5, 10, 15, ...' },
  { ru: 'Простое число', kk: 'Жай сан', category: 'Числа / Сандар', example: '2, 3, 5, 7, 11, 13' },
  { ru: 'Составное число', kk: 'Құрама сан', category: 'Числа / Сандар', example: '4, 6, 8, 9, 12' },
  { ru: 'НОД (Наибольший общий делитель)', kk: 'ЕҮОБ (Ең үлкен ортақ бөлгіш)', category: 'Числа / Сандар', example: 'НОД(12, 18) = 6' },
  { ru: 'НОК (Наименьшее общее кратное)', kk: 'ЕКОЕ (Ең кіші ортақ еселік)', category: 'Числа / Сандар', example: 'НОК(4, 6) = 12' },
  { ru: 'Обыкновенная дробь', kk: 'Жай бөлшек', category: 'Числа / Сандар', example: '3/4, 5/8' },
  { ru: 'Числитель', kk: 'Алым', category: 'Числа / Сандар', example: 'В дроби 3/7 числитель — 3' },
  { ru: 'Знаменатель', kk: 'Бөлім', category: 'Числа / Сандар', example: 'В дроби 3/7 знаменатель — 7' },
  { ru: 'Смешанное число', kk: 'Аралас сан', category: 'Числа / Сандар', example: '2 1/3' },
  { ru: 'Десятичная дробь', kk: 'Ондық бөлшек', category: 'Числа / Сандар', example: '0,75; 3,14' },
  { ru: 'Процент', kk: 'Пайыз', category: 'Числа / Сандар', example: '25% = 0,25 = 1/4' },
  { ru: 'Рациональное число', kk: 'Рационал сан', category: 'Числа / Сандар', example: '-5; 0; 2,5; -1/3' },
  { ru: 'Модуль числа', kk: 'Санның модулі', category: 'Числа / Сандар', example: '|-7| = 7' },
  { ru: 'Отношение', kk: 'Қатынас', category: 'Алгебра', example: '6 : 2 = 3' },
  { ru: 'Пропорция', kk: 'Пропорция', category: 'Алгебра', example: 'a : b = c : d' },
  { ru: 'Уравнение', kk: 'Теңдеу', category: 'Алгебра', example: '3x - 5 = 10' },
  { ru: 'Неравенство', kk: 'Теңсіздік', category: 'Алгебра', example: '2x + 1 > 7' },
  { ru: 'Линейная функция', kk: 'Сызықтық функция', category: 'Алгебра', example: 'y = kx + b' },
  { ru: 'Система уравнений', kk: 'Теңдеулер жүйесі', category: 'Алгебра', example: '{ x + y = 5; x - y = 1 }' },
  { ru: 'Среднее арифметическое', kk: 'Арифметикалық орта', category: 'Алгебра', example: '(4 + 6 + 8) / 3 = 6' },
  { ru: 'Угол', kk: 'Бұрыш', category: 'Геометрия', example: 'Острый (<90°), прямой (90°)' },
  { ru: 'Окружность и круг', kk: 'Шеңбер және дөңгелек', category: 'Геометрия', example: 'C = 2πR, S = πR²' },
  { ru: 'Координатная плоскость', kk: 'Координаталық жазықтық', category: 'Геометрия', example: 'Точка A(x; y)' },
  { ru: 'ФО (Формативное оценивание)', kk: 'ҚБ (Қалыптастырушы бағалау)', category: 'Оценивание / Бағалау', example: '1–10 баллов на уроке' },
  { ru: 'СОР (Суммативное за раздел)', kk: 'БЖБ (Бөлім бойынша жиынтық бағалау)', category: 'Оценивание / Бағалау', example: '25% в четвертной оценке' },
  { ru: 'СОЧ (Суммативное за четверть)', kk: 'ТЖБ (Тоқсандық жиынтық бағалау)', category: 'Оценивание / Бағалау', example: '50% в четвертной оценке' },
];
