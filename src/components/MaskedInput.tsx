import InputMask from 'react-input-mask';

interface MaskedInputProps {
  mask: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  type?: string;
  name?: string;
}

export function MaskedInput({ mask, value, onChange, placeholder, className, required, name, type = 'text' }: MaskedInputProps) {
  return (
    <InputMask
      mask={mask}
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={className}
      required={required}
      type={type}
    />
  );
}

// Máscaras predefinidas
export const MASKS = {
  CPF: '999.999.999-99',
  PHONE: '(99) 99999-9999',
  CEP: '99999-999',
  DATE: '99/99/9999',
};
