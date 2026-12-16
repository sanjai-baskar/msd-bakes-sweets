import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  QrCode,
  ShoppingBag,
  Store,
  Truck
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { refreshAuthProfile } from '../api/auth';
import { ApiError } from '../api/client';
import { createOrder, validateCart } from '../api/orders';
import { fetchBranches, fetchPublicConfig, suggestBranchByPincode } from '../api/products';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { formatPaise } from '../lib/money';
import { getDefaultScheduledSlot } from '../lib/pricing';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { useUiStore } from '../store/uiStore';

export function Checkout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const items = useCartStore((s) => s.items);
  const branchId = useCartStore((s) => s.branchId);
  const setBranchId = useCartStore((s) => s.setBranchId);
  const clearCart = useCartStore((s) => s.clearCart);
  const addToast = useUiStore((s) => s.addToast);

  const { data: branches } = useQuery({ queryKey: ['branches'], queryFn: fetchBranches });
  const { data: config } = useQuery({ queryKey: ['public-config'], queryFn: fetchPublicConfig });

  const activeBranchId = branchId || branches?.[0]?._id || '';
  const savedAddress = user?.addresses?.[0];

  const [fulfilment, setFulfilment] = useState<'delivery' | 'pickup'>('delivery');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone?.replace(/^\+91/, '') || '');
  const [line1, setLine1] = useState(savedAddress?.line1 || '');
  const [line2, setLine2] = useState(savedAddress?.line2 || '');
  const [city, setCity] = useState(savedAddress?.city || 'Karur');
  const [pincode, setPincode] = useState(savedAddress?.pincode || '621301');
  const [landmark, setLandmark] = useState(savedAddress?.landmark || '');
  const [scheduledFor, setScheduledFor] = useState(() => getDefaultScheduledSlot(24));
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'upi'>('cod');
  const [customerNote, setCustomerNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [suggestedBranchName, setSuggestedBranchName] = useState('');

  useEffect(() => {
    if (!branchId && branches && branches.length > 0) {
      setBranchId(branches[0]._id);
    }
  }, [branchId, branches, setBranchId]);

  // When a signed-in customer's session loads (e.g. after a page refresh),
  // pre-fill checkout with the personal details saved on their account.
  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone?.replace(/^\+91/, '') || '');
    const addr = user.addresses?.[0];
    if (addr) {
      setLine1(addr.line1);
      setLine2(addr.line2 || '');
      setCity(addr.city);
      setPincode(addr.pincode);
      setLandmark(addr.landmark || '');
    }
  }, [user?.id]);

  useEffect(() => {
    if (pincode.length === 6) {
      suggestBranchByPincode(pincode)
        .then((suggested) => {
          if (suggested) {
            setSuggestedBranchName(suggested.name);
            if (!branchId) setBranchId(suggested._id);
          } else {
            setSuggestedBranchName('');
          }
        })
        .catch(() => {});
    } else {
      setSuggestedBranchName('');
    }
  }, [pincode, branchId, setBranchId]);

  const { data: validation } = useQuery({
    queryKey: ['checkout-validate', activeBranchId, fulfilment, items],
    queryFn: () =>
      validateCart({
        branchId: activeBranchId,
        fulfilment,
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          eggless: i.eggless,
          messageOnCake: i.messageOnCake
        }))
      }),
    enabled: Boolean(activeBranchId) && items.length > 0
  });

  const orderMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: (res) => {
      clearCart();
      // The backend saves these personal details/address to the logged-in account.
      if (user) void refreshAuthProfile().catch(() => {});
      if (res.next === 'upi_payment') {
        navigate(
          `/checkout/upi/${res.order.orderNumber}?token=${encodeURIComponent(res.trackingToken)}`
        );
      } else {
        navigate(
          `/order/${res.order.orderNumber}?token=${encodeURIComponent(res.trackingToken)}&placed=1`
        );
      }
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
        addToast('error', err.message);
      } else {
        setFormError('Could not place order. Please check your details and try again.');
      }
    }
  });

  if (items.length === 0) {
    return (
      <Container className="py-12">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your basket is empty"
          description="Add some cakes or snacks before heading to checkout."
          action={
            <Link to="/shop">
              <Button>Browse menu</Button>
            </Link>
          }
        />
      </Container>
    );
  }

  const pricing = validation?.pricing;
  const minOrder = validation?.minOrderAmount ?? config?.minOrderAmount ?? 30000;
  const belowMin = pricing ? pricing.subtotal < minOrder : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError('');

    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs['guest.name'] = 'Please enter your full name';
    if (!/^(\+91)?[6-9]\d{9}$/.test(phone.trim())) {
      errs['guest.phone'] = 'Enter a valid 10-digit mobile number';
    }
    if (fulfilment === 'delivery') {
      if (line1.trim().length < 3) errs['address.line1'] = 'Street address is required';
      if (city.trim().length < 2) errs['address.city'] = 'City is required';
      if (!/^\d{6}$/.test(pincode.trim())) errs['address.pincode'] = 'Enter a 6-digit pincode';
    }
    if (!scheduledFor) errs['scheduledFor'] = 'Pick a date and time';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    const isoDate = new Date(scheduledFor).toISOString();

    orderMutation.mutate({
      branchId: activeBranchId,
      fulfilment,
      guest: { name: name.trim(), phone: phone.trim() },
      ...(fulfilment === 'delivery'
        ? {
            address: {
              line1: line1.trim(),
              ...(line2.trim() ? { line2: line2.trim() } : {}),
              city: city.trim(),
              pincode: pincode.trim(),
              ...(landmark.trim() ? { landmark: landmark.trim() } : {})
            }
          }
        : {}),
      scheduledFor: isoDate,
      paymentMethod,
      ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
      items: items.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
        eggless: i.eggless,
        ...(i.messageOnCake ? { messageOnCake: i.messageOnCake } : {})
      }))
    });
  };

  return (
    <>
      <Helmet>
        <title>Checkout · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Checkout</h1>
        {user && user.role === 'customer' ? (
          <p className="mt-2 flex items-center gap-2 rounded-control bg-sage-100 px-3 py-2 text-sm text-cocoa-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-500" aria-hidden="true" />
            <span>
              Signed in as <strong>{user.name}</strong>
              {user.phone ? ` (${user.phone.replace(/^\+91/, '')})` : ''} — your details and address
              are saved to your account.
            </span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-cocoa-700">
            No account needed, or{' '}
            <Link to="/account/login" className="font-semibold text-terracotta-600 hover:underline">
              sign in / create an account
            </Link>{' '}
            to save your details and keep all your orders in one place.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 grid gap-8 lg:grid-cols-12" noValidate>
          <div className="space-y-6 lg:col-span-7">
            {/* 1. Branch & Fulfilment */}
            <section className="rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4">
              <h2 className="font-display text-xl font-bold text-cocoa-900">
                1. Delivery or Pickup
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFulfilment('delivery')}
                  className={`flex min-h-[56px] items-center justify-center gap-2 rounded-control border-2 px-4 text-sm font-semibold transition-colors ${
                    fulfilment === 'delivery'
                      ? 'border-terracotta-500 bg-cream-100 text-cocoa-900'
                      : 'border-line bg-white text-cocoa-700'
                  }`}
                >
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  Home Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfilment('pickup')}
                  className={`flex min-h-[56px] items-center justify-center gap-2 rounded-control border-2 px-4 text-sm font-semibold transition-colors ${
                    fulfilment === 'pickup'
                      ? 'border-terracotta-500 bg-cream-100 text-cocoa-900'
                      : 'border-line bg-white text-cocoa-700'
                  }`}
                >
                  <Store className="h-4 w-4" aria-hidden="true" />
                  Branch Pickup
                </button>
              </div>

              <div>
                <label
                  htmlFor="checkout-branch"
                  className="mb-1.5 block text-sm font-medium text-cocoa-900"
                >
                  Bakery branch
                </label>
                <select
                  id="checkout-branch"
                  value={activeBranchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="min-h-[48px] w-full rounded-control border border-line bg-white px-3.5 text-base text-cocoa-900"
                >
                  {(branches || []).map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} — {b.address.line1} ({b.servicePincodes.join(', ')})
                    </option>
                  ))}
                </select>
                {suggestedBranchName && (
                  <p className="mt-1 text-xs text-sage-500 font-medium">
                    Pincode {pincode} is served by {suggestedBranchName}.
                  </p>
                )}
              </div>
            </section>

            {/* 2. Contact & Address */}
            <section className="rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4">
              <h2 className="font-display text-xl font-bold text-cocoa-900">
                2. Contact {fulfilment === 'delivery' ? '& Delivery Address' : 'Details'}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Your name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={fieldErrors['guest.name']}
                  placeholder="Asha Raman"
                />
                <Input
                  label="Mobile number"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  error={fieldErrors['guest.phone']}
                  placeholder="9876543210"
                  hint="Used for order updates and tracking"
                />
              </div>

              {fulfilment === 'delivery' && (
                <div className="space-y-4 pt-2">
                  <Input
                    label="Flat / House no. and Street"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    error={fieldErrors['address.line1']}
                    placeholder="12 Gandhi Road"
                  />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                      label="Area / Line 2"
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      placeholder="Optional"
                    />
                    <Input
                      label="City"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      error={fieldErrors['address.city']}
                    />
                    <Input
                      label="Pincode"
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      error={fieldErrors['address.pincode']}
                      maxLength={6}
                    />
                  </div>
                  <Input
                    label="Landmark (optional)"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Near temple or school"
                  />
                </div>
              )}
            </section>

            {/* 3. Date & Time Slot */}
            <section className="rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4">
              <h2 className="font-display text-xl font-bold text-cocoa-900">
                3. Preferred Date &amp; Time
              </h2>
              <Input
                label="Delivery / Pickup date & time (6:00 AM – 11:00 PM)"
                type="datetime-local"
                required
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                error={fieldErrors['scheduledFor']}
                hint="Fresh cakes require 24 hours notice; snacks require 2 hours."
              />
              <Input
                label="Special note for our bakers (optional)"
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Please pack with candles or knife"
              />
            </section>

            {/* 4. Payment Method */}
            <section className="rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4">
              <h2 className="font-display text-xl font-bold text-cocoa-900">4. Payment Method</h2>

              <div className="grid gap-3 sm:grid-cols-2">
                {config?.codEnabled !== false && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`flex min-h-[72px] items-start gap-3 rounded-card border-2 p-4 text-left transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-terracotta-500 bg-cream-100'
                        : 'border-line bg-white'
                    }`}
                  >
                    <Banknote className="mt-0.5 h-5 w-5 text-terracotta-500 shrink-0" />
                    <div>
                      <span className="block text-sm font-bold text-cocoa-900">
                        Cash on Delivery
                      </span>
                      <span className="mt-0.5 block text-xs text-cocoa-700">
                        Pay by cash when your order arrives.
                      </span>
                    </div>
                  </button>
                )}

                {config?.upiEnabled !== false && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`flex min-h-[72px] items-start gap-3 rounded-card border-2 p-4 text-left transition-colors ${
                      paymentMethod === 'upi'
                        ? 'border-terracotta-500 bg-cream-100'
                        : 'border-line bg-white'
                    }`}
                  >
                    <QrCode className="mt-0.5 h-5 w-5 text-terracotta-500 shrink-0" />
                    <div>
                      <span className="block text-sm font-bold text-cocoa-900">Pay with UPI</span>
                      <span className="mt-0.5 block text-xs text-cocoa-700">
                        Scan QR in any UPI app and upload screenshot.
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </section>
          </div>

          {/* Sticky Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-card border border-line bg-cream-100/80 p-5 shadow-warm space-y-4">
              <h2 className="font-display text-xl font-bold text-cocoa-900">Order Review</h2>

              <ul className="divide-y divide-line text-sm">
                {items.map((item) => (
                  <li key={item.key} className="flex justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-cocoa-900">
                        {item.productName} × {item.quantity}
                      </p>
                      <p className="text-xs text-cocoa-700">
                        {item.variantLabel}
                        {item.eggless ? ' · Eggless' : ''}
                      </p>
                    </div>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {formatPaise((item.unitPrice + item.egglessSurcharge) * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {validation && !validation.valid && (
                <div role="alert" className="rounded-control bg-berry-600/10 p-3 text-sm text-berry-600 space-y-1">
                  {validation.issues.map((iss) => (
                    <p key={iss.variantId}>{iss.message}</p>
                  ))}
                </div>
              )}

              {pricing && (
                <div className="space-y-1.5 border-t border-line pt-3 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {formatPaise(pricing.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST ({config?.gstPercent ?? 5}%)</span>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {formatPaise(pricing.gst)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery fee</span>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {pricing.deliveryFee === 0 ? 'Free' : formatPaise(pricing.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2.5 text-lg font-bold text-cocoa-900">
                    <span>Total to pay</span>
                    <span className="tabular-nums">{formatPaise(pricing.total)}</span>
                  </div>
                </div>
              )}

              {belowMin && (
                <p role="alert" className="flex items-center gap-2 rounded-control bg-honey-400/20 p-3 text-xs font-medium text-cocoa-900">
                  <AlertCircle className="h-4 w-4 text-terracotta-600 shrink-0" />
                  Minimum order is {formatPaise(minOrder)}.
                </p>
              )}

              {formError && (
                <p role="alert" className="flex items-center gap-2 rounded-control bg-berry-600/10 p-3 text-sm font-medium text-berry-600">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {formError}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={orderMutation.isPending}
                disabled={belowMin || (validation ? !validation.valid : false)}
              >
                {paymentMethod === 'upi' ? 'Confirm & Pay with UPI' : 'Place COD Order'}
              </Button>
            </div>
          </div>
        </form>
      </Container>
    </>
  );
}
