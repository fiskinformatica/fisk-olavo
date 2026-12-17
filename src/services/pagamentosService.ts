import { 
  doc, 
  runTransaction, 
  collection, 
  Timestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Despesa, HistoricoPagamento, MetodoPagamento } from '../types';
import { dataSaoPaulo, inconsistenciaFinanceira, pagoCentavos, saldoCentavos, vencida } from '../utils/financeiro';

/**
 * Registra pagamento de despesa (total ou parcial)
 */
export async function registrarPagamento(
  despesaId: string,
  valorPago: number,
  metodoPagamento: MetodoPagamento,
  dataPagamento: Date,
  observacoes: string,
  usuarioId: string,
  exigirQuitacao = false
): Promise<{ sucesso: boolean; mensagem: string }> {
  const chave = `pagamento-pendente:${usuarioId}:${despesaId}`;
  try {
    if (!auth.currentUser || auth.currentUser.uid !== usuarioId) return { sucesso: false, mensagem: 'Sessão inválida. Entre novamente.' };
    const centavos = Math.round(valorPago * 100);
    if (!Number.isFinite(valorPago) || centavos <= 0 || Math.abs(valorPago * 100 - centavos) > 0.000001 || !Number.isFinite(dataPagamento.getTime())) {
      return { sucesso: false, mensagem: 'Informe um valor positivo em centavos e uma data válida.' };
    }
    if (dataSaoPaulo(dataPagamento) > dataSaoPaulo(new Date())) return { sucesso: false, mensagem: 'A data do pagamento não pode ser futura.' };
    if (!['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'boleto', 'link', 'outros'].includes(metodoPagamento)) return { sucesso: false, mensagem: 'Selecione uma forma de pagamento válida.' };
    const assinatura = JSON.stringify([centavos, metodoPagamento, dataSaoPaulo(dataPagamento), observacoes]);
    const pendente = localStorage.getItem(chave);
    const operacao = pendente ? JSON.parse(pendente) as { id: string; assinatura: string } : { id: crypto.randomUUID(), assinatura };
    if (operacao.assinatura !== assinatura) return { sucesso: false, mensagem: 'Há uma tentativa anterior com resultado incerto. Repita os dados anteriores para confirmar o resultado.' };
    if (!pendente) localStorage.setItem(chave, JSON.stringify(operacao));
    const despesaRef = doc(db, 'despesas', despesaId);
    const historicoRef = doc(db, 'historicoPagamentos', operacao.id);
    const quitada = await runTransaction(db, async transaction => {
      const [snapshot, anteriorOperacao] = await Promise.all([transaction.get(despesaRef), transaction.get(historicoRef)]);
      if (anteriorOperacao.exists()) {
        const anterior = anteriorOperacao.data();
        if (anterior.despesaId !== despesaId || anterior.registradoPor !== usuarioId || anterior.valor !== centavos / 100 || anterior.metodoPagamento !== metodoPagamento || anterior.observacoes !== (observacoes || '') || dataSaoPaulo(anterior.dataPagamento.toDate()) !== dataSaoPaulo(dataPagamento)) throw new Error('A operação anterior possui dados diferentes.');
        return snapshot.exists() && snapshot.data().status === 'pago';
      }
      if (!snapshot.exists()) throw new Error('Cobrança não encontrada.');
      const despesa = snapshot.data() as Despesa;
      if (inconsistenciaFinanceira(despesa)) throw new Error('A cobrança possui valores inconsistentes e precisa de revisão administrativa.');
      if (despesa.excluido || despesa.status === 'cancelado' || despesa.status === 'pago') {
        throw new Error('Esta cobrança não aceita pagamentos.');
      }
      const total = Math.round(despesa.valor * 100);
      const anterior = Math.round((despesa.valorPago ?? 0) * 100);
      if (!Number.isSafeInteger(total) || !Number.isSafeInteger(anterior) || anterior < 0 || anterior + centavos > total) {
        throw new Error('O valor informado excede o saldo restante ou a cobrança possui valores inválidos.');
      }
      if (exigirQuitacao && anterior + centavos !== total) throw new Error('Saldo alterado. Atualize a lista e confira o valor.');
      const pago = anterior + centavos;
      const integral = pago === total;
      transaction.set(historicoRef, {
        despesaId, valor: centavos / 100, metodoPagamento,
        dataPagamento: Timestamp.fromDate(dataPagamento), observacoes: observacoes || '',
        registradoPor: usuarioId, registradoEm: Timestamp.now(),
      });
      transaction.update(despesaRef, {
        valorPago: pago / 100, status: integral ? 'pago' : despesa.status,
        ultimaOperacaoPagamento: operacao.id, tipoOperacaoPagamento: 'pagamento',
        ...(integral ? { metodoPagamento, dataPagamento: Timestamp.fromDate(dataPagamento) } : {}),
        atualizadoEm: Timestamp.now(), atualizadoPor: usuarioId,
      });
      return integral;
    });
    localStorage.removeItem(chave);
    if (exigirQuitacao && !quitada) return { sucesso: false, mensagem: 'Pagamento anterior localizado. Confira o saldo atualizado.' };
    return { sucesso: true, mensagem: quitada ? 'Pagamento registrado. Cobrança quitada!' : 'Pagamento parcial registrado.' };
  } catch (error) {
    console.error('Erro ao registrar pagamento:', error);
    if (error instanceof Error && !('code' in error)) localStorage.removeItem(chave);
    return { sucesso: false, mensagem: error instanceof Error && !('code' in error) ? error.message : 'Não foi possível registrar o pagamento. Tente novamente.' };
  }
}

/** O estorno é uma correção administrativa; não realiza devolução bancária. */
export async function estornarPagamento(despesaId: string, pagamentoId: string, motivo: string, usuarioId: string): Promise<{ sucesso: boolean; mensagem: string }> {
  if (!motivo.trim()) return { sucesso: false, mensagem: 'Informe o motivo do estorno.' };
  try {
    await runTransaction(db, async transaction => {
      const despesaRef = doc(db, 'despesas', despesaId);
      const pagamentoRef = doc(db, 'historicoPagamentos', pagamentoId);
      const [despesaSnap, pagamentoSnap] = await Promise.all([transaction.get(despesaRef), transaction.get(pagamentoRef)]);
      if (!despesaSnap.exists() || !pagamentoSnap.exists()) throw new Error('Cobrança ou pagamento não encontrado.');
      const despesa = despesaSnap.data();
      const pagamento = pagamentoSnap.data();
      if (pagamento.despesaId !== despesaId || pagamento.estornadoEm) throw new Error('Este pagamento já foi estornado ou não pertence à cobrança.');
      if (despesa.excluido || despesa.status === 'cancelado') throw new Error('A cobrança não permite estorno.');
      const anterior = Math.round((despesa.valorPago ?? (despesa.status === 'pago' ? despesa.valor : 0)) * 100);
      const valor = Math.round(pagamento.valor * 100);
      if (!Number.isSafeInteger(valor) || valor <= 0 || anterior < valor) throw new Error('O saldo e o histórico estão inconsistentes.');
      transaction.update(pagamentoRef, { estornadoEm: Timestamp.now(), estornadoPor: usuarioId, motivoEstorno: motivo.trim() });
      transaction.update(despesaRef, { valorPago: (anterior - valor) / 100, status: 'pendente', dataPagamento: null, metodoPagamento: null, atualizadoEm: Timestamp.now(), atualizadoPor: usuarioId, ultimaOperacaoPagamento: pagamentoId, tipoOperacaoPagamento: 'estorno' });
    });
    return { sucesso: true, mensagem: 'Pagamento estornado no sistema.' };
  } catch (error) {
    console.error('Erro ao estornar pagamento:', error);
    return { sucesso: false, mensagem: error instanceof Error && !('code' in error) ? error.message : 'Não foi possível estornar o pagamento.' };
  }
}

/**
 * Busca histórico de pagamentos de uma despesa
 */
export async function buscarHistoricoPagamentos(despesaId: string): Promise<HistoricoPagamento[]> {
  try {
    const q = query(
      collection(db, 'historicoPagamentos'),
      where('despesaId', '==', despesaId)
    );
    
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      dataPagamento: doc.data().dataPagamento?.toDate() || new Date(),
      registradoEm: doc.data().registradoEm?.toDate() || new Date(),
      estornadoEm: doc.data().estornadoEm?.toDate(),
    })).sort((a, b) => b.dataPagamento.getTime() - a.dataPagamento.getTime()) as HistoricoPagamento[];
  } catch (error) {
    console.error('Erro ao buscar histórico de pagamentos:', error);
    return [];
  }
}

