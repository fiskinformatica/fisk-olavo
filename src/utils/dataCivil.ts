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
