import { preencherEdicao, camposComuns, alteracoesEdicao, type Rascunho } from '../utils/camposEdicao';
import { Dialog } from './ui/Dialog';
import { DataNascimento } from '../components/DataNascimento';
import { useState } from 'react';
import { aceitaBaixa } from '../utils/parcelas';
import type { Cobranca } from '../utils/parcelas';
import { MetodoPagamento } from '../types';
import { registrarPagamento } from '../services/pagamentosService';
import { pagoCentavos, saldoCentavos } from '../utils/financeiro';
import { editarLote } from '../services/edicaoLoteService';

export function BaixaEmLote({ processando, setProcessando, foraDaPagina, despesas, usuarioId, onSaved, selecionar, loading, editando, setEditando }: { processando: boolean; setProcessando: (valor: boolean) => void; foraDaPagina: number; editando: boolean; setEditando: (valor: boolean) => void; selecionar: (ids: string[]) => void; loading: boolean; despesas: Cobranca[]; usuarioId: string; onSaved: (idsConcluidos?: string[]) => void }) {
  const [metodo, setMetodo] = useState<MetodoPagamento>('pix');
  const [data, setData] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const [recebendo, setRecebendo] = useState(false);
  const [resultado, setResultado] = useState('');
  const [edicao, setEdicao] = useState<Rascunho>({});
  const atuais = camposComuns(editando ? despesas : []);
  const atualizar = (campo: keyof Rascunho, valor: string) => {
    setEdicao(anterior => ({ ...anterior, [campo]: valor }));
    setResultado('');
  };
  const campos = preencherEdicao(editando ? despesas : [], edicao);
  const campoEdicao = 'mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const rotulo = 'block text-sm font-medium text-stone-700';
  const [deslocamento, setDeslocamento] = useState('0');
  const fecharEdicao = () => {
    setResultado('');
    setEditando(false);
    setEdicao({});
    setDeslocamento('0');

  };
  const editar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!despesas.length || processando) return;
    const meses = Number(deslocamento);
    if (!meses && !campos.vencimento) { setResultado('Informe uma data válida.'); return; }
    if (!campos.titulo.trim()) { setResultado('Informe o título.'); return; }
    const alteracoes = alteracoesEdicao(atuais, edicao, meses, false);
    const { valor } = alteracoes;
    if (!Number.isInteger(meses) || (valor !== undefined && (!Number.isFinite(valor) || valor <= 0))) {
      setResultado('Confira o valor e a quantidade de meses.');
      return;
    }
    setProcessando(true); setResultado('');
    const falhas: string[] = [];
    const concluidos: string[] = [];
    const ids = despesas.flatMap(despesa => despesa.id ? [despesa.id] : []);
    try {
      const resposta = await editarLote(ids, alteracoes);
      concluidos.push(...resposta.alteradas);
      falhas.push(...resposta.falhas);
    } catch (erro) {
      falhas.push(erro instanceof Error ? erro.message : 'Não foi possível iniciar a edição.');
    }
    if (!falhas.length) fecharEdicao();
    setResultado(`${concluidos.length} cobrança(s) atualizada(s).${falhas.length ? ` ${falhas.join('; ')}` : ''}`);
    setProcessando(false);
    onSaved(concluidos);
  };
  const baixar = async () => {
    if (!abertas.length || processando || loading) return;
    const pagamento = new Date(`${data}T12:00:00-03:00`);
    const forma = metodo.replace(/_/g, ' ').toUpperCase();
    if (!window.confirm(`Confirmar baixa de ${abertas.length} parcela(s) no total de ${moeda(saldo)} por ${forma} em ${data.split('-').reverse().join('/')}?\nConfirme que os pagamentos foram recebidos.`)) return;
    setRecebendo(false);
    setProcessando(true);
    const falhas: string[] = [];
    const concluidos: string[] = [];
    for (const d of abertas) {
      setResultado(`Registrando ${concluidos.length + falhas.length + 1} de ${abertas.length}…`);
      try {
        const resposta = await registrarPagamento(d.id!, saldoCentavos(d) / 100, metodo, pagamento, '', usuarioId, true);
        if (resposta.sucesso) concluidos.push(d.id!);
        else falhas.push(`${descricao(d)}: ${resposta.mensagem}`);
      } catch {
        falhas.push(`${descricao(d)}: confira o histórico antes de tentar novamente.`);
      }
    }
    setResultado(`${concluidos.length} cobrança(s) quitada(s). ${falhas.join('; ')}`);
    setProcessando(false);
    onSaved(concluidos);
  };
  const campo = 'h-10 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm text-stone-800 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const abertas = despesas.filter(aceitaBaixa);
  const saldo = abertas.reduce((total, d) => total + saldoCentavos(d), 0) / 100;
  const moeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const descricao = (d: Cobranca) => [d.aluno?.nomeCompleto || d.alunoId, d.responsavel?.nomeCompleto, d.titulo || d.tipo, d.dataVencimento.toLocaleDateString('pt-BR', {timeZone:'America/Sao_Paulo'})].filter(Boolean).join(' · ');
  return (
    <>
      <fieldset disabled={loading || processando} className="m-0 min-w-0 border-0 p-0">
      {despesas.length > 0 && <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2 text-sm">
        <span className="font-medium text-stone-800">{despesas.length} selecionada{despesas.length === 1 ? '' : 's'} · {moeda(saldo)} em aberto{foraDaPagina > 0 && <span className="text-stone-500"> · {foraDaPagina} fora desta página</span>}</span>
        <button type="button" onClick={() => { selecionar([]); setResultado(''); }} className="mr-auto px-2 py-1.5 text-xs text-stone-600 hover:underline">Limpar seleção</button>
        <button type="button" onClick={() => { setResultado(''); setEditando(true); }} className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium hover:bg-stone-100">Editar selecionadas</button>
        {!!abertas.length && <button type="button" onClick={() => { setResultado(''); setMetodo(abertas.every(d => d.boletoEmitido) ? 'boleto' : 'pix'); setRecebendo(true); }} className="rounded-lg bg-fisk-600 px-3 py-1.5 font-medium text-white hover:bg-fisk-700">Dar baixa ({abertas.length})</button>}
      </div>}
      {recebendo && <Dialog titulo="Dar baixa nas parcelas" onClose={() => setRecebendo(false)} largura="max-w-lg">
        <div className="space-y-4">
      {abertas.length > 0 && <details className="mb-3 text-sm">
        <summary className="cursor-pointer font-medium">Conferir {abertas.length} parcela(s) em aberto · {moeda(saldo)}</summary>
        <ul className="mt-2 max-h-52 divide-y overflow-auto">{abertas.map(d => <li className="flex justify-between gap-3 py-2" key={d.id}>{descricao(d)} <strong>{moeda(saldoCentavos(d) / 100)}</strong></li>)}</ul>
      </details>}
      {despesas.length > abertas.length && <p className="mb-2 text-sm text-amber-800">{despesas.length - abertas.length} cobrança(s) sem saldo disponível ou com inconsistências serão ignoradas na baixa.</p>}

        <div className="w-full"><DataNascimento label="Data do pagamento" value={data} onChange={setData} required /></div>
        <label className="block text-sm font-medium text-stone-700">Forma de pagamento<select value={metodo} onChange={e => setMetodo(e.target.value as MetodoPagamento)} className={`${campo} mt-1.5`}><option value="boleto">Boleto</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="dinheiro">Dinheiro</option><option value="link">Link</option><option value="outros">Outros</option><option value="pix">PIX</option><option value="transferencia">Transferência</option></select></label>
        <button type="button" onClick={() => void baixar()} disabled={editando || !abertas.length || !data || processando} className="inline-flex w-full h-10 items-center justify-center rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white transition hover:bg-fisk-700 disabled:cursor-not-allowed disabled:opacity-50">{processando ? 'Registrando...' : 'Dar baixa nas selecionadas'}</button>

        </div>
      </Dialog>}
      {editando && <Dialog titulo={`Editar selecionadas (${despesas.length})`} onClose={fecharEdicao} busy={processando || loading} largura="max-w-lg">
        <form onSubmit={editar} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <label className={rotulo}>Título
            <input value={campos.titulo} onChange={e => atualizar('titulo', e.target.value)} maxLength={120} required className={campoEdicao} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={rotulo}>Ano letivo
              <input type="number" min="1000" max="9999" required value={campos.ano} onChange={e => atualizar('ano', e.target.value)} className={campoEdicao} />
            </label>
            <label className={rotulo}>Valor
              <input type="number" min="0.01" step="0.01" required value={campos.valor} onChange={e => atualizar('valor', e.target.value)} className={campoEdicao} />
            </label>
          </div>
          {deslocamento === '0' && <DataNascimento label="Vencimento" value={campos.vencimento} onChange={valor => atualizar('vencimento', valor)} required />}
          <p className="text-xs text-stone-500">Recebido no total: {moeda(despesas.reduce((soma, d) => soma + pagoCentavos(d), 0) / 100)}</p>
          <label className={rotulo}>Observação <span className="text-xs font-normal text-stone-400">(opcional)</span>
            <textarea value={campos.observacoes} onChange={e => atualizar('observacoes', e.target.value)} rows={3} className={campoEdicao} />
          </label>
          <details className="text-xs text-stone-600">
            <summary className="cursor-pointer font-medium">Deslocar vencimentos{deslocamento !== '0' && ` (${deslocamento} meses)`}</summary>
            <select aria-label="Deslocar vencimentos" value={deslocamento} onChange={e => { setDeslocamento(e.target.value); setEdicao(anterior => ({ ...anterior, vencimento: undefined })); }} className={`${campo} mt-1.5`}><option value="0">Sem deslocamento</option>{Array.from({ length: 24 }, (_, i) => i < 12 ? i - 12 : i - 11).map(mes => <option key={mes} value={mes}>{mes > 0 ? `Avançar ${mes}` : `Voltar ${Math.abs(mes)}`} {Math.abs(mes) === 1 ? 'mês' : 'meses'}</option>)}</select>
          </details>
        <details className="text-xs text-stone-600">
          <summary className="cursor-pointer font-medium">Conferir as parcelas selecionadas ({despesas.length})</summary>
          <ul className="mt-2 max-h-40 divide-y overflow-auto">
            {despesas.map(d => <li key={d.id} className="py-2">{descricao(d)} · Ano letivo {d.anoLetivo} · {moeda(d.valor)}{d.observacoes && <p className="text-xs text-stone-500">{d.observacoes}</p>}</li>)}
          </ul>
        </details>

          {resultado && <p role="status" className="text-sm text-stone-600">{resultado}</p>}
          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button type="button" onClick={fecharEdicao} disabled={processando} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50">Cancelar</button>
            <button type="submit" disabled={processando} className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">{processando ? 'Salvando...' : 'Salvar alterações'}</button>
          </div>
        </form>
      </Dialog>}
      </fieldset>
      {!editando && resultado && <p role="status" className="px-4 py-2 text-sm text-stone-600">{resultado}</p>}
    </>
  );
}
