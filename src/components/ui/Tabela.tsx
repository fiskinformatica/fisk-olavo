import type { ReactNode } from 'react';

// As proporções dependem apenas da largura disponível, nunca do conteúdo da página.
export function Tabela({ larguras, className, children }: {
  larguras: number[];
  className: string;
  children: ReactNode;
}) {
  const minimo = larguras.reduce((total, largura) => total + largura, 0);
  return (
    <table className={`tabela-fixa ${className}`} style={{ minWidth: minimo }}>
      <colgroup>
        {larguras.map((largura, indice) => <col key={indice} style={{ width: `${100 * largura / minimo}%` }} />)}
      </colgroup>
      {children}
    </table>
  );
}
