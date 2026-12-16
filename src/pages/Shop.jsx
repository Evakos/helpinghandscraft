import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { getProductsPage, getCategories, getBrands } from '../api/woocommerce';
import ProductCard from '../components/ProductCard';
import './Shop.css';
import usePageMeta from '../usePageMeta';

// Price bands in pence (the WooCommerce Store API takes prices in the smallest currency unit).
const PRICE_BANDS = [
  { id: 'under-5', label: 'Under £5', min: null, max: 499 },
  { id: '5-10', label: '£5 to £10', min: 500, max: 1000 },
  { id: '10-25', label: '£10 to £25', min: 1001, max: 2500 },
  { id: '25-plus', label: 'Over £25', min: 2501, max: null },
];

const SORTS = [
  { id: '', label: 'Newest', orderby: 'date', order: 'desc' },
  { id: 'price-asc', label: 'Price, low to high', orderby: 'price', order: 'asc' },
  { id: 'price-desc', label: 'Price, high to low', orderby: 'price', order: 'desc' },
  { id: 'name', label: 'Name, A to Z', orderby: 'title', order: 'asc' },
  { id: 'popular', label: 'Most popular', orderby: 'popularity', order: 'desc' },
];

const Shop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentPage = parseInt(searchParams.get('page')) || 1;
  const selectedCats = (searchParams.get('category') || '').split(',').filter(Boolean);
  const selectedBrands = (searchParams.get('brand') || '').split(',').filter(Boolean);
  const brandKey = selectedBrands.join(',');
  const priceBand = searchParams.get('price') || '';
  const inStockOnly = searchParams.get('instock') === '1';
  const sortId = searchParams.get('sort') || '';
  const searchQuery = searchParams.get('search') || '';
  const singleCat = selectedCats.length === 1 ? categories.find((c) => c.id.toString() === selectedCats[0]) : null;
  usePageMeta(
    searchQuery
      ? { title: `Search results for "${searchQuery}"`, path: '/shop', noindex: true }
      : singleCat
        ? { title: `${singleCat.name} | Art & craft supplies`, description: `Shop ${singleCat.name.toLowerCase()} from brands makers trust. Free UK delivery on orders over £30.`, path: `/shop?category=${singleCat.id}` }
        : { title: 'Shop all art and craft supplies', description: 'Browse paints, pencils, markers, paper, wooden blanks and craft kits from Faber-Castell, Copic, Marabu and more. Free UK delivery over £30.', path: '/shop' }
  );
  const catKey = selectedCats.join(',');

  useEffect(() => {
    getCategories({ per_page: 100 })
      .then((data) => setCategories(data.filter((c) => c.count > 0).sort((a, b) => b.count - a.count)))
      .catch((err) => console.error('Failed to load categories:', err));
    getBrands()
      .then((data) => setBrands(data.filter((b) => b.count > 0).sort((a, b) => a.name.localeCompare(b.name))))
      .catch((err) => console.error('Failed to load brands:', err));
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const sort = SORTS.find((s) => s.id === sortId) || SORTS[0];
        const params = { per_page: 24, page: currentPage, orderby: sort.orderby, order: sort.order };
        if (catKey) { params.category = catKey; params.category_operator = 'in'; }
        if (brandKey) params.brand = brandKey;
        if (searchQuery) params.search = searchQuery;
        if (inStockOnly) params['stock_status[]'] = 'instock';
        const band = PRICE_BANDS.find((b) => b.id === priceBand);
        if (band?.min != null) params.min_price = band.min;
        if (band?.max != null) params.max_price = band.max;

        const { products, totalPages, total } = await getProductsPage(params);
        setProducts(products);
        setTotalPages(totalPages || 1);
        setTotal(total);
      } catch (err) {
        setError("We couldn't load the shop just now. Please refresh the page, or try again in a few minutes.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [currentPage, catKey, brandKey, priceBand, inStockOnly, sortId, searchQuery]);

  // Every filter change goes back to page 1 and keeps the other filters.
  const update = (changes) => {
    const params = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([k, v]) => (v ? params.set(k, v) : params.delete(k)));
    params.delete('page');
    setSearchParams(params);
  };

  const toggleCategory = (id) => {
    const key = id.toString();
    const next = selectedCats.includes(key) ? selectedCats.filter((c) => c !== key) : [...selectedCats, key];
    update({ category: next.join(',') });
  };

  const toggleBrand = (id) => {
    const key = id.toString();
    const next = selectedBrands.includes(key) ? selectedBrands.filter((b) => b !== key) : [...selectedBrands, key];
    update({ brand: next.join(',') });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    update({ search: new FormData(e.target).get('search')?.toString().trim() });
  };

  const clearAll = () => setSearchParams(new URLSearchParams());

  const handlePageChange = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const brandName = (id) => brands.find((b) => b.id.toString() === id)?.name || 'Brand';
  const catName = (id) => categories.find((c) => c.id.toString() === id)?.name || 'Category';
  const chips = [
    ...(searchQuery ? [{ label: `“${searchQuery}”`, clear: () => update({ search: '' }) }] : []),
    ...selectedCats.map((id) => ({ label: catName(id), clear: () => toggleCategory(id) })),
    ...selectedBrands.map((id) => ({ label: brandName(id), clear: () => toggleBrand(id) })),
    ...(priceBand ? [{ label: PRICE_BANDS.find((b) => b.id === priceBand)?.label, clear: () => update({ price: '' }) }] : []),
    ...(inStockOnly ? [{ label: 'In stock', clear: () => update({ instock: '' }) }] : []),
  ];

  return (
    <div className="shop-page">
      <div className="shop-header">
        <p className="section-label">Browse</p>
        <h1>Our Shop</h1>
        <p>Craft and art supplies from the brands makers trust</p>
      </div>

      <div className="shop-layout">
        {drawerOpen && <div className="filters-backdrop" onClick={() => setDrawerOpen(false)} />}

        <aside className={`shop-filters ${drawerOpen ? 'open' : ''}`} aria-label="Filters">
          <div className="filters-head">
            <h2>Filters</h2>
            <button className="filters-close" onClick={() => setDrawerOpen(false)} aria-label="Close filters"><X size={20} /></button>
          </div>

          <form onSubmit={handleSearch} className="filter-search" key={searchQuery}>
            <input type="search" name="search" placeholder="Search products" defaultValue={searchQuery} aria-label="Search products" />
            <button type="submit">Search</button>
          </form>

          <fieldset className="filter-group">
            <legend>Category</legend>
            {categories.map((cat) => (
              <label key={cat.id} className="filter-option">
                <input type="checkbox" checked={selectedCats.includes(cat.id.toString())} onChange={() => toggleCategory(cat.id)} />
                <span className="filter-label">{cat.name}</span>
                <span className="filter-count">{cat.count}</span>
              </label>
            ))}
          </fieldset>

          {brands.length > 0 && (
            <fieldset className="filter-group">
              <legend>Brand</legend>
              {brands.map((b) => (
                <label key={b.id} className="filter-option">
                  <input type="checkbox" checked={selectedBrands.includes(b.id.toString())} onChange={() => toggleBrand(b.id)} />
                  <span className="filter-label">{b.name}</span>
                  <span className="filter-count">{b.count}</span>
                </label>
              ))}
            </fieldset>
          )}

          <fieldset className="filter-group">
            <legend>Price</legend>
            {PRICE_BANDS.map((b) => (
              <label key={b.id} className="filter-option">
                <input type="radio" name="price" checked={priceBand === b.id} onChange={() => update({ price: b.id })} />
                <span className="filter-label">{b.label}</span>
              </label>
            ))}
            {priceBand && <button type="button" className="filter-reset" onClick={() => update({ price: '' })}>Any price</button>}
          </fieldset>

          <fieldset className="filter-group">
            <legend>Availability</legend>
            <label className="filter-option">
              <input type="checkbox" checked={inStockOnly} onChange={() => update({ instock: inStockOnly ? '' : '1' })} />
              <span className="filter-label">In stock only</span>
            </label>
          </fieldset>

          {chips.length > 0 && <button type="button" className="filters-clear" onClick={clearAll}>Clear all filters</button>}
          <button type="button" className="filters-done" onClick={() => setDrawerOpen(false)}>
            Show {total} {total === 1 ? 'product' : 'products'}
          </button>
        </aside>

        <div className="shop-main">
          <div className="shop-toolbar">
            <button type="button" className="filters-toggle" onClick={() => setDrawerOpen(true)}>
              <SlidersHorizontal size={17} /> Filters{chips.length ? ` (${chips.length})` : ''}
            </button>
            <p className="result-count">{loading ? 'Loading…' : `${total} ${total === 1 ? 'product' : 'products'}`}</p>
            <label className="sort-select">
              <span>Sort by</span>
              <select value={sortId} onChange={(e) => update({ sort: e.target.value })}>
                {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="active-filters">
              {chips.map((c, i) => (
                <button key={i} type="button" className="filter-chip" onClick={c.clear}>
                  {c.label} <X size={14} aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="chip-clear" onClick={clearAll}>Clear all</button>
            </div>
          )}

          {error && <div className="error-message">{error}</div>}

          {loading ? (
            <div className="loading">Loading products...</div>
          ) : products.length === 0 ? (
            <div className="no-products">
              <h3>{chips.length ? 'No products match these filters' : 'New arrivals are on their way'}</h3>
              <p>
                {chips.length
                  ? 'Try removing a filter, or search for something else.'
                  : "We're restocking the shelves. Leave your email on the home page and we'll let you know the moment we're back."}
              </p>
            </div>
          ) : (
            <div className="products-grid">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}

          {totalPages > 1 && (
            <div className="pagination">
              <button className="page-btn" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>Previous</button>
              {[1, ...Array.from({ length: 5 }, (_, i) => currentPage - 2 + i), totalPages]
                .filter((p, i, all) => p >= 1 && p <= totalPages && all.indexOf(p) === i)
                .sort((a, b) => a - b)
                .map((page, i, list) => (
                  <span key={page} className="page-slot">
                    {i > 0 && page - list[i - 1] > 1 && <span className="page-gap">…</span>}
                    <button className={`page-btn ${page === currentPage ? 'active' : ''}`} onClick={() => handlePageChange(page)}>{page}</button>
                  </span>
                ))}
              <button className="page-btn" disabled={currentPage === totalPages} onClick={() => handlePageChange(currentPage + 1)}>Next</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Shop;
