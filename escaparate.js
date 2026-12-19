(() => {
  const panel = document.querySelector('.showcase');
  const stage = panel.querySelector('.show-stage');
  const slides = [...panel.querySelectorAll('.show-slide')];
  const dots = [...panel.querySelectorAll('.show-dots button')];
  const control = panel.querySelector('.rotation');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 6500;
  let index = 0;
  let paused = reduced.matches;
  let visible = true;
  let hovering = false;
  let timer;

  panel.style.setProperty('--interval', interval + 'ms');
  panel.querySelector('.show-top').hidden = false;
  panel.querySelector('.show-nav').hidden = false;

  function schedule() {
    clearTimeout(timer);
    const running = !paused && !hovering && visible && !document.hidden;
    panel.classList.toggle('running', running);
    control.dataset.paused = String(paused);
    control.setAttribute('aria-label', paused ? 'Reproducir presentación' : 'Pausar presentación');
    control.title = control.getAttribute('aria-label');
    panel.querySelector('.photo-proof').style.animationPlayState = paused ? 'paused' : 'running';
    if (running) timer = setTimeout(() => select(index + 1), interval);
  }

  function select(next, manual = false) {
    index = (next + slides.length) % slides.length;
    const active = slides[index];
    panel.dataset.current = active.dataset.item;
    panel.querySelector('.position').textContent = '0' + (index + 1) + ' / 0' + slides.length;
    slides.forEach((slide, i) => {
      slide.hidden = i !== index;
      dots[i].setAttribute('aria-pressed', String(i === index));
    });
    if (manual) {
      paused = true;
      panel.querySelector('[role=status]').textContent = active.innerText + ', ' + (index + 1) + ' de ' + slides.length;
    }
    schedule();
  }

  dots.forEach((button, i) => button.onclick = () => select(i, true));
  panel.querySelectorAll('[data-dir]').forEach(button => {
    button.onclick = () => select(index + Number(button.dataset.dir), true);
  });
  control.onclick = () => {
    paused = !paused;
    hovering = false;
    schedule();
  };
  panel.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const onSlide = stage.contains(event.target);
    select(index + (event.key === 'ArrowRight' ? 1 : -1), true);
    if (onSlide) slides[index].focus({preventScroll:true});
    else if (dots.includes(event.target)) dots[index].focus({preventScroll:true});
  });
  panel.addEventListener('focusin', event => {
    if (event.target !== control) {
      paused = true;
      schedule();
    }
  });
  panel.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') { hovering = true; schedule(); }
  });
  panel.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => {
    if (reduced.matches) paused = true;
    schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .4;
      schedule();
    }, { threshold: .4 }).observe(panel);
  }

  let touch;
  stage.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    const dy = end.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      event.preventDefault();
      select(index + (dx < 0 ? 1 : -1), true);
    }
  }, {passive:false});

  // Mantener la foto completa hasta que se puedan pintar las dos versiones.
  const proof = panel.querySelector('.photo-proof');
  Promise.all([...proof.querySelectorAll('img')].map(img => img.decode()))
    .then(() => proof.classList.add('ready'))
    .catch(() => proof.classList.remove('ready'));
  schedule();
})();
