import { tituloCobranca } from '../utils/camposEdicao';
import { DataNascimento } from './DataNascimento';
import { useState } from 'react';
import { Despesa } from '../types';
import { atualizarDespesa } from '../services/crudService';
import { dataCivilParaCampo, dataCivilParaDate } from '../utils/dataCivil';
import { pagoCentavos } from '../utils/financeiro';
import { Dialog } from './ui/Dialog';
import { ehMaterial } from '../utils/classificacaoCobranca';

export function ModalEditarCobranca({ despesa, onClose, onSaved }: { despesa: Despesa; onClose: () => void; onSaved: () => void }) {
  const material = ehMaterial(despesa);
  const [titulo, setTitulo] = useState(tituloCobranca(despesa));
  const [valor, setValor] = useState(despesa.valor.toFixed(2));
  const [data, setData] = useState(dataCivilParaCampo(despesa.dataVencimento));
  const [anoLetivo, setAnoLetivo] = useState(despesa.anoLetivo || data.slice(0, 4));
  const [observacoes, setObservacoes] = useState(despesa.observacoes || '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const campo = 'mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';
  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (salvando || !despesa.id) return;
    const valorNum = Number(valor);
    const centavos = Math.round(valorNum * 100);
    if (!titulo.trim() || !Number.isSafeInteger(centavos) || centavos <= 0 || Math.abs(valorNum * 100 - centavos) > 0.000001 || centavos < pagoCentavos(despesa)) { setErro('Informe um título e um valor válido, não inferior ao valor recebido.'); return; }
    setSalvando(true); setErro('');
    try {
      const resultado = await atualizarDespesa(despesa.id, { anoLetivo, titulo: titulo.trim(), valor: centavos / 100, dataVencimento: dataCivilParaDate(data), observacoes: observacoes.trim() });
      if (resultado.sucesso) onSaved(); else setErro(resultado.mensagem);
    } catch { setErro('Não foi possível salvar. Confira os dados e tente novamente.'); }
    finally { setSalvando(false); }
  };
  return <Dialog titulo={despesa.tipo === 'material' ? 'Editar material' : 'Editar cobrança'} onClose={onClose} busy={salvando} largura="max-w-lg"><form onSubmit={salvar} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
    <label className="block text-sm font-medium text-stone-700">Título<input value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={120} required className={campo} /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-stone-700">Ano letivo
        <input type="number" min="1000" max="9999" step="1" required value={anoLetivo} onChange={e => setAnoLetivo(e.target.value)} className={campo} />
      </label>
      <label className="block text-sm font-medium text-stone-700">Valor<input type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)} required className={campo} /></label>
    </div>
    <DataNascimento label="Vencimento" value={data} onChange={setData} required />
    <p className="text-xs text-stone-500">Recebido: {(pagoCentavos(despesa) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
    <label className="block text-sm font-medium text-stone-700">Observação <span className="text-xs font-normal text-stone-400">(opcional)</span><textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} maxLength={material ? 150 : undefined} rows={3} className={campo} />{material && <span className="mt-1 block text-right text-xs text-stone-400">{observacoes.length}/150</span>}</label>
    {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
    <div className="flex justify-end gap-2 border-t border-stone-100 pt-4"><button type="button" onClick={onClose} disabled={salvando} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50">Cancelar</button><button type="submit" disabled={salvando} className="rounded-xl bg-fisk-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-fisk-700 disabled:opacity-50">{salvando ? 'Salvando...' : 'Salvar alterações'}</button></div>
  </form></Dialog>;
}
