import { useEffect, useId, useState } from 'react';
import { dataCivilParaDate } from '../utils/dataCivil';

export function DataNascimento({ value, onChange, required = false, id, label = 'Data de nascimento' }: { value: string; onChange: (valor: string) => void; required?: boolean; id?: string; label?: string }) {
  const automaticId = useId();
  const campoId = id || automaticId;
  const [texto, setTexto] = useState(value ? value.split('-').reverse().join('/') : '');
  const [modo, setModo] = useState<'digitar' | 'selecionar'>('digitar');
  const [dia, setDia] = useState(value.slice(8, 10));
  const [mes, setMes] = useState(value.slice(5, 7));
  const [ano, setAno] = useState(value.slice(0, 4));

  useEffect(() => {
    if (value) { setTexto(value.split('-').reverse().join('/')); setDia(value.slice(8, 10)); setMes(value.slice(5, 7)); setAno(value.slice(0, 4)); }
  }, [value]);

  const atualizar = (d: string, m: string, a: string) => {
    setDia(d); setMes(m); setAno(a);
    const iso = `${a}-${m}-${d}`;
    try { dataCivilParaDate(iso); onChange(iso); } catch { onChange(''); }
  };
  const alterarTexto = (valor: string) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 8);
    const formatado = [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4, 8)].filter(Boolean).join('/');
    setTexto(formatado);
    atualizar(digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4, 8));
  };
  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-fisk-600 focus:ring-4 focus:ring-fisk-600/10';
  const anoAtual = new Date().getFullYear();
  const primeiroAno = Math.min(anoAtual - 130, Number(ano) || anoAtual);
  const ultimoAno = Math.max(anoAtual + 20, Number(ano) || anoAtual);
  return <div className="min-w-0">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><label htmlFor={campoId} className="text-sm font-medium text-stone-700">{label}{required ? ' *' : ''}</label><button type="button" onClick={() => { if (modo === 'digitar') { const anoSelecionado = ano || String(anoAtual); if (!value) atualizar(dia, mes, anoSelecionado); setModo('selecionar'); } else setModo('digitar'); }} className="text-left text-xs font-medium leading-5 text-fisk-700 hover:underline">{modo === 'digitar' ? 'Selecionar dia, mês e ano' : 'Digitar data'}</button></div>
    {modo === 'digitar' ? <input id={campoId} type="text" inputMode="numeric" autoComplete={label === 'Data de nascimento' ? 'bday' : 'off'} placeholder="DD/MM/AAAA" value={texto} onChange={e => alterarTexto(e.target.value)} required={required} pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" title="Informe uma data válida no formato DD/MM/AAAA" aria-invalid={texto.length === 10 && !value} className={campo} /> : <div className="flex flex-wrap gap-2">
      <select id={campoId} aria-label={`Dia: ${label}`} value={dia} onChange={e => atualizar(e.target.value, mes, ano)} required={required} className={`${campo} min-w-[5rem] flex-1`}><option value="">Dia</option>{Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map(d => <option key={d}>{d}</option>)}</select>
      <select aria-label={`Mês: ${label}`} value={mes} onChange={e => atualizar(dia, e.target.value, ano)} required={required} className={`${campo} min-w-[9rem] flex-[2]`}><option value="">Mês</option>{['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select>
      <select aria-label={`Ano: ${label}`} value={ano} onChange={e => atualizar(dia, mes, e.target.value)} required={required} className={`${campo} min-w-[6rem] flex-1`}><option value="">Ano</option>{Array.from({ length: ultimoAno - primeiroAno + 1 }, (_, i) => String(primeiroAno + i)).map(a => <option key={a}>{a}</option>)}</select>
    </div>}
    {((texto.length === 10 && !value && modo === 'digitar') || (modo === 'selecionar' && dia && mes && ano && !value)) && <p role="alert" className="mt-1 text-xs text-red-700">Informe uma data válida.</p>}
  </div>;
}
