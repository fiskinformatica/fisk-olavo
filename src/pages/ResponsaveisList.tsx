import * as mascaraExibicao from '../utils/formatters';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { definirAtividadeResponsavel } from '../services/crudService';
import { ModalConfirmacao } from '../components/ModalConfirmacao';
import { useToast } from '../contexts/ToastContext';
import { AcaoBotao, AcaoLink } from '../components/ui/Acao';
import { Eye, Pencil, UserCheck, UserX } from 'lucide-react';

export function ResponsaveisList() {
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [situacao, setSituacao] = useState('ativo');
  const [selecionado, setSelecionado] = useState<Responsavel | null>(null);
  const [processando, setProcessando] = useState(false);
  const toast = useToast();
  const { isAdmin } = useAuth();

  const loadResponsaveis = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'responsaveis'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[];
      setResponsaveis(data);
    } catch (error) {
      console.error('Erro ao carregar responsáveis:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResponsaveis();
  }, []);

  const handleAlterar = async () => {
    if (!selecionado?.id || processando) return;
    setProcessando(true);
    try {
      const resultado = await definirAtividadeResponsavel(selecionado.id, selecionado.ativo === false);
      if (!resultado.sucesso) { toast.error(resultado.mensagem); return; }
      toast.success(resultado.mensagem);
      await loadResponsaveis();
    } catch (error) {
      console.error('Erro ao alterar responsável:', error);
      toast.error('Não foi possível alterar o responsável.');
    } finally { setProcessando(false); setSelecionado(null); }
  };

  const filteredResponsaveis = responsaveis.filter(r => (situacao === 'todos' || (situacao === 'ativo' ? r.ativo !== false && !r.excluido : r.ativo === false || !!r.excluido)) && (
    r.nomeCompleto.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (r.cpf || '').includes(searchTerm)
  ));

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-fisk-700">Cadastro</p>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Responsáveis</h1>
            <p className="text-sm text-stone-500 mt-1">Gerenciar responsáveis cadastrados</p>
          </div>
          <Link
            to="/responsaveis/novo"
            className="inline-flex h-11 items-center rounded-xl bg-fisk-600 px-4 text-sm font-medium text-white hover:bg-fisk-700"
          >
            Novo Responsável
          </Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        <div className="p-4 border-b border-stone-100">
          <label className="mb-3 flex flex-wrap items-center gap-3 text-sm font-medium text-neutral-700">Situação <select value={situacao} onChange={e => setSituacao(e.target.value)}><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="todos">Todos</option></select></label>
          <input
            type="text"
            placeholder="Buscar por nome ou CPF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-fisk-500"
          />
        </div>

        {loading ? (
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
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-100">
              <thead className="bg-stone-50/70">
                <tr>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Nome
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    CPF
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Telefone
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Parentesco
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-stone-100">
                {filteredResponsaveis.map((responsavel) => (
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
            </table>
          </div>
        )}
      </div>
      <ModalConfirmacao isOpen={!!selecionado} onClose={() => setSelecionado(null)} onConfirm={() => void handleAlterar()} loading={processando} titulo={selecionado?.ativo === false ? 'Reativar responsável' : 'Inativar responsável'} mensagem={`${selecionado?.ativo === false ? 'Reativar' : 'Inativar'} ${selecionado?.nomeCompleto || ''}? Os alunos e o histórico financeiro serão preservados.`} />
    </Layout>
  );
}
