import { useEffect } from 'react';
import { Despesa } from '../types';
import { useNavigate } from 'react-router-dom';

interface MiniModalDespesaProps {
  despesa: Despesa | null;
  mes: string;
  anoLetivo: string;
  onClose: () => void;
}

export default function MiniModalDespesa({
  despesa,
  mes,
  anoLetivo,
  onClose,
}: MiniModalDespesaProps) {
  const navigate = useNavigate();

  const MESES_NOMES: { [key: string]: string } = {
    '01': 'Janeiro',
    '02': 'Fevereiro',
    '03': 'Março',
    '04': 'Abril',
    '05': 'Maio',
    '06': 'Junho',
    '07': 'Julho',
    '08': 'Agosto',
    '09': 'Setembro',
    '10': 'Outubro',
    '11': 'Novembro',
    '12': 'Dezembro',
  };

  // Fechar com ESC
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  if (!despesa) {
    // Mensalidade não lançada ainda
    return (
      <div
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-lg shadow-2xl p-6 max-w-md w-full mx-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {MESES_NOMES[mes]}/{anoLetivo}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
            >
              ×
            </button>
          </div>

          <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <div className="text-gray-500 text-sm mb-4">
              Mensalidade não lançada
            </div>
            <p className="text-gray-600 text-xs">
              Esta mensalidade ainda não foi criada no sistema.
              Use o lançamento em massa para criar.
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => {
                navigate('/financeiro/lancamento-mensalidades');
                onClose();
              }}
              className="flex-1 bg-fisk-500 text-white px-4 py-2 rounded-lg hover:bg-fisk-600 transition-colors text-sm font-medium"
            >
              Lançar Mensalidade
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const formatValor = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(valor);
  };

  const formatData = (data: Date) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(data);
  };

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'pago':
        return {
          color: 'bg-green-100 text-green-800 border-green-300',
          label: 'Pago',
          icon: '✓',
        };
      case 'atrasado':
        return {
          color: 'bg-red-100 text-red-800 border-red-300',
          label: 'Atrasado',
          icon: '!',
        };
      case 'pendente':
      default:
        return {
          color: 'bg-yellow-100 text-yellow-800 border-yellow-300',
          label: 'Pendente',
          icon: '○',
        };
    }
  };

  const statusInfo = getStatusInfo(despesa.status);

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-2xl p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Mensalidade {MESES_NOMES[mes]}/{anoLetivo}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Informações da Despesa */}
        <div className="space-y-3 mb-6">
          {/* Status */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 w-24">Status:</span>
            <span
              className={`${statusInfo.color} px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1`}
            >
              <span>{statusInfo.icon}</span>
              <span>{statusInfo.label}</span>
            </span>
          </div>

          {/* Valor */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 w-24">Valor:</span>
            <span className="text-lg font-bold text-gray-900">
              {formatValor(despesa.valor)}
            </span>
          </div>

          {/* Vencimento */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 w-24">Vencimento:</span>
            <span className="text-sm text-gray-900">
              {formatData(despesa.dataVencimento)}
            </span>
          </div>

          {/* Referência */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 w-24">Referência:</span>
            <span className="text-sm text-gray-500 font-mono">
              {despesa.referencia}
            </span>
          </div>
        </div>

        {/* Ações */}
        <div className="flex gap-3">
          {despesa.status === 'pendente' || despesa.status === 'atrasado' ? (
            <>
              <button
                onClick={() => {
                  navigate(`/financeiro/despesas/${despesa.id}/pagar`);
                  onClose();
                }}
                className="flex-1 bg-fisk-500 text-white px-4 py-2 rounded-lg hover:bg-fisk-600 transition-colors text-sm font-medium"
              >
                Pagar Agora
              </button>
              <button
                onClick={() => {
                  navigate('/financeiro/despesas');
                  onClose();
                }}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
              >
                Ver Detalhes
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  navigate('/financeiro/despesas');
                  onClose();
                }}
                className="flex-1 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
              >
                Ver Detalhes
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
              >
                Fechar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
