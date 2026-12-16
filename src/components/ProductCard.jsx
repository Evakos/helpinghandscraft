import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import ProductImage from './ProductImage';
import './ProductCard.css';

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  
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
          <button
            className="add-to-cart-btn"
            onClick={() => addToCart(product.id)}
          >
            <ShoppingBag size={16} />
            Add to cart
          </button>
        ) : (
          <p className="product-card-out">Out of stock</p>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
