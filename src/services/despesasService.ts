import { 
  collection, 
  query, 
  where, 
  getDocs, 
  Timestamp,
  writeBatch,
  runTransaction,
  doc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ConfiguracaoFinanceira } from '../types';

// Configuração padrão para 2027
const CONFIG_PADRAO_2027: Omit<ConfiguracaoFinanceira, 'id' | 'criadoEm' | 'atualizadoEm'> = {
  anoLetivo: '2027',
  valorAdesao: 600.00,
  valorMensalidade: 100.00,
  diaVencimento: 10,
  mesesMensalidade: ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
  parcelasAdesao: 12,
  ativo: true,
};

/**
 * Busca configuração financeira por ano letivo
 */
export async function buscarConfiguracaoFinanceira(anoLetivo: string): Promise<ConfiguracaoFinanceira | null> {
  try {
    const q = query(
      collection(db, 'configuracoesFinanceiras'),
      where('anoLetivo', '==', anoLetivo),
      where('ativo', '==', true)
    );
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      // Retorna configuração padrão para 2027
      if (anoLetivo === '2027') {
        return {
          ...CONFIG_PADRAO_2027,
          id: 'padrao-2027',
          criadoEm: new Date(),
          atualizadoEm: new Date(),
        };
      }
      return null;
    }
    
    const data = snapshot.docs[0].data();
    return {
      id: snapshot.docs[0].id,
      ...data,
      criadoEm: data.criadoEm?.toDate() || new Date(),
      atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
    } as ConfiguracaoFinanceira;
  } catch (error) {
    console.error('Erro ao buscar configuração financeira:', error);
    return null;
  }
}


/**
 * Gera despesas para um aluno (adesão + mensalidades)
 * Operação idempotente - não cria duplicatas
 */
export async function gerarDespesasAluno(
  alunoId: string,
  responsavelId: string,
  anoLetivo: string,
  usuarioId: string,
  dataVencimentoAdesao?: Date
): Promise<{ sucesso: boolean; mensagem: string; despesasCriadas: number }> {
  const config = await buscarConfiguracaoFinanceira(anoLetivo);
  if (!config) return { sucesso: false, mensagem: 'Configuração financeira não encontrada.', despesasCriadas: 0 };
  const resultado = await criarMensalidadesLote(alunoId, responsavelId, config.mesesMensalidade, config.valorMensalidade, config.diaVencimento, anoLetivo, usuarioId);
  if (!resultado.sucesso) return { sucesso: false, mensagem: resultado.mensagem, despesasCriadas: 0 };
  try {
    const existentes = await getDocs(query(collection(db, 'despesas'), where('alunoId', '==', alunoId), where('anoLetivo', '==', anoLetivo)));
    const adesaoExiste = existentes.docs.some(d => d.data().tipo === 'adesao');
    if (adesaoExiste) return { sucesso: true, mensagem: `${resultado.mensagem} Adesão já existente.`, despesasCriadas: resultado.mensalidadesCriadas };
    const adesaoRef = doc(db, 'despesas', `adesao_${encodeURIComponent(alunoId)}_${anoLetivo}`);
    const criada = await runTransaction(db, async transaction => {
      const snap = await transaction.get(adesaoRef);
      if (snap.exists()) return false;
      transaction.set(adesaoRef, { alunoId, responsavelId, tipo: 'adesao', classeCobranca: 'cobranca', titulo: 'Adesão', valor: config.valorAdesao, dataVencimento: Timestamp.fromDate(dataVencimentoAdesao || new Date(`${anoLetivo}-01-10T12:00:00-03:00`)), referencia: `ADESAO-${anoLetivo}`, anoLetivo, status: 'pendente', criadoEm: Timestamp.now(), atualizadoEm: Timestamp.now(), criadoPor: usuarioId });
      return true;
    });
    return { sucesso: true, mensagem: `${resultado.mensagem} ${criada ? 'Adesão criada.' : 'Adesão já existente.'}`, despesasCriadas: resultado.mensalidadesCriadas + Number(criada) };
  } catch (error) {
    console.error('Erro ao criar adesão:', error);
    return { sucesso: false, mensagem: `${resultado.mensalidadesCriadas} mensalidade(s) criada(s), mas não foi possível verificar ou criar a adesão.`, despesasCriadas: resultado.mensalidadesCriadas };
  }
}

/**
 * Gera despesas para múltiplos alunos em lote
 */
