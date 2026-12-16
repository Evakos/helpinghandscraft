import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Check } from 'lucide-react';
import { useCart } from '../context/CartContext';
import ProductImage from './ProductImage';
import './ProductCard.css';

const ProductCard = ({ product }) => {
  const { addToCart, inCart } = useCart();
  const inBasket = inCart(product.id) > 0;
  const [adding, setAdding] = useState(false);

  // Show "Adding…" until the basket confirms the item (or give up after a few seconds).
  useEffect(() => {
    if (!adding) return undefined;
    if (inBasket) { setAdding(false); return undefined; }
    const t = setTimeout(() => setAdding(false), 6000);
    return () => clearTimeout(t);
  }, [adding, inBasket]);
  
  const price = parseFloat(product.price).toFixed(2);

  return (
    <div className="product-card">
      <Link to={`/product/${product.slug || product.id}`} className="product-card-image">
        <ProductImage product={product} loading="lazy" />
        {product.madeInBritain && <span className="product-card-badge">Made in Britain</span>}
      </Link>
      <div className="product-card-body">
        <Link to={`/product/${product.slug || product.id}`} className="product-card-title">
          {product.name}
        </Link>
        <p className="product-card-price">£{price}</p>
        {product.in_stock ? (
          inBasket ? (
            <Link to="/cart" className="add-to-cart-btn add-to-cart-btn--added">
              <Check size={16} />
              In your basket
            </Link>
          ) : (
            <button
              className="add-to-cart-btn"
              onClick={() => { setAdding(true); addToCart(product.id); }}
              disabled={adding}
            >
              <ShoppingBag size={16} />
              {adding ? 'Adding…' : 'Add to basket'}
            </button>
          )
        ) : (
          <p className="product-card-out">Out of stock</p>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
