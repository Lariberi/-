'use strict';

const palettes = {
  plum: ['Слива и золото', '#1f1729', '#2e223a', '#e8b974', '#f7ecde'],
  forest: ['Лес и медь', '#112522', '#1c3530', '#edb79a', '#f3eee1'],
  ocean: ['Индиго и лёд', '#141b35', '#232d4a', '#a8d7f0', '#f5f3ff'],
  parchment: ['Пергамент и бордо', '#f6eddb', '#fff8ed', '#842d44', '#332020'],
};
const loreFields = [['title', 'Название'], ['category', 'Категория'], ['body', 'Текст записи', true]];
const loreSections = [['Запись', loreFields]];
const screen = document.querySelector('#screen');
const back = document.querySelector('#back');
const tabs = document.querySelectorAll('[data-tab]');
const stack = [];
let state = load();
let route = { tab: 'characters', page: 'list' };

function load() {
  const defaults = {
    characters: [], lore: starterLore, folders: { characters: [], lore: [] }, authorName: '',
    theme: 'plum', custom: palettes.plum.slice(1), font: 16,
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('grimoire.v1')) };
  } catch {
    return defaults;
  }
}

function save(changes) {
  const next = { ...state, ...changes };
  try {
    localStorage.setItem('grimoire.v1', JSON.stringify(next));
    state = next;
    return true;
  } catch {
    alert('Не удалось сохранить данные. Проверьте свободное место на устройстве.');
    return false;
  }
}

function node(tag, name, className) {
  const element = document.createElement(tag);
  if (name != null) element.textContent = name;
  if (className) element.className = className;
  return element;
}

