import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchBranches, fetchPublicConfig } from '../../api/products';
import { Container } from './Container';

export function Footer() {
  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: fetchPublicConfig
  });
  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const brandName = config?.brandName || 'MSD Bakes and Sweets';

  return (
    <footer className="mt-16 border-t border-line bg-cream-100">
      <Container className="py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-xl font-bold text-cocoa-900">{brandName}</p>
            <p className="mt-2 text-sm text-cocoa-700">
              Small-batch cakes, warm pastries, and sweets baked fresh daily in Karur.
            </p>
            <p className="mt-2 text-xs text-cocoa-700">
              Mylampatty, Karur - 621301 · 6 AM – 11 PM (Daily)
            </p>
            <p className="mt-1 text-xs text-cocoa-900 font-medium">
              <a href="tel:+919876543210" className="hover:underline">
                +91 98765 43210
              </a>{' '}
              ·{' '}
              <a href="mailto:msdbacks@gmail.com" className="hover:underline">
                msdbacks@gmail.com
              </a>
            </p>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-cocoa-900">Menu</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/shop/cakes" className="hover:text-terracotta-600">
                  Celebration Cakes
                </Link>
              </li>
              <li>
                <Link to="/shop/snacks" className="hover:text-terracotta-600">
                  Warm Snacks &amp; Brownies
                </Link>
              </li>
              <li>
                <Link to="/shop/hampers" className="hover:text-terracotta-600">
                  Gift Hampers
                </Link>
              </li>
              <li>
                <Link to="/order" className="hover:text-terracotta-600">
                  Track Your Order
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-cocoa-900">Branches</h3>
            <ul className="mt-3 space-y-2 text-sm text-cocoa-700">
              {(branches || []).map((b) => (
                <li key={b._id}>
                  <span className="font-medium text-cocoa-900">{b.name}</span> · {b.phone}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-cocoa-900">Information</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/about" className="hover:text-terracotta-600">
                  Our Story
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-terracotta-600">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-terracotta-600">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-terracotta-600">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-cocoa-700/80 hover:text-terracotta-600">
                  Staff &amp; Admin Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-line pt-6 text-sm text-cocoa-700/80">
          © {new Date().getFullYear()} {brandName}. Freshly baked in Karur.
        </div>
      </Container>
    </footer>
  );
}
