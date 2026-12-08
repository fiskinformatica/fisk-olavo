export type UserRole = 'admin' | 'funcionario';

export interface Usuario {
  uid: string;
  username: string;
  nome: string;
  email: string; // Email sintético interno (não exibido)
  role: UserRole;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm?: Date;
}

export interface Responsavel {
  id?: string;
  excluido?: boolean;
  ativo?: boolean;
  nomeCompleto: string;
  cpf: string;
  telefone: string;
  email: string;
  parentesco: string;
  endereco: string;
  cep: string;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface Aluno {
  id?: string;
  excluido?: boolean;
  rg?: string;
  nomeCompleto: string;
  cpf: string;
  email: string;
  dataNascimento: Date;
  turma: string;             // "2º Ano", "3º Ano", ..., "9º Ano"
  anoLetivo: string;
  status: 'ativo' | 'inativo';
  responsavelId: string;
  criadoEm: Date;
  atualizadoEm: Date;
}

export type TipoDespesa = 'adesao' | 'mensalidade' | 'material' | 'outra';
export type StatusDespesa = 'pendente' | 'pago' | 'atrasado' | 'cancelado';
export type MetodoPagamento = 'dinheiro' | 'pix' | 'cartao_credito' | 'cartao_debito' | 'boleto' | 'transferencia' | 'link' | 'outros';

export interface Despesa {
  id?: string;
  responsavelId: string;
  alunoId: string;
  tipo: TipoDespesa;
  titulo?: string;
  valor: number;
  valorPago?: number;
  dataVencimento: Date;
  referencia: string; // Ex: "2027-02" para fev/2027, "ADESAO-2027" para adesão
  anoLetivo: string;
  status: StatusDespesa;
  metodoPagamento?: MetodoPagamento;
  dataPagamento?: Date;
  observacoes?: string;
  notaFiscalEmitida?: boolean;
  boletoEmitido?: boolean;
  excluido?: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
  criadoPor: string;
  atualizadoPor?: string;
}

export interface HistoricoPagamento {
  id?: string;
  despesaId: string;
  valor: number;
  metodoPagamento: MetodoPagamento;
  dataPagamento: Date;
  observacoes?: string;
  registradoPor: string;
  registradoEm: Date;
  estornadoEm?: Date;
  estornadoPor?: string;
  motivoEstorno?: string;
}

export interface ConfiguracaoFinanceira {
  id?: string;
  anoLetivo: string;
  valorAdesao: number;
  valorMensalidade: number;
  diaVencimento: number;
  mesesMensalidade: string[]; // Ex: ["02", "03", "04", ..., "12"]
  parcelasAdesao: number;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
}
