import { useQuery } from '@tanstack/react-query';
import { Clock, MapPin, Phone } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { fetchBranches } from '../api/products';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { formatPaise } from '../lib/money';
import { useCartStore } from '../store/cartStore';

export function Branches() {
  const navigate = useNavigate();
  const setBranchId = useCartStore((s) => s.setBranchId);
  const { data: branches } = useQuery({ queryKey: ['branches'], queryFn: fetchBranches });

  return (
    <>
      <Helmet>
        <title>Our Branches · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-10 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-cocoa-900 sm:text-4xl">
            Our 3 Karur Branches
          </h1>
          <p className="mt-1 text-base text-cocoa-700">
            Visit us in person or order online for local delivery and pickup.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {(branches || []).map((b) => (
            <div
              key={b._id}
              className="flex flex-col justify-between rounded-card border border-line bg-cream-50 p-6 shadow-warm space-y-4"
            >
              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-cocoa-900">{b.name}</h2>
                <p className="flex items-start gap-2 text-sm text-cocoa-700">
                  <MapPin className="mt-0.5 h-4 w-4 text-terracotta-500 shrink-0" />
                  <span>
                    {b.address.line1}, {b.address.city} – {b.address.pincode}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-sm text-cocoa-900 font-medium">
                  <Phone className="h-4 w-4 text-terracotta-500 shrink-0" />
                  <a href={`tel:${b.phone}`} className="hover:underline">
                    {b.phone}
                  </a>
                </p>
                <p className="flex items-center gap-2 text-sm text-cocoa-700">
                  <Clock className="h-4 w-4 text-sage-500 shrink-0" />
                  <span>Open daily · 6:00 AM – 11:00 PM</span>
                </p>
                <div className="rounded-control bg-cream-100 p-3 text-xs text-cocoa-700 space-y-1">
                  <p>
                    Delivery fee: <strong>{formatPaise(b.deliveryFee)}</strong> (free above{' '}
                    {formatPaise(b.freeDeliveryAbove)})
                  </p>
                  <p>Serves pincodes: {b.servicePincodes.join(', ')}</p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => {
                    setBranchId(b._id);
                    navigate('/shop');
                  }}
                >
                  Order from this branch
                </Button>
                {b.address.lat && b.address.lng && (
                  <a
                    href={`https://maps.google.com/?q=${b.address.lat},${b.address.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-center text-xs font-medium text-terracotta-600 hover:underline py-1"
                  >
                    Open in Google Maps
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </>
  );
}
