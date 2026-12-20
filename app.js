const header = document.querySelector('.site-header');
const toggle = header.querySelector('.menu-toggle');
const nav = header.querySelector('nav');
const mobile = matchMedia('(max-width: 720px)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
document.body.classList.add('enhanced', 'is-ready');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  nav.classList.toggle('is-open', open);
  nav.inert = mobile.matches && !open;
}
setMenu(false);
mobile.addEventListener('change', () => setMenu(false));
toggle.onclick = () => setMenu(!nav.classList.contains('is-open'));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    setMenu(false);
    toggle.focus();
  }
});
function updateHeader() {
  header.classList.toggle('is-condensed', scrollY > 24);
}
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

// Los fragmentos funcionan también al recargar en alojamiento estático.
const aliases = { servicios: 'a-medida', 'sobre-mi': 'estudio', creadores: 'contacto' };
function showTarget() {
  const id = location.hash.slice(1);
  const target = document.getElementById(aliases[id] || id);
  if (!target) return;
  const parent = target.closest('details');
  if (parent) parent.open = true;
  if (target.matches('details')) target.open = true;
  if (aliases[id] || parent) target.scrollIntoView();
}
window.addEventListener('hashchange', showTarget);
showTarget();
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', () => {
    const target = document.getElementById(link.hash.slice(1));
    const details = target?.closest('details');
    if (details) details.open = true;
  });
});

const compare = document.querySelector('#compare');
if (compare) {
  const plans = [...document.querySelectorAll('.offers details')];
  compare.hidden = false;
  function syncPlans() {
    const expanded = plans.every(plan => plan.open);
    compare.setAttribute('aria-expanded', String(expanded));
    compare.textContent = expanded ? 'Ocultar detalles' : 'Comparar todos los detalles';
  }
  compare.onclick = () => {
    const open = !plans.every(plan => plan.open);
    plans.forEach(plan => { plan.open = open; });
    syncPlans();
  };
  plans.forEach(plan => plan.addEventListener('toggle', syncPlans));
  syncPlans();
}
const searchPanel = document.querySelector('.tool-search');
if (searchPanel) {
  const filters = searchPanel.querySelector('.filters');
  const search = searchPanel.querySelector('input');
  const clear = searchPanel.querySelector('#clear-tools');
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const groups = [...document.querySelectorAll('.tool-group')];
  const cards = groups.flatMap(group => [...group.querySelectorAll('.tool-link')].map(link => ({
    link, group, text: normalize([group.querySelector('h2').textContent, link.querySelector('strong').textContent,
      link.querySelector('small').textContent, link.dataset.keywords].join(' '))
  })));
  function filterTools() {
    const category = filters.querySelector('[aria-pressed=true]').dataset.filter;
    const words = normalize(search.value.trim()).split(/\s+/);
    let count = 0;
    for (const {link, group, text} of cards) {
      link.hidden = Boolean(category && group.id !== category) || !words.every(word => text.includes(word));
      if (!link.hidden) count++;
    }
    groups.forEach(group => group.hidden = !group.querySelector('.tool-link:not([hidden])'));
    searchPanel.querySelector('[role=status]').textContent = count === 0 ? 'Sin resultados. Prueba otra palabra o categoría.'
      : count === 1 ? '1 herramienta' : count + ' herramientas';
    clear.hidden = count !== 0;
  }
  searchPanel.hidden = false;
  search.oninput = filterTools;
  clear.onclick = () => {
    search.value = '';
    filters.querySelector('[data-filter=""]').click();
    search.focus();
  };
  filters.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    filters.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    filterTools();
  };
  filterTools();
}
// El cursor conserva el anillo original sin un bucle de animación en reposo.
const ring = document.querySelector('.custom-cursor-ring');
const dot = document.querySelector('.custom-cursor-dot');
window.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType !== 'mouse' || event.target.closest('input, textarea, select, .utility')) {
    document.body.classList.remove('custom-cursor-enabled', 'cursor-active');
    return;
  }
  document.body.classList.add('custom-cursor-enabled', 'cursor-active');
  document.body.classList.toggle('cursor-hover', !!event.target.closest('a,button,input,summary,select,textarea'));
  ring.style.transform = dot.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)';
}, { passive: true });
document.addEventListener('mouseleave', () => document.body.classList.remove('cursor-active'));
