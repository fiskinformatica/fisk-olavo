import { dataCivilParaCampo } from '../utils/dataCivil';
import { useState } from 'react';
import { Despesa } from '../types';

interface TimelineMensalidadesProps {
  despesas: Despesa[];
  anoLetivo: string;
  onMesClick?: (despesa: Despesa | null, mes: string) => void;
  compact?: boolean;
}

const MESES = [
  { num: '01', nome: 'JAN' },
  { num: '02', nome: 'FEV' },
  { num: '03', nome: 'MAR' },
  { num: '04', nome: 'ABR' },
  { num: '05', nome: 'MAI' },
  { num: '06', nome: 'JUN' },
  { num: '07', nome: 'JUL' },
  { num: '08', nome: 'AGO' },
  { num: '09', nome: 'SET' },
  { num: '10', nome: 'OUT' },
  { num: '11', nome: 'NOV' },
  { num: '12', nome: 'DEZ' },
];

export default function TimelineMensalidades({
  despesas,
  anoLetivo,
  onMesClick,
  compact = false,
}: TimelineMensalidadesProps) {
  const [hoveredMes, setHoveredMes] = useState<string | null>(null);

  // Agrupar por mês de vencimento
  const despesasPorMes = new Map<string, Despesa>();
  despesas
    .filter((d) => d.tipo === 'mensalidade' && d.anoLetivo === anoLetivo)
    .forEach((despesa) => {
      const mes = dataCivilParaCampo(despesa.dataVencimento).slice(5, 7);
      despesasPorMes.set(mes, despesa);
    });

  const getStatusMes = (mes: string): { color: string; icon: string; label: string } => {
    const despesa = despesasPorMes.get(mes);
    
    if (!despesa) {
      return {
        color: 'bg-gray-300 text-gray-500 border-gray-200',
        icon: '-',
        label: 'Não lançado',
      };
    }

    switch (despesa.status) {
      case 'pago':
        return {
          color: 'bg-green-500 text-white border-green-600',
          icon: '✓',
          label: 'Pago',
        };
      case 'atrasado':
        return {
          color: 'bg-red-500 text-white border-red-600',
          icon: '!',
          label: 'Atrasado',
        };
      case 'pendente':
      default:
        return {
          color: 'bg-yellow-500 text-white border-yellow-600',
          icon: '○',
          label: 'Pendente',
        };
    }
  };

  const handleMesClick = (mes: string) => {
    if (onMesClick) {
      const despesa = despesasPorMes.get(mes) || null;
      onMesClick(despesa, mes);
    }
  };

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

  const circleSize = compact ? 'w-7 h-7 text-[9px]' : 'w-10 h-10 text-xs';
  const labelSize = compact ? 'text-[9px]' : 'text-[10px]';
  const gap = compact ? 'gap-1' : 'gap-2';

  return (
    <div className="w-full">
      {/* Timeline */}
      <div className={`flex flex-wrap ${gap} items-start justify-start`}>
        {MESES.map(({ num, nome }) => {
          const status = getStatusMes(num);
          const despesa = despesasPorMes.get(num);
          const isHovered = hoveredMes === num;

          return (
            <div
              key={num}
              className="flex flex-col items-center"
              onMouseEnter={() => setHoveredMes(num)}
              onMouseLeave={() => setHoveredMes(null)}
            >
              {/* Círculo do status */}
              <button
                onClick={() => handleMesClick(num)}
                className={`
                  ${circleSize}
                  ${status.color}
                  rounded-full
                  flex items-center justify-center
                  font-semibold
                  border-2
                  transition-all duration-200
                  ${onMesClick ? 'cursor-pointer hover:scale-110 hover:shadow-lg' : 'cursor-default'}
                `}
                aria-label={`${nome} - ${status.label}`}
                title={despesa ? `${nome}: ${status.label} - ${formatValor(despesa.valor)}` : `${nome}: ${status.label}`}
              >
                {status.icon}
              </button>

              {/* Label do mês */}
              <span className={`${labelSize} font-medium text-gray-600 mt-1`}>
                {nome}
              </span>

              {/* Tooltip on hover */}
              {isHovered && despesa && (
                <div className="absolute mt-20 z-10 bg-gray-900 text-white text-xs rounded-lg py-2 px-3 shadow-xl whitespace-nowrap">
                  <div className="font-semibold">{nome}/{anoLetivo}</div>
                  <div>Valor: {formatValor(despesa.valor)}</div>
                  <div>Venc: {formatData(despesa.dataVencimento)}</div>
                  <div className="mt-1 text-yellow-300">{status.label}</div>
                  {onMesClick && (
                    <div className="text-[10px] text-gray-400 mt-1">Clique para detalhes</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legenda */}
      <div className={`flex flex-wrap ${gap} mt-4 text-[10px] text-gray-600`}>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <span>Pago</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
          <span>Pendente</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          <span>Atrasado</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-gray-300 rounded-full"></div>
          <span>Não lançado</span>
        </div>
      </div>
    </div>
  );
}
