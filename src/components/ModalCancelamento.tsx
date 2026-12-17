import { useState } from 'react';
import { Dialog } from './ui/Dialog';
import { AlertTriangle } from 'lucide-react';

interface ModalCancelamentoProps {
  titulo: string;
  exclusao?: boolean;
  descricao?: string;
  onConfirmar: () => Promise<void>;
  onCancelar: () => void;
}

export function ModalCancelamento({ titulo, exclusao = false, descricao, onConfirmar, onCancelar }: ModalCancelamentoProps) {
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState('');

  const handleConfirmar = async () => {
    if (processando) return;
    try {
      setProcessando(true);
      setErro('');
      await onConfirmar();
    } catch (error) {
      setErro('Não foi possível concluir a operação.');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <Dialog busy={processando} onClose={onCancelar} titulo={titulo} largura="max-w-lg">
      <div className="space-y-5">
        <div className="flex items-start gap-4 rounded-xl bg-red-50 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
            <AlertTriangle size={20} className="text-red-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-red-900">Atenção: Esta ação não pode ser desfeita</h3>
            <p className="mt-1 text-sm text-red-700">
              {descricao || 'O cancelamento será registrado permanentemente no histórico da cobrança.'}
            </p>
          </div>
        </div>

        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <div className="flex gap-3 border-t border-stone-200 pt-5">
          <button
            type="button"
            onClick={onCancelar}
            disabled={processando}
            className="flex-1 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={processando}
            className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processando ? 'Processando...' : exclusao ? 'Confirmar exclusão' : 'Confirmar cancelamento'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
