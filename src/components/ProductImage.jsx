import { Palette } from 'lucide-react';
import './ProductImage.css';

// A product's photo, or, when it has none yet, a pastel tile in the shop's colours with "Photo coming soon".
// The tint is picked from the product's first category, so a category page looks deliberate rather than broken.
const TINTS = ['#fbe0ec', '#d6ebf0', '#dcefe6', '#fdf0c2', '#e3e2f4'];

// compact: a small thumbnail (basket, checkout), so the tile shows just the icon.
const ProductImage = ({ product, src, alt, loading, className = '', compact = false }) => {
  const url = src || product?.images?.[0]?.thumbnail || product?.images?.[0]?.src;
  if (url) return <img src={url} alt={alt ?? product?.name ?? ''} loading={loading} className={className} />;
  const key = product?.categories?.[0]?.id ?? product?.id ?? 0;
  return (
    <div className={`product-image-placeholder${compact ? ' product-image-placeholder--compact' : ''} ${className}`} style={{ background: TINTS[key % TINTS.length] }} role="img" aria-label={`${product?.name ?? 'Product'}: photo coming soon`}>
      <Palette size={compact ? 20 : 34} strokeWidth={1.6} />
      {!compact && <span>Photo coming soon</span>}
    </div>
  );
};

export default ProductImage;
