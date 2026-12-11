import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { fetchAdminBranches, saveAdminBranch } from '../../api/admin';
import { ApiError } from '../../api/client';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { formatPaise } from '../../lib/money';
import { useUiStore } from '../../store/uiStore';

export function BranchManager() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Karur');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [pincodes, setPincodes] = useState('');
  const [deliveryFeeRs, setDeliveryFeeRs] = useState('50');
  const [freeAboveRs, setFreeAboveRs] = useState('800');

  const { data: branches } = useQuery({
    queryKey: ['admin-branches'],
    queryFn: fetchAdminBranches
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveAdminBranch(null, {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        address: { line1: line1.trim(), city: city.trim(), pincode: pincode.trim() },
        phone: phone.trim(),
        servicePincodes: pincodes
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
        deliveryFee: Math.round(Number(deliveryFeeRs) * 100),
        freeDeliveryAbove: Math.round(Number(freeAboveRs) * 100),
        isActive: true
      }),
    onSuccess: () => {
      addToast('success', 'Branch added');
      setName('');
      setSlug('');
      setLine1('');
      setPincode('');
      setPhone('');
      setPincodes('');
      queryClient.invalidateQueries({ queryKey: ['admin-branches'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Could not save branch');
    }
  });

  return (
    <>
      <Helmet>
        <title>Branches · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="max-w-5xl space-y-6">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Branches</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-cocoa-900">Add Branch</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Branch name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
              }}
            />
            <Input label="Slug" required value={slug} onChange={(e) => setSlug(e.target.value)} />
            <Input label="Phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Address" required value={line1} onChange={(e) => setLine1(e.target.value)} />
            <Input label="City" required value={city} onChange={(e) => setCity(e.target.value)} />
            <Input
              label="Branch pincode"
              required
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Service pincodes (comma separated)"
              value={pincodes}
              onChange={(e) => setPincodes(e.target.value)}
              placeholder="639001, 639002"
            />
            <Input
              label="Delivery fee (₹)"
              type="number"
              value={deliveryFeeRs}
              onChange={(e) => setDeliveryFeeRs(e.target.value)}
            />
            <Input
              label="Free delivery above (₹)"
              type="number"
              value={freeAboveRs}
              onChange={(e) => setFreeAboveRs(e.target.value)}
            />
          </div>
          <Button type="submit" loading={saveMutation.isPending}>
            Add Branch
          </Button>
        </form>

        <div className="grid gap-4 md:grid-cols-3">
          {(branches || []).map((b) => (
            <div
              key={b._id}
              className="rounded-card border border-line bg-white p-5 shadow-warm space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-cocoa-900">{b.name}</h3>
                <Badge variant={b.isActive ? 'sage' : 'berry'}>
                  {b.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-sm text-cocoa-700">
                {b.address.line1}, {b.address.city} {b.address.pincode}
              </p>
              <p className="text-sm font-medium text-cocoa-900">{b.phone}</p>
              <p className="text-xs text-cocoa-700">
                Pincodes: {b.servicePincodes.join(', ') || 'None'}
              </p>
              <p className="text-xs text-cocoa-700">
                Fee {formatPaise(b.deliveryFee)} · Free ≥ {formatPaise(b.freeDeliveryAbove)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
