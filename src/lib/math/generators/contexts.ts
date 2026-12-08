import type { MathRng } from './types';

export interface PersonContext {
  nom: string;
  gen: string;
  dat: string;
  gender: 'm' | 'f';
  /** Подбирает глагол по роду: p.v('купил', 'купила') */
  v: (masc: string, fem: string) => string;
}

interface RawPerson {
  nom: string;
  gen: string;
  dat: string;
  gender: 'm' | 'f';
}

const RAW_PEOPLE: readonly RawPerson[] = [
  { nom: 'Арман', gen: 'Армана', dat: 'Арману', gender: 'm' },
  { nom: 'Диас', gen: 'Диаса', dat: 'Диасу', gender: 'm' },
  { nom: 'Нурасыл', gen: 'Нурасыла', dat: 'Нурасылу', gender: 'm' },
  { nom: 'Алихан', gen: 'Алихана', dat: 'Алихану', gender: 'm' },
  { nom: 'Санжар', gen: 'Санжара', dat: 'Санжару', gender: 'm' },
  { nom: 'Тимур', gen: 'Тимура', dat: 'Тимуру', gender: 'm' },
  { nom: 'Алия', gen: 'Алии', dat: 'Алие', gender: 'f' },
  { nom: 'Аружан', gen: 'Аружан', dat: 'Аружан', gender: 'f' },
  { nom: 'Мадина', gen: 'Мадины', dat: 'Мадине', gender: 'f' },
  { nom: 'Айгерим', gen: 'Айгерим', dat: 'Айгерим', gender: 'f' },
  { nom: 'Дана', gen: 'Даны', dat: 'Дане', gender: 'f' },
  { nom: 'Камила', gen: 'Камилы', dat: 'Камиле', gender: 'f' },
];

function wrapPerson(raw: RawPerson): PersonContext {
  return {
    ...raw,
    v: (masc: string, fem: string) => (raw.gender === 'm' ? masc : fem),
  };
}

export function pickPerson(rng: MathRng): PersonContext {
  return wrapPerson(rng.pick(RAW_PEOPLE));
}

export function pickTwoPeople(rng: MathRng): [PersonContext, PersonContext] {
  const shuffled = rng.shuffle(RAW_PEOPLE);
  return [wrapPerson(shuffled[0]), wrapPerson(shuffled[1])];
}

