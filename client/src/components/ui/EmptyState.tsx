import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-line bg-cream-100/50 px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-cream-100 text-cocoa-900">
          {icon}
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-cocoa-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-cocoa-700">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
