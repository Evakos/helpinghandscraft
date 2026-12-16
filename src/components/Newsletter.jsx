import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import './Newsletter.css';

// Small email sign-up that sits in the footer. Email only, no name.
const Newsletter = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Something went wrong');
      setStatus('success');
      setMessage('Thank you. Please check your inbox to confirm.');
      setEmail('');
    } catch (error) {
      setStatus('error');
      setMessage(error.message || 'Something went wrong. Please try again.');
    }
  };

  return (
    <div className="newsletter" id="newsletter">
      <h4>Newsletter</h4>
      <p className="newsletter-description">New arrivals and offers, now and then.</p>
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label htmlFor="newsletter-email" className="visually-hidden">Email address</label>
        <input
          id="newsletter-email"
          type="email"
          placeholder="Your email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="newsletter-input"
          required
          disabled={status === 'loading'}
        />
        <button type="submit" className="newsletter-btn" disabled={status === 'loading'}>
          {status === 'loading' ? 'Signing up…' : <>Sign up <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" /></>}
        </button>
      </form>
      {message && <p className={`newsletter-message newsletter-message--${status}`}>{message}</p>}
    </div>
  );
};

export default Newsletter;
