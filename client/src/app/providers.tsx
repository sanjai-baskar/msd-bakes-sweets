import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { refreshSession } from '../api/client';
import { Toaster } from '../components/ui/Toast';
import { useAuthStore } from '../store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: true
    }
  }
});

export function Providers({ children }: { children: React.ReactNode }) {
  const initialized = useAuthStore((s) => s.initialized);

  useEffect(() => {
    if (!initialized) {
      refreshSession().catch(() => {});
    }
  }, [initialized]);

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster />
      </QueryClientProvider>
    </HelmetProvider>
  );
}