export async function gerarDespesasLote(
  alunos: Array<{ id: string; responsavelId: string; anoLetivo: string }>,
  usuarioId: string
): Promise<{ sucesso: boolean; mensagem: string; totalCriadas: number }> {
  let totalCriadas = 0;
  const erros: string[] = [];
  
  for (const aluno of alunos) {
    const resultado = await gerarDespesasAluno(
      aluno.id,
      aluno.responsavelId,
      aluno.anoLetivo,
      usuarioId
    );
    
    if (resultado.sucesso) {
      totalCriadas += resultado.despesasCriadas;
    } else {
      erros.push(`Aluno ${aluno.id}: ${resultado.mensagem}`);
    }
  }
  
  return {
    sucesso: erros.length === 0,
    mensagem: erros.length > 0 
      ? `${totalCriadas} despesas criadas. Erros: ${erros.join('; ')}`
      : `${totalCriadas} despesas criadas com sucesso`,
    totalCriadas,
  };
}

/**
 * Cria mensalidades selecionadas para um aluno específico
 * Permite selecionar meses individuais e definir valor e vencimento customizados
 */
export async function criarMensalidadesLote(
  alunoId: string,
  responsavelId: string,
  mesesSelecionados: string[],
  valor: number,
  diaVencimento: number,
  anoLetivo: string,
  usuarioId: string,
  vencimentoEspecifico?: Date,
  observacoes?: string
): Promise<{ sucesso: boolean; mensagem: string; mensalidadesCriadas: number; mensalidadesJaExistentes: string[] }> {
  const erro = (mensagem: string) => ({ sucesso: false, mensagem, mensalidadesCriadas: 0, mensalidadesJaExistentes: [] as string[] });
  const valorCentavos = Math.round(valor * 100);
  if (!alunoId || !responsavelId || !usuarioId || !/^\d{4}$/.test(anoLetivo) || !mesesSelecionados.length ||
      mesesSelecionados.some(m => !/^(0[1-9]|1[0-2])$/.test(m)) ||
      !Number.isSafeInteger(valorCentavos) || valorCentavos <= 0 || Math.abs(valor * 100 - valorCentavos) > 0.000001 ||
      !Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31 ||
      (vencimentoEspecifico && (mesesSelecionados.length !== 1 || !Number.isFinite(vencimentoEspecifico.getTime())))) return erro('Dados de lançamento inválidos.');
  const meses = [...new Set(mesesSelecionados)];
  try {
    // A consulta reconhece documentos antigos; falhas interrompem o lançamento.
    const existentes = await getDocs(query(collection(db, 'despesas'), where('alunoId', '==', alunoId), where('anoLetivo', '==', anoLetivo)));
    const antigos = new Set(existentes.docs.filter(d => d.data().tipo === 'mensalidade').map(d => d.data().referencia));
    const resultado = await runTransaction(db, async transaction => {
      const refs = meses.map(mes => doc(db, 'despesas', `mensalidade_${encodeURIComponent(alunoId)}_${anoLetivo}-${mes}`));
      const [aluno, responsavel, ...snapshots] = await Promise.all([
        transaction.get(doc(db, 'alunos', alunoId)), transaction.get(doc(db, 'responsaveis', responsavelId)),
        ...refs.map(ref => transaction.get(ref)),
      ]);
      if (!aluno.exists() || aluno.data().status === 'inativo' || aluno.data().excluido || aluno.data().responsavelId !== responsavelId || !responsavel.exists() || responsavel.data().excluido || responsavel.data().ativo === false) throw new Error('Aluno ou responsável indisponível, ou vínculo inválido.');
      const duplicadas = meses.filter((mes, i) => antigos.has(`${anoLetivo}-${mes}`) || snapshots[i].exists()).map(m => `${anoLetivo}-${m}`);
      // Não gerar um lote parcial sem confirmação explícita do operador.
      if (duplicadas.length) return { criadas: 0, duplicadas };
      meses.forEach((mes, i) => {
        const dia = Math.min(diaVencimento, new Date(Number(anoLetivo), Number(mes), 0).getDate());
        const dataVencimento = vencimentoEspecifico || new Date(`${anoLetivo}-${mes}-${String(dia).padStart(2, '0')}T12:00:00-03:00`);
        transaction.set(refs[i], {
          alunoId, responsavelId, tipo: 'mensalidade', classeCobranca: 'cobranca', titulo: 'Mensalidade',
          valor: valorCentavos / 100, valorPago: 0, dataVencimento: Timestamp.fromDate(dataVencimento),
          referencia: `${anoLetivo}-${mes}`, anoLetivo, status: 'pendente',
          criadoEm: Timestamp.now(), atualizadoEm: Timestamp.now(), criadoPor: usuarioId, observacoes: observacoes || '',
        });
      });
      return { criadas: meses.length, duplicadas };
    });
    return { sucesso: resultado.criadas > 0, mensagem: resultado.duplicadas.length ? `Mensalidades já existentes: ${resultado.duplicadas.join(', ')}. Nenhuma cobrança foi criada.` : `${resultado.criadas} mensalidade(s) criada(s).`, mensalidadesCriadas: resultado.criadas, mensalidadesJaExistentes: resultado.duplicadas };
  } catch (error) {
    console.error('Erro ao criar mensalidades em lote:', error);
    return erro(error instanceof Error && !('code' in error) ? error.message : 'Não foi possível verificar ou criar as mensalidades. Tente novamente.');
  }
}

