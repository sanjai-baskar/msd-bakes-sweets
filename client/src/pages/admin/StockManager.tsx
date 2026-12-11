import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { fetchStockProducts, updateBranchStock } from '../../api/admin';
import { ApiError } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';

export function StockManager() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const branchId = user?.branchId || '';

  const { data: items, isLoading } = useQuery({
    queryKey: ['admin-stock', branchId],
    queryFn: () => fetchStockProducts(branchId)
  });

  const mutation = useMutation({
    mutationFn: updateBranchStock,
    onSuccess: () => {
      addToast('success', 'Branch stock updated');
      queryClient.invalidateQueries({ queryKey: ['admin-stock'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to update stock');
    }
  });

  return (
    <>
      <Helmet>
        <title>Branch Stock · MSD Bakes and Sweets</title>
      </Helmet>

      <div className="space-y-5 max-w-4xl">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Branch Stock</h1>

        {isLoading ? (
          <p className="text-sm text-cocoa-700">Loading items...</p>
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-white shadow-warm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Available</th>
                  <th className="p-3">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(items || []).map((item) => (
                  <tr key={item._id}>
                    <td className="p-3 font-medium text-cocoa-900">{item.name}</td>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={item.availability.isAvailable}
                        onChange={(e) =>
                          mutation.mutate([
                            {
                              productId: item._id,
                              branchId,
                              isAvailable: e.target.checked,
                              stock: item.availability.stock
                            }
                          ])
                        }
                        className="h-5 w-5 accent-sage-500"
                      />
                    </td>
                    <td className="p-3">
                      {item.availability.stock === null ? (
                        <span className="text-xs text-cocoa-700">Made to order</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          defaultValue={item.availability.stock}
                          onBlur={(e) =>
                            mutation.mutate([
                              {
                                productId: item._id,
                                branchId,
                                isAvailable: item.availability.isAvailable,
                                stock: Number(e.target.value || 0)
                              }
                            ])
                          }
                          className="h-10 w-24 rounded-control border border-line px-2.5 text-sm"
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
