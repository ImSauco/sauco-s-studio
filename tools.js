// Procesamiento local. La analítica recibe solo el identificador de herramienta.
const utility = document.querySelector('[data-tool]');
const kind = utility.dataset.tool;
const result = utility.querySelector('.result');
const feedback = utility.querySelector('[role=status]');
const fields = utility.elements;
const isImage = ['webp', 'comprimir'].includes(kind);
const links = new Set();
const locks = new Map();
let timer;
let revision = 0;

function node(tag, text, parent = result) {
  const item = document.createElement(tag);
  item.textContent = text;
  parent.append(item);
  return item;
}

function action(label, handler, parent) {
  const button = node('button', label, parent);
  button.className = 'button button-secondary';
  button.type = 'button';
  button.onclick = handler;
  return button;
}

function copy(text, label = 'Copiar', parent, html) {
  return action(label, async () => {
    try {
      if (html) {
        const item = new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' })
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      feedback.textContent = 'Copiado al portapapeles.';
      window.trackStudio?.('tool_copy', kind);
    } catch {
      window.prompt('Copia el texto manualmente', text);
    }
  }, parent);
}

function localUrl(blob) {
  const url = URL.createObjectURL(blob);
  links.add(url);
  return url;
}

function download(url, filename, label, parent) {
  const link = node('a', label, parent);
  link.className = 'button button-primary';
  link.download = filename;
  link.href = url;
}

function rgb(hex) {
  return hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
}

function light(hex) {
  const [r, g, b] = rgb(hex).map(byte => {
    const n = byte / 255;
    return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

function palette({ color }) {
  const tones = [-.65, -.3, 0, .35, .75].map((weight, i) => locks.get(i) || '#' +
    rgb(color).map(channel => {
      const value = channel + ((weight > 0 ? 255 : 0) - channel) * Math.abs(weight);
      return Math.round(value).toString(16).padStart(2, '0');
    }).join('').toUpperCase());
  tones.forEach((tone, index) => {
    const row = node('div', '');
    row.className = 'tone';
    const swatch = copy(tone, tone, row);
    swatch.style.background = tone;
    swatch.style.color = light(tone) > .179 ? '#000' : '#fff';
    swatch.setAttribute('aria-label', 'Copiar ' + tone);
    const pin = action('', () => {
      if (locks.has(index)) locks.delete(index);
      else locks.set(index, tone);
      updatePin();
    }, row);
    function updatePin() {
      pin.textContent = locks.has(index) ? 'Soltar' : 'Fijar';
      pin.setAttribute('aria-label', pin.textContent + ' tono ' + (index + 1));
      pin.setAttribute('aria-pressed', String(locks.has(index)));
    }
    updatePin();
  });
  const css = ':root {\n' + tones.map((tone, i) => '  --tono-' + (i + 1) + ': ' + tone + ';').join('\n') + '\n}';
  download(localUrl(new Blob([css], { type: 'text/css' })), 'paleta.css', 'Descargar CSS');
  node('a', 'Comprobar el par de extremos →').href = '../contraste/?texto=' + tones[0].slice(1) + '&fondo=' + tones[4].slice(1);
}

function qrPreview({ text, ink }) {
  if (light(ink) > .18) throw Error('Elige un color más oscuro para que el QR se distinga del fondo blanco.');
  const qr = qrcode(0, 'M');
  qr.addData(text.trim());
  qr.make();
  const svg = qr.createSvgTag(8, 32).replace(/fill="black"/g, 'fill="' + ink + '"');
  const count = qr.getModuleCount();
  const scale = Math.max(4, Math.ceil(900 / (count + 8)));
  const canvas = node('canvas', '');
  canvas.width = canvas.height = (count + 8) * scale;
  canvas.setAttribute('aria-label', 'Vista previa del código QR');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink;
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
    }
  }
  const group = node('div', '');
  group.className = 'downloads';
  download(canvas.toDataURL(), 'gomadez-qr.png', 'Descargar PNG', group);
  download(localUrl(new Blob([svg], { type: 'image/svg+xml' })), 'gomadez-qr.svg', 'Descargar SVG', group);
}

function signature({ person, role, email, phone, layout }) {
  const block = node('div', '');
  const editorial = layout === 'editorial';
  block.style.cssText = 'background:#fff;color:#1c3028;padding:18px;font:16px/1.6 Arial,sans-serif;overflow-wrap:anywhere;' +
    (editorial ? 'border-left:5px solid #995a43' : 'border-top:2px solid #515f57');
  const name = node('strong', person, block);
  name.style.cssText = editorial ? 'font:italic 28px Georgia,serif' : 'font-size:20px';
  if (role) node('div', role, block);
  node('div', email, block);
  if (phone) node('div', phone, block);
  const text = [person, role, email, phone].filter(Boolean).join('\n');
  copy(text, 'Copiar con formato', result, block.outerHTML);
  copy(text, 'Copiar texto');
}

function rate({ income, cost, hours, project }) {
  const total = Number(income) + Number(cost);
  if (!Number.isFinite(total / hours * project)) throw Error('Revisa los importes y las horas.');
  const hourly = total / hours;
  const euro = value => value.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
  node('strong', euro(hourly) + ' / h').className = 'figure';
  node('p', 'Proyecto de ' + project + ' h · ' + euro(hourly * project));
  const split = node('div', '');
  split.className = 'breakdown';
  split.style.setProperty('--share', (total ? 100 * income / total : 0) + '%');
  node('div', 'Retribución mensual · ' + euro(Number(income)));
  node('div', 'Gastos mensuales · ' + euro(Number(cost)));
  copy(euro(hourly) + ' / h · ' + project + ' h · ' + euro(hourly * project), 'Copiar estimación');
}

function campaign(data) {
  const url = new URL(data.url);
  if (!['https:', 'http:'].includes(url.protocol)) throw Error('Usa un enlace HTTP o HTTPS.');
  for (const key of ['source', 'medium', 'campaign']) url.searchParams.set('utm_' + key, data[key].trim());
  node('strong', url.hostname);
  node('pre', url.href);
  copy(url.href, 'Copiar enlace');
  const link = node('a', 'Abrir destino en otra pestaña ↗');
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

async function convert(photo, options, ticket) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(photo.type) || photo.size > 20000000) {
    throw Error('Elige PNG, JPEG o WebP de hasta 20 MB.');
  }
  const image = await createImageBitmap(photo).catch(() => null);
  if (!image) throw Error('No se pudo leer la imagen.');
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, options.width / image.width, 8192 / image.height, Math.sqrt(16000000 / (image.width * image.height)));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (kind === 'comprimir') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const format = kind === 'webp' ? 'image/webp' : 'image/jpeg';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, format, options.quality / 100));
  if (ticket !== revision) return;
  if (!blob || blob.type !== format) throw Error('Tu navegador no puede exportar este formato.');
  const url = localUrl(blob);
  const card = node('article', '');
  node('strong', photo.name, card);
  const kb = bytes => (bytes / 1000).toLocaleString('es-ES', {maximumFractionDigits: 1}) + ' kB';
  node('p', canvas.width + ' × ' + canvas.height + ' px · ' + kb(photo.size) + ' → ' + kb(blob.size), card);
  const compare = node('div', '', card);
  compare.className = 'before-after';
  const original = node('img', '', compare);
  original.alt = 'Original';
  original.src = localUrl(photo);
  const converted = node('img', '', compare);
  converted.alt = 'Archivo procesado';
  converted.src = url;
  const label = node('label', 'Original ↔ Resultado', card);
  const range = node('input', '', label);
  range.type = 'range';
  range.value = 50;
  range.oninput = () => compare.style.setProperty('--cut', range.value + '%');
  download(url, photo.name.replace(/\.[^.]+$/, '') + (kind === 'webp' ? '.webp' : '.jpg'), 'Descargar ' + (kind === 'webp' ? 'WebP' : 'JPEG'), card);
}

