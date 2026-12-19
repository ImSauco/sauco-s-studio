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
const filters = document.querySelector('.filters');
if (filters) {
  filters.hidden = false;
  filters.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    filters.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    const allowed = button.dataset.filter.split(' ');
    document.querySelectorAll('.tool-link').forEach(link => {
      link.hidden = !!button.dataset.filter && !allowed.includes(link.dataset.item);
    });
  };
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
