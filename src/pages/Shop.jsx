import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProductsPage, getCategories } from '../api/woocommerce';
import ProductCard from '../components/ProductCard';
import './Shop.css';

const Shop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalPages, setTotalPages] = useState(1);

  const currentPage = parseInt(searchParams.get('page')) || 1;
  const currentCategory = searchParams.get('category') || '';
  const searchQuery = searchParams.get('search') || '';

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          per_page: 24,
          page: currentPage,
        };
        if (currentCategory) params.category = currentCategory;
        if (searchQuery) params.search = searchQuery;

        const { products, totalPages } = await getProductsPage(params);
        setProducts(products);
        setTotalPages(totalPages || 1);
      } catch (err) {
        setError("We couldn't load the shop just now. Please refresh the page, or try again in a few minutes.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    const fetchCategories = async () => {
      try {
        const data = await getCategories({ per_page: 100 });
        setCategories(data.filter((c) => c.count > 0).sort((a, b) => b.count - a.count));
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    };

    fetchProducts();
    fetchCategories();
  }, [currentPage, currentCategory, searchQuery]);

  const handleCategoryChange = (catId) => {
    const params = new URLSearchParams();
    if (catId) params.set('category', catId);
    params.set('page', '1');
    setSearchParams(params);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const search = formData.get('search');
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    params.set('page', '1');
    setSearchParams(params);
  };

  const handlePageChange = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    setSearchParams(params);
  };

  return (
    <div className="shop-page">
      <div className="shop-header">
        <p className="section-label">Browse</p>
        <h1>Our Shop</h1>
        <p>Craft and art supplies from the brands makers trust</p>
      </div>

      <div className="shop-controls">
        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            name="search"
            placeholder="Search products..."
            defaultValue={searchQuery}
            className="search-input"
          />
          <button type="submit" className="search-btn">Search</button>
        </form>

        <div className="category-filters">
          <button
            className={`cat-filter ${!currentCategory ? 'active' : ''}`}
            onClick={() => handleCategoryChange('')}
          >
            All
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              className={`cat-filter ${currentCategory === cat.id.toString() ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat.id)}
            >
              {cat.name} <span className="cat-count">{cat.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="shop-content">
        {error && <div className="error-message">{error}</div>}
        
        {loading ? (
          <div className="loading">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="no-products">
            <h3>{searchQuery || currentCategory ? 'No products found' : 'New arrivals are on their way'}</h3>
            <p>
              {searchQuery || currentCategory
                ? 'Try a different search or category.'
                : "We're restocking the shelves. Leave your email on the home page and we'll let you know the moment we're back."}
            </p>
          </div>
        ) : (
          <div className="products-grid">
            {products.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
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
  );
};

export default Shop;
