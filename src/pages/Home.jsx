import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import heartHands from '../assets/heart-hands.png';
import faberCastell from '../assets/brands/faber-castell.svg';
import copic from '../assets/brands/copic.svg';
import marabu from '../assets/brands/marabu.svg';

// Brands in the range, scrolling in an endless strip under the "Brands makers trust" card. Vector (SVG) logos only, shown in grey.
// Add a brand here once a clean SVG of its logo is available. Heights even out their different shapes.
const BRAND_LOGOS = [
  { name: 'Faber-Castell', src: faberCastell, h: 42 },
  { name: 'Copic', src: copic, h: 28 },
  { name: 'Marabu', src: marabu, h: 24 },
];
// Repeated so the strip is always wider than the screen; the two halves must match for the loop to be seamless.
const BRAND_STRIP = Array.from({ length: 4 }, () => BRAND_LOGOS).flat();
import { Scissors, Paintbrush, Ruler, Pencil, Palette, Flower2, Heart, Sparkles, Truck, Gem, ArrowRight, Gift, Shapes, Stamp, StickyNote, Puzzle, BadgeCheck } from 'lucide-react';
import { getProducts, getCategories, getProductsByTag } from '../api/woocommerce';
import ProductCard from '../components/ProductCard';
import SkeletonCard from '../components/SkeletonCard';
import usePageMeta from '../usePageMeta';
import './Home.css';

// Floating craft ideas, spaced round the ring of the sunburst. Angle is in degrees from 12 o'clock; see .float-tile in Home.css.
const FLOATERS = [
  { Icon: Scissors, tint: 'blush', angle: 0, size: 58, rot: -8, dur: 6.5, delay: 0 },
  { Icon: Paintbrush, tint: 'sky', angle: 52, size: 62, rot: 7, dur: 7.5, delay: 0.8 },
  { Icon: Ruler, tint: 'butter', angle: 103, size: 54, rot: 6, dur: 8, delay: 1.4 },
  { Icon: Palette, tint: 'sage', angle: 155, size: 60, rot: -6, dur: 6.8, delay: 0.4 },
  { Icon: Pencil, tint: 'lilac', angle: 206, size: 52, rot: -10, dur: 7.2, delay: 1.1 },
  { Icon: Flower2, tint: 'blush', angle: 258, size: 56, rot: 9, dur: 8.4, delay: 0.2 },
  { Icon: Gem, tint: 'sky', angle: 309, size: 48, rot: 5, dur: 6.2, delay: 1.7 },
].map((f) => {
  const rad = (f.angle * Math.PI) / 180;
  return { ...f, x: 50 + 43 * Math.sin(rad), y: 50 - 43 * Math.cos(rad) };
});

// The sunburst from the logo: long rays, shorter rays between them, and a ring of small dashes. Lengths vary in a fixed pattern.
// One full turn of the sunburst takes this long (seconds). The rotation is driven from code, not CSS, so the tiles can tell where each ray is.
const SUN_TURN_SECONDS = 140;
const polar = (deg, r) => {
  const rad = (deg * Math.PI) / 180;
  return [Math.sin(rad) * r, -Math.cos(rad) * r];
};
const SUN_RAYS = (() => {
  const rays = [];
  const longPattern = [30, 22, 34, 26, 20, 32];
  const shortPattern = [12, 18, 10, 15];
  for (let i = 0; i < 36; i += 1) {
    const a = i * 10;
    rays.push({ a, r1: 60, r2: 60 + longPattern[i % longPattern.length], w: 2.4 });
    rays.push({ a: a + 5, r1: 66, r2: 66 + shortPattern[i % shortPattern.length], w: 2 });
    if (i % 2 === 0) rays.push({ a: a + 2.5, r1: 94, r2: 98, w: 1.6 });
  }
  return rays.map((r) => {
    const [x1, y1] = polar(r.a, r.r1);
    const [x2, y2] = polar(r.a, r.r2);
    return { ...r, x1, y1, x2, y2 };
  });
})();

// Torn paper edge under the hero: two paper layers, each roughened by noise. A low frequency pass makes the edge wander, a high frequency
// pass frays it into fibres. See .hero::before and .hero::after in Home.css.
// Angles of the longest rays, the ones that reach right through the tiles. When one passes a tile, the tile's colour warms up (see .float-tile in Home.css).
const LONG_RAYS = SUN_RAYS.filter((r) => r.r1 === 60 && r.r2 >= 92).map((r) => r.a);
const GLOW_SPREAD_DEGREES = 3.5;

