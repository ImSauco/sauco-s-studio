(() => {
  const CONSENT_KEY = 'gomadez_analytics_consent';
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

  const showBanner = () => {
    if (banner) {
      banner.hidden = false;
    }
  };

  const hideBanner = () => {
    if (banner) {
      banner.hidden = true;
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
    const wasGranted = localStorage.getItem(CONSENT_KEY) === 'granted';
    localStorage.setItem(CONSENT_KEY, consent);
    hideBanner();

    if (consent === 'granted') {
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

  const storedConsent = localStorage.getItem(CONSENT_KEY);

  if (storedConsent === 'granted') {
    loadAnalytics();
    loadClarity();
  } else if (storedConsent !== 'denied') {
    showBanner();
  }
})();
