import { useEffect, useRef, useState } from 'react';
import { MaskedInput, MASKS } from './MaskedInput';

type Endereco = { cep: string; endereco: string };

export function EnderecoCep({ value, onChange }: { value: Endereco; onChange: (value: Endereco) => void }) {
  const [base, setBase] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const requisicao = useRef<AbortController | null>(null);
  const ultimoValor = useRef(value);
  const ultimoOnChange = useRef(onChange);
  const numeroAtual = useRef('');
  const complementoAtual = useRef('');
  ultimoValor.current = value;
  ultimoOnChange.current = onChange;
  useEffect(() => () => requisicao.current?.abort(), []);
  const campo = 'w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm';
  const montar = (logradouro: string, num: string, comp: string) => [logradouro, num.trim() && `nº ${num.trim()}`, comp.trim()].filter(Boolean).join(', ');
  const alterarCep = async (cep: string) => {
    requisicao.current?.abort();
    setBuscando(false);
    setMensagem('');
    setBase('');
    ultimoOnChange.current({ ...ultimoValor.current, cep });
    const digitos = cep.replace(/\D/g, '');
    if (digitos.length !== 8) return;
    const controller = new AbortController();
    requisicao.current = controller;
    setBuscando(true);
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, { signal: controller.signal });
      if (!resposta.ok) throw new Error('Consulta indisponível');
      const dados = await resposta.json() as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (dados.erro) throw new Error('CEP não encontrado. Preencha o endereço manualmente.');
      const enderecoBase = [dados.logradouro, dados.bairro, [dados.localidade, dados.uf].filter(Boolean).join(' - ')].filter(Boolean).join(', ');
      if (!enderecoBase) throw new Error('Endereço não encontrado. Preencha manualmente.');
      setBase(enderecoBase);
      ultimoOnChange.current({ cep, endereco: montar(enderecoBase, numeroAtual.current, complementoAtual.current) });
    } catch (erro) {
      if (controller.signal.aborted) return;
      setMensagem(erro instanceof Error && erro.message.startsWith('CEP') ? erro.message : 'Não foi possível consultar o CEP. Preencha o endereço manualmente.');
    } finally { if (!controller.signal.aborted) setBuscando(false); }
  };
  return <div className="space-y-3">
    <label className="block text-sm font-medium text-stone-700">CEP<MaskedInput mask={MASKS.CEP} name="cep" value={value.cep} onChange={e => void alterarCep(e.target.value)} placeholder="00000-000" className={`${campo} mt-1.5`} /></label>
    {buscando && <p className="text-xs text-stone-500">Consultando CEP...</p>}
    {mensagem && <p role="status" className="text-xs text-amber-700">{mensagem}</p>}
    <label className="block text-sm font-medium text-stone-700">Endereço<input value={base || value.endereco} onChange={e => ultimoOnChange.current({ ...ultimoValor.current, endereco: e.target.value })} readOnly={!!base} placeholder="Rua, bairro, cidade e UF" className={`${campo} mt-1.5`} /></label>
    {base && <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-medium text-stone-700">Número<input value={numero} onChange={e => { const v = e.target.value; numeroAtual.current = v; setNumero(v); ultimoOnChange.current({ ...ultimoValor.current, endereco: montar(base, v, complementoAtual.current) }); }} className={`${campo} mt-1.5`} /></label><label className="block text-sm font-medium text-stone-700">Complemento<input value={complemento} onChange={e => { const v = e.target.value; complementoAtual.current = v; setComplemento(v); ultimoOnChange.current({ ...ultimoValor.current, endereco: montar(base, numeroAtual.current, v) }); }} placeholder="Apartamento, bloco..." className={`${campo} mt-1.5`} /></label></div>}
  </div>;
}
