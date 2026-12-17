import { BuscaComFiltro } from '../components/BarraBusca';
import { Tabela } from '../components/ui/Tabela';
import { Paginacao, usePaginacao } from '../components/Paginacao';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { usePaginacaoFirestore } from '../hooks/usePaginacaoFirestore';
import * as mascaraExibicao from '../utils/formatters';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { Aluno } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { desativarAluno, reativarAluno } from '../services/crudService';
import { ModalConfirmacao } from '../components/ModalConfirmacao';
import { useToast } from '../contexts/ToastContext';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';
import { Eye, Pencil, UserCheck, UserX } from 'lucide-react';

export function AlunosList() {
  const ordemAluno = useOrdenacao<Aluno>({
    'Nome': d => d.nomeCompleto,
    'CPF': d => d.cpf,
    'Status': d => d.status || 'ativo',
  });

  const localizacao = useLocation();
  const paginacao = usePaginacaoFirestore('alunos', true);
  const loading = paginacao.loading;
  const alunos = paginacao.docs.map(doc => ({ id: doc.id, ...doc.data() } as Aluno));
  const [searchTerm, setSearchTerm] = useState('');
  const [situacao, setSituacao] = useState('ativo');
  const [selecionado, setSelecionado] = useState<Aluno | null>(null);
  const [processando, setProcessando] = useState(false);
  const toast = useToast();
  const { isAdmin } = useAuth();

  const handleDelete = async (id: string, ativo: boolean) => {
    if (!isAdmin) {
      toast.error('Apenas administradores podem alterar a situação dos alunos.');
      return;
    }
    if (processando) return;
    setProcessando(true);
    try {
      const resultado = await (ativo ? desativarAluno(id) : reativarAluno(id));
      if (!resultado.sucesso) throw new Error(resultado.mensagem);
      toast.success(resultado.mensagem);
      paginacao.invalidar();
    } catch (error) {
      console.error('Erro ao alterar aluno:', error);
      toast.error('Não foi possível alterar o aluno.');
    } finally { setProcessando(false); setSelecionado(null); }
  };

  const filteredAlunos = alunos.filter(a => (situacao === 'todos' || (situacao === 'arquivado' ? !!a.excluido : !a.excluido && (a.status || 'ativo') === situacao)) && (
    a.nomeCompleto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.cpf || '').includes(searchTerm)
  ));
  const paginaOrdenada = usePaginacao(ordemAluno.ordenar(filteredAlunos), JSON.stringify([searchTerm, situacao, ordemAluno.ordem, ordemAluno.inversa]));


  return (
    <Layout>
      <div className="mb-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Alunos</h1>
          </div>
          <Link
            to="/alunos/novo"
            className="inline-flex h-11 items-center rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700"
          >
            Novo Aluno
          </Link>
        </div>
      </div>

      <div className="mb-4">
        <BuscaComFiltro busca={searchTerm} buscar={setSearchTerm} placeholder="Buscar por nome ou CPF"
          valor={situacao} aplicar={setSituacao} opcoes={{ arquivado: 'Arquivados', ativo: 'Ativos', inativo: 'Inativos' }} />
      </div>
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {loading && !paginacao.docs.length ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">Carregando...</div>
          </div>
        ) : filteredAlunos.length === 0 ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">
              {searchTerm ? 'Nenhum aluno encontrado' : 'Nenhum aluno'}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto" aria-busy={loading}>
            <Tabela larguras={[245, 170, 130, 330]} className="divide-y divide-stone-100">
              <thead className="bg-stone-50/70">
                <tr>
                  {ordemAluno.cabecalho('Nome', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemAluno.cabecalho('CPF', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemAluno.cabecalho('Status', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  <th className="px-5 py-3 text-right text-[11px] font-semibold text-stone-400">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stone-100">
                {paginaOrdenada.itensPagina.map((aluno) => (
                  <tr key={aluno.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm font-medium text-stone-900">{mascaraExibicao.capitalizarPalavrasLongas(aluno.nomeCompleto || '')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{mascaraExibicao.formatCPF(aluno.cpf || '')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          aluno.status !== 'inativo'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {aluno.excluido || aluno.status === 'inativo' ? 'Inativo' : 'Ativo'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                      <AcaoLink to={`/alunos/${aluno.id}`} state={{ from: localizacao.pathname + localizacao.search }} icone={<Eye size={14} />}>Ver</AcaoLink>
                      <AcaoLink to={`/alunos/${aluno.id}/editar`} state={{ from: localizacao.pathname + localizacao.search }} icone={<Pencil size={14} />}>Editar</AcaoLink>
                      {isAdmin && !aluno.excluido && (
                        <AcaoBotao onClick={() => setSelecionado(aluno)} variante={aluno.status === 'inativo' ? 'normal' : 'perigo'} icone={aluno.status === 'inativo' ? <UserCheck size={14} /> : <UserX size={14} />}>
                          {aluno.status === 'inativo' ? 'Reativar' : 'Inativar'}
                        </AcaoBotao>
                      )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          </div>
        )}
        {paginacao.erro && <p role="alert" className="p-4 text-sm text-red-700">{paginacao.erro}</p>}
        {!loading && <Paginacao pagina={paginaOrdenada.pagina} totalPaginas={paginaOrdenada.totalPaginas} total={filteredAlunos.length} onChange={paginaOrdenada.setPagina} />}
      </div>
      <ModalConfirmacao isOpen={!!selecionado} onClose={() => setSelecionado(null)} onConfirm={() => selecionado?.id && void handleDelete(selecionado.id, selecionado.status !== 'inativo')} titulo={selecionado?.status === 'inativo' ? 'Reativar aluno' : 'Inativar aluno'} mensagem={`${selecionado?.status === 'inativo' ? 'Reativar' : 'Inativar'} ${selecionado?.nomeCompleto || ''}? As cobranças e o histórico serão preservados.`} loading={processando} />
    </Layout>
  );
}
