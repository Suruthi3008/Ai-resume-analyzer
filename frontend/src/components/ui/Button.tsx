import { ButtonHTMLAttributes, forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white shadow-sm hover:bg-brand-700',
  dark: 'bg-ink text-white hover:bg-slate-800',
  secondary: 'border border-slate-200 bg-white text-ink hover:bg-slate-50',
  ghost: 'text-brand-600 hover:bg-brand-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', isLoading = false, disabled, className = '', children, type = 'button', ...rest },
  ref,
) {
  const base =
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
    'disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={[base, VARIANT_CLASSES[variant], className].join(' ')}
      {...rest}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});