/** Cria cobranças de material por competência, permitindo lançamentos distintos no mesmo mês. */
export async function criarMateriaisLote(
  alunoId: string, responsavelId: string, meses: string[], valor: number,
  diaVencimento: number, ano: string, usuarioId: string, titulo: string, operacaoId: string, observacoes = ''
): Promise<{ sucesso: boolean; mensagem: string; criadas: number; confirmadas: number }> {
  const erro = (mensagem: string) => ({ sucesso: false, mensagem, criadas: 0, confirmadas: 0 });
  const centavos = Math.round(valor * 100);
  const nome = titulo.trim();
  if (!alunoId || !responsavelId || !usuarioId || !nome || nome.length > 120 || observacoes.length > 150 || !/^[a-f0-9-]{36}$/.test(operacaoId) || !/^\d{4}$/.test(ano) || !meses.length || meses.some(m => !/^(0[1-9]|1[0-2])$/.test(m)) || !Number.isSafeInteger(centavos) || centavos <= 0 || Math.abs(valor * 100 - centavos) > 0.000001 || !Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) return erro('Confira o título, observação, valor, período e dia de vencimento.');
  const selecionados = [...new Set(meses)];
  try {
    const criadas = await runTransaction(db, async transaction => {
      const refs = selecionados.map(mes => doc(db, 'despesas', `material_${operacaoId}_${ano}-${mes}`));
      const [aluno, responsavel, ...existentes] = await Promise.all([
        transaction.get(doc(db, 'alunos', alunoId)), transaction.get(doc(db, 'responsaveis', responsavelId)),
        ...refs.map(ref => transaction.get(ref)),
      ]);
      if (!aluno.exists() || aluno.data().status === 'inativo' || aluno.data().excluido || aluno.data().responsavelId !== responsavelId || !responsavel.exists() || responsavel.data().excluido || responsavel.data().ativo === false) throw new Error('Aluno ou responsável indisponível, ou vínculo inválido.');
      let novas = 0;
      selecionados.forEach((mes, i) => {
        const dia = Math.min(diaVencimento, new Date(Number(ano), Number(mes), 0).getDate());
        const vencimento = new Date(`${ano}-${mes}-${String(dia).padStart(2, '0')}T12:00:00-03:00`);
        if (existentes[i].exists()) {
          const existente = existentes[i].data();
          if (!existente || existente.alunoId !== alunoId || existente.responsavelId !== responsavelId || existente.valor !== centavos / 100 || existente.titulo !== nome || (existente.observacoes || '') !== observacoes.trim() || existente.dataVencimento?.toMillis() !== vencimento.getTime()) throw new Error('Esta operação já existe com dados diferentes.');
          return;
        }
        transaction.set(refs[i], { alunoId, responsavelId, tipo: 'material', classeCobranca: 'material', titulo: nome, operacaoId, valor: centavos / 100, valorPago: 0, dataVencimento: Timestamp.fromDate(vencimento), referencia: `${ano}-${mes}`, anoLetivo: ano, status: 'pendente', criadoEm: Timestamp.now(), atualizadoEm: Timestamp.now(), criadoPor: usuarioId, observacoes: observacoes.trim() });
        novas++;
      });
      return novas;
    });
    return { sucesso: true, mensagem: `${selecionados.length} cobrança(s) de material confirmada(s).`, criadas, confirmadas: selecionados.length };
  } catch (error) {
    console.error('Erro ao criar cobranças de material:', error);
    return erro(error instanceof Error && !('code' in error) ? error.message : 'Não foi possível lançar o material. Tente novamente.');
  }
}

/**
 * Atualiza o status das despesas vencidas
 */
export async function atualizarStatusDespesasVencidas(): Promise<number> {
  try {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    
    const q = query(
      collection(db, 'despesas'),
      where('status', '==', 'pendente'),
      where('dataVencimento', '<', Timestamp.fromDate(hoje))
    );
    
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      return 0;
    }
    
    const batch = writeBatch(db);
    snapshot.docs.forEach(docSnap => {
      batch.update(docSnap.ref, {
        status: 'atrasado',
        atualizadoEm: Timestamp.now(),
      });
    });
    
    await batch.commit();
    return snapshot.size;
  } catch (error) {
    console.error('Erro ao atualizar status de despesas vencidas:', error);
    return 0;
  }
}