function gradient({ start, end, angle }) {
  const fill = `linear-gradient(${angle}deg, ${start}, ${end})`;
  const sample = node('div', '');
  Object.assign(sample.style, { background: fill, height: '10rem', borderRadius: 'var(--corner)' });
  const css = 'background: ' + fill + ';';
  node('p', css);
  copy(css, 'Copiar CSS');
}

function resize({ width, height, target }) {
  const scaled = Math.round(target * height / width);
  if (!scaled) throw Error('Aumenta el nuevo ancho para obtener al menos un píxel de altura.');
  const size = target + ' × ' + scaled + ' px';
  node('strong', size);
  copy(size, 'Copiar dimensiones');
}

function slug({ title }) {
  const value = title.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!value) throw Error('Introduce algún número o letra latina.');
  node('p', value).style.overflowWrap = 'anywhere';
  copy(value, 'Copiar slug');
}

function countText({ body }) {
  const words = body.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.length || 0;
  const characters = Array.from(body.normalize('NFC')).length;
  node('strong', words + (words === 1 ? ' palabra' : ' palabras'));
  node('p', characters + (characters === 1 ? ' carácter' : ' caracteres'));
  node('p', 'Lectura estimada: ' + Math.ceil(words / 200) + ' min');
}

const renderers = {
  paleta: palette, qr: qrPreview, tarifa: rate, firma: signature, utm: campaign,
  degradado: gradient, proporcion: resize, slug, contador: countText
};
function resetPreview() {
  revision++;
  for (const url of links) URL.revokeObjectURL(url);
  links.clear();
  result.replaceChildren();
  feedback.textContent = '';
}

