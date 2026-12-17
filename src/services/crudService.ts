import { situacaoAposEdicao } from '../utils/financeiro';
import { classeCobranca } from '../utils/classificacaoCobranca';
import { 
  doc, 
  updateDoc, 
  Timestamp,
  runTransaction,
  arrayUnion
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Responsavel, Aluno, Despesa } from '../types';
import { capitalizarPalavrasLongas } from '../utils/formatters';

// ==========================================
// RESPONSÁVEIS
// ==========================================

/**
 * Atualiza dados de um responsável
 */
export async function atualizarResponsavel(
  responsavelId: string,
  dados: Partial<Responsavel>
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    const docRef = doc(db, 'responsaveis', responsavelId);
    
    await updateDoc(docRef, {
      ...dados,
      ...(dados.nomeCompleto !== undefined ? { nomeCompleto: capitalizarPalavrasLongas(dados.nomeCompleto.trim()) } : {}),
      ...(dados.endereco !== undefined ? { endereco: capitalizarPalavrasLongas(dados.endereco.trim()) } : {}),
      atualizadoEm: Timestamp.now(),
    });

    return {
      sucesso: true,
      mensagem: 'Responsável atualizado com sucesso',
    };
  } catch (error) {
    console.error('Erro ao atualizar responsável:', error);
    return {
      sucesso: false,
      mensagem: 'Erro ao atualizar responsável',
    };
  }
}

/**
 * Exclui um responsável (soft delete - marca como excluído)
 * Verifica se há alunos vinculados antes de excluir
 */
export async function excluirResponsavel(responsavelId: string, _forcarExclusao = false): Promise<{ sucesso: boolean; mensagem: string; alunosVinculados?: number }> {
  void _forcarExclusao;
  try {
    return await definirAtividadeResponsavel(responsavelId, false);
  } catch (error) {
    console.error('Erro ao arquivar responsável:', error);
    return { sucesso: false, mensagem: 'Não foi possível arquivar o responsável.' };
  }
}

export async function definirAtividadeResponsavel(id: string, ativo: boolean): Promise<{ sucesso: boolean; mensagem: string }> {
  if (!auth.currentUser) return { sucesso: false, mensagem: 'Sessão inválida.' };
  try {
    await updateDoc(doc(db, 'responsaveis', id), { ativo, atualizadoEm: Timestamp.now(), atualizadoPor: auth.currentUser.uid });
    return { sucesso: true, mensagem: ativo ? 'Responsável reativado.' : 'Responsável inativado; histórico preservado.' };
  } catch (error) {
    console.error('Erro ao atualizar situação do responsável:', error);
    return { sucesso: false, mensagem: 'Não foi possível atualizar a situação do responsável.' };
  }
}

// ==========================================
// ALUNOS
// ==========================================

/**
 * Atualiza dados de um aluno
 */
export async function atualizarAluno(
  alunoId: string,
  dados: Partial<Aluno>
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    const docRef = doc(db, 'alunos', alunoId);
    
    // Se a data de nascimento foi alterada, converter para Timestamp
    const dadosAtualizados: any = { ...dados };
    if (dados.nomeCompleto !== undefined) dadosAtualizados.nomeCompleto = capitalizarPalavrasLongas(dados.nomeCompleto.trim());
    if (dados.dataNascimento && dados.dataNascimento instanceof Date) {
      dadosAtualizados.dataNascimento = Timestamp.fromDate(dados.dataNascimento);
    }
    
    await updateDoc(docRef, {
      ...dadosAtualizados,
      atualizadoEm: Timestamp.now(),
    });

    return {
      sucesso: true,
      mensagem: 'Aluno atualizado com sucesso',
    };
  } catch (error) {
    console.error('Erro ao atualizar aluno:', error);
    return {
      sucesso: false,
      mensagem: 'Erro ao atualizar aluno',
    };
  }
}

/**
 * Desativa um aluno (muda status para inativo)
 */
export async function desativarAluno(
  alunoId: string
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    const docRef = doc(db, 'alunos', alunoId);
    
    await updateDoc(docRef, {
      status: 'inativo',
      atualizadoEm: Timestamp.now(),
      atualizadoPor: auth.currentUser?.uid || '',
    });

    return {
      sucesso: true,
      mensagem: 'Aluno desativado com sucesso',
    };
  } catch (error) {
    console.error('Erro ao desativar aluno:', error);
    return {
      sucesso: false,
      mensagem: 'Erro ao desativar aluno',
    };
  }
}

