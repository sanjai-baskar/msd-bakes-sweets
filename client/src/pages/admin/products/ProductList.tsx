import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { deleteAdminProduct, fetchAdminProducts } from '../../../api/admin';
import { ApiError, resolveMediaUrl } from '../../../api/client';
import { CategoryDto } from '../../../api/products';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { formatPaise } from '../../../lib/money';
import { useUiStore } from '../../../store/uiStore';

export function ProductList() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const { data: products, isLoading } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => fetchAdminProducts()
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminProduct,
    onSuccess: () => {
      addToast('success', 'Product removed or archived');
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Delete failed');
    }
  });

  return (
    <>
      <Helmet>
        <title>Products · MSD Bakes and Sweets</title>
      </Helmet>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold text-cocoa-900">Products</h1>
          <Link to="/admin/products/new">
            <Button>
              <Plus className="h-4 w-4" />
              New Product
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <p className="text-sm text-cocoa-700">Loading products...</p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-white shadow-warm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Base price</th>
                  <th className="p-3">Variants</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(products || []).map((p) => {
                  const cat = p.categoryId as CategoryDto;
                  return (
                    <tr key={p._id} className="hover:bg-cream-100/40">
                      <td className="p-3 font-semibold text-cocoa-900">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveMediaUrl(p.images[0]?.url) || '/images/cat-cakes.svg'}
                            alt={p.name}
                            className="h-12 w-10 rounded-control object-cover bg-cream-100"
                          />
                          <span>{p.name}</span>
                        </div>
                      </td>
                      <td className="p-3 text-cocoa-700">{cat?.name || '—'}</td>
                      <td className="p-3 tabular-nums font-medium">{formatPaise(p.basePrice)}</td>
                      <td className="p-3 text-xs text-cocoa-700">
                        {p.variants.map((v) => v.label).join(', ')}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            p.status === 'published'
                              ? 'sage'
                              : p.status === 'archived'
                                ? 'berry'
                                : 'cream'
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1">
                          <Link
                            to={`/admin/products/${p._id}`}
                            aria-label={`Edit ${p.name}`}
                            className="flex h-10 w-10 items-center justify-center rounded-control text-cocoa-900 hover:bg-cream-100"
                          >
                            <Edit className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => deleteMutation.mutate(p._id)}
                            className="flex h-10 w-10 items-center justify-center rounded-control text-berry-600 hover:bg-berry-600/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
