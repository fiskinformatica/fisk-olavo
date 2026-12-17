import { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

const base = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fisk-500/40 disabled:cursor-not-allowed disabled:opacity-50';
const estilos = { normal: 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900', destaque: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100', perigo: 'border-transparent bg-transparent text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700' };
type Props = { title?: string; children: ReactNode; icone?: ReactNode; variante?: keyof typeof estilos };

export function AcaoLink({ to, children, icone, variante = 'normal', state, title }: Props & { to: string; state?: unknown }) {
  return <Link to={to} title={title} state={state} className={`${base} ${estilos[variante]}`}>{icone}{children}</Link>;
}

export function AcaoBotao({ children, icone, variante = 'normal', ...props }: Props & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`${base} ${estilos[variante]} ${props.className || ''}`}>{icone}{children}</button>;
}
