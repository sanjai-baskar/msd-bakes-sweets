import { Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { resolveMediaUrl } from '../../api/client';
import { formatPaise } from '../../lib/money';
import { Button } from '../ui/Button';

export function UpiPayPanel({
  upiId,
  payeeName,
  qrImageUrl,
  upiUri,
  amountPaise
}: {
  upiId: string;
  payeeName: string;
  qrImageUrl: string;
  upiUri: string;
  amountPaise: number;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="rounded-card border border-line bg-cream-100/70 p-5">
      <h2 className="font-display text-xl font-bold text-cocoa-900">1. Pay using any UPI app</h2>
      <p className="mt-1 text-sm text-cocoa-700">
        Scan the QR code or send the exact amount to <strong>{payeeName}</strong>.
      </p>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {qrImageUrl && (
          <div className="shrink-0 rounded-card border border-line bg-cream-50 p-3 shadow-warm">
            <img
              src={resolveMediaUrl(qrImageUrl)}
              alt={`UPI QR code for ${payeeName}`}
              width={200}
              height={200}
              className="h-44 w-44 object-contain"
            />
          </div>
        )}

        <div className="w-full space-y-3">
          <div className="rounded-control border border-line bg-white p-3.5">
            <span className="block text-xs text-cocoa-700">Amount to pay</span>
            <span className="tabular-nums font-display text-2xl font-bold text-cocoa-900">
              {formatPaise(amountPaise)}
            </span>
          </div>

          <div className="rounded-control border border-line bg-white p-3.5">
            <span className="block text-xs text-cocoa-700">UPI ID</span>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="text-sm font-semibold text-cocoa-900">{upiId}</code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-line px-3 text-xs font-medium text-cocoa-900 hover:bg-cream-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-sage-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <a href={upiUri} className="block sm:hidden">
            <Button type="button" variant="secondary" className="w-full">
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Open UPI app
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}
