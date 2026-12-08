import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { criarMateriaisLote, criarMensalidadesLote } from '../services/despesasService';
import { Aluno } from '../types';
import { AlunoCombobox } from '../components/ui/AlunoCombobox';
import { Layout } from '../components/Layout';
import { Dialog } from '../components/ui/Dialog';
import { ArrowLeft, CalendarDays, Check, ChevronRight, ClipboardList, UserRound, Package, Receipt } from 'lucide-react';

const MESES = [
  { num: '01', nome: 'Janeiro' },
  { num: '02', nome: 'Fevereiro' },
  { num: '03', nome: 'Março' },
  { num: '04', nome: 'Abril' },
  { num: '05', nome: 'Maio' },
  { num: '06', nome: 'Junho' },
  { num: '07', nome: 'Julho' },
  { num: '08', nome: 'Agosto' },
  { num: '09', nome: 'Setembro' },
  { num: '10', nome: 'Outubro' },
  { num: '11', nome: 'Novembro' },
  { num: '12', nome: 'Dezembro' },
];

// Tipo para mês com ano: "2026-11", "2027-01", etc


export default function LancamentoMensalidades({ emModal = false, tipoInicial, alunoIdInicial, responsavelIdInicial, onClose, onSaved }: { emModal?: boolean; tipoInicial?: 'mensalidade' | 'material'; alunoIdInicial?: string; responsavelIdInicial?: string; onClose?: () => void; onSaved?: () => void } = {}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const material = tipoInicial ? tipoInicial === 'material' : searchParams.get('tipo') === 'material';

  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mostrarAtalho, setMostrarAtalho] = useState(false);
  const [ultimoAlunoId, setUltimoAlunoId] = useState('');

  // Pegar responsavelId e alunoId da URL (se vier da página de detalhes)
  const responsavelIdUrl = responsavelIdInicial || searchParams.get('responsavelId');
  const alunoIdUrl = alunoIdInicial || searchParams.get('alunoId');

  // Form state
  const [alunoSelecionado, setAlunoSelecionado] = useState('');
  const [mesesSelecionados, setMesesSelecionados] = useState<string[]>([]); // Formato: ["2026-11", "2026-12", "2027-01"]
  const [valor, setValor] = useState('100.00');
  const [tituloMaterial, setTituloMaterial] = useState('Material didático');
  const [observacoesMaterial, setObservacoesMaterial] = useState('');
  const [diaVencimento, setDiaVencimento] = useState('10');
  const [anoInicial, setAnoInicial] = useState(String(new Date().getFullYear()));
  const [anoFinal, setAnoFinal] = useState(String(new Date().getFullYear()));

  // Gerar lista de meses com anos (ex: Nov/2026, Dez/2026, Jan/2027...)
  const gerarMesesComAnos = () => {
    const meses: Array<{ value: string; label: string; ano: string }> = [];
    const anoIni = parseInt(anoInicial);
    const anoFim = parseInt(anoFinal);

    for (let ano = anoIni; ano <= anoFim; ano++) {
      MESES.forEach((mes) => {
        meses.push({
          value: `${ano}-${mes.num}`,
          label: `${mes.nome}/${ano}`,
          ano: ano.toString(),
        });
      });
    }

    return meses;
  };

  // Carregar alunos
  useEffect(() => {
    carregarAlunos();
  }, []);

  // Se veio com alunoId na URL, selecionar automaticamente
  useEffect(() => {
    if (alunoIdUrl && alunos.length > 0) {
      setAlunoSelecionado(alunoIdUrl);
    }
  }, [alunoIdUrl, alunos]);

  const carregarAlunos = async () => {
    try {
      let q;
      
      // Se vier com responsavelId, filtrar apenas alunos desse responsável
      if (responsavelIdUrl) {
        q = query(
          collection(db, 'alunos'),
          where('responsavelId', '==', responsavelIdUrl),
          where('status', '==', 'ativo')
        );
      } else {
        // Senão, trazer todos os alunos ativos
        q = query(collection(db, 'alunos'), where('status', '==', 'ativo'));
      }

      const snapshot = await getDocs(q);
      const alunosData: Aluno[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          nomeCompleto: data.nomeCompleto || '',
          cpf: data.cpf || '',
          email: data.email || '',
          dataNascimento: data.dataNascimento?.toDate() || new Date(),
          turma: data.turma || '',
          anoLetivo: data.anoLetivo || '',
          status: data.status || 'ativo',
          responsavelId: data.responsavelId || '',
          criadoEm: data.criadoEm?.toDate() || new Date(),
          atualizadoEm: data.atualizadoEm?.toDate() || new Date(),
        };
      });
      
      setAlunos(alunosData.sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto)));

      // Se só tem 1 aluno (veio filtrado), selecionar automaticamente
      if (alunosData.length === 1) {
        setAlunoSelecionado(alunosData[0].id || '');
      }
    } catch (error) {
      console.error('Erro ao carregar alunos:', error);
      showToast('Erro ao carregar alunos', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMes = (mesAno: string) => {
    if (mesesSelecionados.includes(mesAno)) {
      setMesesSelecionados(mesesSelecionados.filter((m) => m !== mesAno));
    } else {
      setMesesSelecionados([...mesesSelecionados, mesAno]);
    }
  };

  const handleSelecionarTodos = () => {
    const todosMeses = gerarMesesComAnos();
    if (mesesSelecionados.length === todosMeses.length) {
      setMesesSelecionados([]);
    } else {
      setMesesSelecionados(todosMeses.map((m) => m.value));
    }
  };

  const alterarPeriodo = (inicio: string, fim: string) => {
    setAnoInicial(inicio);
    setAnoFinal(fim);
    setMesesSelecionados(meses => meses.filter(mes => mes.slice(0, 4) >= inicio && mes.slice(0, 4) <= fim));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!alunoSelecionado) {
      showToast('Selecione um aluno', 'error');
      return;
    }

    if (material && !tituloMaterial.trim()) {
      showToast('Informe o título do material', 'error');
      return;
    }

    if (mesesSelecionados.length === 0) {
      showToast('Selecione pelo menos um mês', 'error');
      return;
    }

    const valorNum = parseFloat(valor);
    if (isNaN(valorNum) || valorNum <= 0) {
      showToast('Valor inválido', 'error');
      return;
    }

    const diaNum = parseInt(diaVencimento);
    if (isNaN(diaNum) || diaNum < 1 || diaNum > 31) {
      showToast('Dia de vencimento deve estar entre 1 e 31', 'error');
      return;
    }

    if (!user?.uid) {
      showToast('Usuário não autenticado', 'error');
      return;
    }

    const aluno = alunos.find((a) => a.id === alunoSelecionado);
    if (!aluno) {
      showToast('Aluno não encontrado', 'error');
      return;
    }

    try {
      setSubmitting(true);

      // Criar mensalidades uma por uma (já que agora cada mês tem seu ano)
      let sucessos = 0;
      const erros: string[] = [];
      let operacaoId = '';
      const chave = `material-pendente:${user.uid}:${aluno.id}`;
      if (material) {
        const assinatura = JSON.stringify([aluno.id, aluno.responsavelId, [...mesesSelecionados].sort(), valorNum, diaNum, tituloMaterial.trim(), observacoesMaterial.trim()]);
        const anterior = localStorage.getItem(chave);
        const operacao = anterior ? JSON.parse(anterior) as { id: string; assinatura: string } : { id: crypto.randomUUID(), assinatura };
        const assinaturaAnterior = JSON.stringify([aluno.id, aluno.responsavelId, [...mesesSelecionados].sort(), valorNum, diaNum, tituloMaterial.trim()]);
        if (operacao.assinatura !== assinatura && !(observacoesMaterial.trim() === '' && operacao.assinatura === assinaturaAnterior)) {
          showToast('Há um lançamento de material pendente. Repita os dados anteriores para confirmar o resultado.', 'error');
          return;
        }
        if (!anterior) localStorage.setItem(chave, JSON.stringify(operacao));
        operacaoId = operacao.id;
      }

      for (const mesAno of [...mesesSelecionados].sort()) {
        const [ano, mes] = mesAno.split('-');
        
        if (material) {
          const resultado = await criarMateriaisLote(aluno.id || '', aluno.responsavelId, [mes], valorNum, diaNum, ano, user.uid, tituloMaterial, operacaoId, observacoesMaterial);
          if (resultado.sucesso) sucessos += resultado.confirmadas;
          else erros.push(`${mesAno}: ${resultado.mensagem}`);
          continue;
        }
        const resultado = await criarMensalidadesLote(
          aluno.id || '',
          aluno.responsavelId,
          [mes], // Apenas um mês por vez
          valorNum,
          diaNum,
          ano, // Ano específico daquele mês
          user.uid
        );

        if (resultado.sucesso) {
          sucessos += resultado.mensalidadesCriadas;
        } else {
          erros.push(`${mesAno}: ${resultado.mensagem}`);
        }
      }

      if (erros.length) {
        showToast(`${sucessos} cobrança(s) confirmada(s). ${erros.join(' ')}`, 'error');
      } else if (sucessos > 0) {
        if (material) localStorage.removeItem(chave);
        showToast(`${sucessos} cobrança(s) confirmada(s) com sucesso!`, 'success');
        setMesesSelecionados([]);
        setUltimoAlunoId(aluno.id || '');
        if (emModal) {
          onSaved?.();
        } else {
          setMostrarAtalho(true);
        }
      } else {
        showToast('Nenhuma mensalidade foi criada', 'error');
      }
    } catch (error) {
      console.error('Erro ao criar mensalidades:', error);
      showToast('Erro ao criar mensalidades', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const aluno = alunos.find((a) => a.id === alunoSelecionado);

  const gerarPreview = () => {
    if (!aluno || mesesSelecionados.length === 0) return [];

    const valorNum = parseFloat(valor) || 0;
    const diaNum = parseInt(diaVencimento) || 10;

    return [...mesesSelecionados].sort().map((mesAno) => {
      const [ano, mes] = mesAno.split('-');
      const mesNome = MESES.find((m) => m.num === mes)?.nome || mes;
      
      // Ajustar dia para meses com menos dias
      let diaAjustado = diaNum;
      const mesNum = parseInt(mes);
      const diasNoMes = new Date(parseInt(ano), mesNum, 0).getDate();
      if (diaNum > diasNoMes) {
        diaAjustado = diasNoMes;
      }

      return {
        mes: mesNome,
        ano,
        referencia: `${ano}-${mes}`,
        valor: valorNum,
        vencimento: `${diaAjustado.toString().padStart(2, '0')}/${mes}/${ano}`,
      };
    });
  };

  const preview = gerarPreview();

  const mesesDisponiveis = gerarMesesComAnos();
  const anosDisponiveis = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i);
  const valorFormatado = (valorNum: number) => valorNum.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const inputClass = 'h-11 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 text-sm font-medium text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#c8102e] focus:bg-white focus:ring-4 focus:ring-[#c8102e]/10';
  const labelClass = 'mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-stone-500';

  if (loading) {
    const carregando = <div className="mx-auto max-w-5xl animate-pulse space-y-4 py-6"><div className="h-8 w-52 rounded-lg bg-stone-200" /><div className="h-64 rounded-2xl bg-stone-100" /></div>;
    return emModal ? <Dialog titulo="Novo lançamento" onClose={() => onClose?.()}>{carregando}</Dialog> : <Layout>{carregando}</Layout>;
  }

  const conteudo = mostrarAtalho ? (
    <div className="mx-auto max-w-2xl py-12 text-center">
      <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
        <Check size={32} className="text-emerald-600" />
      </div>
      <h2 className="text-2xl font-semibold text-stone-900">Lançamento confirmado!</h2>
      <p className="mt-2 text-sm text-stone-600">
        As cobranças foram registradas com sucesso. O que deseja fazer agora?
      </p>
      
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            setMostrarAtalho(false);
            setAlunoSelecionado(ultimoAlunoId);
            navigate(`/financeiro/lancamento-mensalidades?tipo=${material ? 'mensalidade' : 'material'}&alunoId=${ultimoAlunoId}`);
            window.location.reload();
          }}
          className="flex items-center justify-center gap-3 rounded-xl border-2 border-stone-200 bg-white p-4 text-left transition hover:border-fisk-600 hover:bg-stone-50"
        >
          {material ? <Receipt size={24} className="text-fisk-600" /> : <Package size={24} className="text-fisk-600" />}
          <div className="flex-1">
            <p className="font-semibold text-stone-900">Lançar {material ? 'mensalidades' : 'material'}</p>
            <p className="text-xs text-stone-600">Para o mesmo aluno</p>
          </div>
        </button>
        
        <button
          type="button"
          onClick={() => navigate(material ? '/financeiro/materiais' : '/financeiro/despesas')}
          className="flex items-center justify-center gap-3 rounded-xl border-2 border-stone-200 bg-white p-4 text-left transition hover:border-fisk-600 hover:bg-stone-50"
        >
          <ArrowLeft size={24} className="text-stone-600" />
          <div className="flex-1">
            <p className="font-semibold text-stone-900">Ver listagem</p>
            <p className="text-xs text-stone-600">Voltar para {material ? 'materiais' : 'mensalidades'}</p>
          </div>
        </button>
      </div>
      
      <button
        type="button"
        onClick={() => {
          setMostrarAtalho(false);
          setAlunoSelecionado('');
          setMesesSelecionados([]);
          setValor('100.00');
          setTituloMaterial('Material didático');
        }}
        className="mt-4 text-sm font-medium text-fisk-700 hover:underline"
      >
        Fazer novo lançamento
      </button>
    </div>
  ) : (
      <div className="mx-auto max-w-5xl py-2 text-stone-900" style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
        {!emModal && <button type="button" onClick={() => navigate(material ? '/financeiro/materiais' : '/financeiro/mensalidades')} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition hover:text-[#a80d27]"><ArrowLeft size={16} aria-hidden="true" /> Voltar</button>}
        {!emModal && <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#c8102e]">Financeiro</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">{material ? 'Lançar material didático' : 'Lançar mensalidades'}</h1><p className="mt-1 text-sm text-stone-500">Selecione o aluno e os meses que deseja lançar.</p></div>
        </div>}

        <form onSubmit={handleSubmit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-6">
              <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-[#c8102e]"><UserRound size={18} aria-hidden="true" /></span><div><h2 className="text-sm font-semibold text-stone-900">Aluno</h2><p className="mt-0.5 text-xs text-stone-500">Selecione para quem serão criadas as cobranças.</p></div></div>
              <AlunoCombobox alunos={alunos} value={alunoSelecionado} onChange={setAlunoSelecionado} disabled={submitting} />
              {material && <div className="mt-5"><label htmlFor="titulo-material" className={labelClass}>Título do material</label><input id="titulo-material" value={tituloMaterial} onChange={e => setTituloMaterial(e.target.value)} maxLength={120} required className={inputClass} placeholder="Ex.: Livro de inglês" /></div>}
              {material && <div className="mt-4"><label htmlFor="observacoes-material" className={labelClass}>Observação <span className="font-normal normal-case tracking-normal text-stone-400">(opcional)</span></label><textarea id="observacoes-material" value={observacoesMaterial} onChange={e => setObservacoesMaterial(e.target.value)} maxLength={150} rows={3} placeholder="Informações adicionais sobre o material" className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#c8102e] focus:bg-white focus:ring-4 focus:ring-[#c8102e]/10" /><p className="mt-1 text-right text-xs text-stone-400">{observacoesMaterial.length}/150</p></div>}
            </section>

            <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)] sm:p-6">
              <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-[#c8102e]"><CalendarDays size={18} aria-hidden="true" /></span><div><h2 className="text-sm font-semibold text-stone-900">Período e valores</h2><p className="mt-0.5 text-xs text-stone-500">Escolha os meses e defina o vencimento.</p></div></div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div><label htmlFor="ano-inicial" className={labelClass}>Ano inicial</label><select id="ano-inicial" value={anoInicial} onChange={e => alterarPeriodo(e.target.value, anoFinal)} className={inputClass}>{anosDisponiveis.map(ano => <option key={ano}>{ano}</option>)}</select></div>
                <div><label htmlFor="ano-final" className={labelClass}>Ano final</label><select id="ano-final" value={anoFinal} onChange={e => alterarPeriodo(anoInicial, e.target.value)} className={inputClass}>{anosDisponiveis.map(ano => <option key={ano}>{ano}</option>)}</select></div>
              </div>
              {Number(anoInicial) > Number(anoFinal) && <p role="alert" className="mt-2 text-xs text-red-700">O ano final deve ser igual ou posterior ao ano inicial.</p>}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2"><label className={labelClass}>Meses</label><button type="button" onClick={handleSelecionarTodos} disabled={!mesesDisponiveis.length} className="text-xs font-semibold text-[#a80d27] hover:text-[#730a1c] disabled:opacity-40">{mesesDisponiveis.length > 0 && mesesSelecionados.length === mesesDisponiveis.length ? 'Limpar seleção' : 'Selecionar todos'}</button></div>
              {Array.from(new Set(mesesDisponiveis.map(m => m.ano))).map(ano => <div key={ano} className="mt-3 first:mt-0"><p className="mb-2 text-xs font-semibold text-stone-500">{ano}</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">{mesesDisponiveis.filter(m => m.ano === ano).map(({ value, label }) => { const selecionado = mesesSelecionados.includes(value); return <button key={value} type="button" aria-pressed={selecionado} onClick={() => handleToggleMes(value)} className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8102e]/40 ${selecionado ? 'border-[#c8102e] bg-rose-50 text-[#a80d27]' : 'border-stone-200 bg-stone-50/50 text-stone-600 hover:border-rose-200 hover:bg-white'}`}>{selecionado && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}{label.split('/')[0].slice(0, 3)}</button>; })}</div></div>)}
              <p className="mt-3 text-xs text-stone-400">{mesesSelecionados.length} {mesesSelecionados.length === 1 ? 'mês selecionado' : 'meses selecionados'}</p>
              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-stone-100 pt-5 sm:grid-cols-2">
                <div><label htmlFor="valor-mensal" className={labelClass}>Valor mensal</label><div className="relative"><span className="pointer-events-none absolute left-3.5 top-3 text-sm text-stone-400">R$</span><input id="valor-mensal" type="number" step="0.01" min="0.01" value={valor} onChange={e => setValor(e.target.value)} required className={`${inputClass} pl-10`} /></div></div>
                <div><label htmlFor="dia-vencimento" className={labelClass}>Dia do vencimento</label><input id="dia-vencimento" type="number" min="1" max="31" value={diaVencimento} onChange={e => setDiaVencimento(e.target.value)} required className={inputClass} /></div>
              </div>
            </section>
          </div>

          <aside className="rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] lg:sticky lg:top-6">
            <div className="flex items-center gap-3 border-b border-stone-100 p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-stone-100 text-stone-500"><ClipboardList size={18} aria-hidden="true" /></span><div><h2 className="text-sm font-semibold text-stone-900">Resumo do lançamento</h2><p className="mt-0.5 text-xs text-stone-500">Confira antes de continuar.</p></div></div>
            <div className="p-5"><p className={labelClass}>Aluno</p><p className={`text-sm ${aluno ? 'font-medium text-stone-800' : 'text-stone-400'}`}>{aluno?.nomeCompleto || 'Nenhum aluno selecionado'}</p>
              <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4 text-sm"><span className="text-stone-500">{material ? 'Cobranças de material' : 'Mensalidades'}</span><span className="font-semibold tabular-nums text-stone-800">{preview.length}</span></div>
              {preview.length > 0 && <div className="mt-3 max-h-48 divide-y divide-stone-100 overflow-y-auto">{preview.map(item => <div key={item.referencia} className="flex items-center justify-between gap-2 py-2 text-xs"><div><span className="font-medium text-stone-700">{item.mes}/{item.ano}</span><span className="mt-0.5 block text-stone-400">Vencimento {item.vencimento}</span></div><span className="shrink-0 font-medium tabular-nums text-stone-700">{valorFormatado(item.valor)}</span></div>)}</div>}
              <div className="mt-4 flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-3"><span className="text-xs font-medium text-stone-500">Valor total</span><span className="text-base font-semibold tabular-nums text-stone-900">{valorFormatado(preview.reduce((sum, item) => sum + item.valor, 0))}</span></div>
              <button type="submit" disabled={submitting || mesesSelecionados.length === 0 || !alunoSelecionado || Number(anoInicial) > Number(anoFinal)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#c8102e] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#a80d27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8102e] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40">{submitting ? 'Lançando...' : 'Confirmar lançamento'}<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </aside>
        </form>
      </div>
  );
  return emModal ? <Dialog titulo={material ? 'Lançar material didático' : 'Lançar mensalidades'} onClose={() => onClose?.()} busy={submitting} largura="max-w-5xl">{conteudo}</Dialog> : <Layout>{conteudo}</Layout>;
}
