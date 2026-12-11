import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { validateCart } from '../../api/orders';
import { fetchBranches } from '../../api/products';
import { formatPaise } from '../../lib/money';
import { useCartStore } from '../../store/cartStore';
import { useUiStore } from '../../store/uiStore';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { EmptyState } from '../ui/EmptyState';
import { CartLine } from './CartLine';

export function CartDrawer() {
  const open = useUiStore((s) => s.cartDrawerOpen);
  const setOpen = useUiStore((s) => s.setCartDrawerOpen);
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
    queryKey: ['cart-validate-drawer', activeBranchId, items],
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
    enabled: open && Boolean(activeBranchId) && items.length > 0
  });

  const issueMap = new Map(
    (validation?.issues || []).map((issue) => [issue.variantId, issue.message])
  );

  const localSubtotal = items.reduce(
    (sum, i) => sum + (i.unitPrice + i.egglessSurcharge) * i.quantity,
    0
  );
  const subtotal = validation?.pricing?.subtotal ?? localSubtotal;
  const minOrder = validation?.minOrderAmount ?? 30000;
  const belowMin = subtotal < minOrder;

  return (
    <Drawer open={open} onClose={() => setOpen(false)} title="Your Basket">
      {items.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="Your basket is empty"
            description="Browse our freshly baked cakes, warm puffs, and hampers to begin."
            action={
              <Link to="/shop" onClick={() => setOpen(false)}>
                <Button>Browse menu</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-3 p-5">
            {branches && branches.length > 0 && (
              <div>
                <label
                  htmlFor="drawer-branch"
                  className="mb-1 block text-xs font-medium text-cocoa-700"
                >
                  Selected Branch
                </label>
                <select
                  id="drawer-branch"
                  value={activeBranchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="min-h-[44px] w-full rounded-control border border-line bg-white px-3 text-sm text-cocoa-900"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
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

          <div className="border-t border-line bg-cream-100/80 p-5 space-y-3">
            {belowMin && (
              <p className="flex items-center gap-2 rounded-control bg-honey-400/20 px-3 py-2 text-xs font-medium text-cocoa-900">
                <AlertCircle className="h-4 w-4 text-terracotta-600 shrink-0" />
                Add {formatPaise(minOrder - subtotal)} more to reach our {formatPaise(minOrder)}{' '}
                minimum order.
              </p>
            )}

            <div className="flex justify-between text-base font-bold text-cocoa-900">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPaise(subtotal)}</span>
            </div>
            <p className="text-xs text-cocoa-700">GST and delivery fee calculated at checkout.</p>

            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/cart" onClick={() => setOpen(false)}>
                <Button variant="secondary" className="w-full">
                  View cart
                </Button>
              </Link>
              <Link to="/checkout" onClick={() => setOpen(false)}>
                <Button
                  className="w-full"
                  disabled={belowMin || (validation ? !validation.valid : false)}
                >
                  Checkout
                </Button>
              </Link>
            </div>
          </div>
        </>
      )}
    </Drawer>
  );
}
