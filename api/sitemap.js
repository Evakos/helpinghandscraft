// /sitemap.xml (rewritten here in vercel.json). Lists the static pages, every published product and every category
// with products, read live from the WooCommerce Store API so it never goes stale.
const ORIGIN = 'https://helpinghandscraft.co.uk';
const API = `${process.env.VITE_WC_DOMAIN || 'https://api.helpinghandscraft.co.uk'}/wp-json/wc/store/v1`;
const STATIC = ['/', '/shop', '/about', '/delivery', '/returns', '/contact', '/terms', '/privacy'];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function allProducts() {
  const out = [];
  for (let page = 1; page <= 20; page += 1) {
    const r = await fetch(`${API}/products?per_page=100&page=${page}`);
    if (!r.ok) break;
    const batch = await r.json();
    out.push(...batch);
    const pages = Number(r.headers.get('x-wp-totalpages') || 1);
    if (page >= pages || batch.length === 0) break;
  }
  return out;
}

export default async function handler(req, res) {
  try {
    const [products, cats] = await Promise.all([
      allProducts(),
      fetch(`${API}/products/categories?per_page=100`).then((r) => (r.ok ? r.json() : [])),
    ]);
    const urls = [
      ...STATIC.map((p) => `<url><loc>${ORIGIN}${p}</loc></url>`),
      ...cats.filter((c) => c.count > 0).map((c) => `<url><loc>${esc(`${ORIGIN}/shop?category=${c.id}`)}</loc></url>`),
      ...products.map((p) => `<url><loc>${esc(`${ORIGIN}/product/${p.slug}`)}</loc></url>`),
    ];
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  } catch (err) {
    console.error('Sitemap error:', err.message);
    res.status(500).send('Sitemap unavailable');
  }
}
