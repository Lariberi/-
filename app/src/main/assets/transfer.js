'use strict';

const transferTabs = [['characters', 'Персонажи'], ['lore', 'Знания о мире']];
const partSize = 900;
const maxParts = 200;
let incoming = null;
let transferMessage = '';

document.querySelector('#transfer').addEventListener('click', () => {
  if (route.page === 'transfer') return;
  incoming = null;
  transferMessage = '';
  navigate('transfer');
});

function renderTransfer() {
  screen.append(node('h1', 'Обмен через QR'));
  if (!window.AndroidApp?.scanTransfer) {
    screen.append(node('p', 'Создание и сканирование QR доступны в приложении Android.'));
    return;
  }
  const actions = node('div', null, 'actions');
  actions.append(button('Сканировать QR', () => window.AndroidApp.scanTransfer(), 'primary'));
  if (incoming) {
    actions.append(button('Начать заново', () => {
      incoming = null;
      transferMessage = '';
      render();
    }));
  }
  if (transferMessage) {
    const status = node('p', transferMessage);
    status.setAttribute('role', 'status');
    screen.append(status);
  }
  screen.append(actions);
  const selection = node('section', null, 'card');
  selection.append(node('h2', 'Выберите, чем поделиться'));
  const choices = [];
  for (const [tab, title] of transferTabs) {
    if (!state[tab].length) continue;
    selection.append(node('h3', title));
    for (const record of state[tab]) {
      const label = node('label', null, 'transfer-choice');
      const input = node('input');
      input.type = 'checkbox';
      label.append(input, record.name || record.title);
      selection.append(label);
      choices.push({ tab, record, input });
    }
  }
  const create = button('Создать QR', () => {
    const records = { characters: [], lore: [] };
    for (const { tab, record, input } of choices) {
      if (input.checked) records[tab].push(tab === 'characters' ? { ...record, ...normalizedStats(record) } : record);
    }
    const count = records.characters.length + records.lore.length;
    const encoded = window.AndroidApp.packTransfer(JSON.stringify({ v: 2, ...records }));
    if (!encoded || encoded.length > partSize * maxParts || count > 200) {
      alert('Подборка слишком большая для QR. Выберите меньше записей или сократите число изображений в листе.');
      return;
    }
    const id = newTransferId();
    const parts = encoded.match(new RegExp('.{1,' + partSize + '}', 'g'));
    showTransferCodes(id, parts, 0);
  }, 'primary');
  create.disabled = true;
  selection.addEventListener('change', () => { create.disabled = !choices.some(({ input }) => input.checked); });
  if (!choices.length) selection.append(node('p', 'Добавьте персонажа или запись о мире.'));
  else selection.append(create);
  screen.append(selection);
}

function newTransferId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function showTransferCodes(id, parts, index) {
  const part = ['GR1', id, index + 1, parts.length, parts[index]].join(':');
  const image = window.AndroidApp.qrImage(part);
  if (!image) {
    alert('Не удалось создать QR-код.');
    render();
    return;
  }
  const qr = node('img', null, 'transfer-qr');
  qr.alt = 'QR-код, часть ' + (index + 1) + ' из ' + parts.length;
  qr.src = image;
  const actions = node('div', null, 'actions');
  const previous = button('Предыдущая', () => showTransferCodes(id, parts, index - 1));
  const next = button('Следующая', () => showTransferCodes(id, parts, index + 1), 'primary');
  previous.disabled = index === 0;
  next.disabled = index === parts.length - 1;
  if (parts.length > 1) actions.append(previous, next);
  actions.append(button('Готово', render));
  screen.replaceChildren(node('h1', 'QR для передачи'),
    node('p', 'Часть ' + (index + 1) + ' из ' + parts.length),
    qr, actions, node('p', 'На втором устройстве откройте «Обмен через QR» и отсканируйте все части.'));
  window.scrollTo(0, 0);
}

window.receiveTransferPart = text => {
  if (route.page !== 'transfer') return;
  const match = /^GR1:([a-f0-9]{16}):(\d{1,3}):(\d{1,3}):([A-Za-z0-9_-]{1,900})$/.exec(text);
  if (!match) {
    transferMessage = 'Этот QR-код не содержит данных Гримуара.';
    render();
    return;
  }
  const [, id, indexText, totalText, data] = match;
  const index = Number(indexText);
  const total = Number(totalText);
  if (index < 1 || index > total || total > maxParts) {
    transferMessage = 'В QR-коде указан неверный номер части.';
    render();
    return;
  }
  if (incoming && (incoming.id !== id || incoming.total !== total)) {
    transferMessage = 'Это часть другой подборки. Завершите текущую или нажмите «Начать заново».';
    render();
    return;
  }
  if (!incoming) incoming = { id, total, parts: new Map() };
  if (incoming.parts.has(index) && incoming.parts.get(index) !== data) {
    transferMessage = 'Эта часть отличается от уже полученной. Начните сканирование заново.';
    render();
    return;
  }
  incoming.parts.set(index, data);
  if (incoming.parts.size < total) {
    transferMessage = 'Получено частей: ' + incoming.parts.size + ' из ' + total + '. Отсканируйте следующую.';
    render();
    return;
  }
  const packed = Array.from({ length: total }, (_, offset) => incoming.parts.get(offset + 1)).join('');
  incoming = null;
  const records = decodeTransfer(window.AndroidApp.unpackTransfer(packed));
  if (!records) {
    transferMessage = 'Подборка повреждена или создана в несовместимой версии приложения.';
    render();
    return;
  }
  showImport(records);
};

