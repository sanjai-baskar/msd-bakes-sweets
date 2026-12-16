import { useMutation } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { customerLogin, registerCustomer } from '../api/auth';
import { ApiError } from '../api/client';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useUiStore } from '../store/uiStore';

type Mode = 'signin' | 'register';

export function Login() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loginMutation = useMutation({
    mutationFn: customerLogin,
    onSuccess: () => {
      addToast('success', mode === 'register' ? 'Account created!' : 'Signed in!');
      navigate('/account/orders');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setError('Could not sign in');
      }
    }
  });

  const registerMutation = useMutation({
    mutationFn: registerCustomer,
    onSuccess: () => {
      addToast('success', 'Account created! Your details will be saved for future orders.');
      navigate('/account/orders');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setError('Could not create account');
      }
    }
  });

  const pending = loginMutation.isPending || registerMutation.isPending;

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setFieldErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const errs: Record<string, string> = {};
    const digits = phone.replace(/\D/g, '');
    if (!(digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
      errs.phone = 'Enter a valid 10-digit mobile number';
    }
    if (!password) errs.password = 'Password is required';
    if (mode === 'register') {
      if (name.trim().length < 2) errs.name = 'Please enter your full name';
      if (password && password.length < 6) errs.password = 'Password must be at least 6 characters';
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = 'Enter a valid email address';
      }
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    if (mode === 'register') {
      registerMutation.mutate({
        name: name.trim(),
        phone: phone.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        password
      });
    } else {
      loginMutation.mutate({ phone: phone.trim(), password });
    }
  };

  return (
    <>
      <Helmet>
        <title>{mode === 'register' ? 'Create Account' : 'Sign In'} · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-12 max-w-md">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">
          {mode === 'register' ? 'Create your account' : 'Sign in to your account'}
        </h1>
        <p className="mt-1 text-sm text-cocoa-700">
          {mode === 'register'
            ? 'Save your personal details and delivery address, and view all your orders in one place.'
            : 'View your orders and use your saved details for faster checkout.'}
        </p>

        <div className="mt-6 rounded-card border border-line bg-cream-50 p-6 shadow-warm">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-control bg-cream-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`min-h-[44px] rounded-control px-3 text-sm font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-cocoa-900 shadow-warm'
                  : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`min-h-[44px] rounded-control px-3 text-sm font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-cocoa-900 shadow-warm'
                  : 'text-cocoa-700 hover:text-cocoa-900'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <Input
                label="Full name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Asha Raman"
                error={fieldErrors.name}
                autoComplete="name"
              />
            )}
            <Input
              label="Mobile number"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              error={fieldErrors.phone}
              autoComplete="tel"
            />
            {mode === 'register' && (
              <Input
                label="Email (optional)"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="asha@example.com"
                error={fieldErrors.email}
                autoComplete="email"
              />
            )}
            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
              error={fieldErrors.password}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />

            {error && (
              <p role="alert" className="flex items-center gap-1.5 text-sm text-berry-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              loading={pending}
              disabled={mode === 'register' ? registerMutation.isPending : loginMutation.isPending}
            >
              {mode === 'register' ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          {mode === 'signin' && (
            <p className="mt-4 text-center text-sm text-cocoa-700">
              New here?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-semibold text-terracotta-600 hover:underline"
              >
                Create an account
              </button>
            </p>
          )}
        </div>
      </Container>
    </>
  );
}
