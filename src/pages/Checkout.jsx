import { useState, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { ArrowLeft, Lock, ChevronDown } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { WC_DOMAIN, formatPrice } from '../api/woocommerce';
import usePageMeta from '../usePageMeta';
import ProductImage from '../components/ProductImage';
import './Checkout.css';

// Our own checkout. The order is placed through the WooCommerce Store API (/checkout) and paid with the
// WooCommerce Stripe gateway: Stripe's Payment Element collects the card (or Apple Pay / Google Pay), we create a
// PaymentMethod in the browser and hand its id to the gateway, which charges it. Card details never touch our servers.
const STRIPE_PK = import.meta.env.VITE_STRIPE_PK;
const stripePromise = STRIPE_PK ? loadStripe(STRIPE_PK) : null;

const ORDER_EMAIL_KEY = 'hhc_order_email';

const appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#3b3c6a',
    colorText: '#3b3c6a',
    colorDanger: '#c0392b',
    fontFamily: 'Lato, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    borderRadius: '6px',
    spacingUnit: '4px',
  },
  rules: {
    '.Input': { border: '2px solid #3b3c6a', boxShadow: 'none' },
    '.Input:focus': { borderColor: '#d0468a', boxShadow: 'none' },
    '.Label': { fontWeight: '700', fontSize: '14px' },
  },
};

const EMPTY = { email: '', first_name: '', last_name: '', address_1: '', address_2: '', city: '', postcode: '', phone: '' };

const Field = ({ label, name, value, onChange, onBlur, type = 'text', autoComplete, required = true, wide }) => (
  <label className={`co-field${wide ? ' co-field--wide' : ''}`}>
    <span>{label}{!required && <em> (optional)</em>}</span>
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      autoComplete={autoComplete}
      required={required}
    />
  </label>
);

