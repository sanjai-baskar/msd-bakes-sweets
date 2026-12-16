import { useMutation } from '@tanstack/react-query';
import { LogOut, MapPin, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate } from 'react-router-dom';
import { logout, updateCustomerProfile } from '../api/auth';
import { ApiError } from '../api/client';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuthStore } from '../store/authStore';
import { useUiStore } from '../store/uiStore';

export function Profile() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const addToast = useUiStore((s) => s.addToast);

  const savedAddress = user?.addresses?.[0];

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone?.replace(/^\+91/, '') || '');
  const [email, setEmail] = useState(user?.email || '');
  const [line1, setLine1] = useState(savedAddress?.line1 || '');
  const [line2, setLine2] = useState(savedAddress?.line2 || '');
  const [city, setCity] = useState(savedAddress?.city || '');
  const [pincode, setPincode] = useState(savedAddress?.pincode || '');
  const [landmark, setLandmark] = useState(savedAddress?.landmark || '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone?.replace(/^\+91/, '') || '');
    setEmail(user.email || '');
    const addr = user.addresses?.[0];
    setLine1(addr?.line1 || '');
    setLine2(addr?.line2 || '');
    setCity(addr?.city || '');
    setPincode(addr?.pincode || '');
    setLandmark(addr?.landmark || '');
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: updateCustomerProfile,
    onSuccess: () => {
      addToast('success', 'Profile details saved');
      setFormError('');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setFormError('Could not save your details. Please try again.');
      }
    }
  });

  if (initialized && !user) {
    return <Navigate to="/account/login" replace />;
  }

  if (!user) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError('');

    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Please enter your full name';
    const digits = phone.replace(/\D/g, '');
    if (!(digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
      errs.phone = 'Enter a valid 10-digit mobile number';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address';
    }

    const hasAnyAddress = Boolean(
      line1.trim() || line2.trim() || city.trim() || pincode.trim() || landmark.trim()
    );
    if (hasAnyAddress) {
      if (line1.trim().length < 3) errs.line1 = 'Street address is required';
      if (city.trim().length < 2) errs.city = 'City is required';
      if (!/^\d{6}$/.test(pincode.trim())) errs.pincode = 'Enter a 6-digit pincode';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    updateMutation.mutate({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      ...(hasAnyAddress
        ? {
            address: {
              label: savedAddress?.label || 'Home',
              line1: line1.trim(),
              ...(line2.trim() ? { line2: line2.trim() } : {}),
              city: city.trim(),
              pincode: pincode.trim(),
              ...(landmark.trim() ? { landmark: landmark.trim() } : {})
            }
          }
        : {})
    });
  };

  return (
    <>
      <Helmet>
        <title>My Account · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8 max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">My Account</h1>
            <p className="text-sm text-cocoa-700">
              Personal details and delivery address saved to your account
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => logout()}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>

        <div className="flex gap-1 rounded-control bg-cream-100 p-1">
          <Link
            to="/account/profile"
            className="flex-1 rounded-control bg-white px-4 py-2.5 text-center text-sm font-semibold text-cocoa-900 shadow-warm"
          >
            Profile &amp; Address
          </Link>
          <Link
            to="/account/orders"
            className="flex-1 rounded-control px-4 py-2.5 text-center text-sm font-semibold text-cocoa-700 hover:text-cocoa-900"
          >
            My Orders
          </Link>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-card border border-line bg-cream-50 p-6 shadow-warm space-y-6"
          noValidate
        >
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-cocoa-900">
              <UserIcon className="h-5 w-5 text-terracotta-500" aria-hidden="true" />
              Personal Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={fieldErrors.name}
                autoComplete="name"
              />
              <Input
                label="Mobile number"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={fieldErrors.phone}
                hint="Used to sign in and identify your orders"
                autoComplete="tel"
              />
            </div>
            <Input
              label="Email (optional)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              autoComplete="email"
            />
          </section>

          <section className="space-y-4 border-t border-line pt-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-cocoa-900">
              <MapPin className="h-5 w-5 text-terracotta-500" aria-hidden="true" />
              Saved Delivery Address
            </h2>
            <p className="text-sm text-cocoa-700">
              This address is pre-filled at checkout and updated automatically whenever you place an
              order.
            </p>
            <Input
              label="Flat / House no. and Street"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              error={fieldErrors.line1}
              placeholder="12 Gandhi Road"
              autoComplete="address-line1"
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Area / Line 2"
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                placeholder="Optional"
                autoComplete="address-line2"
              />
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                error={fieldErrors.city}
                autoComplete="address-level2"
              />
              <Input
                label="Pincode"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                error={fieldErrors.pincode}
                maxLength={6}
                autoComplete="postal-code"
              />
            </div>
            <Input
              label="Landmark (optional)"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Near temple or school"
            />
          </section>

          {formError && (
            <p
              role="alert"
              className="rounded-control bg-berry-600/10 p-3 text-sm font-medium text-berry-600"
            >
              {formError}
            </p>
          )}

          <Button type="submit" size="lg" loading={updateMutation.isPending}>
            Save details
          </Button>
        </form>
      </Container>
    </>
  );
}
