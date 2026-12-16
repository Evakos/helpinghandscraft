import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { WC_DOMAIN, WC_STORE, formatPrice, decodeEntities } from '../api/woocommerce';

const CartContext = createContext();

// The cart lives in WooCommerce, not in localStorage. Add to cart loads a
// hidden iframe on WC_DOMAIN to set the WooCommerce session cookies, then the
// Store API (/wp-json/wc/store/v1/cart) is read with credentials so the cart
// stays in sync. Writes (quantity, remove, delivery address, checkout) send the
// Store API Nonce, which is read from every response. Checkout is our own page
// (/checkout) posting to the Store API.
export const CartProvider = ({ children }) => {
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState('£0.00');
  const [subtotal, setSubtotal] = useState(0);
  const [currency, setCurrency] = useState({ symbol: '£', minorUnit: 2 });
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState(null);
  const nonceRef = useRef('');
  const addIframe = useRef(null);
  const [addUrl, setAddUrl] = useState(null);

  const applyCart = useCallback((data) => {
    if (!data || !data.totals) return;
    setCart(data);
    const totals = data.totals || {};
      const symbol = totals.currency_symbol || '£';
      const minorUnit = totals.currency_minor_unit ?? 2;
      setCurrency({ symbol, minorUnit });
      setItems((data.items || []).map((it) => ({ ...it, name: decodeEntities(it.name) })));
      setCount(data.items_count || 0);
      setTotal(formatPrice(totals.total_price, minorUnit, symbol));
    setSubtotal(Number(totals.total_items || 0) / 10 ** minorUnit);
  }, []);

  const fetchCart = useCallback(async () => {
    try {
      const res = await fetch(`${WC_STORE}/cart`, { credentials: 'include' });
      const nonce = res.headers.get('Nonce');
      if (nonce) nonceRef.current = nonce;
      if (!res.ok) return null;
      const data = await res.json();
      applyCart(data);
      return data;
    } catch {
      // The cart fetch can fail silently; items may still have been added.
      return null;
    }
  }, [applyCart]);

  // POST to the Store API with the current nonce. Throws an Error carrying the API's message on failure.
  const storePost = useCallback(async (path, body) => {
    if (!nonceRef.current) await fetchCart();
    const res = await fetch(`${WC_STORE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Nonce: nonceRef.current },
      body: JSON.stringify(body),
    });
    const nonce = res.headers.get('Nonce');
    if (nonce) nonceRef.current = nonce;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(decodeEntities(String(data.message || 'Something went wrong. Please try again.').replace(/<[^>]*>/g, '')));
      err.code = data.code;
      err.data = data;
      throw err;
    }
    return data;
  }, [fetchCart]);

  useEffect(() => {
    // fetchCart is async: its setState calls happen after `await`, so this is
    // not a synchronous setState in the effect (the rule flags a false positive).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCart();
  }, [fetchCart]);

  // When an add-to-cart iframe URL is set, load it, then refresh the cart.
  useEffect(() => {
    if (!addUrl) return;
    const iframe = addIframe.current;
    if (!iframe) return;
    const onLoad = () => {
      fetchCart();
      setAddUrl(null);
    };
    iframe.addEventListener('load', onLoad);
    return () => iframe.removeEventListener('load', onLoad);
  }, [addUrl, fetchCart]);

  const addToCart = useCallback((productId, quantity = 1) => {
    setLoading(true);
    const qty = Math.max(1, Math.min(quantity, 9999));
    // The add-to-cart URL sets the WooCommerce session cookies on WC_DOMAIN.
    setAddUrl(`${WC_DOMAIN}/?add-to-cart=${productId}&quantity=${qty}`);
    setLoading(false);
  }, []);

  const removeFromCart = useCallback(async (itemKey) => {
    try {
      applyCart(await storePost('/cart/remove-item', { key: itemKey }));
    } catch {
      await fetchCart();
    }
  }, [storePost, applyCart, fetchCart]);

  const updateQuantity = useCallback(async (itemKey, quantity) => {
    const qty = Math.max(1, quantity);
    try {
      applyCart(await storePost('/cart/update-item', { key: itemKey, quantity: qty }));
    } catch {
      await fetchCart();
    }
  }, [storePost, applyCart, fetchCart]);

  const clearCart = useCallback(() => {
    setItems([]);
    setCount(0);
    setTotal('£0.00');
  }, []);

  const value = {
    items,
    count,
    total,
    subtotal,
    currency,
    loading,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    refreshCart: fetchCart,
    inCart: (productId) => items.filter((it) => it.id === productId).reduce((n, it) => n + it.quantity, 0),
    cart,
    applyCart,
    storePost,
    checkoutUrl: '/checkout',
  };

  return (
    <CartContext.Provider value={value}>
      {children}
      <iframe
        ref={addIframe}
        src={addUrl || 'about:blank'}
        style={{ display: 'none' }}
        title="Cart"
      />
    </CartContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

export default CartContext;
