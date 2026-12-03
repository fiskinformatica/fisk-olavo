import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { collection, addDoc, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Responsavel } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import TurmaSelector from '../components/TurmaSelector';
import { MaskedInput, MASKS } from '../components/MaskedInput';
import { unformatCPF, unformatPhone, unformatCEP } from '../utils/formatters';
import { criarMensalidadesLote } from '../services/despesasService';

type Step = 'responsavel' | 'aluno' | 'despesa';

const MESES = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
];

export function GestaoIntegrada() {
  const navigate = useNavigate();
  const toast = useToast();
  const { usuario } = useAuth();
  const [currentStep, setCurrentStep] = useState<Step>('responsavel');
  const [loading, setLoading] = useState(false);

  // Responsáveis existentes
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [responsavelSelecionado, setResponsavelSelecionado] = useState<string>('');
  const [criarNovoResponsavel, setCriarNovoResponsavel] = useState(true);

  // IDs salvos
  const [responsavelIdSalvo, setResponsavelIdSalvo] = useState<string>('');
  const [alunoIdSalvo, setAlunoIdSalvo] = useState<string>('');

  // Form data
  const [responsavelData, setResponsavelData] = useState({
    nomeCompleto: '',
    cpf: '',
    telefone: '',
    email: '',
    parentesco: '',
    endereco: '',
    cep: '',
  });

  const [alunoData, setAlunoData] = useState({
    nomeCompleto: '',
    cpf: '',
    email: '',
    dataNascimento: '',
    turma: '',
    anoLetivo: new Date().getFullYear().toString(),
  });

  const [despesaData, setDespesaData] = useState({
    tipo: 'mensalidade' as const,
    valor: '100.00',
    diaVencimento: '10',
    mesesSelecionados: [] as string[],
    observacoes: '',
  });

  useEffect(() => {
    loadResponsaveis();
  }, []);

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
    }
  };

  const handleResponsavelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (criarNovoResponsavel) {
        const docRef = await addDoc(collection(db, 'responsaveis'), {
          nomeCompleto: responsavelData.nomeCompleto,
          cpf: unformatCPF(responsavelData.cpf),
          telefone: unformatPhone(responsavelData.telefone),
          email: responsavelData.email,
          parentesco: responsavelData.parentesco,
          endereco: responsavelData.endereco,
          cep: unformatCEP(responsavelData.cep),
          criadoEm: Timestamp.now(),
          atualizadoEm: Timestamp.now(),
        });
        setResponsavelIdSalvo(docRef.id);
        toast.success('Responsável cadastrado com sucesso!');
      } else {
        setResponsavelIdSalvo(responsavelSelecionado);
      }
      setCurrentStep('aluno');
    } catch (error) {
      console.error('Erro ao salvar responsável:', error);
      toast.error('Erro ao salvar responsável');
    } finally {
      setLoading(false);
    }
  };

  const handleAlunoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const docRef = await addDoc(collection(db, 'alunos'), {
        nomeCompleto: alunoData.nomeCompleto,
        cpf: unformatCPF(alunoData.cpf),
        email: alunoData.email,
        dataNascimento: Timestamp.fromDate(new Date(alunoData.dataNascimento)),
        status: 'ativo',
        responsavelId: responsavelIdSalvo,
        turma: alunoData.turma,
        anoLetivo: alunoData.anoLetivo,
        criadoEm: Timestamp.now(),
        atualizadoEm: Timestamp.now(),
      });
      setAlunoIdSalvo(docRef.id);
      toast.success('Aluno cadastrado com sucesso!');
      setCurrentStep('despesa');
    } catch (error) {
      console.error('Erro ao salvar aluno:', error);
      toast.error('Erro ao salvar aluno');
    } finally {
      setLoading(false);
    }
  };

  const handleDespesaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Lançamento em massa de mensalidades
      if (despesaData.mesesSelecionados.length === 0) {
        toast.error('Selecione pelo menos um mês');
        setLoading(false);
        return;
      }

      const valorNum = parseFloat(despesaData.valor);
      if (isNaN(valorNum) || valorNum <= 0) {
        toast.error('Valor inválido');
        setLoading(false);
        return;
      }

      const diaNum = parseInt(despesaData.diaVencimento);
      if (isNaN(diaNum) || diaNum < 1 || diaNum > 31) {
        toast.error('Dia de vencimento deve estar entre 1 e 31');
        setLoading(false);
        return;
      }

      const resultado = await criarMensalidadesLote(
        alunoIdSalvo,
        responsavelIdSalvo,
        despesaData.mesesSelecionados.sort(),
        valorNum,
        diaNum,
        alunoData.anoLetivo,
        usuario?.uid || ''
      );

      if (resultado.sucesso) {
        toast.success(resultado.mensagem);
        toast.info('Cadastro completo! Redirecionando...');
        
        setTimeout(() => {
          navigate(`/alunos/${alunoIdSalvo}/financeiro`);
        }, 1500);
      } else {
        toast.error(resultado.mensagem);
        setLoading(false);
      }
    } catch (error) {
      console.error('Erro ao criar despesa:', error);
      toast.error('Erro ao criar despesa');
      setLoading(false);
    }
  };

  const handlePularDespesa = () => {
    toast.info('Cadastro concluído!');
    navigate(`/alunos/${alunoIdSalvo}`);
  };

  const handleToggleMes = (mes: string) => {
    if (despesaData.mesesSelecionados.includes(mes)) {
      setDespesaData({
        ...despesaData,
        mesesSelecionados: despesaData.mesesSelecionados.filter((m) => m !== mes),
      });
    } else {
      setDespesaData({
        ...despesaData,
        mesesSelecionados: [...despesaData.mesesSelecionados, mes],
      });
    }
  };

  const handleSelecionarTodos = () => {
    if (despesaData.mesesSelecionados.length === 12) {
      setDespesaData({ ...despesaData, mesesSelecionados: [] });
    } else {
      setDespesaData({
        ...despesaData,
        mesesSelecionados: MESES.map((m) => m.value),
      });
    }
  };

  const gerarPreview = () => {
    if (despesaData.mesesSelecionados.length === 0) return [];

    const valorNum = parseFloat(despesaData.valor) || 0;
    const diaNum = parseInt(despesaData.diaVencimento) || 10;

    return despesaData.mesesSelecionados.sort().map((mes) => {
      const mesNome = MESES.find((m) => m.value === mes)?.label || mes;
      
      // Ajustar dia para meses com menos dias
      let diaAjustado = diaNum;
      const mesNum = parseInt(mes);
      const diasNoMes = new Date(parseInt(alunoData.anoLetivo), mesNum, 0).getDate();
      if (diaNum > diasNoMes) {
        diaAjustado = diasNoMes;
      }

      return {
        mes: mesNome,
        referencia: `${alunoData.anoLetivo}-${mes}`,
        valor: valorNum,
        vencimento: `${diaAjustado.toString().padStart(2, '0')}/${mes}/${alunoData.anoLetivo}`,
      };
    });
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-neutral-900">Cadastro Completo</h1>
          <p className="text-neutral-600 mt-1">Responsável, aluno e despesa em um fluxo</p>
        </div>

        {/* Progress Steps */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            {[
              { key: 'responsavel', label: '1. Responsável', icon: '👤' },
              { key: 'aluno', label: '2. Aluno', icon: '🎓' },
              { key: 'despesa', label: '3. Despesa', icon: '💰' },
            ].map((step, index) => (
              <div key={step.key} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all ${
                      currentStep === step.key
                        ? 'bg-fisk-500 text-white'
                        : (index === 0 || (index === 1 && responsavelIdSalvo) || (index === 2 && alunoIdSalvo))
                        ? 'bg-fisk-100 text-fisk-600'
                        : 'bg-neutral-200 text-neutral-500'
                    }`}
                  >
                    {step.icon}
                  </div>
                  <span
                    className={`text-xs font-medium mt-1 ${
                      currentStep === step.key ? 'text-fisk-600' : 'text-neutral-600'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {index < 2 && (
                  <div
                    className={`h-0.5 flex-1 mx-4 rounded transition-all ${
                      (index === 0 && responsavelIdSalvo) || (index === 1 && alunoIdSalvo)
                        ? 'bg-fisk-500'
                        : 'bg-neutral-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Forms */}
        <div className="bg-white border border-neutral-200 rounded-lg p-6">{/* Step 1: Responsável */}
          {currentStep === 'responsavel' && (
            <div>
              <h2 className="text-xl font-bold text-neutral-900 mb-4">Dados do Responsável</h2>

              {/* Escolher entre novo ou existente */}
              <div className="mb-4 p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={criarNovoResponsavel}
                      onChange={() => setCriarNovoResponsavel(true)}
                      className="w-4 h-4 text-fisk-600 focus:ring-fisk-500"
                    />
                    <span className="text-sm text-neutral-900">Cadastrar novo</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!criarNovoResponsavel}
                      onChange={() => setCriarNovoResponsavel(false)}
                      className="w-4 h-4 text-fisk-600 focus:ring-fisk-500"
                    />
                    <span className="text-sm text-neutral-900">Usar existente</span>
                  </label>
                </div>
              </div>

              <form onSubmit={handleResponsavelSubmit} className="space-y-4">{criarNovoResponsavel ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-neutral-700">Nome Completo *</label>
                      <input
                        type="text"
                        value={responsavelData.nomeCompleto}
                        onChange={(e) => setResponsavelData({ ...responsavelData, nomeCompleto: e.target.value })}
                        required
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700">CPF *</label>
                      <MaskedInput
                        mask={MASKS.CPF}
                        value={responsavelData.cpf}
                        onChange={(e) => setResponsavelData({ ...responsavelData, cpf: e.target.value })}
                        placeholder="000.000.000-00"
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700">Telefone *</label>
                      <MaskedInput
                        mask={MASKS.PHONE}
                        value={responsavelData.telefone}
                        onChange={(e) => setResponsavelData({ ...responsavelData, telefone: e.target.value })}
                        placeholder="(00) 00000-0000"
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700">Email *</label>
                      <input
                        type="email"
                        value={responsavelData.email}
                        onChange={(e) => setResponsavelData({ ...responsavelData, email: e.target.value })}
                        required
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700">Parentesco *</label>
                      <select
                        value={responsavelData.parentesco}
                        onChange={(e) => setResponsavelData({ ...responsavelData, parentesco: e.target.value })}
                        required
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      >
                        <option value="">Selecione...</option>
                        <option value="Pai">Pai</option>
                        <option value="Mãe">Mãe</option>
                        <option value="Avô">Avô</option>
                        <option value="Avó">Avó</option>
                        <option value="Tio">Tio</option>
                        <option value="Tia">Tia</option>
                        <option value="Padrasto">Padrasto</option>
                        <option value="Madrasta">Madrasta</option>
                        <option value="Tutor Legal">Tutor Legal</option>
                        <option value="Outro">Outro</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-neutral-700">CEP</label>
                      <MaskedInput
                        mask={MASKS.CEP}
                        value={responsavelData.cep}
                        onChange={(e) => setResponsavelData({ ...responsavelData, cep: e.target.value })}
                        placeholder="00000-000"
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-neutral-700">Endereço</label>
                      <input
                        type="text"
                        value={responsavelData.endereco}
                        onChange={(e) => setResponsavelData({ ...responsavelData, endereco: e.target.value })}
                        className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-2">
                      Selecione um responsável *
                    </label>
                    <select
                      value={responsavelSelecionado}
                      onChange={(e) => setResponsavelSelecionado(e.target.value)}
                      required
                      className="block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    >
                      <option value="">Escolha um responsável...</option>
                      {responsaveis.map((resp) => (
                        <option key={resp.id} value={resp.id}>
                          {resp.nomeCompleto} - {resp.cpf}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-6 py-2.5 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                  >
                    {loading ? 'Salvando...' : 'Continuar para Aluno →'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Step 2: Aluno */}
          {currentStep === 'aluno' && (
            <div>
              <h2 className="text-xl font-bold text-neutral-900 mb-4">Dados do Aluno</h2>

              <form onSubmit={handleAlunoSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700">Nome Completo *</label>
                    <input
                      type="text"
                      value={alunoData.nomeCompleto}
                      onChange={(e) => setAlunoData({ ...alunoData, nomeCompleto: e.target.value })}
                      required
                      className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">CPF *</label>
                    <MaskedInput
                      mask={MASKS.CPF}
                      value={alunoData.cpf}
                      onChange={(e) => setAlunoData({ ...alunoData, cpf: e.target.value })}
                      placeholder="000.000.000-00"
                      className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">Email *</label>
                    <input
                      type="email"
                      value={alunoData.email}
                      onChange={(e) => setAlunoData({ ...alunoData, email: e.target.value })}
                      required
                      className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">Data de Nascimento *</label>
                    <input
                      type="date"
                      value={alunoData.dataNascimento}
                      onChange={(e) => setAlunoData({ ...alunoData, dataNascimento: e.target.value })}
                      required
                      className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">Ano Letivo *</label>
                    <input
                      type="text"
                      value={alunoData.anoLetivo}
                      onChange={(e) => setAlunoData({ ...alunoData, anoLetivo: e.target.value })}
                      required
                      className="mt-1 block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">Turma *</label>
                    <TurmaSelector
                      value={alunoData.turma}
                      onChange={(turma) => setAlunoData({ ...alunoData, turma })}
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => setCurrentStep('responsavel')}
                    className="px-6 py-2.5 border border-neutral-300 text-neutral-700 rounded-md hover:bg-neutral-50 transition-colors"
                  >
                    ← Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-6 py-2.5 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                  >
                    {loading ? 'Salvando...' : 'Continuar para Despesa →'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Step 3: Despesa */}
          {currentStep === 'despesa' && (
            <div>
              <h2 className="text-xl font-bold text-neutral-900 mb-4">Lançar Mensalidades (Opcional)</h2>

              <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-900 font-medium">
                  Você pode lançar múltiplas mensalidades de uma vez.
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  Selecione os meses desejados abaixo ou pule esta etapa para fazer depois.
                </p>
              </div>

              <form onSubmit={handleDespesaSubmit} className="space-y-6">
                {/* Seleção dos Meses */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-neutral-700">
                      Selecionar Meses
                    </label>
                    <button
                      type="button"
                      onClick={handleSelecionarTodos}
                      className="text-sm text-fisk-500 hover:text-fisk-600 font-medium"
                    >
                      {despesaData.mesesSelecionados.length === 12 ? 'Limpar Tudo' : 'Selecionar Todos'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {MESES.map(({ value, label }) => {
                      const selecionado = despesaData.mesesSelecionados.includes(value);
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => handleToggleMes(value)}
                          className={`
                            px-3 py-2 rounded-lg text-sm font-medium transition-all
                            ${
                              selecionado
                                ? 'bg-fisk-500 text-white border-2 border-fisk-600'
                                : 'bg-neutral-100 text-neutral-700 border-2 border-neutral-300 hover:bg-neutral-200'
                            }
                          `}
                        >
                          {label.substring(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 text-xs text-neutral-500">
                    {despesaData.mesesSelecionados.length} mês(es) selecionado(s)
                  </div>
                </div>

                {/* Valor e Vencimento */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-2">
                      Valor Mensal (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={despesaData.valor}
                      onChange={(e) => setDespesaData({ ...despesaData, valor: e.target.value })}
                      placeholder="100.00"
                      required={despesaData.mesesSelecionados.length > 0}
                      className="block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-2">
                      Dia Vencimento *
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={despesaData.diaVencimento}
                      onChange={(e) => setDespesaData({ ...despesaData, diaVencimento: e.target.value })}
                      placeholder="10"
                      required={despesaData.mesesSelecionados.length > 0}
                      className="block w-full px-3 py-2 border border-neutral-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-fisk-500 focus:border-fisk-500 transition-colors"
                    />
                  </div>
                </div>

                {/* Preview */}
                {gerarPreview().length > 0 && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h3 className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
                      <span>PREVIEW - Serão criadas {gerarPreview().length} mensalidade(s)</span>
                    </h3>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {gerarPreview().map((item, index) => (
                        <div
                          key={index}
                          className="bg-white p-3 rounded border border-blue-200 text-sm"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <span className="font-semibold text-neutral-900">{item.mes}/{alunoData.anoLetivo}</span>
                              <span className="text-neutral-500 text-xs ml-2">({item.referencia})</span>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-neutral-900">
                                {new Intl.NumberFormat('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL',
                                }).format(item.valor)}
                              </div>
                              <div className="text-xs text-neutral-500">Venc: {item.vencimento}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 pt-4 border-t border-blue-300">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-blue-900">TOTAL:</span>
                        <span className="text-lg font-bold text-blue-900">
                          {new Intl.NumberFormat('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          }).format(gerarPreview().reduce((sum, item) => sum + item.valor, 0))}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={handlePularDespesa}
                    className="px-6 py-2.5 border border-neutral-300 text-neutral-700 rounded-md hover:bg-neutral-50 transition-colors"
                  >
                    Pular esta etapa
                  </button>
                  <button
                    type="submit"
                    disabled={loading || despesaData.mesesSelecionados.length === 0}
                    className="px-6 py-2.5 bg-fisk-600 text-white rounded-md hover:bg-fisk-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                  >
                    {loading ? 'Criando...' : despesaData.mesesSelecionados.length > 0 ? `Lançar ${gerarPreview().length} Mensalidade(s) ✓` : 'Selecione os meses'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
