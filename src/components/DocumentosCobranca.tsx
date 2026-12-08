import { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Despesa } from '../types';

export function DocumentosCobranca({ despesa, boleto, onChange }: { despesa: Despesa; boleto: boolean; onChange: (campo: 'notaFiscalEmitida' | 'boletoEmitido', valor: boolean) => void }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const alterar = async (campo: 'notaFiscalEmitida' | 'boletoEmitido', valor: boolean) => {
    if (!despesa.id || salvando) return;
    setSalvando(true); setErro('');
    try {
      await updateDoc(doc(db, 'despesas', despesa.id), { [campo]: valor, atualizadoEm: serverTimestamp() });
      onChange(campo, valor);
    } catch {
      setErro('Não foi possível salvar. Tente novamente.');
    } finally { setSalvando(false); }
  };
  const item = (campo: 'notaFiscalEmitida' | 'boletoEmitido', texto: string) => <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-stone-700"><input type="checkbox" className="h-4 w-4 accent-fisk-600" checked={despesa[campo] === true} disabled={salvando} onChange={e => void alterar(campo, e.target.checked)} />{texto}</label>;
  return <div className="space-y-2">{item('notaFiscalEmitida', 'Nota fiscal emitida')}{boleto && item('boletoEmitido', 'Boleto emitido')}{erro && <p role="alert" className="max-w-40 whitespace-normal text-xs text-red-700">{erro}</p>}</div>;
}