const CheckoutForm = () => {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const { cart, applyCart, storePost, refreshCart } = useCart();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [updatingDelivery, setUpdatingDelivery] = useState(false);
  const [step, setStep] = useState(1);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const formRef = useRef(null);

  const totals = cart.totals;
  const minor = totals.currency_minor_unit ?? 2;
  const sym = totals.currency_symbol || '£';
  const money = (v) => formatPrice(v, minor, sym);
  const pkg = cart.shipping_rates?.[0];
  const rates = pkg?.shipping_rates || [];

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const address = () => ({
    first_name: form.first_name.trim(),
    last_name: form.last_name.trim(),
    address_1: form.address_1.trim(),
    address_2: form.address_2.trim(),
    city: form.city.trim(),
    postcode: form.postcode.trim().toUpperCase(),
    country: 'GB',
    phone: form.phone.trim(),
  });

  // Send the delivery address to WooCommerce once the postcode is in, so delivery and totals are exact.
  const updateDelivery = async () => {
    if (!form.postcode.trim()) return;
    setUpdatingDelivery(true);
    try {
      const a = address();
      applyCart(await storePost('/cart/update-customer', {
        billing_address: { ...a, email: form.email.trim() },
        shipping_address: a,
      }));
    } catch {
      // Not fatal: checkout sends the address again.
    } finally {
      setUpdatingDelivery(false);
    }
  };

  const chooseRate = async (rateId) => {
    setUpdatingDelivery(true);
    try {
      applyCart(await storePost('/cart/select-shipping-rate', { package_id: pkg.package_id, rate_id: rateId }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingDelivery(false);
    }
  };

  const finishOrder = async (orderId, orderKey, email) => {
    sessionStorage.setItem(ORDER_EMAIL_KEY, email);
    await refreshCart();
    navigate(`/order-received?order=${orderId}&key=${encodeURIComponent(orderKey)}`, { replace: true });
  };

  const goTo = (n) => {
    setStep(n);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (step === 1) {
      if (!formRef.current.reportValidity()) return;
      await updateDelivery();
      goTo(2);
      return;
    }
    if (!stripe || !elements || busy) return;
    setError('');
    setBusy(true);
    try {
      const { error: submitError } = await elements.submit();
      if (submitError) throw new Error(submitError.message);

      const a = address();
      const email = form.email.trim();
      const { error: pmError, paymentMethod } = await stripe.createPaymentMethod({
        elements,
        params: {
          billing_details: {
            name: `${a.first_name} ${a.last_name}`.trim(),
            email,
            phone: a.phone || undefined,
            address: { line1: a.address_1, line2: a.address_2 || undefined, city: a.city, postal_code: a.postcode, country: 'GB' },
          },
        },
      });
      if (pmError) throw new Error(pmError.message);

      const order = await storePost('/checkout', {
        billing_address: { ...a, email },
        shipping_address: a,
        payment_method: 'stripe',
        payment_data: [
          { key: 'payment_method', value: 'stripe' },
          { key: 'save_payment_method', value: 'no' },
          { key: 'wc-stripe-payment-method', value: paymentMethod.id },
          { key: 'wc_stripe_selected_upe_payment_type', value: 'card' },
          { key: 'wc-stripe-is-deferred-intent', value: true },
        ],
      });

      const result = order.payment_result || {};
      const redirect = result.redirect_url || '';

      if (result.payment_status === 'failure' || result.payment_status === 'error') {
        const detail = (result.payment_details || []).find((d) => d.key === 'errorMessage');
        throw new Error(detail?.value || 'Your payment was not taken. Please check your details and try again.');
      }

      // The card needs an extra check (3D Secure): Stripe shows it, then the gateway is told the result.
      const confirm = redirect.match(/#wc-stripe-confirm-(pi|si):(\d+):([^:]+):([^:]+)$/);
      if (confirm) {
        const [, , orderId, clientSecret, nonce] = confirm;
        const { error: actionError, paymentIntent } = await stripe.handleNextAction({ clientSecret });
        if (actionError) throw new Error(actionError.message);
        const body = new URLSearchParams({
          order_id: orderId,
          intent_id: paymentIntent?.id || clientSecret.split('_secret_')[0],
          _ajax_nonce: nonce,
        });
        // Cross-origin form post: the response can't be read here, and doesn't need to be. Stripe's webhook also
        // completes the order if this call is lost.
        await fetch(`${WC_DOMAIN}/?wc-ajax=wc_stripe_update_order_status`, { method: 'POST', mode: 'no-cors', credentials: 'include', body });
      }

      await finishOrder(order.order_id, order.order_key, email);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  const a = address();
  const summary = (
    <aside className={`co-summary co-card${summaryOpen ? ' is-open' : ''}`}>
      <button type="button" className="co-summary-toggle" onClick={() => setSummaryOpen((o) => !o)} aria-expanded={summaryOpen}>
        <span>Order summary <ChevronDown size={16} /></span>
        <strong>{money(totals.total_price)}</strong>
      </button>
      <div className="co-summary-body">
        <h2>Your order</h2>
        <ul className="co-items">
          {cart.items.map((it) => (
            <li key={it.key}>
              <span className="co-item-img">
                <ProductImage product={it} alt="" compact />
                <em>{it.quantity}</em>
              </span>
              <span className="co-item-name">{it.name}</span>
              <span className="co-item-price">{money(it.totals.line_total)}</span>
            </li>
          ))}
        </ul>
        <div className="co-line"><span>Subtotal</span><span>{money(totals.total_items)}</span></div>
        <div className="co-line">
          <span>UK delivery</span>
          <span>{updatingDelivery ? '…' : Number(totals.total_shipping || 0) === 0 ? 'Free' : money(totals.total_shipping)}</span>
        </div>
        {Number(totals.total_tax || 0) > 0 && <div className="co-line"><span>VAT</span><span>{money(totals.total_tax)}</span></div>}
        <div className="co-line co-total"><span>Total</span><span>{money(totals.total_price)}</span></div>
      </div>
    </aside>
  );

  return (
    <>
      <ol className="co-steps" aria-label="Checkout progress">
        <li className="is-done"><Link to="/cart">Basket</Link></li>
        <li className={step === 1 ? 'is-current' : 'is-done'}>
          {step === 2 ? <button type="button" onClick={() => goTo(1)}>Details</button> : <span>Details</span>}
        </li>
        <li className={step === 2 ? 'is-current' : ''}><span>Payment</span></li>
      </ol>

      <form ref={formRef} className="co-layout" onSubmit={onSubmit}>
        {summary}
        <div className="co-main">
          {step === 1 && (
            <>
              <section className="co-card">
                <h2>Contact</h2>
                <div className="co-grid">
                  <Field label="Email" name="email" type="email" value={form.email} onChange={onChange} autoComplete="email" wide />
                  <Field label="Phone" name="phone" type="tel" value={form.phone} onChange={onChange} autoComplete="tel" required={false} wide />
                </div>
                <p className="co-hint">We'll send your order confirmation to this email.</p>
              </section>

              <section className="co-card">
                <h2>Delivery address</h2>
                <div className="co-grid">
                  <Field label="First name" name="first_name" value={form.first_name} onChange={onChange} autoComplete="given-name" />
                  <Field label="Last name" name="last_name" value={form.last_name} onChange={onChange} autoComplete="family-name" />
                  <Field label="Address" name="address_1" value={form.address_1} onChange={onChange} autoComplete="address-line1" wide />
                  <Field label="Flat, suite or building" name="address_2" value={form.address_2} onChange={onChange} autoComplete="address-line2" required={false} wide />
                  <Field label="Town or city" name="city" value={form.city} onChange={onChange} autoComplete="address-level2" />
                  <Field label="Postcode" name="postcode" value={form.postcode} onChange={onChange} onBlur={updateDelivery} autoComplete="postal-code" />
                </div>
                <p className="co-hint">We deliver to UK addresses only.</p>
              </section>

              <button type="submit" className="co-pay" disabled={updatingDelivery}>Continue to payment</button>
            </>
          )}

          {step === 2 && (
            <>
              <section className="co-card co-review">
                <div className="co-review-row">
                  <span className="co-review-label">Contact</span>
                  <span className="co-review-value">{form.email}{form.phone ? `, ${form.phone}` : ''}</span>
                  <button type="button" onClick={() => goTo(1)}>Change</button>
                </div>
                <div className="co-review-row">
                  <span className="co-review-label">Deliver to</span>
                  <span className="co-review-value">
                    {a.first_name} {a.last_name}, {a.address_1}{a.address_2 ? `, ${a.address_2}` : ''}, {a.city} {a.postcode}
                  </span>
                  <button type="button" onClick={() => goTo(1)}>Change</button>
                </div>
                {rates.length > 1 ? (
                  <div className="co-rates">
                    {rates.map((r) => (
                      <label key={r.rate_id} className={`co-rate${r.selected ? ' is-selected' : ''}`}>
                        <input type="radio" name="rate" checked={r.selected} onChange={() => chooseRate(r.rate_id)} disabled={updatingDelivery} />
                        <span>{r.name}</span>
                        <strong>{Number(r.price) === 0 ? 'Free' : money(r.price)}</strong>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="co-review-row">
                    <span className="co-review-label">Delivery</span>
                    <span className="co-review-value">
                      {rates[0] ? `${rates[0].name}, ${Number(rates[0].price) === 0 ? 'free' : money(rates[0].price)}` : 'UK delivery'}
                    </span>
                  </div>
                )}
              </section>

              <section className="co-card">
                <h2>Payment</h2>
                <PaymentElement options={{ layout: 'tabs', fields: { billingDetails: { email: 'never', phone: 'never', name: 'auto', address: 'never' } } }} />
                <p className="co-hint co-secure"><Lock size={14} /> Payments are processed securely by Stripe. We never see your full card number.</p>
              </section>

              {error && <p className="co-error" role="alert">{error}</p>}

              <button type="submit" className="co-pay" disabled={!stripe || busy || updatingDelivery}>
                {busy ? 'Placing your order…' : `Pay ${money(totals.total_price)}`}
              </button>
              <p className="co-terms">
                By placing your order you agree to our <Link to="/terms">terms of sale</Link>. See our <Link to="/returns">returns</Link> and <Link to="/privacy">privacy</Link> policies.
              </p>
            </>
          )}
        </div>
      </form>
    </>
  );
};

const Checkout = () => {
  usePageMeta({ title: 'Checkout', path: '/checkout', noindex: true });
  const { cart, count } = useCart();
  const amount = Number(cart?.totals?.total_price || 0);

  const options = useMemo(() => ({
    mode: 'payment',
    amount: Math.max(amount, 30),
    currency: 'gbp',
    paymentMethodCreation: 'manual',
    paymentMethodTypes: ['card'],
    appearance,
    fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap' }],
  }), [amount]);

  let body;
  if (!cart) body = <p className="co-status">Loading your basket…</p>;
  else if (!count) body = (
    <div className="co-status">
      <p>Your basket is empty.</p>
      <Link to="/shop" className="cart-btn">Browse the shop</Link>
    </div>
  );
  else if (!stripePromise) body = <p className="co-status">Card payments are being set up. Please try again shortly.</p>;
  else body = (
    <Elements stripe={stripePromise} options={options}>
      <CheckoutForm />
    </Elements>
  );

  return (
    <div className="co-page">
      <div className="co-head">
        <Link to="/cart" className="co-back"><ArrowLeft size={16} /> Back to basket</Link>
        <h1>Checkout</h1>
      </div>
      {body}
    </div>
  );
};

export default Checkout;
