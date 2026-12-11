import { Helmet } from 'react-helmet-async';
import { Container } from '../components/layout/Container';

export function StaticPage({ type }: { type: 'about' | 'contact' | 'terms' | 'privacy' }) {
  const content: Record<typeof type, { title: string; body: string[] }> = {
    about: {
      title: 'Our Story',
      body: [
        'Crumb & Co. began with a single deck oven and a simple promise: bake everything from scratch every morning using real butter, fresh dairy cream and honest local ingredients.',
        'Today we serve families across Karur from three neighbourhood kitchens — Main Street, Market Road and Bypass Junction — with custom celebration cakes, flaky puffs and gift hampers.'
      ]
    },
    contact: {
      title: 'Contact Us',
      body: [
        'Have a custom cake request or a question about an order? Reach our Main Street kitchen at +91 90000 00001 between 9:00 AM and 9:00 PM daily.',
        'For bulk corporate or festive hamper orders, please call at least 48 hours ahead.'
      ]
    },
    terms: {
      title: 'Terms of Service',
      body: [
        'Custom celebration cakes require 24 hours advance notice; snacks and ready hampers require at least 2 hours.',
        'Orders may be cancelled by customers up until baking preparation begins. UPI payments must be submitted with a valid screenshot within the displayed window.'
      ]
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        'We collect only the name, phone number and delivery address needed to bake and deliver your order.',
        'UPI payment screenshots are stored securely and accessed only by authorized branch staff for payment verification.'
      ]
    }
  };

  const doc = content[type];

  return (
    <>
      <Helmet>
        <title>{doc.title} · Crumb &amp; Co.</title>
      </Helmet>

      <Container className="py-12 max-w-3xl space-y-4">
        <h1 className="font-display text-3xl font-bold text-cocoa-900 sm:text-4xl">{doc.title}</h1>
        {doc.body.map((p, idx) => (
          <p key={idx} className="text-base text-cocoa-700 leading-relaxed">
            {p}
          </p>
        ))}
      </Container>
    </>
  );
}
