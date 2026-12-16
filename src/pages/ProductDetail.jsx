import { useState, useEffect } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Check, ShoppingBag, Truck, Smile } from 'lucide-react';
import { getProductBySlug } from '../api/woocommerce';
import { useCart } from '../context/CartContext';
import ProductImage from '../components/ProductImage';
import './ProductDetail.css';
import usePageMeta, { plainText } from '../usePageMeta';

const ProductDetail = () => {
  const { slug } = useParams();
  const { addToCart, inCart } = useCart();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  usePageMeta(product ? {
    title: product.name,
    description: plainText(product.short_description || product.description) || `${product.name} from Helping Hands Craft. Free UK delivery on orders over £30.`,
    path: `/product/${slug}`,
  } : { path: `/product/${slug}` });

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getProductBySlug(slug);
        setProduct(data);
      } catch (err) {
        setError('Failed to load product.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [slug]);

  const handleAddToCart = () => {
    if (product) {
      addToCart(product.id, quantity);
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2000);
    }
  };

  if (loading) {
    return <div className="product-detail-loading">Loading product</div>;
  }

  // Old shop URLs for products we no longer stock land here: send them to the shop.
  if (!error && !product) {
    return <Navigate to="/shop" replace />;
  }

  if (error) {
    return (
      <div className="product-detail-error">
        <p>{error || 'Product not found.'}</p>
        <Link to="/shop" className="back-link"><ArrowLeft size={16} /> Back to shop</Link>
      </div>
    );
  }

  const images = product.images || [];
  const price = parseFloat(product.price).toFixed(2);
  const regularPrice = product.regular_price ? parseFloat(product.regular_price).toFixed(2) : null;
  const onSale = product.on_sale;

  return (
    <div className="product-detail">
      <div className="product-detail-container">
        <Link to="/shop" className="back-link"><ArrowLeft size={16} /> Back to shop</Link>
        
        <div className="product-detail-content">
          <div className="product-gallery">
            <div className="main-image">
              <ProductImage product={product} src={images[selectedImage]?.src} />
            </div>
            {images.length > 1 && (
              <div className="gallery-thumbnails">
                {images.map((img, index) => (
                  <img
                    key={index}
                    src={img.src}
                    alt={`${product.name} ${index + 1}`}
                    className={`thumbnail ${index === selectedImage ? 'active' : ''}`}
                    onClick={() => setSelectedImage(index)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="product-info">
            <h1 className="product-name">{product.name}</h1>
            
            <div className="product-pricing">
              {onSale && regularPrice ? (
                <>
                  <span className="sale-price">£{price}</span>
                  <span className="regular-price">£{regularPrice}</span>
                </>
              ) : (
                <span className="price">£{price}</span>
              )}
            </div>

            {product.short_description && (
              <div
                className="product-short-desc"
                dangerouslySetInnerHTML={{ __html: product.short_description }}
              />
            )}

            {product.description && (
              <div className="product-description">
                <h3>About this product</h3>
                <div dangerouslySetInnerHTML={{ __html: product.description }} />
              </div>
            )}

            {product.stock_status && (
              <p className={`stock-status ${product.stock_status}`}>
                {product.stock_status === 'instock'
                  ? <><Check size={15} /> In stock</>
                  : 'Out of stock'}
              </p>
            )}

            {product.stock_status === 'instock' && (
              <>
              <div className="add-to-cart-section">
                <div className="quantity-control">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="qty-btn"
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    className="qty-btn"
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button
                  className={`pd-add-btn ${addedToCart ? 'added' : ''}`}
                  onClick={handleAddToCart}
                >
                  {addedToCart ? <><Check size={18} /> Added</> : <><ShoppingBag size={18} /> Add to basket</>}
                </button>
              </div>
              {inCart(product.id) > 0 && (
                <p className="pd-in-basket">
                  <Smile size={17} /> {inCart(product.id)} in your basket · <Link to="/cart">View basket</Link>
                </p>
              )}
              </>
            )}

            <p className="product-delivery"><Truck size={18} /> Free UK delivery on orders over £30</p>

            {product.categories?.length > 0 && (
              <div className="product-categories">
                {product.categories.map((cat) => (
                  <Link key={cat.id} to={`/shop?category=${cat.id}`} className="product-cat-chip">{cat.name}</Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