const TearFilters = () => (
  <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
    <defs>
      {[['hhc-tear-a', 3], ['hhc-tear-b', 11]].map(([id, seed]) => (
        <filter key={id} id={id} x="-2%" y="-80%" width="104%" height="260%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.09" numOctaves="2" seed={seed} result="wander" />
          <feDisplacementMap in="SourceGraphic" in2="wander" scale="14" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed + 5} result="fibre" />
          <feDisplacementMap in="rough" in2="fibre" scale="5" xChannelSelector="R" yChannelSelector="B" />
        </filter>
      ))}
    </defs>
  </svg>
);

const SunWheel = ({ children }) => {
  const sunRef = useRef(null);
  const tileRefs = useRef([]);
  // Which icon and colour each tile shows. Each time a ray of the wheel crosses a tile, it moves on to the next
  // icon and colour in the list, so they travel round the tiles as the wheel turns.
  const [look, setLook] = useState(() => FLOATERS.map((_, i) => i));
  const lit = useRef(FLOATERS.map(() => false));

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // The wheel turns faster as the pointer gets closer to it, up to MAX_SPEED times its normal speed, and eases
    // back down as the pointer moves away. Touch screens have no hover, so they keep the normal speed.
    const MAX_SPEED = 6;
    const REACH = 2.2; // how far out (in wheel radii) the pointer starts to have an effect
    let pointer = null;
    let rect = null; // the wheel's position, measured at most once per frame and only while the pointer moves
    const onMove = (e) => { pointer = { x: e.clientX, y: e.clientY }; rect = null; };
    const onLeave = () => { pointer = null; };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    let last = performance.now();
    let turn = 0;
    let speed = 1;
    let frame;
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      let target = 1;
      const svg = sunRef.current;
      if (pointer && svg) {
        if (!rect) rect = svg.getBoundingClientRect();
        const r = rect;
        const radius = Math.max(r.width, r.height) / 2;
        const dist = Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2));
        const near = Math.max(0, 1 - dist / (radius * REACH));
        target = 1 + (MAX_SPEED - 1) * near * near;
      }
      speed += (target - speed) * Math.min(1, dt * 2.5); // smooth speeding up and slowing down
      turn += dt * speed * (360 / SUN_TURN_SECONDS);
      if (sunRef.current) sunRef.current.style.transform = `rotate(${(turn % 360).toFixed(2)}deg)`;
      tileRefs.current.forEach((el, i) => {
        if (!el) return;
        let glow = 0;
        for (const a of LONG_RAYS) {
          const d = ((((a + turn - FLOATERS[i].angle) % 360) + 540) % 360) - 180;
          glow = Math.max(glow, Math.exp(-(d * d) / (2 * GLOW_SPREAD_DEGREES ** 2)));
        }
        const g = glow.toFixed(2);
        if (el.dataset.glow !== g) { el.dataset.glow = g; el.style.setProperty('--glow', g); }
        // A ray of the wheel crosses each tile every 10 degrees of turn (about every 4 seconds): swap then.
        const step = Math.floor((turn - FLOATERS[i].angle) / 10);
        if (lit.current[i] === false) lit.current[i] = step;
        else if (step !== lit.current[i]) {
          lit.current[i] = step;
          setLook((prev) => prev.map((v, j) => (j === i ? (v + 1) % FLOATERS.length : v)));
        }
      });
      if (running) frame = requestAnimationFrame(tick);
    };
    // Only run while the wheel is on screen.
    let running = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) { running = true; last = performance.now(); frame = requestAnimationFrame(tick); }
      else if (!entry.isIntersecting && running) { running = false; cancelAnimationFrame(frame); }
    });
    if (sunRef.current) observer.observe(sunRef.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="hero-visual" aria-hidden="true">
        <svg ref={sunRef} viewBox="-100 -100 200 200" className="sun">
          <g className="sun-spin">
            {SUN_RAYS.map((r, i) => (
              <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} strokeWidth={r.w} />
            ))}
          </g>
          <circle r="52" className="sun-disc" />
        </svg>
        <span className="hero-sun-mark"><img src={heartHands} alt="" /></span>
        {FLOATERS.map(({ x, y, size, rot, dur, delay }, i) => {
          const { Icon, tint } = FLOATERS[look[i]];
          return (
            <span
              key={i}
              ref={(el) => { tileRefs.current[i] = el; }}
              className={`float-tile float-tile--${tint}`}
              style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, '--rot': `${rot}deg`, '--dur': `${dur}s`, '--delay': `${delay}s` }}
            >
              <Icon key={look[i]} className="float-tile-icon" size={size * 0.46} strokeWidth={1.6} />
            </span>
          );
        })}
        {children}
      </div>
  );
};

