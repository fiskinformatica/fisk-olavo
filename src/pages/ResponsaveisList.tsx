import { BuscaComFiltro } from '../components/BarraBusca';
import { Tabela } from '../components/ui/Tabela';
import { Paginacao, usePaginacao } from '../components/Paginacao';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { usePaginacaoFirestore } from '../hooks/usePaginacaoFirestore';
import * as mascaraExibicao from '../utils/formatters';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { Responsavel } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { definirAtividadeResponsavel } from '../services/crudService';
import { ModalConfirmacao } from '../components/ModalConfirmacao';
import { useToast } from '../contexts/ToastContext';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';
import { Eye, Pencil, UserCheck, UserX } from 'lucide-react';

export function ResponsaveisList() {
  const ordemResponsavel = useOrdenacao<Responsavel>({
    'Nome': d => d.nomeCompleto,
    'CPF': d => d.cpf,
    'Telefone': d => d.telefone,
    'Email': d => d.email,
    'Parentesco': d => d.parentesco,
  });

  const paginacao = usePaginacaoFirestore('responsaveis', true);
  const loading = paginacao.loading;
  const responsaveis = paginacao.docs.map(doc => ({ id: doc.id, ...doc.data() } as Responsavel));
  const [searchTerm, setSearchTerm] = useState('');
  const [situacao, setSituacao] = useState('ativo');
  const [selecionado, setSelecionado] = useState<Responsavel | null>(null);
  const [processando, setProcessando] = useState(false);
  const toast = useToast();
  const { isAdmin } = useAuth();

  const handleAlterar = async () => {
    if (!selecionado?.id || processando) return;
    setProcessando(true);
    try {
      const resultado = await definirAtividadeResponsavel(selecionado.id, selecionado.ativo === false);
      if (!resultado.sucesso) { toast.error(resultado.mensagem); return; }
      toast.success(resultado.mensagem);
      paginacao.invalidar();
    } catch (error) {
      console.error('Erro ao alterar responsável:', error);
      toast.error('Não foi possível alterar o responsável.');
    } finally { setProcessando(false); setSelecionado(null); }
  };

  const filteredResponsaveis = responsaveis.filter(r => (situacao === 'todos' || (situacao === 'ativo' ? r.ativo !== false && !r.excluido : r.ativo === false || !!r.excluido)) && (
    r.nomeCompleto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (r.cpf || '').includes(searchTerm)
  ));
  const paginaOrdenada = usePaginacao(ordemResponsavel.ordenar(filteredResponsaveis), JSON.stringify([searchTerm, situacao, ordemResponsavel.ordem, ordemResponsavel.inversa]));


  return (
    <Layout>
      <div className="mb-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Responsáveis</h1>
          </div>
          <Link
            to="/responsaveis/novo"
            className="inline-flex h-11 items-center rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700"
          >
            Novo Responsável
          </Link>
        </div>
      </div>

      <div className="mb-4">
        <BuscaComFiltro busca={searchTerm} buscar={setSearchTerm} placeholder="Buscar por nome ou CPF"
          valor={situacao} aplicar={setSituacao} opcoes={{ ativo: 'Ativos', inativo: 'Inativos' }} />
      </div>
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        {loading && !paginacao.docs.length ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">Carregando...</div>
          </div>
        ) : filteredResponsaveis.length === 0 ? (
          <div className="p-8 text-center">
            <div className="text-lg text-gray-600">
              {searchTerm ? 'Nenhum responsável encontrado' : 'Nenhum responsável cadastrado'}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto" aria-busy={loading}>
            <Tabela larguras={[225, 165, 180, 225, 158, 330]} className="divide-y divide-stone-100">
              <thead className="bg-stone-50/70">
                <tr>
                  {ordemResponsavel.cabecalho('Nome', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemResponsavel.cabecalho('CPF', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemResponsavel.cabecalho('Telefone', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemResponsavel.cabecalho('Email', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  {ordemResponsavel.cabecalho('Parentesco', 'px-5 py-3 text-left text-[11px] font-semibold text-stone-400')}
                  <th className="px-5 py-3 text-right text-[11px] font-semibold text-stone-400">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stone-100">
                {paginaOrdenada.itensPagina.map((responsavel) => (
                  <tr key={responsavel.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm font-medium text-stone-900">{mascaraExibicao.capitalizarPalavrasLongas(responsavel.nomeCompleto || '')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{mascaraExibicao.formatCPF(responsavel.cpf || '')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{mascaraExibicao.formatPhone(responsavel.telefone || '')}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{responsavel.email}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-sm text-stone-500">{responsavel.parentesco}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                      <AcaoLink to={`/responsaveis/${responsavel.id}`} icone={<Eye size={14} />}>Ver</AcaoLink>
                      <AcaoLink to={`/responsaveis/${responsavel.id}/editar`} icone={<Pencil size={14} />}>Editar</AcaoLink>
                      {isAdmin && !responsavel.excluido && (
                        <AcaoBotao onClick={() => setSelecionado(responsavel)} variante={responsavel.ativo === false ? 'normal' : 'perigo'} icone={responsavel.ativo === false ? <UserCheck size={14} /> : <UserX size={14} />}>
                          {responsavel.ativo === false ? 'Reativar' : 'Inativar'}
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
        {!loading && <Paginacao pagina={paginaOrdenada.pagina} totalPaginas={paginaOrdenada.totalPaginas} total={filteredResponsaveis.length} onChange={paginaOrdenada.setPagina} />}
      </div>
      <ModalConfirmacao isOpen={!!selecionado} onClose={() => setSelecionado(null)} onConfirm={() => void handleAlterar()} loading={processando} titulo={selecionado?.ativo === false ? 'Reativar responsável' : 'Inativar responsável'} mensagem={`${selecionado?.ativo === false ? 'Reativar' : 'Inativar'} ${selecionado?.nomeCompleto || ''}? Os alunos e o histórico financeiro serão preservados.`} />
    </Layout>
  );
}
