// Field IDs also identify saved values. Keep them stable when extending the sheet.
const statColors = {
  strength: '#ff0000',
  dexterity: '#00ff00',
  endurance: '#ffff00',
  intellect: '#00ffff',
  wisdom: '#ff00ff',
  charisma: '#000000',
};
const statFields = [
  ['strength', 'Сила'], ['dexterity', 'Ловкость'], ['endurance', 'Выносливость'],
  ['intellect', 'Интеллект'], ['wisdom', 'Мудрость'], ['charisma', 'Харизма'],
];

const characterCollections = [
  { id: 'skillEntries', title: 'Навыки', add: '+ Добавить навык', fields: [
    ['name', 'Название навыка', 'text', true], ['value', 'Ранг и модификаторы', 'text'],
    ['stat', 'Связанная характеристика', 'stat'],
  ] },
  { id: 'inventory', title: 'Инвентарь', add: '+ Добавить предмет', fields: [
    ['name', 'Название предмета', 'text', true], ['weight', 'Вес', 'number', true],
    ['durability', 'Прочность', 'text', true],
  ] },
  { id: 'spellEntries', title: 'Заклинания', add: '+ Создать заклинание', fields: [
    ['name', 'Название заклинания', 'text', true], ['mana', 'Маназатраты', 'number', true],
    ['description', 'Описание заклинания', 'textarea', true],
  ] },
];

const characterSections = [
  ['Личность', [
    ['name', 'Имя'], ['alias', 'Прозвище или роль'], ['age', 'Возраст'],
    ['class', 'Класс и ремесло'], ['scenario', 'Сценарий'],
    ['beliefs', 'Убеждения и их эффекты', true], ['education', 'Образование'],
    ['traits', 'Особенности', true], ['pet', 'Питомец'],
  ]],
  ['Путь и магия', [
    ['path', 'Путь'], ['stage', 'Этап'], ['magic', 'Магия и аспекты', true],
    ['pathNotes', 'Условия и эффекты пути', true], ['spells', 'Заметки о заклинаниях', true],
  ]],
  ['Состояние и ресурсы', [
    ['health', 'ХП'], ['mana', 'Мана'], ['effort', 'Усердие'],
    ['fatigue', 'Усталость'], ['luck', 'Удача'], ['injuries', 'Травмы', true],
  ]],
  ['Характеристики', [
    ...statFields, ['initiative', 'Инициатива'],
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
