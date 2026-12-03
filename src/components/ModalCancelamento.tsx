import { useState } from 'react';
import { Dialog } from './ui/Dialog';
import { AlertTriangle } from 'lucide-react';

interface ModalCancelamentoProps {
  titulo: string;
  descricao?: string;
  onConfirmar: (motivo: string) => Promise<void>;
  onCancelar: () => void;
}

export function ModalCancelamento({ titulo, descricao, onConfirmar, onCancelar }: ModalCancelamentoProps) {
  const [motivo, setMotivo] = useState('');
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState('');

  const handleConfirmar = async () => {
    if (!motivo.trim()) {
      setErro('Informe o motivo do cancelamento');
      return;
    }

    if (motivo.trim().length < 10) {
      setErro('O motivo deve ter pelo menos 10 caracteres');
      return;
    }

    try {
      setProcessando(true);
      setErro('');
      await onConfirmar(motivo.trim());
    } catch (error) {
      setErro('Erro ao processar cancelamento');
    } finally {
      setProcessando(false);
    }
  };

  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-red-600 focus:bg-white focus:ring-4 focus:ring-red-600/10';
  const rotulo = 'mb-1.5 block text-sm font-medium text-stone-700';

  return (
    <Dialog onClose={onCancelar} titulo={titulo} largura="max-w-lg">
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

        <div>
          <label htmlFor="motivo-cancelamento" className={rotulo}>
            Motivo do cancelamento *
          </label>
          <textarea
            id="motivo-cancelamento"
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
              setErro('');
            }}
            rows={4}
            placeholder="Descreva o motivo do cancelamento desta cobrança..."
            className={campo}
            disabled={processando}
            autoFocus
          />
          {erro && (
            <p className="mt-1.5 text-xs text-red-700">{erro}</p>
          )}
          <p className="mt-1.5 text-xs text-stone-500">
            {motivo.trim().length} caracteres (mínimo 10)
          </p>
        </div>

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
            disabled={processando || !motivo.trim() || motivo.trim().length < 10}
            className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processando ? 'Cancelando...' : 'Confirmar cancelamento'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
