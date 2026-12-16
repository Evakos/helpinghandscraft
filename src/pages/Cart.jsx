import { Link } from 'react-router-dom';
import { Minus, Plus, X, ShoppingBag, ArrowRight, ArrowLeft, Truck, Lock } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../api/woocommerce';
import { FREE_DELIVERY_OVER, deliveryFor } from '../shipping';
import usePageMeta from '../usePageMeta';
import ProductImage from '../components/ProductImage';
import './Cart.css';
import './Checkout.css';

// Cart items carry the backend permalink; keep shoppers on this site by using its slug.
const productPath = (item) => {
  const slug = item.permalink?.split('/').filter(Boolean).pop();
  return slug ? `/product/${slug}` : '/shop';
};

const Cart = () => {
  usePageMeta({ title: 'Your basket', path: '/cart', noindex: true });
  const { items, subtotal, currency, loading, removeFromCart, updateQuantity, checkoutUrl } = useCart();
  const gbp = (n) => `${currency.symbol}${n.toFixed(2)}`;
  const delivery = deliveryFor(subtotal);
  const toFree = Math.max(0, FREE_DELIVERY_OVER - subtotal);

  const itemPrice = (item) =>
    formatPrice(item.prices?.price, currency.minorUnit, currency.symbol);

  if (items.length === 0) {
    return (
      <div className="cart-page">
        <div className="cart-empty">
          <span className="cart-empty-icon"><ShoppingBag size={34} /></span>
          <h1>{loading ? 'Loading your basket' : 'Your basket is empty'}</h1>
          {!loading && (
            <>
              <p>Nothing here yet. Have a look around the shop.</p>
              <Link to="/shop" className="cart-btn">Browse products <ArrowRight size={16} /></Link>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="co-page">
      <div className="co-head">
        <Link to="/shop" className="co-back"><ArrowLeft size={16} /> Continue shopping</Link>
        <h1>Your basket</h1>
      </div>
      <ol className="co-steps" aria-label="Checkout progress">
        <li className="is-current"><span>Basket</span></li>
        <li><span>Details</span></li>
        <li><span>Payment</span></li>
      </ol>

      <div className="co-layout co-layout--cart">
        <div className="co-main">
          <section className="co-card cart-list">
            {items.map(item => (
              <div key={item.key} className="cart-item">
                <Link to={productPath(item)} className="cart-item-image">
                  <ProductImage product={item} alt={item.name} compact />
                </Link>
                <div className="cart-item-info">
                  <Link to={productPath(item)} className="cart-item-name">
                    {item.name}
                  </Link>
                  <p className="cart-item-price">{itemPrice(item)}</p>
                </div>
                <div className="cart-item-quantity">
                  <button
                    onClick={() =>
                      item.quantity <= 1
                        ? removeFromCart(item.key)
                        : updateQuantity(item.key, item.quantity - 1)
                    }
                    className="cart-qty-btn"
                    aria-label="Decrease quantity"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="cart-qty-value">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(item.key, item.quantity + 1)}
                    className="cart-qty-btn"
                    aria-label="Increase quantity"
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <button
                  className="remove-btn"
                  onClick={() => removeFromCart(item.key)}
                  aria-label={`Remove ${item.name}`}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </section>
        </div>

        <aside className="co-summary co-card">
          <h2>Order summary</h2>
          <div className="co-line"><span>Subtotal</span><span>{gbp(subtotal)}</span></div>
          <div className="co-line"><span>UK delivery</span><span>{delivery === 0 ? 'Free' : gbp(delivery)}</span></div>
          <div className="co-line co-total"><span>Total</span><span>{gbp(subtotal + delivery)}</span></div>
          <div className="cart-free">
            <p className="cart-delivery">
              <Truck size={17} />
              {toFree > 0 ? <span>Spend <strong>{gbp(toFree)}</strong> more for free UK delivery</span> : <span><strong>Free UK delivery</strong> on this order</span>}
            </p>
            <div className="cart-free-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (subtotal / FREE_DELIVERY_OVER) * 100)}%` }} /></div>
          </div>
          <Link to={checkoutUrl} className="co-pay">Checkout <ArrowRight size={17} /></Link>
          <p className="co-terms co-secure"><Lock size={13} /> Secure checkout, payments by Stripe.</p>
        </aside>
      </div>
    </div>
  );
};

export default Cart;
