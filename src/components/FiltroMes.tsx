import { useState } from 'react';

interface FiltroMesProps {
  value: string;
  onChange: (valor: string) => void;
  anoReferencia: string;
  id?: string;
  label?: string;
}

export function FiltroMes({ value, onChange, anoReferencia, id = 'filtro-mes', label = 'Mês de referência' }: FiltroMesProps) {
  const [modo, setModo] = useState<'mes' | 'intervalo'>('mes');
  const [mesAno, setMesAno] = useState(value);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const handleMesChange = (novoMes: string) => {
    setMesAno(novoMes);
    onChange(novoMes);
  };

  const handleIntervaloChange = (inicio: string, fim: string) => {
    setDataInicio(inicio);
    setDataFim(fim);
    onChange(`${inicio}|${fim}`);
  };

  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-fisk-600 focus:bg-white focus:ring-4 focus:ring-fisk-600/10';

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-stone-700">{label}</label>
        <button
          type="button"
          onClick={() => {
            const novoModo = modo === 'mes' ? 'intervalo' : 'mes';
            setModo(novoModo);
            if (novoModo === 'mes') {
              setDataInicio('');
              setDataFim('');
              onChange(mesAno);
            } else {
              onChange('');
            }
          }}
          className="text-xs font-medium text-fisk-700 hover:underline"
        >
          {modo === 'mes' ? 'Usar intervalo de datas' : 'Selecionar mês'}
        </button>
      </div>

      {modo === 'mes' ? (
        <select
          id={id}
          value={mesAno}
          onChange={(e) => handleMesChange(e.target.value)}
          className={campo}
        >
          <option value="">Todos os meses</option>
          {meses.map((mes, i) => {
            const mesNum = String(i + 1).padStart(2, '0');
            const valorMes = `${anoReferencia}-${mesNum}`;
            return (
              <option key={valorMes} value={valorMes}>
                {mes}/{anoReferencia}
              </option>
            );
          })}
        </select>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => handleIntervaloChange(e.target.value, dataFim)}
            placeholder="Data inicial"
            className={campo}
            aria-label="Data inicial"
          />
          <input
            type="date"
            value={dataFim}
            onChange={(e) => handleIntervaloChange(dataInicio, e.target.value)}
            placeholder="Data final"
            className={campo}
            aria-label="Data final"
          />
        </div>
      )}
    </div>
  );
}
