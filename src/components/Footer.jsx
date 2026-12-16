import Newsletter from './Newsletter';
import './Footer.css';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <h3>Helping Hands Craft</h3>
          <p>Art and craft supplies from brands makers trust, delivered across the UK. Free delivery on orders over £30.</p>
        </div>
        <div className="footer-section">
          <h4>Shop</h4>
          <a href="/shop">All supplies</a>
          <a href="/about">About us</a>
        </div>
        <div className="footer-section">
          <h4>Help</h4>
          <a href="/delivery">Delivery</a>
          <a href="/returns">Returns</a>
          <a href="/contact">Contact</a>
          <a href="/terms">Terms of sale</a>
          <a href="/privacy">Privacy and cookies</a>
        </div>
        <div className="footer-section">
          <Newsletter />
        </div>
      </div>
      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Helping Hands Craft. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;
