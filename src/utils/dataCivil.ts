/** Preserva datas antigas gravadas à meia-noite UTC e datas novas gravadas ao meio-dia em São Paulo. */
export function dataCivilParaCampo(data: Date): string {
  if (data.getUTCHours() === 0 && data.getUTCMinutes() === 0 && data.getUTCSeconds() === 0 && data.getUTCMilliseconds() === 0) return data.toISOString().slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(data);
}

export function dataCivilParaDate(valor: string): Date {
  const data = new Date(`${valor}T12:00:00-03:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(data.getTime()) || dataCivilParaCampo(data) !== valor) throw new Error('Informe uma data válida.');
  return data;
}

/** Desloca meses no calendário civil, ajustando dias inexistentes ao fim do mês. */
export function deslocarMesesCivil(valor: string, meses: number): { data: string; ajustada: boolean } {
  dataCivilParaDate(valor);
  if (!Number.isSafeInteger(meses)) throw new Error('Informe um intervalo de meses válido.');
  const [ano, mes, dia] = valor.split('-').map(Number);
  const indice = ano * 12 + mes - 1 + meses;
  const anoDestino = Math.floor(indice / 12);
  const mesDestino = indice - anoDestino * 12 + 1;
  if (anoDestino < 1 || anoDestino > 9999) throw new Error('Data fora do intervalo permitido.');
  const bissexto = anoDestino % 4 === 0 && (anoDestino % 100 !== 0 || anoDestino % 400 === 0);
  const dias = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mesDestino - 1];
  const diaDestino = Math.min(dia, dias);
  return { data: `${String(anoDestino).padStart(4, '0')}-${String(mesDestino).padStart(2, '0')}-${String(diaDestino).padStart(2, '0')}`, ajustada: diaDestino !== dia };
}
