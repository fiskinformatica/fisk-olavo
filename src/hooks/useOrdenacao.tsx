import { useState } from 'react';
import { ordenarPor, proximaOrdem, type ValorOrdenacao } from '../utils/ordenacao';

export function useOrdenacao<T>(colunas: Record<string, (item: T) => ValorOrdenacao>, inicial = '') {
  const [{ ordem, inversa }, definir] = useState({ ordem: inicial, inversa: false });
  function ordenar<U extends T>(itens: U[]): U[] {
    return ordem ? ordenarPor(itens, colunas[ordem], inversa) : itens;
  }
  function cabecalho(campos: string, classe = 'px-4 py-3 text-left', rotulo?: string) {
    const nomes = campos.split('/');
    const ativo = nomes.includes(ordem);
    return (
      <th scope="col" className={classe} aria-sort={ativo ? (inversa ? 'descending' : 'ascending') : undefined}>
        <div className="inline-flex items-center gap-x-2 whitespace-nowrap align-middle">
          {nomes.map(nome => {
            const selecionado = ordem === nome;
            return <button key={nome} type="button" title={`Ordenar por ${rotulo ?? nome} em ordem ${selecionado && !inversa ? 'decrescente' : 'crescente'}`}
              className={`py-1 font-semibold transition-colors focus-visible:outline-fisk-600 ${selecionado ? 'text-fisk-600' : 'text-stone-600 hover:text-stone-900'}`}
              onClick={() => definir(atual => proximaOrdem(atual, nome))}>
              {rotulo ?? nome}
            </button>;
          })}
        </div>
      </th>
    );
  }
  return { ordem, inversa, ordenar, cabecalho };
}
