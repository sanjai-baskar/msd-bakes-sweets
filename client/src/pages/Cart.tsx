import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ShoppingBag } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { validateCart } from '../api/orders';
import { fetchBranches } from '../api/products';
import { CartLine } from '../components/cart/CartLine';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { formatPaise } from '../lib/money';
import { useCartStore } from '../store/cartStore';

export function Cart() {
  const items = useCartStore((s) => s.items);
  const branchId = useCartStore((s) => s.branchId);
  const setBranchId = useCartStore((s) => s.setBranchId);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const activeBranchId = branchId || branches?.[0]?._id || '';

  const { data: validation } = useQuery({
    queryKey: ['cart-validate-page', activeBranchId, items],
    queryFn: () =>
      validateCart({
        branchId: activeBranchId,
        fulfilment: 'delivery',
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          eggless: i.eggless,
          messageOnCake: i.messageOnCake
        }))
      }),
    enabled: Boolean(activeBranchId) && items.length > 0
  });

  const issueMap = new Map(
    (validation?.issues || []).map((issue) => [issue.variantId, issue.message])
  );

  const localSubtotal = items.reduce(
    (sum, i) => sum + (i.unitPrice + i.egglessSurcharge) * i.quantity,
    0
  );
  const pricing = validation?.pricing;
  const subtotal = pricing?.subtotal ?? localSubtotal;
  const minOrder = validation?.minOrderAmount ?? 30000;
  const belowMin = subtotal < minOrder;

  return (
    <>
      <Helmet>
        <title>Your Basket · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Your Basket</h1>

        {items.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6" />}
              title="Nothing in your basket yet"
              description="Explore our cakes, snacks, and hampers to start your order."
              action={
                <Link to="/shop">
                  <Button>Browse menu</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {branches && branches.length > 0 && (
                <div className="rounded-card border border-line bg-cream-100/60 p-4">
                  <label
                    htmlFor="cart-branch-select"
                    className="mb-1.5 block text-sm font-medium text-cocoa-900"
                  >
                    Ordering from branch
                  </label>
                  <select
                    id="cart-branch-select"
                    value={activeBranchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-base text-cocoa-900"
                  >
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name} ({b.address.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {items.map((item) => (
                <CartLine
                  key={item.key}
                  item={item}
                  issueMessage={issueMap.get(item.variantId)}
                  onUpdateQty={(q) => updateQuantity(item.key, q)}
                  onRemove={() => removeItem(item.key)}
                />
              ))}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-card border border-line bg-cream-100/70 p-5 space-y-4">
                <h2 className="font-display text-xl font-bold text-cocoa-900">Order summary</h2>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {formatPaise(subtotal)}
                    </span>
                  </div>
                  {pricing && (
                    <>
                      <div className="flex justify-between">
                        <span>GST</span>
                        <span className="tabular-nums font-medium text-cocoa-900">
                          {formatPaise(pricing.gst)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Estimated delivery fee</span>
                        <span className="tabular-nums font-medium text-cocoa-900">
                          {pricing.deliveryFee === 0 ? 'Free' : formatPaise(pricing.deliveryFee)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-cocoa-900">
                        <span>Total</span>
                        <span className="tabular-nums">{formatPaise(pricing.total)}</span>
                      </div>
                    </>
                  )}
                </div>

                {belowMin && (
                  <p className="flex items-center gap-2 rounded-control bg-honey-400/20 p-3 text-xs font-medium text-cocoa-900">
                    <AlertCircle className="h-4 w-4 text-terracotta-600 shrink-0" />
                    Minimum order is {formatPaise(minOrder)}. Add {formatPaise(minOrder - subtotal)}{' '}
                    more to continue.
                  </p>
                )}

                {validation && !validation.valid && (
                  <p role="alert" className="text-sm font-medium text-berry-600">
                    Please remove or replace items marked unavailable for this branch before
                    checkout.
                  </p>
                )}

                <Link to="/checkout" className="block">
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={belowMin || (validation ? !validation.valid : false)}
                  >
                    Proceed to checkout
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}
