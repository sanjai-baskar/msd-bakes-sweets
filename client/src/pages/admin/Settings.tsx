import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { fetchAdminSettings, updateAdminSettings } from '../../api/admin';
import { ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useUiStore } from '../../store/uiStore';

export function Settings() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: fetchAdminSettings
  });

  const [brandName, setBrandName] = useState('MSD Bakes and Sweets');
  const [gstPercent, setGstPercent] = useState('5');
  const [egglessRs, setEgglessRs] = useState('100');
  const [minOrderRs, setMinOrderRs] = useState('300');
  const [upiId, setUpiId] = useState('bakery@upi');
  const [payeeName, setPayeeName] = useState('MSD Bakes and Sweets');
  const [upiWindowMins, setUpiWindowMins] = useState('30');
  const [maxAttempts, setMaxAttempts] = useState('3');
  const [leadTimeHours, setLeadTimeHours] = useState('24');
  const [codEnabled, setCodEnabled] = useState(true);
  const [upiEnabled, setUpiEnabled] = useState(true);

  useEffect(() => {
    if (!settings) return;
    setBrandName(settings.brandName || 'MSD Bakes and Sweets');
    setGstPercent(String(settings.gstPercent ?? 5));
    setEgglessRs(String(Math.round((settings.egglessSurchargePerKg ?? 10000) / 100)));
    setMinOrderRs(String(Math.round((settings.minOrderAmount ?? 30000) / 100)));
    setUpiId(settings.upi?.id || 'bakery@upi');
    setPayeeName(settings.upi?.payeeName || 'MSD Bakes and Sweets');
    setUpiWindowMins(String(settings.upiProofWindowMinutes ?? 30));
    setMaxAttempts(String(settings.maxProofAttempts ?? 3));
    setLeadTimeHours(String(settings.leadTimeHours ?? 24));
    setCodEnabled(Boolean(settings.codEnabled));
    setUpiEnabled(Boolean(settings.upiEnabled));
  }, [settings]);

  const mutation = useMutation({
    mutationFn: () =>
      updateAdminSettings({
        brandName: brandName.trim(),
        gstPercent: Number(gstPercent),
        egglessSurchargePerKg: Math.round(Number(egglessRs) * 100),
        minOrderAmount: Math.round(Number(minOrderRs) * 100),
        upi: {
          id: upiId.trim(),
          payeeName: payeeName.trim(),
          qrImageUrl: settings?.upi?.qrImageUrl || ''
        },
        upiProofWindowMinutes: Number(upiWindowMins),
        maxProofAttempts: Number(maxAttempts),
        codEnabled,
        upiEnabled,
        currency: 'INR',
        leadTimeHours: Number(leadTimeHours)
      }),
    onSuccess: () => {
      addToast('success', 'Settings saved');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['public-config'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to save settings');
    }
  });

  return (
    <>
      <Helmet>
        <title>Settings · MSD Bakes and Sweets</title>
      </Helmet>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="max-w-3xl space-y-6"
      >
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Bakery Settings</h1>

        <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
          <Input
            label="Brand name"
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="GST (%)"
              type="number"
              step="0.5"
              required
              value={gstPercent}
              onChange={(e) => setGstPercent(e.target.value)}
            />
            <Input
              label="Eggless surcharge (₹/kg)"
              type="number"
              required
              value={egglessRs}
              onChange={(e) => setEgglessRs(e.target.value)}
            />
            <Input
              label="Minimum order (₹)"
              type="number"
              required
              value={minOrderRs}
              onChange={(e) => setMinOrderRs(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="UPI ID" required value={upiId} onChange={(e) => setUpiId(e.target.value)} />
            <Input
              label="UPI Payee Name"
              required
              value={payeeName}
              onChange={(e) => setPayeeName(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="UPI window (minutes)"
              type="number"
              required
              value={upiWindowMins}
              onChange={(e) => setUpiWindowMins(e.target.value)}
            />
            <Input
              label="Max proof attempts"
              type="number"
              required
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
            />
            <Input
              label="Cake lead time (hours)"
              type="number"
              required
              value={leadTimeHours}
              onChange={(e) => setLeadTimeHours(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={codEnabled}
                onChange={(e) => setCodEnabled(e.target.checked)}
                className="h-5 w-5 accent-sage-500"
              />
              Cash on Delivery enabled
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={upiEnabled}
                onChange={(e) => setUpiEnabled(e.target.checked)}
                className="h-5 w-5 accent-sage-500"
              />
              UPI Screenshot Payment enabled
            </label>
          </div>
        </div>

        <Button type="submit" size="lg" loading={mutation.isPending}>
          Save Settings
        </Button>
      </form>
    </>
  );
}
