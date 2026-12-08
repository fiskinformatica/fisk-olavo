import { Despesa } from '../types';
import { ehMaterial } from '../utils/classificacaoCobranca';

export function SituacaoDocumentos({ despesa }: { despesa: Despesa }) {
  if (despesa.tipo !== 'mensalidade' && !ehMaterial(despesa)) return <span className="text-xs text-stone-400">—</span>;
  const indicador = (nome: string, emitido: boolean, feminino = false) => <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${emitido ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'}`}><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${emitido ? 'bg-emerald-500' : 'bg-stone-400'}`} />{nome}: {emitido ? '' : 'não '}{feminino ? 'emitida' : 'emitido'}</span>;
  return <div className="flex flex-wrap gap-1.5">{indicador('Nota fiscal', despesa.notaFiscalEmitida === true, true)}{despesa.tipo === 'mensalidade' && indicador('Boleto', despesa.boletoEmitido === true)}</div>;
}