async function render(explicit = false) {
  resetPreview();
  const ticket = revision;
  if (!utility.checkValidity() || [...utility.querySelectorAll('[required]')].some(input => !input.value.trim())) {
    feedback.textContent = 'Completa los campos obligatorios para ver el resultado.';
    return;
  }
  const data = Object.fromEntries(new FormData(utility));
  try {
    if (isImage) {
      const images = [...fields.photo.files];
      if (images.length > 8) throw Error('Selecciona un máximo de ocho archivos.');
      submitButton.disabled = true;
      utility.setAttribute('aria-busy', 'true');
      let saved = 0;
      for (const [i, image] of images.entries()) {
        feedback.textContent = 'Procesando ' + (i + 1) + ' de ' + images.length;
        try {
          await convert(image, data, ticket);
          saved++;
        } catch (error) {
          if (ticket === revision) node('p', image.name + ' · ' + error.message);
        }
        if (ticket !== revision) return;
      }
      feedback.textContent = saved + ' de ' + images.length + ' listas para descargar.';
      if (!saved) return;
    } else {
      renderers[kind](data);
      if (explicit) feedback.textContent = 'Resultado actualizado.';
    }
    if (explicit) window.trackStudio?.('tool_complete', kind);
  } catch (error) {
    feedback.textContent = error.message || 'No se pudo generar el resultado. Revisa los datos.';
  } finally {
    if (ticket === revision) {
      submitButton.disabled = false;
      utility.removeAttribute('aria-busy');
    }
  }
}

const submitButton = utility.querySelector('[type=submit]');
utility.addEventListener('focusin', () => window.trackStudio?.('tool_start', kind), { once: true });
utility.onsubmit = event => {
  event.preventDefault();
  clearTimeout(timer);
  render(true);
  if (matchMedia('(max-width:799px)').matches) {
    const preview = utility.querySelector('.preview');
    preview.tabIndex = -1;
    preview.focus({ preventScroll: true });
    preview.scrollIntoView({ block: 'start' });
  }
};
utility.querySelector('.controls').addEventListener('input', () => {
  clearTimeout(timer);
  if (isImage) {
    resetPreview();
    submitButton.disabled = false;
    utility.removeAttribute('aria-busy');
    feedback.textContent = 'Procesa las imágenes para comparar el resultado.';
  } else timer = setTimeout(() => render(), 220);
});

if (kind === 'paleta') {
  document.querySelector('#random').onclick = () => {
    fields.color.value = '#' + Math.floor(Math.random() * 16777216).toString(16).padStart(6, '0');
    render(true);
  };
}
if (kind === 'utm') {
  document.querySelector('#reuse').onclick = () => {
    fields.url.value = '';
    fields.url.focus();
    resetPreview();
    feedback.textContent = 'Pega el siguiente destino. Se conservan los datos de campaña.';
  };
}
if (isImage) {
  const panel = utility.querySelector('.controls');
  for (const name of ['dragover', 'drop', 'dragleave']) {
    panel.addEventListener(name, event => {
      event.preventDefault();
      panel.classList.toggle('dragging', name === 'dragover');
      if (name === 'drop' && event.dataTransfer.files.length) {
        fields.photo.files = event.dataTransfer.files;
        render(true);
      }
    });
  }
  feedback.textContent = 'Elige tus archivos para comparar el original y el resultado. Se procesan en este dispositivo.';
} else if (['paleta', 'tarifa', 'degradado', 'proporcion', 'slug', 'contador'].includes(kind)) {
  render();
} else {
  const examples = {
    qr: { text: 'https://gomadez.com/', ink: '#17241f' },
    firma: { person: 'Alex Martín', role: 'Diseño de producto', email: 'alex@example.com', layout: 'classic' },
    utm: { url: 'https://example.com/', source: 'boletin', medium: 'email', campaign: 'lanzamiento' }
  };
  node('small', 'Ejemplo · Introduce tus propios datos');
  renderers[kind](examples[kind]);
  // Las muestras ilustran el formato y no deben confundirse con un resultado propio.
  result.querySelectorAll('button, a').forEach(control => control.remove());
}
