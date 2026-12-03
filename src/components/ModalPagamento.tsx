import { useState } from 'react';
import { Despesa, MetodoPagamento } from '../types';
import { registrarPagamento } from '../services/pagamentosService';
import { dataSaoPaulo, pagoCentavos, saldoCentavos } from '../utils/financeiro';
import { CircleDollarSign, X } from 'lucide-react';

export function ModalPagamento({ despesa, aluno, responsavel, usuarioId, onClose, onSaved }: { despesa: Despesa; aluno: string; responsavel: string; usuarioId: string; onClose: () => void; onSaved: () => void }) {
  const [valor, setValor] = useState((saldoCentavos(despesa) / 100).toFixed(2));
  const [data, setData] = useState(dataSaoPaulo(new Date()));
  const [metodo, setMetodo] = useState<MetodoPagamento>('pix');
  const [observacoes, setObservacoes] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (salvando || !despesa.id) return;
    setSalvando(true); setErro('');
    try {
      const resultado = await registrarPagamento(despesa.id, Number(valor), metodo, new Date(`${data}T12:00:00-03:00`), observacoes, usuarioId);
      if (resultado.sucesso) onSaved(); else setErro(resultado.mensagem);
    } finally { setSalvando(false); }
  };
  const campo = 'mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  return <div className="fixed inset-0 z-[100] bg-stone-950/35 flex items-center justify-center p-4" role="presentation">
    <section role="dialog" aria-modal="true" aria-labelledby="titulo-pagamento" className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_18px_50px_-25px_rgba(28,25,23,0.35)] sm:p-6">
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-fisk-600"><CircleDollarSign size={18} /></span><div className="min-w-0 flex-1"><h2 id="titulo-pagamento" className="text-base font-semibold text-stone-900">Registrar pagamento</h2><p className="mt-0.5 text-sm text-stone-500">{responsavel} · {aluno}</p></div><button type="button" onClick={onClose} disabled={salvando} aria-label="Fechar" className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-50"><X size={18} /></button></div>
      <div className="mt-5 rounded-xl bg-stone-50 px-4 py-3"><p className="text-sm font-medium text-stone-800">{despesa.titulo || 'Cobrança'} · {despesa.referencia}</p><p className="mt-1 text-xs leading-relaxed text-stone-500">Valor: R$ {despesa.valor.toFixed(2)} · Recebido: R$ {(pagoCentavos(despesa) / 100).toFixed(2)} · Saldo: R$ {(saldoCentavos(despesa) / 100).toFixed(2)}</p></div>
      <form onSubmit={submit} className="space-y-3 mt-5">
        <label className="block text-sm">Valor recebido<input className={campo} type="number" step="0.01" min="0.01" max={saldoCentavos(despesa) / 100} required value={valor} onChange={e => setValor(e.target.value)} /></label>
        <label className="block text-sm">Data do pagamento<input className={campo} type="date" required max={dataSaoPaulo(new Date())} value={data} onChange={e => setData(e.target.value)} /></label>
        <label className="block text-sm">Forma de pagamento<select className={campo} value={metodo} onChange={e => setMetodo(e.target.value as MetodoPagamento)}><option value="pix">PIX</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="transferencia">Transferência</option><option value="boleto">Boleto</option><option value="link">Link</option><option value="outros">Outros</option></select></label>
        <label className="block text-sm">Observações<textarea className={campo} rows={2} value={observacoes} onChange={e => setObservacoes(e.target.value)} /></label>
        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} disabled={salvando} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50 disabled:opacity-50">Cancelar</button><button type="submit" disabled={salvando} className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">{salvando ? 'Salvando…' : 'Confirmar pagamento'}</button></div>
      </form>
    </section>
  </div>;
}