function pickText(record, fields) {
  return Object.fromEntries(fields
    .filter(([id]) => typeof record[id] === 'string' && record[id] !== '')
    .map(([id]) => [id, record[id]]));
}

function decodeTransfer(text) {
  try {
    const payload = JSON.parse(text);
    if (![1, 2].includes(payload?.v) || !Array.isArray(payload.characters) || !Array.isArray(payload.lore)) return null;
    const count = payload.characters.length + payload.lore.length;
    if (!count || count > 200) return null;
    const fields = [...characterSections.flatMap(([, items]) => items), ['pet']];
    const collections = [
      { id: 'skillEntries', fields: [...skillFields, ['stat']] },
      ...characterCollections,
    ];
    const characters = payload.characters.map(record => {
      const result = pickText(record, [['id'], ...fields]);
      if (!result.id?.trim() || !result.name?.trim()) throw new Error('Invalid character');
      for (const key of ['image', 'petImage']) {
        if (validImage(record[key])) result[key] = record[key];
      }
      function readStat(value, note) {
        if (payload.v === 1) return splitStat(typeof value === 'string' ? value : null);
        if (value != null && !Number.isSafeInteger(value)) throw new Error('Invalid stat');
        if (note != null && typeof note !== 'string') throw new Error('Invalid stat note');
        return splitStat(value, note);
      }
      for (const [id] of statFields) {
        const stat = readStat(record[id], record[id + 'Note']);
        result[id] = stat.value;
        result[id + 'Note'] = stat.note;
      }
      for (const { id, fields: itemFields, imageLabel } of collections) {
        if (record[id] === undefined) continue;
        if (!Array.isArray(record[id]) || record[id].length > 1000) throw new Error('Invalid collection');
        result[id] = record[id].map(item => {
          const parsed = pickText(item, itemFields);
          if (!parsed.name?.trim()) throw new Error('Invalid item');
          if (imageLabel && validImage(item.image)) parsed.image = item.image;
          if (id === 'skillEntries') Object.assign(parsed, readStat(item.value, item.note));
          for (const [key, , type, required] of itemFields) {
            if (required && !parsed[key]?.trim()) throw new Error('Missing field');
            if (type === 'number' && parsed[key] &&
                (!Number.isFinite(Number(parsed[key])) || Number(parsed[key]) < 0)) throw new Error('Invalid number');
          }
          return parsed;
        });
      }
      return result;
    });
    const lore = payload.lore.map(record => {
      const result = pickText(record, [['id'], ...loreFields]);
      if (!result.id?.trim() || !result.title?.trim()) throw new Error('Invalid lore');
      return result;
    });
    return { characters, lore };
  } catch {
    return null;
  }
}

function contentKey(record) {
  const sort = value => {
    if (Array.isArray(value)) return value.map(sort);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort()
      .filter(key => value[key] != null && value[key] !== '' && !(Array.isArray(value[key]) && !value[key].length))
      .map(key => [key, sort(value[key])]));
  };
  const { id, ...content } = record.name ? { ...record, ...normalizedStats(record) } : record;
  return JSON.stringify(sort(content));
}

function showImport(records) {
  const preview = node('section', null, 'card');
  for (const [tab, title] of transferTabs) {
    if (!records[tab].length) continue;
    preview.append(node('h2', title));
    const list = node('ul');
    for (const record of records[tab]) list.append(node('li', record.name || record.title));
    preview.append(list);
  }
  const actions = node('div', null, 'actions');
  actions.append(button('Добавить в справочник', () => {
    const changes = {};
    let added = 0;
    let skipped = 0;
    for (const [tab] of transferTabs) {
      const existing = new Set(state[tab].map(contentKey));
      const ids = new Set(state[tab].map(record => record.id));
      const newEntries = [];
      for (const record of records[tab]) {
        const key = contentKey(record);
        if (existing.has(key)) {
          skipped++;
          continue;
        }
        existing.add(key);
        const id = ids.has(record.id) ? newTransferId() : record.id;
        ids.add(id);
        newEntries.push({ ...record, id });
        added++;
      }
      changes[tab] = [...newEntries, ...state[tab]];
    }
    if (!added || save(changes)) {
      transferMessage = 'Добавлено: ' + added + '. Уже было в справочнике: ' + skipped + '.';
      render();
    }
  }, 'primary'), button('Отмена', () => {
    transferMessage = '';
    render();
  }));
  screen.replaceChildren(node('h1', 'Полученная подборка'), preview, actions);
  window.scrollTo(0, 0);
}
