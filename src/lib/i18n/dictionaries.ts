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
  todaySubTeacher: string;
  todaySubStudent: string;
  todayClassLabel: string;
  todayStatTopics: string;
  todayStatSims: string;
  todayJoinTitle: string;
  todayJoinSub: string;
  todayJoinPlaceholder: string;
  todayJoinBtn: string;
  todayJoiningBtn: string;
  todayMistakesTitle: string;
  todayMistakesSub: string;
  todayMistakesBtn: string;
  todayGuestTitle: string;
  todayGuestSub: string;
  todayGuestBtn: string;
  todayBadgeNow: string;
  todayBadgeDone: string;
  todayBadgeNotes: string;
  todayBadgeSim: string;
  todayOpenLesson: string;
  todayResume: string;
  todayBackToLesson: string;
  todayAllTopics: string;
  todayEmptyTeacherTitle: string;
  todayEmptyStudentTitle: string;
  todayEmptyTeacherSub: string;
  todayEmptyStudentSub: string;
  todayHwSent: string;
  todayHwPoints: string;
  todayHwSolve: string;
  todayHwView: string;
  todayHwGraded: string;
  todayHwOpen: string;
  todayFoAbsent: string;
  todayFoHigh: string;
  todayFoGood: string;
  todayFoRepeat: string;
  todayOpenTopic: string;
  todayTomorrow: string;
  todayPrepAhead: string;
  todayCommunityTitle: string;
  todayCommunityTop: string;
  todayCommunityDone: string;
  todayCommunityLeft: string;
  todayCommunityYou: string;
  todayAllSimsLink: string;
  gamShop: string;
  gamStartStreak: string;
  gamBadgesTitle: string;
  gamShopTitle: string;
  gamBadgesTab: string;
  gamShopTab: string;
  gamFreezeStock: string;
  gamFreezeBtn: string;
  gamFreezingBtn: string;
  gamFreezeActive: string;
  gamBuyFor: string;
  gamAvatarsHeading: string;
  gamTitlesHeading: string;
  gamEquipped: string;
  gamEquip: string;
  gamActive: string;
  gamSelect: string;
  dailySolved: string;
  dailyCheck: string;
  dailyChecking: string;
  dailyNeedHint: string;
  dailyHideHint: string;
  dailyUpdatesAt: string;
  dailyGreatAnswer: string;
  dailyShowSteps: string;
  dailyHideSteps: string;
  dailyWrongMsg: string;
  dailyHintPrefix: string;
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
    todaySubTeacher:
      'Проверяй, что сегодня видят твои классы, или открой любой урок для назначения.',
    todaySubStudent:
      'Здесь собрано всё главное на сегодня, домашка и твои тренажёры.',
    todayClassLabel: 'Класс:',
    todayStatTopics: 'тем пройдено',
    todayStatSims: 'в тренажёрах',
    todayJoinTitle: 'Присоединись к своему классу по коду',
    todayJoinSub:
      'Введи код класса от учителя, чтобы видеть расписание уроков, ДЗ и оценки ФО.',
    todayJoinPlaceholder: 'Код (напр. 5B-2026)',
    todayJoinBtn: 'Войти в класс',
    todayJoiningBtn: 'Входим...',
    todayMistakesTitle: 'Работа над ошибками',
    todayMistakesSub:
      'Закрой сложные примеры из тренажёров и Арены — за каждую исправленную ошибку +10 XP!',
    todayMistakesBtn: '🔧 Закрыть пробелы →',
    todayGuestTitle: 'Войди в аккаунт своего класса',
    todayGuestSub:
      'Тогда здесь появятся сегодняшние уроки, твои домашние задания и оценки учителя.',
    todayGuestBtn: 'Войти или зарегистрироваться',
    todayBadgeNow: '● Урок сегодня',
    todayBadgeDone: '✓ Пройдено',
    todayBadgeNotes: '📘 Конспект',
    todayBadgeSim: '🎮 Тренажёр',
    todayOpenLesson: 'Открыть урок →',
    todayResume: '↩ Продолжить',
    todayBackToLesson: 'Вернуться →',
    todayAllTopics: 'Все темы',
    todayEmptyTeacherTitle: 'На сегодня для этого класса урок ещё не закреплён',
    todayEmptyStudentTitle: 'На сегодня особых назначений нет',
    todayEmptyTeacherSub:
      'Открой любую тему в курсе в режиме «Редактор» и нажми «📅 Назначить классу» — карточка сразу загорится здесь зелёным.',
    todayEmptyStudentSub:
      'Ты можешь открыть любую тему программы или потренироваться в симуляторах.',
    todayHwSent: '✓ Отправлено',
    todayHwPoints: 'Баллы:',
    todayHwSolve: 'Решать ДЗ →',
    todayHwView: 'Посмотреть →',
    todayHwGraded: '✓ Проверено учителем',
    todayHwOpen: 'Открыть работу →',
    todayFoAbsent: 'Отсутствовал',
    todayFoHigh: 'Высокий уровень',
    todayFoGood: 'Хороший темп',
    todayFoRepeat: 'Стоит повторить',
    todayOpenTopic: 'Открыть тему →',
    todayTomorrow: 'Завтра',
    todayPrepAhead: 'Подготовиться заранее →',
    todayCommunityTitle: 'Команда класса',
    todayCommunityTop: '⭐ Лидеры класса по опыту (Топ-5)',
    todayCommunityDone: 'Выполнено',
    todayCommunityLeft: 'Осталось:',
    todayCommunityYou: '(ты)',
    todayAllSimsLink: 'Все 9 тренажёров →',
    gamShop: 'Магазин',
    gamStartStreak: 'Старт серии',
    gamBadgesTitle: '🏅 Мои достижения',
    gamShopTitle: '🛍️ Магазин наград XP',
    gamBadgesTab: '🏅 Достижения',
    gamShopTab: '🛍️ Магазин',
    gamFreezeStock: 'В запасе:',
    gamFreezeBtn: '❄️ Защитить сегодня',
    gamFreezingBtn: 'Защищаем...',
    gamFreezeActive: '✓ Защита активна',
    gamBuyFor: 'Купить за',
    gamAvatarsHeading: '🎭 Эксклюзивные аватары (профиль + Арена)',
    gamTitlesHeading: '🏷️ Почётные титулы',
    gamEquipped: '✓ Надет',
    gamEquip: 'Надеть',
    gamActive: '✓ Активен',
    gamSelect: 'Выбрать',
    dailySolved: '✓ Решено сегодня',
    dailyCheck: 'Проверить →',
    dailyChecking: 'Проверяем...',
    dailyNeedHint: '💡 Нужна подсказка?',
    dailyHideHint: 'Скрыть подсказку',
    dailyUpdatesAt: 'Обновляется каждый день в 00:00 (Алматы)',
    dailyGreatAnswer: '🎉 Отлично! Ответ:',
    dailyShowSteps: 'Показать разбор',
    dailyHideSteps: 'Скрыть разбор',
    dailyWrongMsg: 'Пока неточно — попробуй ещё раз или открой подсказку 💡',
    dailyHintPrefix: 'Подсказка:',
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
    todaySubTeacher:
      'Сыныптарыңның бүгінгі сабақтарын тексер немесе жаңа тақырып тағайында.',
    todaySubStudent:
      'Мұнда бүгінгі басты сабақтар, үй тапсырмасы және тренажерлер жиналған.',
    todayClassLabel: 'Сынып:',
    todayStatTopics: 'тақырып өтілді',
    todayStatSims: 'тренажерде',
    todayJoinTitle: 'Код арқылы сыныбыңа қосыл',
    todayJoinSub:
      'Сабақ кестесін, үй тапсырмасын және ҚБ бағаларын көру үшін мұғалім берген кодты енгіз.',
    todayJoinPlaceholder: 'Код (мыс. 5B-2026)',
    todayJoinBtn: 'Сыныпқа кіру',
    todayJoiningBtn: 'Қосылуда...',
    todayMistakesTitle: 'Қатемен жұмыс',
    todayMistakesSub:
      'Тренажерлер мен Аренадағы қиын есептерді түзет — әр дұрыс жауапқа +10 XP!',
    todayMistakesBtn: '🔧 Қателерді түзету →',
    todayGuestTitle: 'Сынып аккаунтыңа кір',
    todayGuestSub:
      'Сонда мұнда бүгінгі сабақтар, үй тапсырмаларың және мұғалім бағалары көрінеді.',
    todayGuestBtn: 'Кіру немесе тіркелу',
    todayBadgeNow: '● Бүгінгі сабақ',
    todayBadgeDone: '✓ Өтілді',
    todayBadgeNotes: '📘 Конспект',
    todayBadgeSim: '🎮 Тренажер',
    todayOpenLesson: 'Сабақты ашу →',
    todayResume: '↩ Жалғастыру',
    todayBackToLesson: 'Оралу →',
    todayAllTopics: 'Барлық тақырып',
    todayEmptyTeacherTitle: 'Бүгінге бұл сыныпқа сабақ әлі бекітілмеген',
    todayEmptyStudentTitle: 'Бүгінге арнайы тапсырмалар жоқ',
    todayEmptyTeacherSub:
      'Курста кез келген тақырыпты «Редактор» режимінде ашып, «📅 Сыныпқа тағайындау» батырмасын бас.',
    todayEmptyStudentSub:
      'Бағдарламаның кез келген тақырыбын ашуға немесе тренажерлерде жаттығуға болады.',
    todayHwSent: '✓ Жіберілді',
    todayHwPoints: 'Ұпай:',
    todayHwSolve: 'Үй жұмысын орындау →',
    todayHwView: 'Қарау →',
    todayHwGraded: '✓ Мұғалім тексерді',
    todayHwOpen: 'Жұмысты ашу →',
    todayFoAbsent: 'Қатыспады',
    todayFoHigh: 'Жоғары деңгей',
    todayFoGood: 'Жақсы қарқын',
    todayFoRepeat: 'Қайталау керек',
    todayOpenTopic: 'Тақырыпты ашу →',
    todayTomorrow: 'Ертең',
    todayPrepAhead: 'Алдын ала дайындалу →',
    todayCommunityTitle: 'Сынып командасы',
    todayCommunityTop: '⭐ Тәжірибе бойынша сынып көшбасшылары (Топ-5)',
    todayCommunityDone: 'Орындалды',
    todayCommunityLeft: 'Қалды:',
    todayCommunityYou: '(сен)',
    todayAllSimsLink: 'Барлық 9 тренажер →',
    gamShop: 'Дүкен',
    gamStartStreak: 'Серияны бастау',
    gamBadgesTitle: '🏅 Менің жетістіктерім',
    gamShopTitle: '🛍️ XP марапаттар дүкені',
    gamBadgesTab: '🏅 Жетістіктер',
    gamShopTab: '🛍️ Дүкен',
    gamFreezeStock: 'Қорда:',
    gamFreezeBtn: '❄️ Бүгін қорғау',
    gamFreezingBtn: 'Қорғалуда...',
    gamFreezeActive: '✓ Қорғаныс белсенді',
    gamBuyFor: 'Сатып алу:',
    gamAvatarsHeading: '🎭 Эксклюзивті аватарлар (профиль + Арена)',
    gamTitlesHeading: '🏷️ Құрметті атақтар',
    gamEquipped: '✓ Киілген',
    gamEquip: 'Кию',
    gamActive: '✓ Белсенді',
    gamSelect: 'Таңдау',
    dailySolved: '✓ Бүгін шешілді',
    dailyCheck: 'Тексеру →',
    dailyChecking: 'Тексеруде...',
    dailyNeedHint: '💡 Көмек керек пе?',
    dailyHideHint: 'Көмекті жасыру',
    dailyUpdatesAt: 'Күн сайын 00:00-де жаңарады (Алматы)',
    dailyGreatAnswer: '🎉 Жарайсың! Жауап:',
    dailyShowSteps: 'Талдауды көрсету',
    dailyHideSteps: 'Талдауды жасыру',
    dailyWrongMsg: 'Әзірге дәл емес — қайталап көр немесе көмекті аш 💡',
    dailyHintPrefix: 'Көмек:',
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