export function pluralRu(
  n: number,
  one: string,
  few: string,
  many: string
): string {
  const abs = Math.abs(Math.trunc(n));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export interface TransportContext {
  nom: string;
  speeds: readonly number[];
  verbPast: string;
}

const TRANSPORTS: readonly TransportContext[] = [
  { nom: 'Автобус', speeds: [50, 55, 60, 65, 70], verbPast: 'проехал' },
  { nom: 'Поезд «Тальго»', speeds: [80, 90, 100, 110, 120], verbPast: 'прошёл' },
  { nom: 'Автомобиль', speeds: [60, 70, 75, 80, 90], verbPast: 'проехал' },
  { nom: 'Велосипедист', speeds: [12, 14, 15, 16, 18], verbPast: 'проехал' },
];

export function pickTransport(rng: MathRng): TransportContext {
  return rng.pick(TRANSPORTS);
}

const KZ_ROUTES: readonly [string, string][] = [
  ['Алматы', 'Талдыкорганом'],
  ['Астаной', 'Карагандой'],
  ['Шымкентом', 'Таразом'],
  ['Алматы', 'Конаевым'],
  ['Астаной', 'Кокшетау'],
  ['Павлодаром', 'Семеем'],
];

export function pickKzRoute(rng: MathRng): [string, string] {
  return rng.pick(KZ_ROUTES);
}

export interface PackItemContext {
  genPl: string;
  one: string;
  few: string;
  many: string;
  containerOne: string;
  containerGenSg: string;
  containerIncomplete: string;
  containerFew: string;
  containerMany: string;
  containerPrep: string;
}

const PACK_ITEMS: readonly PackItemContext[] = [
  {
    genPl: 'саженцев',
    one: 'саженец',
    few: 'саженца',
    many: 'саженцев',
    containerOne: 'ряд',
    containerGenSg: 'ряда',
    containerIncomplete: 'неполного ряда',
    containerFew: 'ряда',
    containerMany: 'рядов',
    containerPrep: 'по ровным рядам',
  },
  {
    genPl: 'конфет',
    one: 'конфета',
    few: 'конфеты',
    many: 'конфет',
    containerOne: 'подарок',
    containerGenSg: 'подарка',
    containerIncomplete: 'неполного подарка',
    containerFew: 'подарка',
    containerMany: 'подарков',
    containerPrep: 'в одинаковые подарки',
  },
  {
    genPl: 'тетрадей',
    one: 'тетрадь',
    few: 'тетради',
    many: 'тетрадей',
    containerOne: 'стопка',
    containerGenSg: 'стопки',
    containerIncomplete: 'неполной стопки',
    containerFew: 'стопки',
    containerMany: 'стопок',
    containerPrep: 'по одинаковым стопкам',
  },
  {
    genPl: 'яблок',
    one: 'яблоко',
    few: 'яблока',
    many: 'яблок',
    containerOne: 'пакет',
    containerGenSg: 'пакета',
    containerIncomplete: 'неполного пакета',
    containerFew: 'пакета',
    containerMany: 'пакетов',
    containerPrep: 'в одинаковые пакеты',
  },
  {
    genPl: 'карандашей',
    one: 'карандаш',
    few: 'карандаша',
    many: 'карандашей',
    containerOne: 'набор',
    containerGenSg: 'набора',
    containerIncomplete: 'неполного набора',
    containerFew: 'набора',
    containerMany: 'наборов',
    containerPrep: 'по одинаковым наборам',
  },
];

export function pickPackItem(rng: MathRng): PackItemContext {
  return rng.pick(PACK_ITEMS);
}

export interface ShopItemContext {
  accSg: string;
  genPl: string;
  one: string;
  few: string;
  many: string;
  prices: readonly number[];
}

const SHOP_ITEMS: readonly ShopItemContext[] = [
  {
    accSg: 'тетрадь',
    genPl: 'тетрадей',
    one: 'тетрадь',
    few: 'тетради',
    many: 'тетрадей',
    prices: [120, 150, 180, 200, 250],
  },
  {
    accSg: 'ручку',
    genPl: 'ручек',
    one: 'ручка',
    few: 'ручки',
    many: 'ручек',
    prices: [150, 200, 220, 250, 300],
  },
  {
    accSg: 'альбом',
    genPl: 'альбомов',
    one: 'альбом',
    few: 'альбома',
    many: 'альбомов',
    prices: [450, 500, 600, 750],
  },
  {
    accSg: 'книгу',
    genPl: 'книг',
    one: 'книга',
    few: 'книги',
    many: 'книг',
    prices: [1200, 1500, 1800, 2000, 2500],
  },
  {
    accSg: 'маркер',
    genPl: 'маркеров',
    one: 'маркер',
    few: 'маркера',
    many: 'маркеров',
    prices: [250, 300, 350, 400],
  },
];

export function pickShopItem(rng: MathRng): ShopItemContext {
  return rng.pick(SHOP_ITEMS);
}

export interface DivisibleObjectContext {
  accSg: string;
  genSg: string;
  pieceOne: string;
  pieceFew: string;
  pieceMany: string;
  actionPastPl: string;
  verbRemain: string;
}

const DIVISIBLE_OBJECTS: readonly DivisibleObjectContext[] = [
  {
    accSg: 'Пиццу',
    genSg: 'пиццы',
    pieceOne: 'кусок',
    pieceFew: 'куска',
    pieceMany: 'кусков',
    actionPastPl: 'съели',
    verbRemain: 'осталась',
  },
  {
    accSg: 'Плитку шоколада',
    genSg: 'шоколадки',
    pieceOne: 'дольку',
    pieceFew: 'дольки',
    pieceMany: 'долек',
    actionPastPl: 'съели',
    verbRemain: 'осталась',
  },
  {
    accSg: 'Праздничный пирог',
    genSg: 'пирога',
    pieceOne: 'кусочек',
    pieceFew: 'кусочка',
    pieceMany: 'кусочков',
    actionPastPl: 'раздали гостям',
    verbRemain: 'осталась',
  },
  {
    accSg: 'Ленту',
    genSg: 'ленты',
    pieceOne: 'равную часть',
    pieceFew: 'равные части',
    pieceMany: 'равных частей',
    actionPastPl: 'отрезали',
    verbRemain: 'осталась',
  },
];

export function pickDivisibleObject(rng: MathRng): DivisibleObjectContext {
  return rng.pick(DIVISIBLE_OBJECTS);
}

export interface RectPlaceContext {
  genSg: string;
  unit: string;
}

const RECT_PLACES: readonly RectPlaceContext[] = [
  { genSg: 'школьного сада', unit: 'м' },
  { genSg: 'футбольного поля', unit: 'м' },
  { genSg: 'дачного участка', unit: 'м' },
  { genSg: 'комнаты', unit: 'м' },
  { genSg: 'листа картона', unit: 'см' },
  { genSg: 'рамы для картины', unit: 'см' },
];

export function pickRectPlace(rng: MathRng): RectPlaceContext {
  return rng.pick(RECT_PLACES);
}