/**
 * Busca todas as despesas de um aluno
 */
export async function buscarDespesasAluno(alunoId: string, anoLetivo?: string): Promise<Despesa[]> {
  try {
    let q = query(
      collection(db, 'despesas'),
      where('alunoId', '==', alunoId)
    );
    
    if (anoLetivo) {
      q = query(q, where('anoLetivo', '==', anoLetivo));
    }
    
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
      dataPagamento: doc.data().dataPagamento?.toDate(),
      criadoEm: doc.data().criadoEm?.toDate() || new Date(),
      atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
    })) as Despesa[];
  } catch (error) {
    console.error('Erro ao buscar despesas do aluno:', error);
    return [];
  }
}

/**
 * Busca todas as despesas de um responsável
 */
export async function buscarDespesasResponsavel(responsavelId: string, anoLetivo?: string): Promise<Despesa[]> {
  try {
    let q = query(
      collection(db, 'despesas'),
      where('responsavelId', '==', responsavelId)
    );
    
    if (anoLetivo) {
      q = query(q, where('anoLetivo', '==', anoLetivo));
    }
    
    const snapshot = await getDocs(q);
    
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
      dataPagamento: doc.data().dataPagamento?.toDate(),
      criadoEm: doc.data().criadoEm?.toDate() || new Date(),
      atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
    })) as Despesa[];
  } catch (error) {
    console.error('Erro ao buscar despesas do responsável:', error);
    return [];
  }
}