const Hero = ({ children }) => {
  return (
  <section className="hero">
    <TearFilters />
    <div className="hero-inner">
      <div className="hero-copy">
        <span className="hero-pill"><Heart size={12} strokeWidth={2} fill="#d0468a" color="#d0468a" /> Art &amp; craft supplies, UK</span>
        <h1>Art and craft supplies for every maker.</h1>
        <p className="hero-lede">Paints, pencils, markers, paper, wooden blanks and craft kits from <strong>Faber-Castell, Copic, Marabu, Artiste</strong> and more, delivered across the UK.</p>
        <div className="hero-actions">
          <Link to="/shop" className="btn btn--solid">Browse the shop <ArrowRight size={16} strokeWidth={2} /></Link>
          <a href="#categories" className="btn btn--outline">Shop by category</a>
        </div>
        <ul className="hero-points">
          <li><Truck size={16} strokeWidth={1.75} /> Free UK delivery over £30</li>
          <li><BadgeCheck size={16} strokeWidth={1.75} /> Brands makers trust</li>
          <li><Heart size={16} strokeWidth={1.75} /> Handpicked with care</li>
        </ul>
        {children}
      </div>

      <SunWheel>
          <div className="hero-tag">
            <strong>Free UK delivery</strong>
            <span>on orders over £30</span>
          </div>
      </SunWheel>
    </div>
  </section>
  );
};

const CATEGORY_ICONS = [Scissors, Paintbrush, Palette, Ruler, Flower2, Pencil, Gem, Heart];
// The launch range, in this order, each with its own icon. A category only shows once it has products.
// Any gaps are filled by the next biggest categories, so the grid never looks empty.
const LAUNCH_CATEGORIES = [
  { slug: 'art-supplies', Icon: Palette },
  { slug: 'paints', Icon: Paintbrush },
  { slug: 'brushes-and-tools', Icon: Scissors },
  { slug: 'paper-and-card', Icon: StickyNote },
  { slug: 'embellishments', Icon: Gem },
  { slug: 'wooden-shapes-and-blanks', Icon: Shapes },
  { slug: 'kids-craft-kits', Icon: Puzzle },
  { slug: 'stamps-and-stamping', Icon: Stamp },
  { slug: 'gifts-and-bundles', Icon: Gift },
];
const launchIcon = (slug) => LAUNCH_CATEGORIES.find((c) => c.slug === slug)?.Icon;
const CATEGORY_TINTS = ['blush', 'sky', 'sage', 'butter', 'lilac', 'blush', 'sky', 'sage'];

