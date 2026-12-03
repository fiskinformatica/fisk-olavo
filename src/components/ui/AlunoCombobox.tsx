import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, UserRound } from 'lucide-react';
import { Aluno } from '../../types';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function AlunoCombobox({ alunos, value, onChange, disabled }: { alunos: Aluno[]; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [indice, setIndice] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const listaId = useId();
  const selecionado = alunos.find(aluno => aluno.id === value);
  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return alunos.filter(aluno => normalizar(`${aluno.nomeCompleto} ${aluno.turma || ''}`).includes(termo));
  }, [alunos, busca]);

  useEffect(() => {
    if (!aberto) return;
    buscaRef.current?.focus();
    const fecharAoClicarFora = (event: PointerEvent) => {
      if (!raiz.current?.contains(event.target as Node)) setAberto(false);
    };
    document.addEventListener('pointerdown', fecharAoClicarFora);
    return () => document.removeEventListener('pointerdown', fecharAoClicarFora);
  }, [aberto]);

  useEffect(() => {
    if (aberto) document.getElementById(`${listaId}-${indice}`)?.scrollIntoView({ block: 'nearest' });
  }, [aberto, indice, listaId]);

  const escolher = (aluno: Aluno) => {
    if (!aluno.id) return;
    onChange(aluno.id);
    setAberto(false);
    botao.current?.focus();
  };

  return <div ref={raiz} className="relative">
    <button ref={botao} type="button" disabled={disabled} onClick={() => { setBusca(''); setIndice(0); setAberto(!aberto); }} aria-haspopup="listbox" aria-expanded={aberto} aria-controls={aberto ? listaId : undefined} className={`flex min-h-[68px] w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8102e]/40 disabled:opacity-50 ${aberto ? 'border-[#c8102e]/50 bg-white ring-4 ring-[#c8102e]/10' : 'border-stone-200 bg-stone-50/70 hover:border-rose-200 hover:bg-white'}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#c8102e] ring-1 ring-stone-200"><UserRound size={18} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold uppercase tracking-widest text-stone-400">Aluno</span><span className={`mt-1 block truncate text-sm ${selecionado ? 'font-semibold text-stone-900' : 'text-stone-400'}`}>{selecionado?.nomeCompleto || 'Selecione um aluno'}</span></span>
      {selecionado?.turma && <span className="hidden rounded-lg bg-white px-2 py-1 text-xs text-stone-500 ring-1 ring-stone-200 sm:inline">{selecionado.turma}</span>}
      <ChevronDown size={17} className={`shrink-0 text-stone-400 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
    {aberto && <div className="absolute inset-x-0 top-[calc(100%+8px)] z-30 rounded-2xl border border-stone-200 bg-white p-2 shadow-[0_18px_50px_-25px_rgba(28,25,23,0.35)]">
      <div className="flex items-center gap-2 rounded-xl bg-stone-100/80 px-3 focus-within:ring-2 focus-within:ring-[#c8102e]/20"><Search size={16} className="shrink-0 text-stone-400" aria-hidden="true" /><input ref={buscaRef} value={busca} onChange={event => { setBusca(event.target.value); setIndice(0); }} onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); setAberto(false); botao.current?.focus(); }
        else if (event.key === 'ArrowDown' && filtrados.length) { event.preventDefault(); setIndice(atual => (atual + 1) % filtrados.length); }
        else if (event.key === 'ArrowUp' && filtrados.length) { event.preventDefault(); setIndice(atual => (atual - 1 + filtrados.length) % filtrados.length); }
        else if (event.key === 'Enter' && filtrados[indice]) { event.preventDefault(); escolher(filtrados[indice]); }
      }} role="combobox" aria-label="Buscar aluno" aria-autocomplete="list" aria-expanded="true" aria-controls={listaId} aria-activedescendant={filtrados[indice] ? `${listaId}-${indice}` : undefined} placeholder="Buscar por nome ou turma" autoComplete="off" className="h-11 min-w-0 flex-1 border-0 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-400" /></div>
      <ul id={listaId} role="listbox" aria-label="Alunos" className="mt-2 max-h-60 space-y-1 overflow-y-auto">{filtrados.map((aluno, i) => <li key={aluno.id} id={`${listaId}-${i}`} role="option" aria-selected={aluno.id === value} onMouseEnter={() => setIndice(i)} onClick={() => escolher(aluno)} className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${i === indice ? 'bg-rose-50' : 'hover:bg-stone-50'}`}><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${aluno.id === value ? 'border-[#c8102e] bg-[#c8102e] text-white' : 'border-stone-300 bg-white'}`}>{aluno.id === value && <Check size={12} strokeWidth={3} />}</span><span className="min-w-0 flex-1 truncate text-stone-800">{aluno.nomeCompleto}</span><span className="shrink-0 text-xs text-stone-400">{aluno.turma}</span></li>)}{filtrados.length === 0 && <li className="px-3 py-6 text-center text-sm text-stone-500">Nenhum aluno encontrado.</li>}</ul>
      <p className="px-2 pt-2 text-[11px] text-stone-400">Use as setas para navegar e Enter para selecionar.</p>
    </div>}
  </div>;
}
