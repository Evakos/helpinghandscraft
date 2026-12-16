import axios from 'axios';

// Public WooCommerce Store API (wc/store/v1). No consumer key or secret is
// required, and none ships to the browser — the same headless pattern as the
// Orlik (orlik-api.apps.evakos.io) and Alor (api.alortanapi.com) sites.
export const WC_DOMAIN =
  import.meta.env.VITE_WC_DOMAIN || 'https://api.helpinghandscraft.co.uk';
export const WC_STORE = `${WC_DOMAIN}/wp-json/wc/store/v1`;

// No custom request headers: any extra header (Cache-Control included) makes the browser send a CORS preflight that the API does not allow.
const storeApi = axios.create({
  baseURL: WC_STORE,
});

// The Store API returns prices as strings in minor units (e.g. "1200" is
// £12.00 when currency_minor_unit is 2). Format a minor unit value as money.
export const formatPrice = (minor, minorUnit = 2, symbol = '£') => {
  const n = parseFloat(minor);
  if (Number.isNaN(n)) return `${symbol}0.00`;
  return `${symbol}${(n / 10 ** minorUnit).toFixed(2)}`;
};

// Convert a minor unit price string to a major unit string ("1200" -> "12").
function minorToMajor(value, minorUnit) {
  if (value === null || value === undefined || value === '') return null;
  const num = parseFloat(value);
  if (Number.isNaN(num)) return null;
  return (num / 10 ** minorUnit).toString();
}

// WooCommerce sends names with HTML entities still in them (&amp; for &, &#8211; for an en dash). Turn them back into text.
export const decodeEntities = (str) => {
  if (!str || !str.includes('&')) return str || '';
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
};

// Normalise a Store API product into the shape the app already renders, so the
// rest of the components keep working unchanged.
function mapProduct(p) {
  const minorUnit = p.prices?.currency_minor_unit ?? 2;
  const price = minorToMajor(p.prices?.price, minorUnit);
  const regularPrice = minorToMajor(p.prices?.regular_price, minorUnit);
  const salePrice = minorToMajor(p.prices?.sale_price, minorUnit);

  return {
    id: p.id,
    name: decodeEntities(p.name),
    slug: p.slug,
    type: p.type,
    permalink: p.permalink,
    price: price ?? '0',
    regular_price: regularPrice,
    sale_price: salePrice,
    on_sale:
      Boolean(p.on_sale) ||
      Boolean(salePrice && regularPrice && parseFloat(salePrice) < parseFloat(regularPrice)),
    currency_symbol: p.prices?.currency_symbol ?? '£',
    images: p.images || [],
    short_description: p.short_description || '',
    description: p.description || '',
    stock_status: p.is_in_stock ? 'instock' : 'outofstock',
    in_stock: Boolean(p.is_in_stock),
    // Only products tagged made-in-britain, after checking the maker's own country-of-origin evidence.
    madeInBritain: (p.tags || []).some((t) => t.slug === 'made-in-britain'),
    categories: (p.categories || []).map((c) => ({
      id: c.id,
      name: decodeEntities(c.name),
      slug: c.slug,
    })),
  };
}

export const getProducts = async (params = {}) => {
  try {
    const { data } = await storeApi.get('/products', { params });
    return data.map(mapProduct);
  } catch (error) {
    console.error('Error fetching products:', error.response?.data || error.message);
    throw error;
  }
};

// Same as getProducts but also returns the WooCommerce pagination headers.
export const getProductsPage = async (params = {}) => {
  const { data, headers } = await storeApi.get('/products', { params });
  return {
    products: data.map(mapProduct),
    totalPages: parseInt(headers['x-wp-totalpages'] || '1', 10),
    total: parseInt(headers['x-wp-total'] || '0', 10),
  };
};

export const getProduct = async (id) => {
  try {
    const { data } = await storeApi.get(`/products/${id}`);
    return mapProduct(data);
  } catch (error) {
    console.error(`Error fetching product ${id}:`, error.response?.data || error.message);
    throw error;
  }
};

// Product pages use the product's slug (/product/name-of-product/), the same address format the old shop used, so existing Google listings keep working.
// A plain number still works too.
export const getProductBySlug = async (slugOrId) => {
  if (/^\d+$/.test(slugOrId)) return getProduct(slugOrId);
  try {
    const { data } = await storeApi.get('/products', { params: { slug: slugOrId } });
    return data.length ? mapProduct(data[0]) : null;
  } catch (error) {
    console.error(`Error fetching product ${slugOrId}:`, error.response?.data || error.message);
    throw error;
  }
};

export const getBrands = async () => {
  const { data } = await storeApi.get('/products/brands');
  return data.map((b) => ({ id: b.id, name: decodeEntities(b.name), slug: b.slug, count: b.count }));
};

export const getCategories = async (params = {}) => {
  try {
    const { data } = await storeApi.get('/products/categories', { params });
    return data.map((c) => ({
      id: c.id,
      name: decodeEntities(c.name),
      slug: c.slug,
      count: c.count,
      parent: c.parent,
    }));
  } catch (error) {
    console.error('Error fetching categories:', error.response?.data || error.message);
    throw error;
  }
};

export default storeApi;

// Products with a given tag slug (the Store API filters tags by ID, so look the ID up first). Empty if the tag has no products.
export const getProductsByTag = async (slug, params = {}) => {
  const { data: tags } = await storeApi.get('/products/tags', { params: { per_page: 100 } });
  const tag = tags.find((t) => t.slug === slug);
  if (!tag || !tag.count) return [];
  return getProducts({ ...params, tag: tag.id });
};
