(() => {
  const CONSENT_KEY = 'gomadez_analytics_consent';
  // Si el navegador bloquea el almacenamiento, el consentimiento solo dura esta página.
  let sessionChoice;
  function readConsent() {
    try { return sessionChoice ?? localStorage.getItem(CONSENT_KEY); }
    catch { return sessionChoice; }
  }
  const tagId = document
    .querySelector('meta[name="google-tag-id"]')
    ?.content.trim();
  const clarityId = document
    .querySelector('meta[name="microsoft-clarity-id"]')
    ?.content.trim();
  const banner = document.querySelector('[data-cookie-banner]');
  const acceptButton = document.querySelector('[data-cookie-accept]');
  const rejectButton = document.querySelector('[data-cookie-reject]');
  const settingsButtons = document.querySelectorAll('[data-cookie-settings]');

  const isAnalyticsId = /^G-[A-Z0-9]+$/i.test(tagId || '');
  const isTagManagerId = /^GTM-[A-Z0-9]+$/i.test(tagId || '');
  const hasValidTagId = isAnalyticsId || isTagManagerId;
  const hasValidClarityId = /^[a-z0-9]+$/i.test(clarityId || '');

  let returnFocus;
  const showBanner = (event) => {
    if (banner) {
      banner.hidden = false;
      if (event) {
        returnFocus = event.currentTarget;
        rejectButton?.focus();
      }
    }
  };

  const hideBanner = () => {
    if (banner) {
      banner.hidden = true;
      returnFocus?.focus();
      returnFocus = undefined;
    }
  };

  const deleteAnalyticsCookies = () => {
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0].trim();

      if (name === '_ga' || name.startsWith('_ga_')) {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
        document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname}; SameSite=Lax`;
      }
    });
  };

  const loadAnalytics = () => {
    if (!hasValidTagId || document.querySelector('script[data-google-tag]')) {
      return;
    }

    window.dataLayer = window.dataLayer || [];
    const script = document.createElement('script');
    script.async = true;
    script.dataset.googleTag = '';

    if (isTagManagerId) {
      window.dataLayer.push({
        'gtm.start': Date.now(),
        event: 'gtm.js',
      });
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tagId)}`;
    } else {
      window[`ga-disable-${tagId}`] = false;
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
      window.gtag('js', new Date());
      window.gtag('config', tagId, {
        anonymize_ip: true,
        cookie_flags: 'SameSite=None;Secure',
      });
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`;
    }

    document.head.append(script);
  };

  const setClarityConsent = (consent) => {
    if (!hasValidClarityId) {
      return;
    }

    window.clarity = window.clarity || function clarity() {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    window.clarity('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: consent,
    });
  };

  const loadClarity = () => {
    if (!hasValidClarityId || document.querySelector('script[data-microsoft-clarity]')) {
      return;
    }

    setClarityConsent('granted');

    const script = document.createElement('script');
    script.async = true;
    script.dataset.microsoftClarity = '';
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`;
    document.head.append(script);
  };

  const saveConsent = (consent) => {
    const wasGranted = readConsent() === 'granted';
    sessionChoice = consent;
    try { localStorage.setItem(CONSENT_KEY, consent); } catch { /* Solo durante esta visita. */ }
    hideBanner();

    if (consent === 'granted') {
      if (isAnalyticsId) window[`ga-disable-${tagId}`] = false;
      loadAnalytics();
      loadClarity();
    } else {
      setClarityConsent('denied');
      if (isAnalyticsId) {
        window[`ga-disable-${tagId}`] = true;
      }
      deleteAnalyticsCookies();

      if (wasGranted && isTagManagerId) {
        location.reload();
      }
    }
  };

  acceptButton?.addEventListener('click', () => saveConsent('granted'));
  rejectButton?.addEventListener('click', () => saveConsent('denied'));
  settingsButtons.forEach((button) => button.addEventListener('click', showBanner));

  // Solo identificadores públicos del catálogo. Nunca incluir mensajes del formulario.
  const allowed = new Set(['view_item_list', 'select_item', 'view_item', 'demo_start',
    'tool_start', 'tool_complete', 'project_request_start', 'general_request_start', 'project_step', 'contact_copy', 'contact_error', 'contact_email_click',
    'begin_checkout', 'purchase', 'generate_lead', 'tool_download', 'tool_copy', 'compare_plans', 'select_plan']);
  window.trackStudio = (event, item) => {
    if (!allowed.has(event) || readConsent() !== 'granted') return;
    const params = item ? { item_id: item } : {};
    window.gtag?.('event', event, params);
  };
  document.addEventListener('click', event => {
    if (event.target.closest('.result a[download]')) window.trackStudio('tool_download', tool);
    if (event.target.closest('#compare')?.getAttribute('aria-expanded') === 'true') window.trackStudio('compare_plans');
    const chosen = event.target.closest('.offers [data-package]');
    if (chosen) window.trackStudio('select_plan', chosen.dataset.package);
    const link = event.target.closest('[data-event], a[href^="mailto:"]');
    if (link) window.trackStudio(link.dataset.event || 'contact_email_click', link.closest('[data-item]')?.dataset.item);
  });
  const catalog = document.querySelector('.catalog');
  if (catalog && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || readConsent() !== 'granted') return;
      window.trackStudio('view_item_list');
      observer.disconnect();
    });
    observer.observe(catalog);
  }

  const tool = document.querySelector('[data-tool]')?.dataset.tool ||
    (document.querySelector('#herramienta [data-checker]') ? 'contraste' : null);
  if (tool) window.trackStudio('view_item', tool);

  const storedConsent = readConsent();

  if (storedConsent === 'granted') {
    loadAnalytics();
    loadClarity();
  } else if (storedConsent !== 'denied') {
    showBanner();
  }
})();
