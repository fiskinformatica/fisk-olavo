import { ButtonHTMLAttributes, forwardRef } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', disabled, children, className = '', ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none';
    
    const variants = {
      primary: 'bg-fisk-600 text-white hover:bg-fisk-700 active:bg-fisk-800 focus:ring-2 focus:ring-fisk-500 focus:ring-offset-2',
      secondary: 'border border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50 focus:ring-2 focus:ring-stone-300 focus:ring-offset-2',
      outline: 'border-2 border-fisk-500 text-fisk-600 hover:bg-fisk-50 active:bg-fisk-100 focus:ring-2 focus:ring-fisk-500 focus:ring-offset-2',
      ghost: 'text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200 focus:ring-2 focus:ring-neutral-300 focus:ring-offset-2',
      danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-sm focus:ring-2 focus:ring-red-500 focus:ring-offset-2',
    };
    
    const sizes = {
      sm: 'px-3 py-1.5 text-sm',
      md: 'min-h-10 px-4 py-2 text-sm',
      lg: 'min-h-11 px-5 py-2.5 text-sm',
    };
    
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
