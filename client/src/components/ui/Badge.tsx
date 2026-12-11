import React from 'react';

export interface BadgeProps {
  variant?: 'sage' | 'honey' | 'berry' | 'cream' | 'cocoa';
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant = 'cream', icon, children, className = '' }: BadgeProps) {
  const styles: Record<string, string> = {
    sage: 'bg-sage-100 text-cocoa-900 border border-sage-500/30',
    honey: 'bg-honey-400/20 text-cocoa-900 border border-honey-400/50',
    berry: 'bg-berry-600/10 text-berry-600 border border-berry-600/30',
    cream: 'bg-cream-100 text-cocoa-900 border border-line',
    cocoa: 'bg-cocoa-900 text-cream-50'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${styles[variant]} ${className}`}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
