interface TurmaSelectorProps {
  value: string;
  onChange: (turma: string) => void;
  required?: boolean;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}

const TURMAS = [
  '2º Ano',
  '3º Ano',
  '4º Ano',
  '5º Ano',
  '6º Ano',
  '7º Ano',
  '8º Ano',
  '9º Ano',
];

export default function TurmaSelector({
  value,
  onChange,
  required = false,
  className = '',
  disabled = false,
  placeholder = 'Selecione uma turma',
}: TurmaSelectorProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      disabled={disabled}
      className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500 ${
        disabled ? 'bg-gray-50' : ''
      } ${className}`}
    >
      <option value="">{placeholder}</option>
      {TURMAS.map((turma) => (
        <option key={turma} value={turma}>
          {turma}
        </option>
      ))}
    </select>
  );
}
