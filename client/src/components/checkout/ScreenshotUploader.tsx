import { AlertCircle, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import React, { useEffect, useState } from 'react';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function ScreenshotUploader({
  file,
  onFileChange,
  error
}: {
  file: File | null;
  onFileChange: (f: File | null) => void;
  error?: string;
}) {
  const [localError, setLocalError] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string>('');

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSelect = (selected: File | undefined) => {
    setLocalError('');
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setLocalError('Please choose a JPEG, PNG, or WebP screenshot.');
      onFileChange(null);
      return;
    }
    if (selected.size > MAX_BYTES) {
      setLocalError('Image is larger than 5 MB. Please upload a smaller screenshot.');
      onFileChange(null);
      return;
    }
    onFileChange(selected);
  };

  const displayError = localError || error;

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-cocoa-900">
        Payment screenshot <span className="text-berry-600">*</span>
      </label>

      {!file ? (
        <label className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed border-line bg-white px-4 py-6 text-center transition-colors hover:border-terracotta-500 hover:bg-cream-100/40">
          <Upload className="mb-2 h-7 w-7 text-terracotta-500" aria-hidden="true" />
          <span className="text-sm font-semibold text-cocoa-900">
            Tap to upload payment screenshot
          </span>
          <span className="mt-1 text-xs text-cocoa-700">JPG, PNG, or WebP up to 5 MB</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => handleSelect(e.target.files?.[0])}
          />
        </label>
      ) : (
        <div className="rounded-card border border-line bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-cocoa-900">
              <ImageIcon className="h-4 w-4 text-sage-500" aria-hidden="true" />
              <span className="truncate max-w-[220px]">{file.name}</span>
              <span className="text-xs text-cocoa-700">
                ({(file.size / 1024).toFixed(0)} KB)
              </span>
            </div>
            <button
              type="button"
              onClick={() => onFileChange(null)}
              aria-label="Remove uploaded screenshot"
              className="flex h-10 items-center gap-1 rounded-control px-2.5 text-xs font-medium text-berry-600 hover:bg-berry-600/10"
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </button>
          </div>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Payment screenshot preview"
              className="mt-3 max-h-64 w-full rounded-control object-contain bg-cream-50"
            />
          )}
        </div>
      )}

      {displayError && (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-berry-600">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
