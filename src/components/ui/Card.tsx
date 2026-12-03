import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  noPadding?: boolean;
}

export function Card({ children, className = '', hover = false, noPadding = false }: CardProps) {
  return (
    <div
      className={`
        bg-white rounded-2xl border border-stone-200/80
        transition-all duration-150
        ${hover ? 'hover:border-stone-300' : 'shadow-[0_1px_2px_rgba(28,25,23,0.03)]'}
        ${noPadding ? '' : 'p-6'}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-4">
      <div>
        <h3 className="text-lg font-semibold text-neutral-900">{title}</h3>
        {subtitle && <p className="text-sm text-neutral-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
