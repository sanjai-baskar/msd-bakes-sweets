import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  createAdminStaff,
  fetchAdminBranches,
  fetchAdminStaff,
  updateAdminStaff
} from '../../api/admin';
import { ApiError } from '../../api/client';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useUiStore } from '../../store/uiStore';

export function StaffManager() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [branchId, setBranchId] = useState('');

  const { data: staff } = useQuery({ queryKey: ['admin-staff'], queryFn: fetchAdminStaff });
  const { data: branches } = useQuery({
    queryKey: ['admin-branches'],
    queryFn: fetchAdminBranches
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminStaff({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        ...(role === 'staff' ? { branchId: branchId || branches?.[0]?._id } : {}),
        isActive: true
      }),
    onSuccess: () => {
      addToast('success', 'Staff account created');
      setName('');
      setEmail('');
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to create account');
    }
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, item }: { id: string; item: any }) =>
      updateAdminStaff(id, {
        name: item.name,
        role: item.role,
        branchId: typeof item.branchId === 'object' ? item.branchId?._id : item.branchId || null,
        isActive: !item.isActive
      }),
    onSuccess: () => {
      addToast('success', 'Account updated');
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    }
  });

  return (
    <>
      <Helmet>
        <title>Staff Accounts · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="max-w-4xl space-y-6">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Staff &amp; Admin Users</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-cocoa-900">Create Account</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Initial password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-cocoa-900">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'staff' | 'admin')}
                className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
              >
                <option value="staff">Staff (Branch-scoped)</option>
                <option value="admin">Admin (All branches)</option>
              </select>
            </div>
            {role === 'staff' && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-cocoa-900">Branch</label>
                <select
                  value={branchId || branches?.[0]?._id || ''}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
                >
                  {(branches || []).map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <Button type="submit" loading={createMutation.isPending}>
            Create User
          </Button>
        </form>

        <div className="overflow-hidden rounded-card border border-line bg-white shadow-warm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role / Branch</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(staff || []).map((u) => (
                <tr key={u._id}>
                  <td className="p-3 font-semibold text-cocoa-900">{u.name}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3">
                    <span className="capitalize font-medium">{u.role}</span>
                    {typeof u.branchId === 'object' && u.branchId?.name
                      ? ` · ${u.branchId.name}`
                      : ''}
                  </td>
                  <td className="p-3">
                    <Badge variant={u.isActive ? 'sage' : 'berry'}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleMutation.mutate({ id: u._id, item: u })}
                    >
                      {u.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
