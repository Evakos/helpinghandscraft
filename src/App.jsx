import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import ComingSoon from './pages/ComingSoon';
import { About, Delivery, Contact, Account } from './pages/Info';
import { Terms, Returns, Privacy } from './pages/Legal';
import Checkout from './pages/Checkout';
import OrderReceived from './pages/OrderReceived';
import './App.css';

// Scroll to a #section when a link points at one (for example the Newsletter link in the nav).
function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80);
    return () => clearTimeout(t);
  }, [pathname, hash]);
  return null;
}

function SiteLayout() {
  return (
    <div className="app">
      <Navbar />
      <ScrollToHash />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:slug" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-received" element={<OrderReceived />} />
          <Route path="/about" element={<About />} />
          <Route path="/delivery" element={<Delivery />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/account" element={<Account />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/privacy" element={<Privacy />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

// The public site stays on the Coming Soon page. Visiting any page with ?preview=<key> once switches the full shop on for this browser
// (and ?preview=off switches it off again). This hides the shop, it is not a security measure.
const PREVIEW_KEY = 'hhc-preview-v2'; // renamed 2026-12-14 so browsers unlocked with the old key are locked again
function previewEnabled() {
  try {
    const q = new URLSearchParams(window.location.search).get('preview');
    if (q === 'abd451d59e') localStorage.setItem(PREVIEW_KEY, '1');
    if (q === 'off') localStorage.removeItem(PREVIEW_KEY);
    return localStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

function App() {
  const preview = previewEnabled();
  if (!preview) return <ComingSoon />;
  return (
    <Router>
      <CartProvider>
        <Routes>
          <Route path="/coming-soon" element={<ComingSoon />} />
          <Route path="*" element={<SiteLayout />} />
        </Routes>
      </CartProvider>
    </Router>
  );
}

export default App;
