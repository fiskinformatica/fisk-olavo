import { BuscaComFiltro } from '../components/BarraBusca';
import { Tabela } from '../components/ui/Tabela';
import { useOrdenacao } from '../hooks/useOrdenacao';
import { classeCobranca } from '../utils/classificacaoCobranca';
import { DataNascimento } from '../components/DataNascimento';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, getDocs, query, orderBy, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { criarMensalidadesLote } from '../services/despesasService';
import { Responsavel, Aluno, Despesa } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { unformatCPF, unformatPhone, unformatCEP } from '../utils/formatters';
import { ModalConfirmacao } from '../components/ModalConfirmacao';
import {
  excluirResponsavel,
  excluirAluno,
} from '../services/crudService';
import { excluirDespesa } from '../services/pagamentosService';

type Tab = 'responsaveis' | 'alunos' | 'despesas';

export function Visualizacao() {
  const ordemResponsavel = useOrdenacao<Responsavel>({
    'Nome': d => d.nomeCompleto,
    'CPF': d => d.cpf,
    'Telefone': d => d.telefone,
    'Parentesco': d => d.parentesco,
  });
  const ordemAluno = useOrdenacao<Aluno>({
    'Nome': d => d.nomeCompleto,
    'CPF': d => d.cpf,
    'Turma': d => d.turma,
    'Ano': d => d.anoLetivo,
    'Status': d => d.status || 'ativo',
  });
  const ordemDespesa = useOrdenacao<Despesa>({
    'Tipo': d => d.tipo,
    'Valor': d => d.valor,
    'Vencimento': d => d.dataVencimento,
    'Status': d => d.status,
  });

  const [activeTab, setActiveTab] = useState<Tab>('responsaveis');
  const [loading, setLoading] = useState(true);
  const [situacoes, setSituacoes] = useState<Record<Tab, string>>({ alunos: 'todos', responsaveis: 'todos', despesas: 'todos' });
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const toast = useToast();
  const { usuario } = useAuth();

  // Data
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [despesas, setDespesas] = useState<Despesa[]>([]);

  // Estados para exclusão
  const [modalExclusao, setModalExclusao] = useState({
    isOpen: false,
    tipo: '' as 'responsavel' | 'aluno' | 'despesa' | '',
    id: '',
    nome: '',
    forcarExclusao: false,
  });
  const [loadingExclusao, setLoadingExclusao] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [respSnapshot, alunosSnapshot, despesasSnapshot] = await Promise.all([
        getDocs(query(collection(db, 'responsaveis'), orderBy('criadoEm', 'desc'))),
        getDocs(query(collection(db, 'alunos'), orderBy('criadoEm', 'desc'))),
        getDocs(query(collection(db, 'despesas'), orderBy('criadoEm', 'desc'))),
      ]);

      setResponsaveis(respSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Responsavel[]);

      setAlunos(alunosSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataNascimento: doc.data().dataNascimento?.toDate() || new Date(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Aluno[]);

      setDespesas(despesasSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        dataVencimento: doc.data().dataVencimento?.toDate() || new Date(),
        dataPagamento: doc.data().dataPagamento?.toDate(),
        criadoEm: doc.data().criadoEm?.toDate() || new Date(),
        atualizadoEm: doc.data().atualizadoEm?.toDate() || new Date(),
      })) as Despesa[]);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredResponsaveis = responsaveis.filter(r => situacoes.responsaveis === 'todos' || (r.ativo !== false) === (situacoes.responsaveis === 'ativo')).filter(r =>
    r?.nomeCompleto?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r?.cpf?.includes(searchTerm) ||
    r?.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredAlunos = alunos.filter(a => situacoes.alunos === 'todos' || (a.status || 'ativo') === situacoes.alunos).filter(a =>
    a?.nomeCompleto?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a?.cpf?.includes(searchTerm) ||
    a?.turma?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredDespesas = despesas.filter(d => situacoes.despesas === 'todos' || d.status === situacoes.despesas).filter(d =>
    [d.titulo, d.tipo, d.dataVencimento?.toLocaleDateString('pt-BR')].some(valor => valor?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ativo':
      case 'pago':
        return 'bg-green-100 text-green-800';
      case 'inativo':
        return 'bg-neutral-100 text-neutral-600';
      case 'pendente':
        return 'bg-yellow-100 text-yellow-800';
      case 'atrasado':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-neutral-100 text-neutral-600';
    }
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'adesao':
        return 'Adesão';
      case 'mensalidade':
        return 'Mensalidade';
      default:
        return 'Outra';
    }
  };

  const handleQuickAdd = () => {
    setShowModal(true);
  };

  // Funções de exclusão
  const abrirModalExclusao = (tipo: 'responsavel' | 'aluno' | 'despesa', id: string, nome: string) => {
    setModalExclusao({
      isOpen: true,
      tipo,
      id,
      nome,
      forcarExclusao: false,
    });
  };

  const fecharModalExclusao = () => {
    setModalExclusao({
      isOpen: false,
      tipo: '',
      id: '',
      nome: '',
      forcarExclusao: false,
    });
    setLoadingExclusao(false);
  };

  const confirmarExclusao = async () => {
    setLoadingExclusao(true);

    try {
      let resultado;

      if (modalExclusao.tipo === 'responsavel') {
        resultado = await excluirResponsavel(modalExclusao.id, modalExclusao.forcarExclusao);
        
        // Se houver alunos vinculados e não forçou exclusão, perguntar novamente
        if (!resultado.sucesso && resultado.alunosVinculados) {
          setModalExclusao({ ...modalExclusao, forcarExclusao: true });
          setLoadingExclusao(false);
          return;
        }
      } else if (modalExclusao.tipo === 'aluno') {
        resultado = await excluirAluno(modalExclusao.id, modalExclusao.forcarExclusao);
        
        // Se houver despesas pendentes e não forçou exclusão, perguntar novamente
        if (!resultado.sucesso && resultado.despesasPendentes) {
          setModalExclusao({ ...modalExclusao, forcarExclusao: true });
          setLoadingExclusao(false);
          return;
        }
      } else if (modalExclusao.tipo === 'despesa') {
        if (!usuario) { setLoadingExclusao(false); return; }
        resultado = await excluirDespesa(modalExclusao.id, usuario.uid, true);
      }

      if (resultado?.sucesso) {
        toast.success(resultado.mensagem);
        fecharModalExclusao();
        loadData(); // Recarregar dados
      } else {
        toast.error(resultado?.mensagem || 'Erro ao excluir');
        setLoadingExclusao(false);
      }
    } catch (error) {
      console.error('Erro ao excluir:', error);
      toast.error('Erro ao excluir');
      setLoadingExclusao(false);
    }
  };

  const QuickAddModal = () => {
    const [formType, setFormType] = useState<'responsavel' | 'aluno' | 'despesa'>('responsavel');
    const [saving, setSaving] = useState(false);
    
    // Responsável
    const [respData, setRespData] = useState({
      nomeCompleto: '', cpf: '', telefone: '', email: '', parentesco: '', endereco: '', cep: ''
    });

    // Aluno
    const [alunoData, setAlunoData] = useState({
      nomeCompleto: '', cpf: '', email: '', dataNascimento: '', turma: '', anoLetivo: new Date().getFullYear().toString(), responsavelId: ''
    });

    // Despesa
    const [despesaData, setDespesaData] = useState({
      responsavelId: '', alunoId: '', tipo: 'mensalidade' as const, valor: '', dataVencimento: '', observacoes: ''
    });

    const handleSaveResponsavel = async () => {
      setSaving(true);
      try {
        await addDoc(collection(db, 'responsaveis'), {
          ...respData,
          cpf: unformatCPF(respData.cpf),
          telefone: unformatPhone(respData.telefone),
          cep: unformatCEP(respData.cep),
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });
        toast.success('Responsável cadastrado!');
        setShowModal(false);
        loadData();
      } catch (error) {
        toast.error('Erro ao cadastrar');
      } finally {
        setSaving(false);
      }
    };

    const handleSaveAluno = async () => {
      setSaving(true);
      try {
        await addDoc(collection(db, 'alunos'), {
          ...alunoData,
          cpf: unformatCPF(alunoData.cpf),
          dataNascimento: Timestamp.fromDate(new Date(alunoData.dataNascimento)),
          status: 'ativo',
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });
        toast.success('Aluno cadastrado!');
        setShowModal(false);
        loadData();
      } catch (error) {
        toast.error('Erro ao cadastrar');
      } finally {
        setSaving(false);
      }
    };

    const handleSaveDespesa = async () => {
      setSaving(true);
      try {
        if (despesaData.tipo === 'mensalidade') {
          const [ano, mes] = despesaData.dataVencimento.split('-');
          const data = new Date(`${despesaData.dataVencimento}T12:00:00-03:00`);
          const resultado = await criarMensalidadesLote(despesaData.alunoId, despesaData.responsavelId, [mes], Number(despesaData.valor), Number(despesaData.dataVencimento.slice(-2)), ano, usuario?.uid || '', data, despesaData.observacoes);
          if (!resultado.sucesso) { toast.error(resultado.mensagem); return; }
          toast.success(resultado.mensagem); setShowModal(false); loadData(); return;
        }
        await addDoc(collection(db, 'despesas'), {
          ...despesaData,
          referencia: despesaData.dataVencimento.slice(0, 7),
          classeCobranca: classeCobranca(despesaData),
          valor: parseFloat(despesaData.valor),
          dataVencimento: Timestamp.fromDate(new Date(despesaData.dataVencimento)),
          anoLetivo: new Date().getFullYear().toString(),
          status: 'pendente',
          excluido: false,
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
          criadoPor: usuario?.uid || '',
        });
        toast.success('Despesa criada!');
        setShowModal(false);
        loadData();
      } catch (error) {
        toast.error('Erro ao criar despesa');
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <div className="p-6 border-b border-neutral-200 flex items-center justify-between sticky top-0 bg-white">
            <h2 className="text-xl font-bold text-neutral-900">Cadastro Rápido</h2>
            <button onClick={() => setShowModal(false)} className="text-neutral-400 hover:text-neutral-600">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="p-6">
            {/* Tipo selector */}
            <div className="flex gap-2 mb-6">
              <button onClick={() => setFormType('responsavel')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${formType === 'responsavel' ? 'bg-fisk-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}>
                Responsável
              </button>
              <button onClick={() => setFormType('aluno')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${formType === 'aluno' ? 'bg-fisk-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}>
                Aluno
              </button>
              <button onClick={() => setFormType('despesa')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${formType === 'despesa' ? 'bg-fisk-600 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}>
                Despesa
              </button>
            </div>

            {/* Responsável Form */}
            {formType === 'responsavel' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <input type="text" placeholder="Nome Completo *" value={respData.nomeCompleto} onChange={(e) => setRespData({...respData, nomeCompleto: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <MaskedInput mask={MASKS.CPF} placeholder="CPF *" value={respData.cpf} onChange={(e) => setRespData({...respData, cpf: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <MaskedInput mask={MASKS.PHONE} placeholder="Telefone *" value={respData.telefone} onChange={(e) => setRespData({...respData, telefone: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <input type="email" placeholder="Email *" value={respData.email} onChange={(e) => setRespData({...respData, email: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <select value={respData.parentesco} onChange={(e) => setRespData({...respData, parentesco: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required>
                    <option value="">Parentesco *</option>
                    <option value="Avó">Avó</option>
                    <option value="Avô">Avô</option>
                    <option value="Madrasta">Madrasta</option>
                    <option value="Mãe">Mãe</option>
                    <option value="Outro">Outro</option>
                    <option value="Padrasto">Padrasto</option>
                    <option value="Pai">Pai</option>
                    <option value="Tia">Tia</option>
                    <option value="Tio">Tio</option>
                    <option value="Tutor Legal">Tutor Legal</option>
                  </select>
                  <MaskedInput mask={MASKS.CEP} placeholder="CEP" value={respData.cep} onChange={(e) => setRespData({...respData, cep: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" />
                </div>
                <input type="text" placeholder="Endereço" value={respData.endereco} onChange={(e) => setRespData({...respData, endereco: e.target.value})} className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" />
                <button onClick={handleSaveResponsavel} disabled={saving} className="w-full px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 transition-colors">
                  {saving ? 'Salvando...' : 'Salvar Responsável'}
                </button>
              </div>
            )}

            {/* Aluno Form */}
            {formType === 'aluno' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <input type="text" placeholder="Nome Completo *" value={alunoData.nomeCompleto} onChange={(e) => setAlunoData({...alunoData, nomeCompleto: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <MaskedInput mask={MASKS.CPF} placeholder="CPF *" value={alunoData.cpf} onChange={(e) => setAlunoData({...alunoData, cpf: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <input type="email" placeholder="Email *" value={alunoData.email} onChange={(e) => setAlunoData({...alunoData, email: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <DataNascimento value={alunoData.dataNascimento} onChange={valor => setAlunoData({ ...alunoData, dataNascimento: valor })} required />
                  <input type="text" placeholder="Turma/Série *" value={alunoData.turma} onChange={(e) => setAlunoData({...alunoData, turma: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <input type="text" placeholder="Ano Letivo *" value={alunoData.anoLetivo} onChange={(e) => setAlunoData({...alunoData, anoLetivo: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                </div>
                <select value={alunoData.responsavelId} onChange={(e) => setAlunoData({...alunoData, responsavelId: e.target.value})} className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required>
                  <option value="">Selecione um responsável *</option>
                  {[...responsaveis].sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR', { sensitivity: 'base' })).map(r => <option key={r.id} value={r.id}>{r.nomeCompleto}</option>)}
                </select>
                <button onClick={handleSaveAluno} disabled={saving} className="w-full px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 transition-colors">
                  {saving ? 'Salvando...' : 'Salvar Aluno'}
                </button>
              </div>
            )}

            {/* Despesa Form */}
            {formType === 'despesa' && (
              <div className="space-y-4">
                <select value={despesaData.responsavelId} onChange={(e) => setDespesaData({...despesaData, responsavelId: e.target.value})} className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required>
                  <option value="">Responsável *</option>
                  {[...responsaveis].sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR', { sensitivity: 'base' })).map(r => <option key={r.id} value={r.id}>{r.nomeCompleto}</option>)}
                </select>
                <select value={despesaData.alunoId} onChange={(e) => setDespesaData({...despesaData, alunoId: e.target.value})} className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required>
                  <option value="">Aluno *</option>
                  {[...alunos].sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR', { sensitivity: 'base' })).filter(a => !despesaData.responsavelId || a.responsavelId === despesaData.responsavelId).map(a => <option key={a.id} value={a.id}>{a.nomeCompleto}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-4">
                  <select value={despesaData.tipo} onChange={(e) => setDespesaData({...despesaData, tipo: e.target.value as any})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500">
                    <option value="adesao">Adesão</option>
                    <option value="mensalidade">Mensalidade</option>
                    <option value="outra">Outra</option>
                  </select>
                  <input type="number" step="0.01" placeholder="Valor *" value={despesaData.valor} onChange={(e) => setDespesaData({...despesaData, valor: e.target.value})} className="px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" required />
                  <DataNascimento label="Data de vencimento" value={despesaData.dataVencimento} onChange={valor => setDespesaData({ ...despesaData, dataVencimento: valor })} required />
                </div>
                <textarea placeholder="Observações" value={despesaData.observacoes} onChange={(e) => setDespesaData({...despesaData, observacoes: e.target.value})} rows={2} className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500" />
                <button onClick={handleSaveDespesa} disabled={saving} className="w-full px-4 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 transition-colors">
                  {saving ? 'Criando...' : 'Criar Despesa'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-neutral-900">Visualização</h1>
            <p className="text-neutral-600 mt-1">Registros cadastrados</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleQuickAdd}
              className="px-3 py-2 text-sm text-neutral-700 hover:text-neutral-900 transition-colors"
            >
              + Rápido
            </button>
            <Link
              to="/cadastro-completo"
              className="px-3 py-2 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 transition-colors text-sm"
            >
              + Completo
            </Link>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-neutral-200 mb-6">
        <button
          onClick={() => setActiveTab('responsaveis')}
          className={`pb-3 text-sm font-medium transition-colors relative ${
            activeTab === 'responsaveis'
              ? 'text-fisk-600'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Responsáveis ({responsaveis.length})
          {activeTab === 'responsaveis' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-fisk-600" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('alunos')}
          className={`pb-3 text-sm font-medium transition-colors relative ${
            activeTab === 'alunos'
              ? 'text-fisk-600'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Alunos ({alunos.length})
          {activeTab === 'alunos' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-fisk-600" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('despesas')}
          className={`pb-3 text-sm font-medium transition-colors relative ${
            activeTab === 'despesas'
              ? 'text-fisk-600'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Despesas ({despesas.length})
          {activeTab === 'despesas' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-fisk-600" />
          )}
        </button>
      </div>

      <div className="mb-4">
        <BuscaComFiltro key={activeTab} busca={searchTerm} buscar={setSearchTerm}
          placeholder={activeTab === 'despesas' ? 'Buscar por título, tipo ou vencimento' : activeTab === 'alunos' ? 'Buscar por nome, CPF ou turma' : 'Buscar por nome, CPF ou e-mail'}
          valor={situacoes[activeTab]} aplicar={valor => setSituacoes({ ...situacoes, [activeTab]: valor })}
          opcoes={activeTab === 'despesas'
            ? { cancelado: 'Cancelado', pago: 'Pago', pendente: 'Pendente', atrasado: 'Vencido' }
            : { ativo: 'Ativos', inativo: 'Inativos' }} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-fisk-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">{/* Responsáveis Tab */}
          {activeTab === 'responsaveis' && (
            <div className="overflow-x-auto">
              {filteredResponsaveis.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-500">
                  {searchTerm ? 'Nenhum responsável encontrado' : 'Nenhum responsável cadastrado'}
                </div>
              ) : (
                <Tabela larguras={[215, 160, 175, 154, 198]} className="divide-y divide-neutral-200">
                  <thead className="bg-neutral-50">
                    <tr>
                      {ordemResponsavel.cabecalho('Nome', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemResponsavel.cabecalho('CPF', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemResponsavel.cabecalho('Telefone', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemResponsavel.cabecalho('Parentesco', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-neutral-200">
                    {ordemResponsavel.ordenar(filteredResponsaveis).map((resp) => (
                      <tr key={resp.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-neutral-900">{resp.nomeCompleto}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{resp.cpf}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{resp.telefone}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{resp.parentesco}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/responsaveis/${resp.id}`}
                              className="px-3 py-1.5 text-xs font-medium text-fisk-600 bg-fisk-50 hover:bg-fisk-100 rounded-md transition-colors"
                            >
                              Ver
                            </Link>
                            <Link
                              to={`/responsaveis/${resp.id}/editar`}
                              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                            >
                              Editar
                            </Link>
                            <button
                              onClick={() => abrirModalExclusao('responsavel', resp.id || '', resp.nomeCompleto || '')}
                              className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                              title="Excluir responsável"
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Tabela>
              )}
            </div>
          )}

          {/* Alunos Tab */}
          {activeTab === 'alunos' && (
            <div className="overflow-x-auto">
              {filteredAlunos.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-500">
                  {searchTerm ? 'Nenhum aluno encontrado' : 'Nenhum aluno cadastrado'}
                </div>
              ) : (
                <Tabela larguras={[220, 160, 145, 90, 118, 198]} className="divide-y divide-neutral-200">
                  <thead className="bg-neutral-50">
                    <tr>
                      {ordemAluno.cabecalho('Nome', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemAluno.cabecalho('CPF', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemAluno.cabecalho('Turma', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemAluno.cabecalho('Ano', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemAluno.cabecalho('Status', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-neutral-200">
                    {ordemAluno.ordenar(filteredAlunos).map((aluno) => (
                      <tr key={aluno.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-neutral-900">{aluno.nomeCompleto}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{aluno.cpf}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{aluno.turma}</td>
                        <td className="px-4 py-3 text-sm text-neutral-600">{aluno.anoLetivo}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded ${getStatusColor(aluno.status)}`}>
                            {aluno.status === 'ativo' ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/alunos/${aluno.id}`}
                              className="px-3 py-1.5 text-xs font-medium text-fisk-600 bg-fisk-50 hover:bg-fisk-100 rounded-md transition-colors"
                            >
                              Ver
                            </Link>
                            <Link
                              to={`/alunos/${aluno.id}/editar`}
                              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                            >
                              Editar
                            </Link>
                            <button
                              onClick={() => abrirModalExclusao('aluno', aluno.id || '', aluno.nomeCompleto || '')}
                              className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                              title="Excluir aluno"
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Tabela>
              )}
            </div>
          )}

          {/* Despesas Tab */}
          {activeTab === 'despesas' && (
            <div className="overflow-x-auto">
              {filteredDespesas.length === 0 ? (
                <div className="p-8 text-center text-sm text-neutral-500">
                  {searchTerm ? 'Nenhuma despesa encontrada' : 'Nenhuma despesa cadastrada'}
                </div>
              ) : (
                <Tabela larguras={[150, 135, 138, 117, 198]} className="divide-y divide-neutral-200">
                  <thead className="bg-neutral-50">
                    <tr>
                      {ordemDespesa.cabecalho('Tipo', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemDespesa.cabecalho('Valor', 'px-4 py-3 text-xs font-medium text-neutral-500 text-right')}
                      {ordemDespesa.cabecalho('Vencimento', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      {ordemDespesa.cabecalho('Status', 'px-4 py-3 text-left text-xs font-medium text-neutral-500')}
                      <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-neutral-200">
                    {ordemDespesa.ordenar(filteredDespesas).map((despesa) => (
                      <tr key={despesa.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-neutral-600">{getTipoLabel(despesa.tipo)}</td>
                        <td className="px-4 py-3 text-sm text-neutral-900 font-medium text-right tabular-nums">
                          R$ {despesa.valor.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-sm text-neutral-600">
                          {despesa.dataVencimento.toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded ${getStatusColor(despesa.status)}`}>
                            {despesa.status === 'pago' ? 'Pago' : despesa.status === 'pendente' ? 'Pendente' : 'Atrasado'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/financeiro/despesas/${despesa.id}`}
                              className="px-3 py-1.5 text-xs font-medium text-fisk-600 bg-fisk-50 hover:bg-fisk-100 rounded-md transition-colors"
                            >
                              Ver
                            </Link>
                            <Link
                              to={`/financeiro/despesas/${despesa.id}/editar`}
                              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                            >
                              Editar
                            </Link>
                            <button
                              onClick={() => abrirModalExclusao('despesa', despesa.id || '', despesa.titulo || despesa.tipo)}
                              className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                              title="Excluir despesa"
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Tabela>
              )}
            </div>
          )}
        </div>
      )}

      {showModal && <QuickAddModal />}
      
      {/* Modal de Confirmação de Exclusão */}
      <ModalConfirmacao
        isOpen={modalExclusao.isOpen}
        onClose={fecharModalExclusao}
        onConfirm={confirmarExclusao}
        titulo={modalExclusao.forcarExclusao ? 'Confirmar Exclusão Forçada' : 'Confirmar Exclusão'}
        mensagem={
          modalExclusao.forcarExclusao
            ? `Tem certeza que deseja excluir "${modalExclusao.nome}" mesmo com registros vinculados? Esta ação não pode ser desfeita.`
            : `Tem certeza que deseja excluir "${modalExclusao.nome}"? Esta ação marcará o registro como excluído.`
        }
        tipo={modalExclusao.forcarExclusao ? 'danger' : 'warning'}
        loading={loadingExclusao}
        textoBotaoConfirmar={modalExclusao.forcarExclusao ? 'Excluir Mesmo Assim' : 'Sim, Excluir'}
        textoBotaoCancelar="Cancelar"
      />
    </Layout>
  );
}
