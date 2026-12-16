import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle } from 'lucide-react';
import { WC_STORE, formatPrice, decodeEntities } from '../api/woocommerce';
import usePageMeta from '../usePageMeta';
import ProductImage from '../components/ProductImage';
import './Checkout.css';

// Thank-you page. Reads the order back from the Store API, which needs the order key and billing email.
const OrderReceived = () => {
  usePageMeta({ title: 'Thank you for your order', path: '/order-received', noindex: true });
  const [params] = useSearchParams();
  const id = params.get('order');
  const key = params.get('key');
  const [order, setOrder] = useState(null);

  useEffect(() => {
    const email = sessionStorage.getItem('hhc_order_email') || '';
    if (!id || !key) return;
    fetch(`${WC_STORE}/order/${id}?key=${encodeURIComponent(key)}&billing_email=${encodeURIComponent(email)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setOrder(data))
      .catch(() => {});
  }, [id, key]);

  const t = order?.totals;
  const money = (v) => formatPrice(v, t?.currency_minor_unit ?? 2, t?.currency_symbol || '£');
  const ship = order?.shipping_address;

  return (
    <div className="co-page">
      <div className="co-thanks co-card">
        <CheckCircle size={40} strokeWidth={1.6} className="co-thanks-icon" />
        <h1>Thank you for your order</h1>
        {id && <p className="co-thanks-num">Order number <strong>{id}</strong></p>}
        <p>We've emailed your confirmation{order?.billing_address?.email ? <> to <strong>{order.billing_address.email}</strong></> : ''}. We'll email you again when your order is on its way.</p>

        {order && (
          <>
            <ul className="co-items">
              {order.items.map((it) => (
                <li key={it.key || it.id}>
                  <span className="co-item-img">
                    <ProductImage product={it} alt="" compact />
                    <em>{it.quantity}</em>
                  </span>
                  <span className="co-item-name">{decodeEntities(it.name)}</span>
                  <span className="co-item-price">{money(it.totals.line_total)}</span>
                </li>
              ))}
            </ul>
            <div className="co-line"><span>Subtotal</span><span>{money(t.total_items)}</span></div>
            <div className="co-line"><span>UK delivery</span><span>{Number(t.total_shipping || 0) === 0 ? 'Free' : money(t.total_shipping)}</span></div>
            <div className="co-line co-total"><span>Total</span><span>{money(t.total_price)}</span></div>
            {ship && (
              <p className="co-thanks-address">
                <strong>Delivering to</strong><br />
                {ship.first_name} {ship.last_name}<br />
                {ship.address_1}{ship.address_2 ? `, ${ship.address_2}` : ''}<br />
                {ship.city} {ship.postcode}
              </p>
            )}
          </>
        )}
        <Link to="/shop" className="cart-btn">Keep shopping</Link>
      </div>
    </div>
  );
};

export default OrderReceived;