/**
 * Calcula estatísticas financeiras
 */
export async function calcularEstatisticasFinanceiras(
  mesReferencia?: string,
  anoLetivo?: string
): Promise<{
  totalRecebido: number;
  totalPendente: number;
  totalVencido: number;
  quantidadePagas: number;
  quantidadePendentes: number;
  quantidadeVencidas: number;
}> {
  try {
    let q = query(collection(db, 'despesas'));
    
    if (anoLetivo) {
      q = query(q, where('anoLetivo', '==', anoLetivo));
    }
    
    const snapshot = await getDocs(q);
    
    let recebido = 0;
    let pendente = 0;
    let vencido = 0;
    let quantidadePagas = 0;
    let quantidadePendentes = 0;
    let quantidadeVencidas = 0;
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.excluido || data.status === 'cancelado' || (mesReferencia && data.dataVencimento?.toDate() && dataSaoPaulo(data.dataVencimento.toDate()).slice(5, 7) !== mesReferencia)) return;
      const vencimento = data.dataVencimento?.toDate();
      if (!vencimento) throw new Error('Cobrança sem vencimento válido; revise os dados financeiros.');
      const despesa = { ...data, dataVencimento: vencimento } as Despesa;
      if (inconsistenciaFinanceira(despesa)) throw new Error('Há cobrança com valores inconsistentes; revise os dados financeiros.');
      const pago = pagoCentavos(despesa);
      const saldo = saldoCentavos(despesa);
      recebido += pago;
      pendente += saldo;
      if (saldo === 0) quantidadePagas++;
      else {
        quantidadePendentes++;
        if (vencida(despesa)) { vencido += saldo; quantidadeVencidas++; }
      }
    });
    const totalRecebido = recebido / 100;
    const totalPendente = pendente / 100;
    const totalVencido = vencido / 100;
    
    return {
      totalRecebido,
      totalPendente,
      totalVencido,
      quantidadePagas,
      quantidadePendentes,
      quantidadeVencidas,
    };
  } catch (error) {
    console.error('Erro ao calcular estatísticas financeiras:', error);
    throw error;
  }
}

/**
 * Exclui despesa (exclusão lógica)
 */
export async function excluirDespesa(
  despesaId: string,
  usuarioId: string,
  excluir = false
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    await runTransaction(db, async transaction => {
      const ref = doc(db, 'despesas', despesaId);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) throw new Error('Cobrança não encontrada.');
      const despesa = snapshot.data();
      if (despesa.excluido || (!excluir && despesa.status === 'cancelado')) throw new Error('Cobrança já cancelada ou excluída.');
      if ((despesa.valorPago ?? (despesa.status === 'pago' ? despesa.valor : 0)) > 0) throw new Error('Cobranças com recebimentos registrados podem ser editadas, mas não excluídas ou canceladas.');
      if (excluir) {
        const agora = Timestamp.now();
        transaction.update(ref, {
          excluido: true, excluidoEm: agora, excluidoPor: usuarioId,
          status: 'cancelado', atualizadoEm: agora, atualizadoPor: usuarioId,
        });
        return;
      }
      transaction.update(ref, { status: 'cancelado', canceladoEm: Timestamp.now(), canceladoPor: usuarioId, atualizadoEm: Timestamp.now(), atualizadoPor: usuarioId });
    });
    return { sucesso: true, mensagem: excluir ? 'Cobrança excluída com sucesso.' : 'Cobrança cancelada com sucesso.' };
  } catch (error) {
    console.error('Erro ao cancelar cobrança:', error);
    return { sucesso: false, mensagem: error instanceof Error && !('code' in error) ? error.message : excluir ? 'Não foi possível excluir a cobrança.' : 'Não foi possível cancelar a cobrança.' };
  }
}
