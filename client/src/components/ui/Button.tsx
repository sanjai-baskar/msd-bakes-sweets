import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg' | 'sm';
  fullWidthMobile?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidthMobile = false,
      loading = false,
      className = '',
      disabled,
      children,
      ...rest
    },
    ref
  ) => {
    const base =
      'inline-flex items-center justify-center gap-2 font-medium rounded-control transition-colors duration-150 disabled:opacity-55 disabled:cursor-not-allowed select-none';

    const variants: Record<string, string> = {
      primary: 'bg-terracotta-500 text-cream-50 hover:bg-terracotta-600 active:bg-terracotta-600 shadow-warm',
      secondary:
        'border-2 border-cocoa-900 text-cocoa-900 bg-transparent hover:bg-cream-100',
      ghost: 'text-cocoa-900 bg-transparent hover:bg-cream-100',
      danger: 'bg-berry-600 text-cream-50 hover:opacity-90'
    };

    const sizes: Record<string, string> = {
      sm: 'min-h-[40px] px-3 text-sm',
      md: 'min-h-[48px] px-5 text-base',
      lg: 'min-h-[52px] px-7 text-base font-semibold'
    };

    const widthCls = fullWidthMobile ? 'w-full sm:w-auto' : '';

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${base} ${variants[variant]} ${sizes[size]} ${widthCls} ${className}`}
        {...rest}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
