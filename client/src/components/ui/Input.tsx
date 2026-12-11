import { AlertCircle } from 'lucide-react';
import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = '', ...rest }, ref) => {
    const autoId = useId();
    const inputId = id || autoId;
    const errorId = `${inputId}-err`;

    return (
      <div className="w-full">
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-cocoa-900"
        >
          {label}
          {rest.required && <span className="ml-0.5 text-berry-600" aria-hidden="true">*</span>}
        </label>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`min-h-[48px] w-full rounded-control border bg-white px-3.5 py-2.5 text-base text-cocoa-900 placeholder:text-cocoa-700/50 transition-colors ${
            error
              ? 'border-berry-600 focus:border-berry-600'
              : 'border-line focus:border-cocoa-900'
          } ${className}`}
          {...rest}
        />
        {hint && !error && <p className="mt-1 text-sm text-cocoa-700/80">{hint}</p>}
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-berry-600">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
