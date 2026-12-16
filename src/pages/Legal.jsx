import { Link } from 'react-router-dom';
import { FileText, RotateCcw, Shield } from 'lucide-react';
import { SELLER, POLICIES_UPDATED } from '../legal';
import { FREE_DELIVERY_OVER, UK_DELIVERY } from '../shipping';
import usePageMeta from '../usePageMeta';
import './Info.css';

const LegalPage = ({ icon: Icon, tint, label, title, meta, children }) => {
  usePageMeta(meta);
  return (
    <div className="info">
      <section className="info-hero">
        <span className={`info-icon info-icon--${tint}`}><Icon size={26} strokeWidth={1.6} /></span>
        <p className="info-label">{label}</p>
        <h1>{title}</h1>
      </section>
      <section className="info-body legal">
        {children}
        <p className="legal-updated">Last updated {POLICIES_UPDATED}.</p>
      </section>
    </div>
  );
};

const Seller = () => (
  <p>
    {SELLER.legalName
      ? <>{SELLER.tradingName} is a trading name of {SELLER.legalName}.</>
      : <>This shop is {SELLER.tradingName}.</>}
    {SELLER.address && <> Our address is {SELLER.address}.</>}
    {SELLER.email
      ? <> You can email us at <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a>.</>
      : <> You can reach us through our <Link to="/contact">contact page</Link>.</>}
  </p>
);

const contactLink = SELLER.email
  ? <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a>
  : <Link to="/contact">our contact page</Link>;

export const Terms = () => (
  <LegalPage
    icon={FileText}
    tint="sky"
    label="Terms of sale"
    title="Terms of sale"
    meta={{ title: 'Terms of sale', description: 'The terms that apply when you buy art and craft supplies from Helping Hands Craft.' }}
  >
    <h2>Who we are</h2>
    <Seller />

    <h2>These terms</h2>
    <p>
      These terms apply to every order placed on helpinghandscraft.co.uk. They do not affect your legal rights as a consumer,
      including your rights under the Consumer Rights Act 2015 and the Consumer Contracts Regulations 2013.
    </p>

    <h2>Your order</h2>
    <p>
      When you place an order we send you an email to say we have received it. Our contract with you starts when we email
      to confirm your order has been dispatched. If we can't accept your order, for example because an item is out of stock
      or a price was shown incorrectly, we will tell you and you won't be charged.
    </p>

    <h2>Prices and payment</h2>
    <p>
      Prices are in pounds sterling. Delivery charges are shown in your basket and at checkout before you pay. Payments are
      processed securely by Stripe, and we never see or store your full card number.
    </p>

    <h2>Delivery</h2>
    <p>
      We deliver to addresses in the UK. Delivery is free on orders over £{FREE_DELIVERY_OVER} and £{UK_DELIVERY.toFixed(2)} on
      orders under £{FREE_DELIVERY_OVER}. See our <Link to="/delivery">delivery page</Link> for details. The items become
      your responsibility once they have been delivered to you or to someone you nominate.
    </p>

    <h2>Changing your mind and returns</h2>
    <p>
      You have 14 days from delivery to cancel your order for any reason. Our <Link to="/returns">returns page</Link> explains
      how to do this and what to do if something arrives damaged or faulty.
    </p>

    <h2>Our responsibility to you</h2>
    <p>
      We are responsible for loss or damage you suffer that is a foreseeable result of us breaking these terms or failing
      to use reasonable care. We are not responsible for loss that was not foreseeable, or for business losses. Nothing in
      these terms limits our liability where it would be unlawful to do so.
    </p>

    <h2>Law</h2>
    <p>
      These terms are governed by the law of England and Wales. You can bring a claim in the courts of England and Wales,
      or in the courts of Scotland or Northern Ireland if you live there.
    </p>
  </LegalPage>
);

