export type ValorOrdenacao = string | number | Date | undefined | null;
const alfabeto = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

export function ordenarPor<T>(itens: T[], ler: (item: T) => ValorOrdenacao, inversa = false) {
  const linhas = itens.map(item => {
    const valor = ler(item);
    return { item, chave: valor instanceof Date ? valor.getTime() : valor };
  });
  return linhas.sort((a, b) => {
    const x = a.chave, y = b.chave;
    const vazioX = x == null || x === '' || Number.isNaN(x);
    const vazioY = y == null || y === '' || Number.isNaN(y);
    if (vazioX || vazioY) return Number(vazioX) - Number(vazioY);
    const ordem = typeof x === 'number' && typeof y === 'number'
      ? x - y : alfabeto.compare(String(x), String(y));
    return inversa ? -ordem : ordem;
  }).map(linha => linha.item);
}

export function proximaOrdem(atual: { ordem: string; inversa: boolean }, nome: string) {
  return { ordem: nome, inversa: atual.ordem === nome && !atual.inversa };
}
