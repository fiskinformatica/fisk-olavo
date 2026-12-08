import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Aluno, Despesa } from '../types';

interface Totais {
  totalDespesas: number;
  totalPago: number;
  totalPendente: number;
  despesasAtrasadas: number;
}

interface UseDespesasConsolidadasReturn {
  recarregar: () => Promise<void>;
  despesasPorAluno: Map<string, Despesa[]>;
  alunos: Aluno[];
  totais: Totais;
  loading: boolean;
  error: string | null;
}

/**
 * Hook para buscar e consolidar despesas de todos os alunos de um responsÃ¡vel
 * Ãštil para dashboards financeiros consolidados
 */
export function useDespesasConsolidadas(
  responsavelId: string,
  anoLetivo: string
): UseDespesasConsolidadasReturn {
  const [despesasPorAluno, setDespesasPorAluno] = useState<Map<string, Despesa[]>>(new Map());
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [totais, setTotais] = useState<Totais>({
    totalDespesas: 0,
    totalPago: 0,
    totalPendente: 0,
    despesasAtrasadas: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!responsavelId || !anoLetivo) {
      setLoading(false);
      return;
    }

    loadData();
  }, [responsavelId, anoLetivo]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Buscar todos os alunos do responsÃ¡vel
      const alunosQuery = query(
        collection(db, 'alunos'),
        where('responsavelId', '==', responsavelId)
      );
      const alunosSnapshot = await getDocs(alunosQuery);
      
      const alunosData = alunosSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        dataMatricula: doc.data().dataMatricula?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as unknown as Aluno[];

      setAlunos(alunosData);

      // 2. Buscar despesas de todos os alunos
      const despesasQuery = query(
        collection(db, 'despesas'),
        where('responsavelId', '==', responsavelId),
        where('anoLetivo', '==', anoLetivo)
      );
      const despesasSnapshot = await getDocs(despesasQuery);

      const despesasData = (despesasSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: doc.data().dataPagamento?.toDate() || undefined,
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as unknown as Despesa[]).filter(d => !d.excluido);

      // 3. Agrupar despesas por aluno
      const despesasMap = new Map<string, Despesa[]>();
      alunosData.forEach((aluno) => {
        const despesasAluno = despesasData.filter((d) => d.alunoId === aluno.id);
        if (aluno.id) despesasMap.set(aluno.id, despesasAluno);
      });

      setDespesasPorAluno(despesasMap);

      // 4. Calcular totalizadores
      const ativas = despesasData.filter(d => d.status !== 'cancelado');
      const totalDespesas = ativas.reduce((sum, d) => sum + d.valor, 0);
      const totalPago = ativas.reduce((sum, d) => sum + (d.valorPago ?? (d.status === 'pago' ? d.valor : 0)), 0);
      const totalPendente = totalDespesas - totalPago;
      const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
      const despesasAtrasadas = ativas.filter(d => (d.valorPago ?? (d.status === 'pago' ? d.valor : 0)) < d.valor && new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d.dataVencimento) < hoje).length;

      setTotais({
        totalDespesas,
        totalPago,
        totalPendente,
        despesasAtrasadas,
      });
    } catch (err) {
      console.error('Erro ao carregar despesas consolidadas:', err);
      setError('Erro ao carregar dados financeiros');
    } finally {
      setLoading(false);
    }
  };

  return {
    recarregar: loadData,
    despesasPorAluno,
    alunos,
    totais,
    loading,
    error,
  };
}

