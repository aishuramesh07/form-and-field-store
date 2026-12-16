import { useState } from "react";
import { Link } from "react-router-dom";
import ContactSupportModal from "./ContactSupportModal.jsx";
import FeedbackModal from "./FeedbackModal.jsx";

export default function SiteFooter() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [contactSupportOpen, setContactSupportOpen] = useState(false);

  function openFeedback() {
    setFeedbackOpen(true);
  }

  return (
    <>
      <footer className="site-footer">
        <div className="site-footer-grid">
          <section className="site-footer-brand">
            <Link className="site-footer-wordmark" to="/" aria-label="Form & Field home">FORM <span>&amp;</span> FIELD</Link>
            <p>Form &amp; Field — Thoughtful goods for everyday living.</p>
            <small>Considered pieces for the rituals and routines that make a life.</small>
          </section>

          <nav className="site-footer-links" aria-label="Quick links">
            <h2>Quick Links</h2>
            <Link to="/">Shop All</Link>
            <Link to="/track">Track Live Order</Link>
            <Link to="/orders">My Orders</Link>
            <button type="button" onClick={openFeedback}>Give Feedback</button>
          </nav>

          <section className="site-footer-contact">
            <h2>Customer Care</h2>
            <a href="mailto:support@formandfield.in">support@formandfield.in</a>
            <a href="tel:+919876543210">+91 98765 43210</a>
            <span>Chennai, Tamil Nadu</span>
            <span>Mon–Sat, 9 AM – 7 PM</span>
          </section>

          <section className="site-footer-actions">
            <h2>Here to help</h2>
            <button
              className="site-footer-contact-button"
              type="button"
              onClick={() => setContactSupportOpen(true)}
            >
              Contact Support
            </button>
            <button className="site-footer-feedback-button" type="button" onClick={openFeedback}>
              Feedback
            </button>
          </section>
        </div>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} Form &amp; Field</span>
          <span>Made for everyday, made with care.</span>
        </div>
      </footer>
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
      {contactSupportOpen && <ContactSupportModal onClose={() => setContactSupportOpen(false)} />}
    </>
  );
}
