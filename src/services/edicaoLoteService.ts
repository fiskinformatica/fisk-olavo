import { situacaoAposEdicao } from '../utils/financeiro';
import type { Despesa } from '../types';
import { classeCobranca, ehMaterial } from '../utils/classificacaoCobranca';
import { arrayUnion, doc, runTransaction, Timestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { dataCivilParaCampo, dataCivilParaDate, deslocarMesesCivil } from '../utils/dataCivil';

interface Alteracoes {
  valor?: number;
  meses: number;
  dataFixa?: string;
  anoLetivo?: string;
  titulo?: string;
  observacoes?: string;
}

async function editarGrupo(ids: string[], { valor, meses, dataFixa, anoLetivo, titulo, observacoes }: Alteracoes) {
  if (!auth.currentUser) throw new Error('Sessão inválida. Entre novamente.');
  if (!Number.isSafeInteger(meses)) throw new Error('Informe um intervalo de meses válido.');
  if (ids.length > 12 || new Set(ids).size !== ids.length) throw new Error('O lote deve conter até 12 cobranças distintas.');
  const usuarioId = auth.currentUser.uid;
  return runTransaction(db, async transaction => {
    const refs = ids.map(id => doc(db, 'despesas', id));
    const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)));
    const alteradas: string[] = [];
    const falhas: string[] = [];
    snapshots.forEach((snapshot, indice) => {
      const id = ids[indice];
      if (!snapshot.exists()) { falhas.push(`${id}: cobrança não encontrada`); return; }
      const atual = snapshot.data();
      const valorAtualizado = valor ?? atual.valor;
      const centavos = Math.round(valorAtualizado * 100);
      const pago = Math.round((atual.valorPago ?? (atual.status === 'pago' ? atual.valor : 0)) * 100);
      if (atual.excluido || atual.status === 'cancelado' || !Number.isSafeInteger(centavos) || centavos <= 0 || Math.abs(valorAtualizado * 100 - centavos) > 0.000001 || centavos < pago) {
        falhas.push(`${id}: cobrança cancelada ou valor inferior ao recebido`); return;
      }
      if (observacoes !== undefined && ehMaterial(atual as Despesa) && observacoes.length > 150) {
        falhas.push(`${id}: observação de material limitada a 150 caracteres`); return;
      }
      let vencimento = dataFixa ? dataCivilParaDate(dataFixa) : undefined;
      if (meses) {
        const dataAtual = atual.dataVencimento?.toDate();
        if (!dataAtual || !Number.isFinite(dataAtual.getTime())) { falhas.push(`${id}: vencimento inválido`); return; }
        vencimento = dataCivilParaDate(deslocarMesesCivil(dataCivilParaCampo(dataAtual), meses).data);
      }
      transaction.update(refs[indice], {
        ...(valor !== undefined ? { valor: centavos / 100, ...situacaoAposEdicao(atual as Despesa, centavos) } : {}),
        ...(anoLetivo ? { anoLetivo } : {}),
        ...(titulo ? { titulo, classeCobranca: classeCobranca({ tipo: atual.tipo, titulo }) } : {}),
        ...(observacoes !== undefined ? { observacoes } : {}),
        ...(vencimento ? { dataVencimento: Timestamp.fromDate(vencimento) } : {}),
        atualizadoEm: Timestamp.now(), atualizadoPor: usuarioId,
        historicoAlteracoes: arrayUnion({ alteradoEm: Timestamp.now(), alteradoPor: usuarioId, anoLetivoAnterior: atual.anoLetivo ?? null, tituloAnterior: atual.titulo ?? null, valorAnterior: atual.valor, vencimentoAnterior: atual.dataVencimento ?? null, observacoesAnteriores: atual.observacoes || '' }),
      });
      alteradas.push(id);
    });
    return { alteradas, falhas };
  });
}

/** Processa grupos pequenos para respeitar os limites de transação e das regras. */
export async function editarLote(ids: string[], alteracoes: Alteracoes) {
  if (alteracoes.anoLetivo !== undefined && !/^[1-9]\d{3}$/.test(alteracoes.anoLetivo)) throw new Error('Informe um ano de quatro dígitos.');
  if (alteracoes.dataFixa && alteracoes.meses) throw new Error('Escolha uma data fixa ou um deslocamento de meses.');
  if (alteracoes.dataFixa) dataCivilParaDate(alteracoes.dataFixa);
  if (!alteracoes.dataFixa && !alteracoes.meses && alteracoes.valor === undefined && !alteracoes.anoLetivo && !alteracoes.titulo && alteracoes.observacoes === undefined) throw new Error('Altere pelo menos um campo para salvar.');
  if (new Set(ids).size !== ids.length) throw new Error('A seleção contém cobranças duplicadas.');
  const alteradas: string[] = [];
  const falhas: string[] = [];
  for (let inicio = 0; inicio < ids.length; inicio += 12) {
    const grupo = ids.slice(inicio, inicio + 12);
    try {
      const resultado = await editarGrupo(grupo, alteracoes);
      alteradas.push(...resultado.alteradas);
      falhas.push(...resultado.falhas);
    } catch (erro) {
      const codigo = typeof erro === 'object' && erro !== null && 'code' in erro ? String(erro.code) : '';
      falhas.push(codigo.includes('resource-exhausted') ? 'Limite de uso do Firestore atingido.' : 'Falha ao comunicar com o Firestore.');
      falhas.push(`Resultado não confirmado para: ${grupo.join(', ')}. Confira antes de tentar novamente.`);
      if (inicio + grupo.length < ids.length) falhas.push(`${ids.length - inicio - grupo.length} cobrança(s) não processadas.`);
      break;
    }
  }
  return { alteradas, falhas };
}
