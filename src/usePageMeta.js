import { useEffect } from 'react';

// Sets the tab title, meta description, canonical link and social tags for each page of the single-page app.
const SITE = 'Helping Hands Craft';
const ORIGIN = 'https://helpinghandscraft.co.uk';
const DEFAULT_TITLE = 'Helping Hands Craft | Art & Craft Supplies UK, Free Delivery over £30';
const DEFAULT_DESC = typeof document !== 'undefined'
  ? document.querySelector('meta[name="description"]')?.content || ''
  : '';

const setTag = (selector, create, value) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  if (el.tagName === 'LINK') el.setAttribute('href', value);
  else el.setAttribute('content', value);
};

const meta = (attr, key) => () => {
  const el = document.createElement('meta');
  el.setAttribute(attr, key);
  return el;
};

export default function usePageMeta({ title, description, path, noindex = false } = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE}` : DEFAULT_TITLE;
    const desc = (description || DEFAULT_DESC).replace(/\s+/g, ' ').trim().slice(0, 158);
    const url = ORIGIN + (path ?? window.location.pathname);
    document.title = fullTitle;
    setTag('meta[name="description"]', meta('name', 'description'), desc);
    setTag('meta[property="og:title"]', meta('property', 'og:title'), fullTitle);
    setTag('meta[property="og:description"]', meta('property', 'og:description'), desc);
    setTag('meta[property="og:url"]', meta('property', 'og:url'), url);
    setTag('link[rel="canonical"]', () => {
      const el = document.createElement('link');
      el.setAttribute('rel', 'canonical');
      return el;
    }, url);
    setTag('meta[name="robots"]', meta('name', 'robots'), noindex ? 'noindex, follow' : 'index, follow');
  }, [title, description, path, noindex]);
}

export const plainText = (html = '') => html.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
