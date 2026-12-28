'use strict';

function currentFolders() {
  return state.folders[route.tab] ?? [];
}

function recordFolderId(entry) {
  return currentFolders().some(folder => folder.id === entry.folderId) ? entry.folderId : '';
}

function recordsInFolder(folderId = '') {
  return state[route.tab].filter(entry => recordFolderId(entry) === folderId);
}

function changeFolderList(folders) {
  return save({ folders: { ...state.folders, [route.tab]: folders } });
}

function refreshListPosition() {
  const top = window.scrollY;
  render();
  window.scrollTo(0, top);
}

function orderControls(items, index, label, apply) {
  const controls = node('div', null, 'order-controls');
  for (const [offset, symbol, direction] of [[-1, '↑', 'выше'], [1, '↓', 'ниже']]) {
    const target = index + offset;
    const control = button(symbol, () => {
      if (target >= 0 && target < items.length) apply(items[index], items[target]);
    }, 'icon');
    control.setAttribute('aria-label', 'Переместить «' + label + '» ' + direction);
    control.disabled = target < 0 || target >= items.length;
    controls.append(control);
  }
  return controls;
}

function swapped(items, first, second) {
  const result = [...items];
  const left = result.indexOf(first);
  const right = result.indexOf(second);
  [result[left], result[right]] = [result[right], result[left]];
  return result;
}

function renderFolders(folders) {
  if (!folders.length) return;
  const section = node('section');
  section.append(node('h2', 'Папки'));
  folders.forEach((folder, index) => {
    const row = node('div', null, 'ordered-row');
    const open = button(null, () => {
      stack.push(route);
      route = { ...route, folderId: folder.id, ordering: false };
      render();
    }, 'card list-button');
    const icon = node('span', '▰', 'folder-icon');
    icon.setAttribute('aria-hidden', 'true');
    const label = node('span', null, 'record-label');
    label.append(node('strong', folder.name), node('small', 'Записей: ' + recordsInFolder(folder.id).length));
    open.append(icon, label);
    row.append(open);
    if (route.ordering) {
      row.append(orderControls(folders, index, folder.name, (first, second) => {
        if (changeFolderList(swapped(folders, first, second))) refreshListPosition();
      }));
    }
    section.append(row);
  });
  screen.append(section);
}

function renderFolderEditor() {
  const existing = route.item;
  const form = node('form', null, 'card');
  const [label, input] = namedInput('Название папки', existing?.name);
  input.required = true;
  input.maxLength = 100;
  const submit = node('button', 'Сохранить папку', 'primary');
  submit.type = 'submit';
  form.append(label, submit);
  input.addEventListener('input', () => input.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      input.setCustomValidity('Введите название папки.');
      input.reportValidity();
      return;
    }
    const folders = currentFolders();
    if (folders.some(folder => folder.id !== existing?.id && folder.name.toLowerCase() === name.toLowerCase())) {
      input.setCustomValidity('Папка с таким названием уже есть.');
      input.reportValidity();
      return;
    }
    const folder = { id: existing?.id ?? createId(), name };
    const updated = existing ? folders.map(item => item.id === folder.id ? folder : item) : [...folders, folder];
    if (changeFolderList(updated)) window.goBack();
  });
  screen.append(node('h1', existing ? 'Переименовать папку' : 'Новая папка'), form);
}

function renderMove() {
  const entry = route.item;
  const before = recordFolderId(entry);
  const form = node('form', null, 'card');
  const label = node('label', 'Папка');
  const select = node('select');
  for (const { id, name } of [{ id: '', name: 'Без папки' }, ...currentFolders()]) {
    const option = node('option', name);
    option.value = id;
    select.append(option);
  }
  select.value = before;
  label.append(select);
  const submit = node('button', 'Переместить', 'primary');
  submit.type = 'submit';
  submit.disabled = true;
  select.addEventListener('change', () => { submit.disabled = select.value === before; });
  form.append(label, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const moved = { ...entry, folderId: select.value };
    const records = state[route.tab].filter(item => item.id !== moved.id);
    if (save({ [route.tab]: [...records, moved] })) showRecord(moved);
  });
  screen.append(node('h1', 'Переместить запись'), form);
}