export const Returns = () => (
  <LegalPage
    icon={RotateCcw}
    tint="blush"
    label="Returns"
    title="Returns and refunds"
    meta={{ title: 'Returns and refunds', description: 'How to return an order from Helping Hands Craft: 14 days to change your mind, and what to do if something arrives damaged.' }}
  >
    <h2>Changing your mind</h2>
    <p>
      You can cancel your order within 14 days of the day it is delivered, without giving a reason. Tell us through {contactLink} with
      your order number, then send the items back within 14 days of telling us.
    </p>
    <ul>
      <li>Items should be unused and in their original packaging where possible.</li>
      <li>You pay the cost of sending items back, unless they are faulty or we sent the wrong thing.</li>
      <li>We refund the price of the items and the standard delivery charge you paid, within 14 days of receiving them back.</li>
      <li>If items come back used or damaged by handling beyond what you'd need to inspect them, we may reduce the refund to reflect that.</li>
    </ul>

    <h2>Damaged, faulty or wrong items</h2>
    <p>
      If something arrives damaged or faulty, or it isn't what you ordered, please let us know as soon as you can, with your order
      number and a photo if possible. We will put it right with a replacement or a refund, and we will cover the cost of returning it.
    </p>
    <p>
      Under the Consumer Rights Act 2015 you can reject a faulty item for a full refund within 30 days of delivery. After that,
      you are entitled to a repair or replacement, or a refund if that isn't possible.
    </p>

    <h2>Refunds</h2>
    <p>Refunds go back to the card or payment method you used to pay.</p>
  </LegalPage>
);

export const Privacy = () => (
  <LegalPage
    icon={Shield}
    tint="lilac"
    label="Privacy"
    title="Privacy and cookies"
    meta={{ title: 'Privacy and cookies', description: 'How Helping Hands Craft uses your personal information and cookies.' }}
  >
    <h2>Who looks after your information</h2>
    <Seller />
    <p>We are the controller of the personal information described here, under UK data protection law.</p>

    <h2>What we collect and why</h2>
    <ul>
      <li><strong>Orders:</strong> your name, delivery address, email address, phone number and what you bought, so we can take payment, deliver your order and keep the records the law requires.</li>
      <li><strong>Payments:</strong> handled by Stripe. We see the payment outcome and the last digits of your card, not your full card details.</li>
      <li><strong>Newsletter:</strong> your email address, only if you sign up. You can unsubscribe from any email at any time.</li>
      <li><strong>How the site is used:</strong> pages viewed, the device and browser type, and roughly where visitors are, so we can improve the shop. This is collected without analytics cookies.</li>
    </ul>

    <h2>Our legal reasons</h2>
    <p>
      We use order information to carry out our contract with you and to meet tax and accounting rules. We send the newsletter
      with your consent. We use site statistics and fraud checks because we have a legitimate interest in running a secure,
      working shop.
    </p>

    <h2>Who we share it with</h2>
    <p>We only share what each service needs to do its job:</p>
    <ul>
      <li>Stripe, to take payments and prevent fraud.</li>
      <li>The warehouse and delivery companies that pack and deliver your order.</li>
      <li>Resend, which sends our emails.</li>
      <li>Our hosting providers: Vercel for the website and our own servers in Germany for the shop system.</li>
      <li>Google Analytics and PostHog (EU), for site statistics.</li>
    </ul>
    <p>
      Some of these services are based outside the UK. Where they are, the transfer is covered by UK adequacy regulations or
      approved contractual safeguards.
    </p>

    <h2>How long we keep it</h2>
    <p>
      We keep order records for as long as tax law requires, normally six years. We keep newsletter details until you unsubscribe.
    </p>

    <h2>Your rights</h2>
    <p>
      You can ask to see the information we hold about you, have it corrected or deleted, object to how we use it, or withdraw your
      consent. Contact us through {contactLink}. If you're not happy with how we handle your information, you can complain to the
      Information Commissioner's Office at <a href="https://ico.org.uk" target="_blank" rel="noopener noreferrer">ico.org.uk</a>.
    </p>

    <h2>Cookies</h2>
    <ul>
      <li><strong>Basket:</strong> a cookie that remembers what's in your basket. The shop can't work without it.</li>
      <li><strong>Checkout:</strong> Stripe sets cookies during payment to prevent fraud.</li>
      <li><strong>Statistics:</strong> our analytics run without cookies.</li>
    </ul>
    <p>If we ever add optional cookies, we will ask for your permission first.</p>
  </LegalPage>
);
