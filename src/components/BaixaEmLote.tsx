import { DataNascimento } from '../components/DataNascimento';
import { useState } from 'react';
import { Despesa, MetodoPagamento } from '../types';
import { registrarPagamento } from '../services/pagamentosService';
import { inconsistenciaFinanceira, saldoCentavos } from '../utils/financeiro';
import { editarLote } from '../services/edicaoLoteService';

export function BaixaEmLote({ despesas, usuarioId, onSaved }: { despesas: Despesa[]; usuarioId: string; onSaved: (idsConcluidos?: string[]) => void }) {
  const [metodo, setMetodo] = useState<MetodoPagamento>('pix');
  const [data, setData] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const [processando, setProcessando] = useState(false);
  const [resultado, setResultado] = useState('');
  const [editando, setEditando] = useState(false);
  const [novoValor, setNovoValor] = useState('');
  const [deslocamento, setDeslocamento] = useState('0');
  const editar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!despesas.length || processando) return;
    const meses = Number(deslocamento);
    const valor = novoValor === '' ? undefined : Number(novoValor);
    if (!Number.isInteger(meses) || (valor === undefined && meses === 0) || (valor !== undefined && (!Number.isFinite(valor) || valor <= 0))) {
      setResultado('Informe um valor válido ou uma quantidade de meses diferente de zero.');
      return;
    }
    setProcessando(true); setResultado('');
    const falhas: string[] = [];
    const concluidos: string[] = [];
    const ids = despesas.flatMap(despesa => despesa.id ? [despesa.id] : []);
    try {
      const resposta = await editarLote(ids, valor, meses);
      concluidos.push(...resposta.alteradas);
      falhas.push(...resposta.falhas);
    } catch (erro) {
      falhas.push(erro instanceof Error ? erro.message : 'N?o foi poss?vel iniciar a edi??o.');
    }
    setResultado(`${concluidos.length} cobrança(s) atualizada(s).${falhas.length ? ` ${falhas.join('; ')}` : ''}`);
    setProcessando(false);
    if (!falhas.length) { setEditando(false); setNovoValor(''); setDeslocamento('0'); }
    onSaved(concluidos);
  };
  const baixar = async () => {
    if (!despesas.length || processando) return;
    setProcessando(true); setResultado('');
    const falhas: string[] = [];
    let sucesso = 0;
    for (const despesa of despesas) {
      if (!despesa.id) continue;
      if (despesa.status === 'cancelado' || despesa.status === 'pago' || inconsistenciaFinanceira(despesa) || saldoCentavos(despesa) <= 0) {
        falhas.push(`${despesa.titulo || 'Cobrança'} (${despesa.id}): não possui saldo disponível para baixa ou precisa de revisão`);
        continue;
      }
      const resposta = await registrarPagamento(despesa.id, saldoCentavos(despesa) / 100, metodo, new Date(`${data}T12:00:00-03:00`), '', usuarioId);
      if (resposta.sucesso) sucesso++; else falhas.push(`${despesa.titulo || 'Cobrança'} (${despesa.id}): ${resposta.mensagem}`);
    }
    setResultado(`${sucesso} cobrança(s) quitada(s).${falhas.length ? ` Falhas: ${falhas.join('; ')}` : ''}`);
    setProcessando(false); onSaved();
  };
  const campo = 'h-10 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const saldo = despesas.reduce((total, despesa) => total + (despesa.status !== 'cancelado' && !inconsistenciaFinanceira(despesa) ? saldoCentavos(despesa) : 0), 0) / 100;
  return (
    <div className="border-b border-stone-100 bg-stone-50/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[180px] flex-1 pb-1">
          <p className="text-sm font-semibold text-stone-800">Ações em lote</p>
          <p className="mt-1 text-xs text-stone-500">{despesas.length} selecionada(s) · saldo {saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
        </div>
        <div className="w-full sm:w-80"><DataNascimento label="Data do pagamento" value={data} onChange={setData} required /></div>
        <label className="text-xs font-semibold text-stone-500">Forma de pagamento<select value={metodo} onChange={e => setMetodo(e.target.value as MetodoPagamento)} className={`${campo} mt-1.5`}><option value="pix">PIX</option><option value="boleto">Boleto</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="transferencia">Transferência</option><option value="link">Link</option><option value="outros">Outros</option></select></label>
        <button type="button" onClick={() => void baixar()} disabled={!despesas.length || !data || processando} className="inline-flex h-10 items-center justify-center rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white transition hover:bg-fisk-700 disabled:cursor-not-allowed disabled:opacity-50">{processando ? 'Registrando...' : 'Dar baixa nas selecionadas'}</button>
        <button type="button" onClick={() => setEditando(!editando)} disabled={!despesas.length || processando} className="inline-flex h-10 items-center justify-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50">Editar selecionadas</button>
      </div>
      {editando && <form onSubmit={editar} className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
        <p className="text-sm font-semibold text-stone-800">Editar {despesas.length} cobrança(s)</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-stone-500">Novo valor por cobrança (opcional)<input type="number" min="0.01" step="0.01" value={novoValor} onChange={e => setNovoValor(e.target.value)} placeholder="Manter valor atual" className={`${campo} mt-1.5`} /></label>
          <label className="text-xs font-semibold text-stone-500">Alterar mês de vencimento<select value={deslocamento} onChange={e => setDeslocamento(e.target.value)} className={`${campo} mt-1.5`}><option value="0">Manter meses atuais</option>{Array.from({ length: 24 }, (_, i) => i < 12 ? i - 12 : i - 11).map(mes => <option key={mes} value={mes}>{mes > 0 ? `Avançar ${mes}` : `Voltar ${Math.abs(mes)}`} {Math.abs(mes) === 1 ? 'mês' : 'meses'}</option>)}</select></label>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-stone-500">O valor é aplicado a cada cobrança. Ao alterar os meses, os vencimentos são deslocados mantendo o dia, quando possível.</p>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setEditando(false)} disabled={processando} className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50">Cancelar</button><button type="submit" disabled={processando} className="rounded-xl bg-fisk-600 px-4 py-2 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">{processando ? 'Salvando...' : 'Salvar alterações'}</button></div>
      </form>}
      {resultado && <p role="status" className="mt-3 text-sm text-stone-600">{resultado}</p>}
    </div>
  );
}