const Home = () => {
  usePageMeta({ path: '/' });
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [british, setBritish] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productsData, categoriesData] = await Promise.all([
          getProducts({ per_page: 8, featured: true }).then((f) => (f.length >= 4 ? f : getProducts({ per_page: 8 }))),
          getCategories({ per_page: 100 }),
        ]);
        setFeaturedProducts(productsData);
                const withProducts = categoriesData.filter(cat => cat.count > 0);
        const launch = LAUNCH_CATEGORIES.map(l => withProducts.find(c => c.slug === l.slug)).filter(Boolean);
        const rest = withProducts.filter(c => !launch.includes(c)).sort((a, b) => b.count - a.count);
        const sorted = [...launch, ...rest].slice(0, 8);
        setCategories(sorted);
      } catch (err) {
        setError('Could not load products. Please check your WooCommerce API connection.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    // The Made in Britain row only appears once enough products carry the tag.
    getProductsByTag('made-in-britain', { per_page: 8 }).then(setBritish).catch(() => setBritish([]));
  }, []);

  if (error) {
    return (
      <div className="home">
        <Hero />
        <div className="api-notice">
          <p>We couldn't load the shop just now. Please refresh the page, or try again in a few minutes.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="home">
      <Hero />

      <div className="section-wrapper">
        {/* ─── Categories ─── */}
        {categories.length > 0 && (
          <section className="section" id="categories">
            <div className="section-head">
              <div>
                <h2>Shop craft supplies by category</h2>
                <p>Art supplies, paints, brushes, paper and card, wooden shapes, embellishments and kids' craft kits.</p>
              </div>
              <Link to="/shop" className="section-link">View all <ArrowRight size={15} strokeWidth={2} /></Link>
            </div>
            <div className="categories-grid">
              {categories.map((cat, i) => {
                const Icon = launchIcon(cat.slug) || CATEGORY_ICONS[i % CATEGORY_ICONS.length];
                return (
                  <Link key={cat.id} to={`/shop?category=${cat.id}`} className={`category-card category-card--${CATEGORY_TINTS[i % CATEGORY_TINTS.length]}`}>
                    <span className="category-card-icon" aria-hidden="true"><Icon size={92} strokeWidth={1.5} /></span>
                    <span className="category-text">
                      <span className="category-name">{cat.name}</span>
                      <span className="category-count">{cat.count} {cat.count === 1 ? 'product' : 'products'}</span>
                    </span>
                    <ArrowRight className="category-arrow" size={18} strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* ─── Featured Products ─── */}
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Popular with our makers</h2>
              <p>The supplies and kits our customers come back for.</p>
            </div>
            <Link to="/shop" className="section-link">View all <ArrowRight size={15} strokeWidth={2} /></Link>
          </div>
          {!loading && featuredProducts.length === 0 && (
            <div className="empty-shop">
              <span className="why-icon why-icon--butter"><Sparkles size={22} strokeWidth={1.75} /></span>
              <div>
                <h3>New arrivals are on their way</h3>
                <p>We're restocking the shelves. Leave your email below and we'll let you know the moment we're back.</p>
              </div>
            </div>
          )}
          <div className="products-grid">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <SkeletonCard key={i} type="product" />
                ))
              : featuredProducts.map(product => (
                  <ProductCard key={product.id} product={product} />
                ))
            }
          </div>
        </section>
        {british.length >= 4 && (
          <section className="section">
            <div className="section-head">
              <div>
                <h2>Made in Britain</h2>
                <p>Supplies from British manufacturers, stocked alongside the big brands.</p>
              </div>
            </div>
            <div className="products-grid">
              {british.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </section>
        )}
      </div>

      {/* ─── Why shop here ─── */}
      <section className="why">
        <div className="why-grid">
          <div className="why-card">
            <span className="why-icon why-icon--blush"><Heart size={20} strokeWidth={1.75} /></span>
            <h3>Brands makers trust</h3>
            <p>Quality supplies from Faber-Castell, Copic, Marabu, Permaset, Artiste and more.</p>
          </div>
          <div className="why-card">
            <span className="why-icon why-icon--butter"><Sparkles size={20} strokeWidth={1.75} /></span>
            <h3>Handpicked selection</h3>
            <p>Every product is thoughtfully curated to inspire your next creation.</p>
          </div>
          <div className="why-card">
            <span className="why-icon why-icon--sky"><Truck size={20} strokeWidth={1.75} /></span>
            <h3>Free UK delivery</h3>
            <p>Free delivery to the UK on <strong>orders over £30</strong>.</p>
          </div>
        </div>
        <div className="brand-marquee" aria-label="Brands in the shop">
          <ul className="brand-track">
            {BRAND_STRIP.map((b, i) => (
              <li key={i} aria-hidden={i >= BRAND_LOGOS.length || undefined}>
                <img src={b.src} alt={i < BRAND_LOGOS.length ? b.name : ''} style={{ height: b.h }} loading="lazy" />
              </li>
            ))}
          </ul>
        </div>
        <p className="brand-note">Alongside the big brands, we like to support British makers, and we're always looking for British-made supplies to add to the shop.</p>
      </section>

      {/* ─── Get making: video ─── */}
      <section className="studio-section">
        <div className="studio-content">
          <div className="studio-text">
            <p className="section-label">Get making</p>
            <div className="section-divider" style={{ margin: '0 0 1rem' }} />
            <h2>Everything you need to start your next project</h2>
            <p>
              Whether you paint, draw, print, stitch or make with the kids, you'll find the supplies here: artists' pencils and
              markers, acrylic, watercolour and screen printing paints, sketch and mixed media pads, wooden letters and shapes,
              and ready-to-go craft kits.
            </p>
            <p><strong>Every order over £30 ships free across the UK.</strong></p>
            <Link to="/shop" className="btn btn--solid studio-cta">Shop all supplies <ArrowRight size={16} strokeWidth={2} /></Link>
          </div>
          <div className="studio-wheel"><SunWheel /></div>
        </div>
      </section>

    </div>
  );
};

export default Home;