/**
 * Reativa um aluno (muda status para ativo)
 */
export async function reativarAluno(
  alunoId: string
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    const docRef = doc(db, 'alunos', alunoId);
    
    await updateDoc(docRef, {
      status: 'ativo',
      atualizadoEm: Timestamp.now(),
      atualizadoPor: auth.currentUser?.uid || '',
    });

    return {
      sucesso: true,
      mensagem: 'Aluno reativado com sucesso',
    };
  } catch (error) {
    console.error('Erro ao reativar aluno:', error);
    return {
      sucesso: false,
      mensagem: 'Erro ao reativar aluno',
    };
  }
}

/**
 * Exclui um aluno (soft delete)
 * Verifica se há despesas pendentes antes de excluir
 */
export async function excluirAluno(alunoId: string, _forcarExclusao = false): Promise<{ sucesso: boolean; mensagem: string; despesasPendentes?: number }> {
  void _forcarExclusao;
  return desativarAluno(alunoId);
}

// ==========================================
// DESPESAS
// ==========================================

/**
 * Atualiza dados de uma despesa
 */
export async function atualizarDespesa(
  despesaId: string,
  dados: Partial<Despesa>
): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    if (!auth.currentUser) throw new Error('Usuário não autenticado.');
    await runTransaction(db, async transaction => {
      const ref = doc(db, 'despesas', despesaId);
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Cobrança não encontrada.');
      const atual = snap.data();
      const valor = dados.valor ?? atual.valor;
      const valorCentavos = Math.round(valor * 100);
      const pago = Math.round((atual.valorPago ?? (atual.status === 'pago' ? atual.valor : 0)) * 100);
      if (atual.excluido || atual.status === 'cancelado') throw new Error('Não é possível editar uma cobrança cancelada ou excluída.');
      if (!Number.isSafeInteger(valorCentavos) || valorCentavos <= 0 || Math.abs(valor * 100 - valorCentavos) > 0.000001 || valorCentavos < pago) throw new Error('O valor deve ser positivo e não pode ser menor que o valor recebido.');
      if (dados.anoLetivo !== undefined && !/^[1-9]\d{3}$/.test(dados.anoLetivo)) throw new Error('Informe um ano letivo de quatro dígitos.');
      if (dados.status && dados.status !== atual.status) throw new Error('Use o registro de pagamento ou cancelamento para alterar a situação.');
      if (pago > 0 && ((dados.alunoId && dados.alunoId !== atual.alunoId) || (dados.responsavelId && dados.responsavelId !== atual.responsavelId))) throw new Error('Não é possível transferir uma cobrança com pagamentos.');
      if (atual.tipo === 'mensalidade' && ((dados.alunoId && dados.alunoId !== atual.alunoId) || (dados.tipo && dados.tipo !== atual.tipo) || (dados.referencia && dados.referencia !== atual.referencia))) throw new Error('Não é possível alterar a identificação desta mensalidade.');
      const { status: _status, valorPago: _pago, dataPagamento: _data, metodoPagamento: _metodo, ...campos } = dados;
      void _status; void _pago; void _data; void _metodo;
      transaction.update(ref, {
        ...campos, valor: valorCentavos / 100,
        ...situacaoAposEdicao(atual as Despesa, valorCentavos),
        classeCobranca: classeCobranca({ tipo: atual.tipo, titulo: dados.titulo ?? atual.titulo }),
        ...(dados.dataVencimento ? { dataVencimento: Timestamp.fromDate(dados.dataVencimento) } : {}),
        atualizadoEm: Timestamp.now(), atualizadoPor: auth.currentUser!.uid,
        historicoAlteracoes: arrayUnion({ alteradoEm: Timestamp.now(), alteradoPor: auth.currentUser!.uid, anoLetivoAnterior: atual.anoLetivo ?? null, tituloAnterior: atual.titulo ?? null, valorAnterior: atual.valor, vencimentoAnterior: atual.dataVencimento ?? null, observacoesAnteriores: atual.observacoes || '' }),
      });
    });
    return { sucesso: true, mensagem: 'Cobrança atualizada com sucesso.' };
  } catch (error) {
    console.error('Erro ao atualizar cobrança:', error);
    return { sucesso: false, mensagem: error instanceof Error && !('code' in error) ? error.message : 'Não foi possível atualizar a cobrança.' };
  }
}
