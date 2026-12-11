import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  deleteAdminCategory,
  fetchAdminCategories,
  saveAdminCategory
} from '../../api/admin';
import { ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useUiStore } from '../../store/uiStore';

export function CategoryManager() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<'cake' | 'snack' | 'hamper'>('cake');
  const [description, setDescription] = useState('');

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveAdminCategory(null, {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        type,
        description: description.trim(),
        sortOrder: (categories?.length || 0) + 1,
        isActive: true
      }),
    onSuccess: () => {
      addToast('success', 'Category created');
      setName('');
      setSlug('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to create category');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminCategory,
    onSuccess: () => {
      addToast('success', 'Category deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Cannot delete category');
    }
  });

  return (
    <>
      <Helmet>
        <title>Categories · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="max-w-4xl space-y-6">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Categories</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-cocoa-900">Add Category</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
              }}
            />
            <Input label="Slug" required value={slug} onChange={(e) => setSlug(e.target.value)} />
            <div>
              <label className="mb-1.5 block text-sm font-medium text-cocoa-900">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'cake' | 'snack' | 'hamper')}
                className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
              >
                <option value="cake">Cake</option>
                <option value="snack">Snack</option>
                <option value="hamper">Hamper</option>
              </select>
            </div>
          </div>
          <Input
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button type="submit" loading={saveMutation.isPending}>
            Add Category
          </Button>
        </form>

        <div className="overflow-hidden rounded-card border border-line bg-white shadow-warm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(categories || []).map((c) => (
                <tr key={c._id}>
                  <td className="p-3 font-semibold text-cocoa-900">{c.name}</td>
                  <td className="p-3 font-mono text-xs">{c.slug}</td>
                  <td className="p-3 capitalize">{c.type}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(c._id)}
                      aria-label={`Delete ${c.name}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-control text-berry-600 hover:bg-berry-600/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
