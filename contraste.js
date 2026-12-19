// WCAG: luminancia relativa sRGB. Las decisiones usan el valor sin redondear.
function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

document.querySelectorAll('[data-checker]').forEach(tool => {
  const colors = [...tool.querySelectorAll('[type=color]')];
  const codes = [...tool.querySelectorAll('[type=text]')];
  const result = tool.querySelector('output');
  const sample = tool.querySelector('.sample');
  const grades = tool.querySelector('.grades');
  const share = tool.querySelector('#share');
  const params = new URLSearchParams(location.search);
  ['texto', 'fondo'].forEach((key, index) => {
    const hex = params.get(key);
    if (/^[A-Fa-f0-9]{6}$/.test(hex)) codes[index].value = '#' + hex.toUpperCase();
  });
  let started = false;
  function update(interactive = true) {
    if (interactive && !started) {
      started = true;
      window.trackStudio?.('tool_start', 'contraste');
    }
    const values = codes.map(input => {
      const match = input.value.trim().match(/^#?([a-f0-9]{6})$/i);
      input.setAttribute('aria-invalid', String(!match));
      return match && '#' + match[1];
    });
    const invalid = values.includes(null);
    if (share) share.disabled = invalid;
    if (grades) grades.replaceChildren();
    if (invalid) {
      result.textContent = 'Escribe seis dígitos HEX, por ejemplo #E8E2D6.';
      return;
    }
    values.forEach((value, i) => { colors[i].value = value; });
    [sample.style.color, sample.style.backgroundColor] = values;
    tool.style.setProperty('--ink', values[0]);
    tool.style.setProperty('--paper', values[1]);
    const [a, b] = values.map(luminance);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (grades) {
      for (const [level, normal, large] of [['AA', 4.5, 3], ['AAA', 7, 4.5]]) {
        const row = document.createElement('p');
        row.textContent = level + ' · Normal ' + (ratio >= normal ? '✓ cumple' : '✕ falla') +
          ' · Grande ' + (ratio >= large ? '✓ cumple' : '✕ falla');
        grades.append(row);
      }
    }
    const label = ratio >= 4.5 ? 'AA · Texto normal y grande' :
      ratio >= 3 ? 'AA · Solo texto grande' : 'No cumple AA para texto';
    result.textContent = ratio.toFixed(2).replace('.', ',') + ':1 · ' + label;
  }
  colors.forEach((input, i) => {
    input.oninput = () => {
      codes[i].value = input.value.toUpperCase();
      update();
    };
    codes[i].oninput = () => update();
  });
  function complete() {
    if (!tool.querySelector('[aria-invalid=true]')) window.trackStudio?.('tool_complete', 'contraste');
  }
  tool.addEventListener('change', complete);
  tool.querySelector('.swap').onclick = () => {
    [codes[0].value, codes[1].value] = [codes[1].value, codes[0].value];
    update();
    complete();
  };
  if (share) share.onclick = async () => {
    const url = new URL(location.pathname, location.href);
    url.searchParams.set('texto', colors[0].value.slice(1));
    url.searchParams.set('fondo', colors[1].value.slice(1));
    try {
      await navigator.clipboard.writeText(url.href);
      share.textContent = 'Enlace copiado';
      setTimeout(() => { share.textContent = 'Copiar enlace con estos colores'; }, 1400);
    } catch { window.prompt('Copia este enlace', url.href); }
  };
  update(false);
});