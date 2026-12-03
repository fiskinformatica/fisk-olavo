interface ModalConfirmacaoProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  titulo: string;
  mensagem: string;
  tipo?: 'danger' | 'warning' | 'info';
  loading?: boolean;
  textoBotaoConfirmar?: string;
  textoBotaoCancelar?: string;
}

export function ModalConfirmacao({
  isOpen,
  onClose,
  onConfirm,
  titulo,
  mensagem,
  tipo = 'danger',
  loading = false,
  textoBotaoConfirmar = 'Confirmar',
  textoBotaoCancelar = 'Cancelar',
}: ModalConfirmacaoProps) {
  if (!isOpen) return null;

  const cores = {
    danger: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      icon: 'text-red-600',
      button: 'bg-red-600 hover:bg-red-700',
    },
    warning: {
      bg: 'bg-yellow-50',
      border: 'border-yellow-200',
      icon: 'text-yellow-600',
      button: 'bg-yellow-600 hover:bg-yellow-700',
    },
    info: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      icon: 'text-blue-600',
      button: 'bg-blue-600 hover:bg-blue-700',
    },
  };

  const corAtual = cores[tipo];

  return (
    <div className="fixed inset-0 bg-stone-950/35 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-stone-200 bg-white shadow-[0_18px_50px_-25px_rgba(28,25,23,0.35)]">
        <div className={`p-6 border-b ${corAtual.border}`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full ${corAtual.bg} flex items-center justify-center`}>
              <svg
                className={`w-6 h-6 ${corAtual.icon}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {tipo === 'danger' && (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                )}
                {tipo === 'warning' && (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                )}
                {tipo === 'info' && (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                )}
              </svg>
            </div>
            <h2 className="text-base font-semibold text-stone-900">{titulo}</h2>
          </div>
        </div>

        <div className="p-6">
          <p className="text-neutral-600">{mensagem}</p>
        </div>

        <div className="p-6 bg-stone-50 rounded-b-2xl flex gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50"
          >
            {textoBotaoCancelar}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-xl px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 ${corAtual.button}`}
          >
            {loading ? 'Processando...' : textoBotaoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
