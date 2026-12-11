import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuthStore } from '../../store/authStore';

export function RequireRole({
  roles,
  children
}: {
  roles: Array<'admin' | 'staff'>;
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const location = useLocation();

  if (!initialized) {
    return (
      <Container className="py-12">
        <Skeleton className="h-12 w-1/3 mb-4" />
        <Skeleton className="h-64 w-full" />
      </Container>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (!roles.includes(user.role as 'admin' | 'staff')) {
    return (
      <Container className="py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-berry-600">403 — Access Denied</h1>
        <p className="text-cocoa-700">Your account does not have permission to view this page.</p>
        <Link to="/admin" className="inline-block">
          <Button>Go to Dashboard</Button>
        </Link>
      </Container>
    );
  }

  return <>{children}</>;
}
