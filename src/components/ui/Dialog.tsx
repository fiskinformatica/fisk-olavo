import { ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function Dialog({ titulo, children, onClose, busy = false, largura = 'max-w-3xl' }: { titulo: string; children: ReactNode; onClose: () => void; busy?: boolean; largura?: string }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const fechar = useRef(onClose);
  const ocupado = useRef(busy);
  fechar.current = onClose;
  ocupado.current = busy;
  useEffect(() => {
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const teclado = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !ocupado.current) { event.preventDefault(); fechar.current(); }
      if (event.key !== 'Tab' || !ref.current) return;
      const itens = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(item => item.getClientRects().length > 0);
      if (!itens.length) { event.preventDefault(); return; }
      const atual = document.activeElement;
      if (event.shiftKey && (atual === itens[0] || atual === ref.current)) { event.preventDefault(); itens[itens.length - 1].focus(); }
      else if (!event.shiftKey && atual === itens[itens.length - 1]) { event.preventDefault(); itens[0].focus(); }
    };
    document.addEventListener('keydown', teclado);
    return () => { document.removeEventListener('keydown', teclado); document.body.style.overflow = overflow; anterior?.focus(); };
  }, []);
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/45 p-3 sm:p-5"><div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`flex max-h-[92vh] w-full ${largura} flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#fbfbfb] shadow-[0_24px_70px_-30px_rgba(28,25,23,0.5)] outline-none`}>
    <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4"><h2 id={id} className="text-base font-semibold text-stone-900">{titulo}</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Fechar" className="rounded-xl p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-40"><X size={19} /></button></div>
    <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
  </div></div>;
}
