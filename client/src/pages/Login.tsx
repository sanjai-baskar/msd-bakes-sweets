import { useMutation } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { customerLogin } from '../api/auth';
import { ApiError } from '../api/client';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useUiStore } from '../store/uiStore';

export function Login() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const loginMutation = useMutation({
    mutationFn: customerLogin,
    onSuccess: () => {
      addToast('success', 'Signed in!');
      navigate('/account/orders');
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Could not sign in');
    }
  });

  return (
    <>
      <Helmet>
        <title>Sign In · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-12 max-w-md">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Sign in to view orders</h1>
        <p className="mt-1 text-sm text-cocoa-700">
          Enter your mobile number to view your past bakery orders (no OTP needed).
        </p>

        <div className="mt-6 rounded-card border border-line bg-cream-50 p-6 shadow-warm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError('');
              loginMutation.mutate({
                phone: phone.trim(),
                ...(name.trim() ? { name: name.trim() } : {})
              });
            }}
            className="space-y-4"
          >
            <Input
              label="Mobile number"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
            <Input
              label="Your name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Asha"
            />
            {error && (
              <p role="alert" className="flex items-center gap-1.5 text-sm text-berry-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}
            <Button type="submit" className="w-full" loading={loginMutation.isPending}>
              Continue to my orders
            </Button>
          </form>
        </div>
      </Container>
    </>
  );
}
