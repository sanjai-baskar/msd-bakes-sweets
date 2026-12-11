import { useMutation } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { adminLogin } from '../../api/auth';
import { ApiError } from '../../api/client';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useUiStore } from '../../store/uiStore';

export function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const addToast = useUiStore((s) => s.addToast);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const from = (location.state as { from?: string })?.from || '/admin';

  const loginMutation = useMutation({
    mutationFn: adminLogin,
    onSuccess: () => {
      addToast('success', 'Signed in to bakery portal');
      navigate(from, { replace: true });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate({ email: email.trim(), password });
  };

  return (
    <>
      <Helmet>
        <title>Staff &amp; Admin Login · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-16 max-w-md">
        <div className="mb-6 text-center">
          <Link to="/" className="font-display text-2xl font-bold text-cocoa-900">
            MSD Bakes and Sweets
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold text-cocoa-900">
            Staff &amp; Admin Portal
          </h1>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-card border border-line bg-cream-50 p-6 shadow-warm space-y-4"
        >
          <Input
            label="Email address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@bakery.local"
          />
          <Input
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-berry-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" loading={loginMutation.isPending}>
            Sign in
          </Button>
        </form>
      </Container>
    </>
  );
}
