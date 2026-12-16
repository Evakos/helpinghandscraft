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
          <h4>Navigate</h4>
          <a href="/">Home</a>
          <a href="/shop">Shop</a>
          <a href="/delivery">Delivery</a>
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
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
