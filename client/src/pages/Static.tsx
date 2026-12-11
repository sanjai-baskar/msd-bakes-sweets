import { Helmet } from 'react-helmet-async';
import { Container } from '../components/layout/Container';

export function StaticPage({ type }: { type: 'about' | 'contact' | 'terms' | 'privacy' }) {
  const content: Record<typeof type, { title: string; body: string[] }> = {
    about: {
      title: 'Our Story',
      body: [
        'MSD Bakes and Sweets began with a single deck oven and a simple promise: bake everything from scratch every morning using real butter, fresh dairy cream and honest local ingredients.',
        'Located at Mylampatty, Karur - 621301 and serving families across Karur daily from 6:00 AM to 11:00 PM with custom celebration cakes, flaky puffs, traditional sweets and gift hampers.'
      ]
    },
    contact: {
      title: 'Contact Us',
      body: [
        'Address: Mylampatty, Karur - 621301. Open daily from 6:00 AM to 11:00 PM.',
        'Phone: +91 98765 43210 · Email: msdbacks@gmail.com.',
        'For custom celebration cakes or bulk festive hamper orders, feel free to call or write to us anytime.'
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
        <title>{doc.title} · MSD Bakes and Sweets</title>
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