function button(name, action, className) {
  const element = node('button', name, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function createId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function navigate(page, item) {
  stack.push(route);
  route = { ...route, page, item };
  render();
}

window.goBack = () => {
  if (!stack.length) return false;
  route = stack.pop();
  render();
  return true;
};

function showList(folderId = '') {
  stack.length = 0;
  route = { tab: route.tab, page: 'list' };
  if (folderId && currentFolders().some(folder => folder.id === folderId)) {
    stack.push(route);
    route = { ...route, folderId };
  }
  render();
}

function showRecord(entry) {
  showList(recordFolderId(entry));
  navigate('detail', entry);
}

back.addEventListener('click', window.goBack);
document.querySelector('#settings').addEventListener('click', () => navigate('settings'));
tabs.forEach(tab => tab.addEventListener('click', () => {
  route.tab = tab.dataset.tab;
  showList();
}));

function render() {
  applyTheme();
  screen.replaceChildren();
  back.hidden = !stack.length;
  document.querySelector('#settings').hidden = route.page === 'settings';
  tabs.forEach(tab => {
    if (tab.dataset.tab === route.tab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  if (route.page === 'settings') renderSettings();
  else if (route.page === 'transfer') renderTransfer();
  else if (route.page === 'edit') renderEditor();
  else if (route.page === 'detail') renderDetail();
  else if (route.page === 'folderEdit') renderFolderEditor();
  else if (route.page === 'move') renderMove();
  else renderList();
  resizeTextFields(screen);
  window.scrollTo(0, 0);
}

function textField(long = false) {
  const field = node('textarea', null, 'autogrow');
  field.rows = long ? 3 : 1;
  return field;
}

function resizeTextField(field) {
  if (!field.clientWidth) return;
  field.style.height = 'auto';
  field.style.height = field.scrollHeight + field.offsetHeight - field.clientHeight + 'px';
}

function resizeTextFields(container) {
  container.querySelectorAll('textarea.autogrow').forEach(resizeTextField);
}

screen.addEventListener('input', event => {
  if (event.target.matches('textarea.autogrow')) resizeTextField(event.target);
});
screen.addEventListener('toggle', event => {
  if (event.target instanceof HTMLDetailsElement && event.target.open) resizeTextFields(event.target);
}, true);
window.addEventListener('resize', () => resizeTextFields(screen));

function renderList() {
  const character = route.tab === 'characters';
  const folders = currentFolders();
  const folder = folders.find(item => item.id === route.folderId);
  const entries = recordsInFolder(folder?.id);
  const hero = node('section', null, 'hero');
  const sigil = node('span', character ? '♞' : '◇', 'sigil');
  sigil.setAttribute('aria-hidden', 'true');
  const actions = node('div', null, 'actions');
  actions.append(button(character ? '+ Создать персонажа' : '+ Добавить запись', () => navigate('edit'), 'primary'));
  actions.append(folder
    ? button('Переименовать папку', () => navigate('folderEdit', folder))
    : button('+ Новая папка', () => navigate('folderEdit')));
  if (entries.length > 1 || (!folder && folders.length > 1)) {
    actions.append(button(route.ordering ? 'Готово' : 'Изменить порядок', () => {
      route = { ...route, ordering: !route.ordering };
      refreshListPosition();
    }));
  }
  hero.append(sigil, node('h1', folder?.name ?? (character ? 'Персонажи' : 'Знания о мире')), actions);
  screen.append(hero);
  if (!folder) renderFolders(folders);
  if (!entries.length) screen.append(node('p', folder ? 'В папке пока нет записей.' : 'Вне папок пока нет записей.', 'muted'));
  if (!folder && folders.length && entries.length) screen.append(node('h2', 'Без папки'));
  entries.forEach((entry, index) => {
    const card = button(null, () => navigate('detail', entry), 'card list-button');
    const subtitle = character ? [entry.class, entry.path].filter(Boolean).join(' · ') : entry.category;
    const text = node('span', null, 'record-label');
    text.append(node('strong', character ? entry.name : entry.title));
    if (subtitle) text.append(node('small', subtitle));
    const picture = character ? imageElement(entry.image, '', 'record-thumbnail') : null;
    if (picture) card.append(picture);
    card.append(text);
    const row = node('div', null, 'ordered-row');
    row.append(card);
    if (route.ordering) {
      row.append(orderControls(entries, index, entry.name || entry.title, (first, second) => {
        if (save({ [route.tab]: swapped(state[route.tab], first, second) })) refreshListPosition();
      }));
    }
    screen.append(row);
  });
}

function sections() {
  return route.tab === 'characters' ? characterSections : loreSections;
}

function statBadge(id, text) {
  const badge = node('span', text, 'stat-badge');
  badge.style.backgroundColor = statColors[id];
  badge.style.color = contrastColor(statColors[id]);
  return badge;
}

function collectionEditor(collection, items) {
  const section = node('section', null, 'card');
  const entries = node('div');
  const pictures = new WeakMap();
  function addItem(item = {}) {
    const row = node('fieldset', null, 'entry');
    if (item.name || collection.title) row.append(node('legend', item.name || collection.title));
    const grid = node('div', null, 'fields');
    for (const [id, label, type, required] of collection.fields) {
      const wrapper = node('label');
      const valueLabel = id === 'value' || id === 'note';
      wrapper.append(node('span', label, valueLabel ? 'visually-hidden' : null));
      const input = type === 'number' || type === 'integer' ? node('input') : textField(type === 'textarea');
      if (input.tagName === 'INPUT') input.type = 'number';
      if (type === 'number') {
        input.min = '0';
        input.step = 'any';
      }
      if (type === 'textarea') wrapper.style.gridColumn = '1 / -1';
      input.dataset.field = id;
      if (type === 'integer') {
        input.step = '1';
        input.dataset.integer = '';
      }
      if (valueLabel) input.placeholder = id === 'value' ? '0' : '…';
      input.value = item[id] ?? '';
      input.required = Boolean(required);
      wrapper.append(input);
      grid.append(wrapper);
    }
    row.append(grid);
    if (collection.imageLabel) {
      const picture = imageEditor(collection.imageLabel, item.image);
      pictures.set(row, picture);
      row.append(picture.panel);
    }
    row.append(button('Убрать', () => {
      row.remove();
      entries.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    entries.append(row);
    return row;
  }
  for (const item of items) addItem(item);
  if (collection.title) section.append(node('h2', collection.title));
  section.append(entries,
    button(collection.add, () => addItem().querySelector('textarea').focus(), 'primary'));
  return {
    section,
    read: () => Array.from(entries.children, row => {
      const item = Object.fromEntries(
        Array.from(row.querySelectorAll('[data-field]'), input => [
          input.dataset.field, input.hasAttribute('data-integer') ? readInteger(input) : input.value.trim(),
        ]),
      );
      if (pictures.has(row)) item.image = pictures.get(row).read();
      return item;
    }),
  };
}

function groupedSkills(items = []) {
  const groups = new Map([...statFields, ['', 'Без характеристики']].map(([id]) => [id, []]));
  for (const item of items) {
    const name = item.name.trim().toLowerCase();
    const catalogGroup = statFields.find(([id]) => statCatalog[id].some(stat => stat.toLowerCase() === name));
    const id = catalogGroup?.[0] ?? item.stat;
    groups.get(groups.has(id) ? id : '').push(item);
  }
  return groups;
}

function namedInput(label, value, integer = false, quiet = false) {
  const wrapper = node('label');
  wrapper.append(node('span', label, quiet ? 'visually-hidden' : null));
  const input = integer ? node('input') : textField();
  if (integer) {
    input.type = 'number';
    input.step = '1';
    input.dataset.integer = '';
  }
  if (quiet) input.placeholder = integer ? '0' : '…';
  input.value = value ?? '';
  wrapper.append(input);
  return [wrapper, input];
}

function readInteger(input) {
  return Number.isSafeInteger(input.valueAsNumber) ? input.valueAsNumber : null;
}

function statPairEditor(name, stat) {
  const row = node('fieldset', null, 'stat-pair');
  row.append(node('legend', name));
  const [mainLabel, main] = namedInput('Основное значение', stat.value, true, true);
  const [noteLabel, note] = namedInput('Второстепенное значение', stat.note, false, true);
  row.append(mainLabel, noteLabel);
  return { row, read: () => ({ value: readInteger(main), note: note.value.trim() }) };
}

function combinedStat(stat) {
  return [stat.value, stat.note].filter(part => part !== null && part !== '').join(' · ');
}

function sumStats(items) {
  return items.reduce((total, item) => total + BigInt(item.value ?? 0), 0n);
}

function statTotals() {
  const box = node('div', null, 'stat-totals');
  const attributes = node('p');
  const skills = node('p');
  box.append(attributes, skills);
  function update(attributeSum, skillSum) {
    attributes.textContent = 'Общая сумма характеристик: ' + attributeSum;
    skills.textContent = 'Общая сумма статов: ' + skillSum;
  }
  return { box, update };
}

function statEditor(form, entry = {}) {
  const section = node('section', null, 'card');
  const totals = statTotals();
  section.append(node('h2', 'Характеристики и статы'), totals.box);
  const stored = normalizedStats(entry);
  const groups = groupedSkills(stored.skillEntries);
  const readers = [];
  for (const [id, label] of [...statFields, ['', 'Прочие статы и навыки']]) {
    const details = node('details', null, 'stat-group');
    const summary = node('summary');
    summary.append(id ? statBadge(id, label) : node('span', label));
    const subtotal = node('span', null, 'stat-subtotal');
    summary.append(subtotal);
    details.append(summary);
    let main = null;
    if (id) {
      main = statPairEditor(label, { value: stored[id], note: stored[id + 'Note'] });
      details.append(main.row);
    }
    const remaining = [...groups.get(id)];
    const fields = node('div');
    const fixed = (statCatalog[id] ?? []).map(name => {
      const index = remaining.findIndex(item => item.name.trim().toLowerCase() === name.toLowerCase());
      const existing = index === -1 ? undefined : remaining.splice(index, 1)[0];
      const editor = statPairEditor(name, existing ?? { value: null, note: '' });
      fields.append(editor.row);
      return () => ({ name, ...editor.read(), stat: id });
    });
    const custom = collectionEditor({ add: '+ Добавить свой стат', fields: skillFields }, remaining);
    custom.section.className = 'stat-custom';
    details.append(fields, custom.section);
    section.append(details);
    readers.push({ id, main, subtotal, read: () => [
      ...fixed.map(read => read()).filter(item => item.value !== null || item.note),
      ...custom.read().map(item => ({ ...item, stat: id })),
    ] });
  }
  form.append(section);
  function readAll() {
    const result = { skillEntries: [] };
    let attributeSum = 0n;
    for (const { id, main, subtotal, read } of readers) {
      const items = read();
      subtotal.textContent = 'Сумма статов: ' + sumStats(items);
      result.skillEntries.push(...items);
      if (main) {
        const { value, note } = main.read();
        result[id] = value;
        result[id + 'Note'] = note;
        attributeSum += BigInt(value ?? 0);
      }
    }
    totals.update(attributeSum, sumStats(result.skillEntries));
    return result;
  }
  section.addEventListener('input', readAll);
  readAll();
  return readAll;
}

function characterExtras(form, entry = {}) {
  const section = node('details', null, 'card');
  section.append(node('summary', 'Расширенные настройки'));
  const portrait = imageEditor('Фото персонажа', entry.image);
  section.append(portrait.panel);
  const petPanel = node('div');
  let pet = null;
  function showPet(name = '', image = '') {
    const [label, input] = namedInput('Имя пэта', name);
    const picture = imageEditor('Фото пэта', image);
    pet = { input, picture };
    petPanel.replaceChildren(node('h3', 'Пэт'), label, picture.panel,
      button('Убрать пэта', () => { pet = null; showAddPet(); }));
    resizeTextField(input);
  }
  function showAddPet() {
    petPanel.replaceChildren(button('+ Добавить пэта', () => {
      showPet();
      pet.input.focus();
    }));
  }
  section.append(petPanel);
  form.append(section);
  if (entry.pet || entry.petImage) showPet(entry.pet, entry.petImage);
  else showAddPet();
  return () => ({ image: portrait.read(), pet: pet?.input.value.trim() ?? '', petImage: pet?.picture.read() ?? '' });
}

function renderEditor() {
  const character = route.tab === 'characters';
  const title = route.item ? 'Редактирование' : (character ? 'Новый персонаж' : 'Новая запись');
  const form = node('form');
  for (const [heading, fields] of sections()) {
    const section = node('section', null, 'card');
    section.append(node('h2', heading));
    const grid = node('div', null, 'fields');
    for (const [id, label, multiline] of fields) {
      const wrapper = node('label', label);
      const input = textField(multiline);
      input.name = id;
      input.value = route.item?.[id] ?? '';
      input.required = id === 'name' || id === 'title';
      if (multiline) wrapper.style.gridColumn = '1 / -1';
      wrapper.append(input);
      grid.append(wrapper);
    }
    section.append(grid);
    form.append(section);
  }
  const readStats = character ? statEditor(form, route.item) : null;
  const collections = character ? characterCollections.map(collection => {
    const editor = collectionEditor(collection, route.item?.[collection.id] ?? []);
    form.append(editor.section);
    return [collection.id, editor.read];
  }) : [];
  const readExtras = character ? characterExtras(form, route.item) : null;
  const submit = node('button', 'Сохранить', 'primary');
  submit.type = 'submit';
  form.append(submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (form.querySelector('[data-loading-image]')) {
      alert('Дождитесь окончания подготовки изображения.');
      return;
    }
    for (const input of form.querySelectorAll('[data-integer]')) {
      if (!input.value || readInteger(input) !== null) continue;
      input.setCustomValidity('Введите целое число в пределах ±9 007 199 254 740 991.');
      input.reportValidity();
      input.setCustomValidity('');
      return;
    }
    for (const field of form.querySelectorAll('[required]')) {
      if (field.value.trim()) continue;
      field.value = '';
      const group = field.closest('details');
      if (group) group.open = true;
      field.reportValidity();
      return;
    }
    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    if (readStats) Object.assign(data, readStats());
    if (readExtras) Object.assign(data, readExtras());
    for (const [key, read] of collections) data[key] = read();
    const metadata = route.item ?? { id: createId(), author: state.authorName, folderId: route.folderId ?? '' };
    const entry = { ...metadata, ...data };
    const entries = state[route.tab];
    const updated = route.item ? entries.map(item => item.id === entry.id ? entry : item) : [entry, ...entries];
    if (save({ [route.tab]: updated })) showRecord(entry);
  });
  form.addEventListener('invalid', event => {
    const group = event.target.closest('details');
    if (group) group.open = true;
  }, true);
  screen.append(node('h1', title), form);
}

function renderDetail() {
  const entry = route.item;
  const title = entry.name || entry.title;
  const actions = node('div', null, 'actions');
  const shareText = [title];
  const author = 'Создатель: ' + (entry.author || 'не указан');
  shareText.push(author);
  actions.append(button('Изменить', () => navigate('edit', entry)));
  if (currentFolders().length) actions.append(button('Переместить', () => navigate('move', entry)));
  if (window.AndroidApp?.sendTransferFile) {
    actions.append(button('В мессенджер', () => sendRecordToChat(entry), 'primary'));
  }
  actions.append(button('Поделиться текстом', () => share(title, shareText.join('\n'))));
  actions.append(button('Удалить', () => {
    if (confirm('Удалить «' + title + '»?') &&
        save({ [route.tab]: state[route.tab].filter(item => item.id !== entry.id) })) showList(recordFolderId(entry));
  }));
  screen.append(node('h1', title), node('p', author, 'muted'), actions);
  const portrait = imageElement(entry.image, 'Фото персонажа');
  if (portrait) screen.append(portrait);
  for (const [heading, fields] of sections()) {
    const filled = fields.filter(([id]) => id !== 'name' && id !== 'title' && entry[id]);
    if (!filled.length) continue;
    const section = node('section', null, 'card');
    const list = node('dl');
    shareText.push('', heading);
    for (const [id, label] of filled) {
      list.append(node('dt', label), node('dd', entry[id], 'prose'));
      shareText.push(label + ': ' + entry[id]);
    }
    section.append(node('h2', heading), list);
    screen.append(section);
  }
  if (route.tab === 'characters') {
    if (entry.pet || entry.petImage) {
      const pet = node('section', null, 'card');
      pet.append(node('h2', 'Пэт'));
      if (entry.pet) pet.append(node('p', entry.pet, 'prose'));
      const photo = imageElement(entry.petImage, 'Фото пэта');
      if (photo) pet.append(photo);
      screen.append(pet);
      if (entry.pet) shareText.push('', 'Пэт: ' + entry.pet);
    }
    renderStats(entry, shareText);
    renderCollections(entry, shareText);
  }
}

function renderStats(entry, shareText) {
  const section = node('section', null, 'card');
  const totals = statTotals();
  const stored = normalizedStats(entry);
  const attributeSum = sumStats(statFields.map(([id]) => ({ value: stored[id] })));
  totals.update(attributeSum, sumStats(stored.skillEntries));
  section.append(node('h2', 'Характеристики и статы'), totals.box);
  shareText.push('', ...Array.from(totals.box.children, element => element.textContent));
  const groups = groupedSkills(stored.skillEntries);
  for (const [id, label] of [...statFields, ['', 'Прочие статы и навыки']]) {
    const items = groups.get(id);
    if (!id && !items.length) continue;
    const details = node('details', null, 'stat-group');
    const summary = node('summary');
    summary.append(id ? statBadge(id, label) : node('span', label));
    const main = id ? combinedStat({ value: stored[id], note: stored[id + 'Note'] }) : '';
    if (main) summary.append(node('strong', main, 'stat-value'));
    const subtotal = 'Сумма статов: ' + sumStats(items);
    summary.append(node('span', subtotal, 'stat-subtotal'));
    details.append(summary);
    const list = node('dl', null, 'stat-list');
    const remaining = [...items];
    const catalog = (statCatalog[id] ?? []).map(name => {
      const index = remaining.findIndex(item => item.name.trim().toLowerCase() === name.toLowerCase());
      return index === -1 ? { name, value: null, note: '' } : remaining.splice(index, 1)[0];
    });
    for (const item of [...catalog, ...remaining]) {
      list.append(node('dt', item.name), node('dd', combinedStat(item) || '—'));
    }
    shareText.push('', main ? label + ': ' + main : label, subtotal);
    for (const item of items) {
      const values = combinedStat(item);
      shareText.push(item.name + (values ? ': ' + values : ''));
    }
    details.append(list);
    section.append(details);
  }
  screen.append(section);
}

function renderCollections(entry, shareText) {
  for (const collection of characterCollections) {
    const items = entry[collection.id] ?? [];
    if (!items.length) continue;
    const section = node('section', null, 'card');
    section.append(node('h2', collection.title));
    shareText.push('', collection.title);
    if (collection.id === 'inventory') {
      const total = items.reduce((sum, item) => sum + Number(item.weight), 0);
      const label = 'Общий вес: ' + new Intl.NumberFormat('ru', { maximumFractionDigits: 6 }).format(total);
      section.append(node('p', label, 'muted'));
      shareText.push(label);
    }
    for (const item of items) {
      const card = node('article', null, 'entry');
      card.append(node('h3', item.name));
      const photo = imageElement(item.image, collection.imageLabel);
      if (photo) card.append(photo);
      shareText.push('', item.name);
      for (const [id, label] of collection.fields) {
        if (id === 'name' || !item[id]) continue;
        const text = label + ': ' + item[id];
        card.append(node('p', text, 'prose'));
        shareText.push(text);
      }
      section.append(card);
    }
    screen.append(section);
  }
}

async function share(title, text) {
  if (window.AndroidApp) {
    window.AndroidApp.share(title, text);
  } else if (navigator.share) {
    try { await navigator.share({ title, text }); }
    catch (error) { if (error.name !== 'AbortError') alert('Не удалось открыть меню отправки.'); }
  } else {
    const panel = node('textarea');
    panel.value = text;
    panel.readOnly = true;
    panel.setAttribute('aria-label', 'Текст для отправки');
    screen.prepend(panel);
    panel.focus();
    panel.select();
  }
}

function contrastColor(hex) {
  const rgb = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255);
  const linear = rgb.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  const luminance = linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
  return luminance > .179 ? '#000000' : '#ffffff';
}

function applyTheme() {
  const [background, surface, accent, text] = state.theme === 'custom' ? state.custom : palettes[state.theme].slice(1);
  const settings = { background, surface, accent, text, muted: text, ink: contrastColor(accent), size: state.font + 'px' };
  for (const [name, value] of Object.entries(settings)) document.documentElement.style.setProperty('--' + name, value);
  document.documentElement.style.colorScheme = contrastColor(background) === '#000000' ? 'light' : 'dark';
}

function renderSettings() {
  const profile = node('form', null, 'card');
  const [nameLabel, nameInput] = namedInput('Ваше имя', state.authorName);
  nameInput.maxLength = 100;
  nameInput.autocomplete = 'name';
  const saveName = node('button', 'Сохранить имя', 'primary');
  saveName.type = 'submit';
  const profileStatus = node('span', null, 'muted');
  profileStatus.setAttribute('role', 'status');
  const profileActions = node('div', null, 'actions');
  profileActions.append(saveName, profileStatus);
  profile.append(nameLabel, profileActions);
  nameInput.addEventListener('input', () => { profileStatus.textContent = ''; });
  profile.addEventListener('submit', event => {
    event.preventDefault();
    const authorName = nameInput.value.trim();
    if (save({ authorName })) {
      nameInput.value = authorName;
      resizeTextField(nameInput);
      profileStatus.textContent = 'Имя сохранено.';
    }
  });
  const themes = node('section', null, 'card');
  const choices = node('div', null, 'palettes');
  for (const [id, [label, ...colors]] of Object.entries(palettes)) {
    const option = button(null, () => { if (save({ theme: id })) render(); });
    const swatches = node('span', null, 'swatches');
    swatches.setAttribute('aria-hidden', 'true');
    for (const color of colors) {
      const swatch = node('span', null, 'swatch');
      swatch.style.backgroundColor = color;
      swatches.append(swatch);
    }
    option.setAttribute('aria-pressed', String(state.theme === id));
    option.append(swatches, label);
    choices.append(option);
  }
  const custom = node('div', null, 'fields');
  ['Фон', 'Карточки', 'Акцент', 'Текст'].forEach((label, index) => {
    const field = node('label', label);
    const input = node('input');
    input.type = 'color';
    input.value = state.custom[index];
    input.addEventListener('change', () => {
      const colors = [...state.custom];
      colors[index] = input.value;
      if (save({ theme: 'custom', custom: colors })) render();
    });
    field.append(input);
    custom.append(field);
  });
  const customChoice = button('Применить свои цвета', () => { if (save({ theme: 'custom' })) render(); });
  customChoice.setAttribute('aria-pressed', String(state.theme === 'custom'));
  themes.append(node('h2', 'Тема'), choices, custom, customChoice);
  const size = node('label', 'Размер шрифта', 'card');
  const font = node('select');
  for (const [value, label] of [[14, 'Мелкий'], [16, 'Обычный'], [19, 'Крупный'], [22, 'Очень крупный']]) {
    const option = node('option', label);
    option.value = value;
    option.selected = state.font === value;
    font.append(option);
  }
  font.addEventListener('change', () => { if (save({ font: Number(font.value) })) applyTheme(); });
  size.append(font);
  screen.append(node('h1', 'Настройки'), profile, themes, size);
}

render();
