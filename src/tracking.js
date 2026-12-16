import posthog from 'posthog-js';

// Evakos standard tracking: Google Tag Manager (Google Analytics 4 is set up inside the container) and PostHog.
// IDs come from Vite env variables and nothing loads until they are set. No cookie banner yet, so consent mode defaults
// to denied (GA4 sends cookieless pings) and PostHog keeps no cookies (memory persistence).
const GTM_ID = import.meta.env.VITE_GTM_ID;
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY;
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com';

export function startTracking() {
  if (GTM_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.appendChild(s);
  }
  if (POSTHOG_KEY) {
    posthog.init(POSTHOG_KEY, { api_host: POSTHOG_HOST, persistence: 'memory', person_profiles: 'identified_only', capture_pageview: 'history_change' });
  }
}
