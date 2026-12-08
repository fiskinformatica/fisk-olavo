import type { Despesa } from '../types';

/** Reconhece também materiais antigos cadastrados como “outra”. */
export function ehMaterial(despesa: Pick<Despesa, 'tipo' | 'titulo'>): boolean {
  const titulo = (despesa.titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return despesa.tipo === 'material' || (despesa.tipo === 'outra' && /\bmaterial(?:\s+didatico)?\b/.test(titulo));
}
