(() => {
  const panel = document.querySelector('.contact-panel');
  const project = panel.querySelector('#proyecto');
  const general = panel.querySelector('#general');
  const thanks = panel.querySelector('.thanks');
  const steps = [...project.querySelectorAll('fieldset')];
  const modes = [...panel.querySelectorAll('[data-type]')];
  const params = new URLSearchParams(location.search);
  const plan = [...project.elements.producto].find(el => el.value.toLowerCase() === params.get('plan'));
  const source = plan ? 'Paquetes web' : ({inicio:'Inicio', casos:'Casos de estudio', herramientas:'Herramientas'})[params.get('origen')] || 'Contacto';
  const intro = document.querySelector('#intro-copy');
  const projectText = intro.textContent;
  const budget = project.elements.presupuesto;
  const track = (event, item) => window.trackStudio?.(event, item);
  let step = 0;
  let active;
  let sending = false;
  let direct = false;
  const sent = new Set();
  const attempts = new WeakMap();

  function updateBudget() {
    const previous = budget.value;
    const service = project.elements.producto.value;
    const bands = {
      Launch: ['790–999 €', '1.000–1.499 €', '1.500 € o más'],
      Signature: ['1.490–1.999 €', '2.000–2.999 €', '3.000 € o más'],
      Complete: ['2.990–3.999 €', '4.000–5.999 €', '6.000 € o más']
    };
    const options = ['Necesito orientación', ...(bands[service] || ['Menos de 1.000 €', '1.000–2.000 €', '2.001–4.000 €', 'Más de 4.000 €'])];
    budget.replaceChildren(new Option('Sin especificar', ''), ...options.map(text => new Option(text, text)));
    if (options.includes(previous)) budget.value = previous;
  }

  function go(index, focus = true) {
    step = index;
    steps.forEach((field, i) => { field.hidden = i !== index; });
    project.querySelectorAll('.progress span').forEach((el, i) => el.classList.toggle('filled', i <= index));
    project.querySelector('.step-label').textContent = 'Paso ' + (index + 1) + ' de 3';
    if (index === 2) {
      project.querySelector('.recap p').textContent = [project.elements.producto.value, budget.value,
        project.elements.plazo.value, project.elements.mensaje.value.trim()].filter(Boolean).join('\n');
    }
    if (focus) {
      const legend = steps[index].querySelector('legend');
      legend.tabIndex = -1;
      legend.focus({preventScroll:true});
      project.scrollIntoView({block:'start'});
      track('project_step', String(index + 1));
    }
  }

  function choose(type) {
    active = type === 'general' ? general : project;
    modes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === active.id)));
    [general, project].forEach(form => form.hidden = form !== active || sent.has(form));
    thanks.hidden = !sent.has(active);
    intro.textContent = active === project ? projectText : 'Soy Jaime. Si tienes una duda, necesitas soporte o quieres proponer una colaboración, escríbeme aquí.';
  }
  for (const button of modes) button.onclick = () => {
    choose(button.dataset.type);
    const url = new URL(location.href);
    url.searchParams.set('tipo', active.id);
    history.replaceState(null, '', url);
  };

  function validate(input) {
    const group = input.type === 'radio' ? input.closest('.choices') : input.closest('label');
    let message = '';
    if (input.required && (input.validity.valueMissing || !input.value.trim())) {
      message = { producto: 'Elige una opción para continuar.', mensaje: 'Escribe un mensaje.', nombre: 'Indica tu nombre.', email: 'Indica tu correo.' }[input.name];
    } else if (input.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
      message = 'Escribe un correo válido, como nombre@ejemplo.com.';
    }
    const id = input.form.id + '-' + input.name + '-error';
    let error = document.getElementById(id);
    if (!error) {
      error = document.createElement('small');
      error.id = id;
      error.className = 'error';
      error.setAttribute('role', 'alert');
      group.after(error);
    }
    error.textContent = message;
    error.hidden = !message;
    for (const el of group.querySelectorAll('input,textarea')) {
      el.setAttribute('aria-invalid', String(!!message));
      el.setAttribute('aria-describedby', id);
    }
    return !message;
  }

  function valid(field) {
    const inputs = [...field.querySelectorAll('[required]')];
    const invalid = (inputs[0]?.type === 'radio' ? inputs.slice(0, 1) : inputs).filter(input => !validate(input));
    if (invalid.length) invalid[0].focus();
    return !invalid.length;
  }

  project.onchange = event => {
    if (event.target.name === 'producto') updateBudget();
  };
  project.querySelectorAll('[data-next]').forEach(button => button.onclick = () => {
    if (valid(steps[step])) go(step + 1);
  });
  project.querySelectorAll('[data-back]').forEach(button => button.onclick = () => go(step - 1));
  panel.querySelector('#edit').onclick = () => go(0);
  panel.querySelector('#another').onclick = () => {
    sent.delete(active);
    choose(active.id);
    active.querySelector('input').focus();
  };

  function payload(form) {
    const data = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(data)) data[key] = data[key].trim();
    return { ...data, tipo: form.id, producto: data.producto || 'Consulta general', origen: source };
  }
  function body(data) {
    return ['Nombre · ' + data.nombre, 'Correo · ' + data.email, data.empresa, data.telefono,
      data.producto, data.presupuesto, data.plazo, 'Origen · ' + data.origen].filter(Boolean).join('\n') + '\n\n' + data.mensaje;
  }

  for (const form of [general, project]) {
    const status = form.querySelector('.feedback');
    const last = form.querySelector('fieldset:last-of-type');
    form.addEventListener('focusin', () => track(form === project ? 'project_request_start' : 'general_request_start'), {once:true});
    form.oninput = event => {
      if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
      status.textContent = '';
    };
    form.addEventListener('focusout', event => {
      const input = event.target;
      if (input.required && input.type !== 'radio' && input.value) validate(input);
    });
    form.querySelector('[data-copy]').onclick = async () => {
      if (!valid(last)) return;
      const text = body(payload(form));
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Mensaje copiado. Pégalo en un correo a info@gomadez.com.';
        track('contact_copy', form.id);
      } catch { window.prompt('Copia este mensaje para info@gomadez.com', text); }
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (sending || sent.has(form)) return;
      if (form === project && step < 2) {
        if (valid(steps[step])) go(step + 1);
        return;
      }
      if (!valid(last)) return;
      const data = payload(form);
      if (data.website) return;
      if (!direct) {
        status.textContent = 'Si no se abre tu aplicación de correo, copia el mensaje y envíalo a info@gomadez.com.';
        track('contact_email_click', form.id);
        location.href = 'mailto:info@gomadez.com?subject=' + encodeURIComponent('Gomadez · ' + data.producto) + '&body=' + encodeURIComponent(body(data));
        return;
      }
      const json = JSON.stringify(data);
      if (attempts.get(form)?.json !== json) attempts.set(form, {json, id: crypto.randomUUID()});
      sending = true;
      panel.setAttribute('aria-busy','true');
      modes.forEach(b => b.disabled = true);
      last.disabled = true;
      status.textContent = 'Enviando…';
      try {
        const response = await fetch('/api/contacto', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({...data, id:attempts.get(form).id}), signal:AbortSignal.timeout(20000)
        });
        if (response.status === 429) {
          status.textContent = 'Hay demasiados intentos. Espera un minuto antes de volver a enviar.';
          track('contact_error', 'limit');
          return;
        }
        if (!response.ok || (await response.json()).sent !== true) throw Error();
        sent.add(form);
        attempts.delete(form);
        form.reset();
        if (form === project) { updateBudget(); go(0, false); project.querySelector('.recap p').textContent = ''; }
        status.textContent = '';
        choose(form.id);
        thanks.querySelector('h2').focus();
        track('generate_lead', form.id);
      } catch {
        status.textContent = 'No se pudo confirmar el envío. Conservamos tu texto aquí. Puedes reintentar o copiarlo y escribir a info@gomadez.com.';
        track('contact_error', 'delivery');
      } finally {
        sending = false;
        last.disabled = false;
        modes.forEach(b => b.disabled = false);
        panel.removeAttribute('aria-busy');
      }
    };
  }

  if (plan) plan.checked = true;
  updateBudget();
  go(0, false);
  choose(params.get('tipo'));
  panel.hidden = false;
  if (location.protocol !== 'file:') {
    fetch('/api/contacto', {cache:'no-store',headers:{Accept:'application/json'}})
      .then(response => response.ok ? response.json() : null)
      .then(config => {
        if (config?.ready !== true) return;
        direct = true;
        project.querySelector('[data-send]').textContent = 'Enviar proyecto';
        general.querySelector('[data-send]').textContent = 'Enviar consulta';
        panel.querySelectorAll('[data-mode]').forEach(el => { el.textContent = 'Envío directo a info@gomadez.com.'; });
      }).catch(() => {});
  }
})();