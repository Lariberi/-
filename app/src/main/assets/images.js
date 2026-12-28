'use strict';

const imageLimit = 12000;

function validImage(value) {
  return typeof value === 'string' && value.length <= imageLimit &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function imageElement(value, alt, className = 'record-image') {
  if (!validImage(value)) return null;
  const image = node('img', null, className);
  image.src = value;
  image.alt = alt;
  return image;
}

async function prepareImage(file) {
  if (file.size > 24 * 1024 * 1024 || file.type === 'image/svg+xml') throw new Error('Unsupported image');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = node('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    const edge = Math.max(bitmap.width, bitmap.height);
    for (const limit of [320, 256, 200, 150, 100, 64]) {
      const scale = Math.min(1, limit / edge);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#f6f1e9';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [.78, .62, .46]) {
        const encoded = canvas.toDataURL('image/jpeg', quality);
        if (validImage(encoded)) return encoded;
      }
    }
    throw new Error('Image size');
  } finally {
    bitmap.close();
  }
}

function imageEditor(label, initial) {
  let value = validImage(initial) ? initial : '';
  const panel = node('div', null, 'image-editor');
  const preview = node('div');
  const actions = node('div', null, 'actions');
  const input = node('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.hidden = true;
  input.setAttribute('aria-label', label);
  const choose = button('+ ' + label, () => input.click());
  const remove = button('Убрать изображение', () => { value = ''; refresh(); });
  const status = node('p', null, 'muted');
  status.setAttribute('role', 'status');
  status.hidden = true;
  actions.append(choose, remove);
  panel.append(input, preview, actions, status);
  function refresh() {
    const picture = imageElement(value, label);
    preview.replaceChildren(...(picture ? [picture] : []));
    choose.textContent = value ? 'Заменить · ' + label.toLowerCase() : '+ ' + label;
    remove.hidden = !value;
  }
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    panel.dataset.loadingImage = '';
    choose.disabled = remove.disabled = true;
    status.hidden = false;
    status.textContent = 'Подготовка изображения…';
    try {
      value = await prepareImage(file);
      refresh();
      status.textContent = 'Изображение готово.';
    } catch {
      status.textContent = 'Не удалось открыть изображение. Выберите фото JPEG, PNG или WebP до 24 МБ.';
    } finally {
      delete panel.dataset.loadingImage;
      choose.disabled = remove.disabled = false;
    }
  });
  refresh();
  return { panel, read: () => value };
}
