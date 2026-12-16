import { AuthUser, UserAddress, useAuthStore } from '../store/authStore';
import { apiFetch } from './client';

export async function adminLogin(payload: { email: string; password: string }) {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>('/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  useAuthStore.getState().setSession(data.accessToken, data.user);
  return data;
}

export async function customerLogin(payload: { phone: string; password?: string; name?: string }) {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>('/auth/customer/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  useAuthStore.getState().setSession(data.accessToken, data.user);
  return data;
}

export async function registerCustomer(payload: {
  name: string;
  phone: string;
  email?: string;
  password: string;
}) {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>('/auth/customer/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  useAuthStore.getState().setSession(data.accessToken, data.user);
  return data;
}

export async function updateCustomerProfile(payload: {
  name?: string;
  email?: string;
  phone?: string;
  address?: UserAddress;
}) {
  const data = await apiFetch<{ user: AuthUser }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
  const token = useAuthStore.getState().accessToken;
  if (token) useAuthStore.getState().setSession(token, data.user);
  return data.user;
}

export async function refreshAuthProfile() {
  const data = await apiFetch<{ user: AuthUser }>('/auth/me');
  const token = useAuthStore.getState().accessToken;
  if (token) useAuthStore.getState().setSession(token, data.user);
  return data.user;
}

export async function requestCustomerOtp(phone: string) {
  return apiFetch<{ sent: boolean; hint?: string }>('/auth/customer/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone })
  });
}

export async function verifyCustomerOtp(payload: { phone: string; otp: string; name?: string }) {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>(
    '/auth/customer/otp/verify',
    {
      method: 'POST',
      body: JSON.stringify(payload)
    }
  );
  useAuthStore.getState().setSession(data.accessToken, data.user);
  return data;
}

export async function logout() {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } finally {
    useAuthStore.getState().clearSession();
  }
}

export async function fetchMe() {
  return apiFetch<{ user: AuthUser }>('/auth/me');
}
