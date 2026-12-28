// Field IDs also identify saved values. Keep them stable when extending the sheet.
const statColors = {
  strength: '#db8e91',
  dexterity: '#8bbf9d',
  endurance: '#e1be7a',
  intellect: '#85bdcd',
  wisdom: '#ca9fce',
  charisma: '#abb6cd',
};
const statFields = [
  ['strength', 'Сила'], ['dexterity', 'Ловкость'], ['endurance', 'Выносливость'],
  ['intellect', 'Интеллект'], ['wisdom', 'Мудрость'], ['charisma', 'Харизма'],
];

const statCatalog = {
  strength: ['БНБП', 'Рукопашный бой', 'Рывок', 'Блок и Щит', 'Парирование', 'Пытки'],
  dexterity: ['Сокрытие', 'Метание', 'Уклонение', 'Контратака', 'Лазание', 'Паркур', 'Акробатика'],
  endurance: ['Борьба', 'Ответный Удар', 'Перехват', 'Мореходство', 'Сопротивление'],
  intellect: ['Маскировка', 'Уворот', 'Переигрывание', 'Обучение+Изучение', 'Осмотр', 'Инженерия', 'Баллистика', 'Анализ'],
  wisdom: ['Скрытность', 'Слежка', 'Егерь', 'Альпинизм', 'Ориентация', 'Образование', 'Наблюдение', 'О/И'],
  charisma: ['Угроза', 'Провокация', 'Убеждение+Соблазн', 'Актерское+Финт', 'Наставник', 'Торг'],
};

const skillFields = [
  ['name', 'Название стата', 'text', true],
  ['value', 'Основное значение', 'integer'],
  ['note', 'Второстепенное значение', 'text'],
];

function splitStat(value, note) {
  if (typeof value !== 'string' || typeof note === 'string') {
    return { value: Number.isSafeInteger(value) ? value : null, note: note ?? '' };
  }
  const text = value.trim();
  const match = /^([+-]?\d+)(?=$|\s|[()+−-])/.exec(text);
  const number = match ? Number(match[1]) : null;
  return Number.isSafeInteger(number)
    ? { value: number, note: text.slice(match[0].length).trim() }
    : { value: null, note: text };
}

function normalizedStats(entry) {
  const result = {};
  for (const [id] of statFields) {
    const stat = splitStat(entry[id], entry[id + 'Note']);
    result[id] = stat.value;
    result[id + 'Note'] = stat.note;
  }
  result.skillEntries = (entry.skillEntries ?? []).map(item => ({ ...item, ...splitStat(item.value, item.note) }));
  return result;
}

const characterCollections = [
  { id: 'inventory', title: 'Инвентарь', add: '+ Добавить предмет', fields: [
    ['name', 'Название предмета', 'text', true], ['weight', 'Вес', 'number', true],
    ['durability', 'Прочность', 'text', true], ['description', 'Описание предмета', 'textarea'],
  ], imageLabel: 'Изображение предмета' },
  { id: 'spellEntries', title: 'Заклинания', add: '+ Создать заклинание', fields: [
    ['name', 'Название заклинания', 'text', true], ['mana', 'Маназатраты', 'number', true],
    ['description', 'Описание заклинания', 'textarea', true],
  ], imageLabel: 'Изображение заклинания' },
];

const characterSections = [
  ['Личность', [
    ['name', 'Имя'], ['alias', 'Прозвище или роль'], ['age', 'Возраст'],
    ['class', 'Класс и ремесло'], ['scenario', 'Сценарий'],
    ['beliefs', 'Убеждения и их эффекты', true], ['education', 'Образование'],
    ['traits', 'Особенности', true],
  ]],
  ['Путь и магия', [
    ['path', 'Путь'], ['stage', 'Этап'], ['magic', 'Магия и аспекты', true],
    ['pathNotes', 'Условия и эффекты пути', true], ['spells', 'Заметки о заклинаниях', true],
  ]],
  ['Состояние и ресурсы', [
    ['health', 'ХП'], ['mana', 'Мана'], ['effort', 'Усердие'],
    ['fatigue', 'Усталость'], ['luck', 'Удача'], ['initiative', 'Инициатива'],
    ['injuries', 'Травмы', true],
  ]],
  ['Навыки и снаряжение', [
    ['rules', 'Правила и ограничения навыков', true],
    ['skills', 'Навыки, уровни и модификаторы', true],
    ['gear', 'Снаряжение и артефакты', true], ['blueprints', 'Чертежи', true],
  ]],
  ['Дневник', [
    ['achievements', 'Достижения', true], ['contacts', 'Связи и имена', true],
    ['notes', 'Другие заметки', true],
  ]],
];

const starterLore = [
  { id: 'loc-salt', title: 'Соляной Предел', category: 'Места',
    body: 'Город вырос вокруг старого маяка на краю соляной равнины. Ночью его огонь виден даже там, где башню скрывают холмы.\n\nМестные проводники берут плату вперёд и просят путников не отвечать на голоса из тумана.' },
  { id: 'guild-lantern', title: 'Союз фонарщиков', category: 'Фракции',
    body: 'Фонарщики ведут журнал пропавших путников и отмечают безопасные дороги. Их знак — медный фонарь с тремя прорезями.\n\nСоюз ищет добровольцев, готовых проверить дорогу к заброшенной переправе.' },
];
