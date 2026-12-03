/**
 * Formata CPF: 000.000.000-00
 */
export function formatCPF(cpf: string = ''): string {
  const cleaned = cpf.replace(/\D/g, '');
  if (cleaned.length !== 11) return cpf;
  return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Remove formatação do CPF
 */
export function unformatCPF(cpf: string): string {
  return cpf.replace(/\D/g, '');
}

export function cpfValido(valor: string): boolean {
  const cpf = unformatCPF(valor);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digito = (n: number) => {
    const soma = Array.from({ length: n }, (_, i) => Number(cpf[i]) * (n + 1 - i)).reduce((a, b) => a + b, 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

/**
 * Formata telefone: (00) 00000-0000 ou (00) 0000-0000
 */
export function formatPhone(phone: string = ''): string {
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.length === 11) {
    // Celular: (00) 00000-0000
    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  } else if (cleaned.length === 10) {
    // Fixo: (00) 0000-0000
    return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  
  return phone;
}

/**
 * Remove formatação do telefone
 */
export function unformatPhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Formata CEP: 00000-000
 */
export function formatCEP(cep: string = ''): string {
  const cleaned = cep.replace(/\D/g, '');
  if (cleaned.length !== 8) return cep;
  return cleaned.replace(/(\d{5})(\d{3})/, '$1-$2');
}

/** 
 * Capitaliza palavras longas de forma formal.
 * Preserva preposições e artigos em minúsculas.
 * Ex: "MATEUS DA SILVEIRA LIMA" -> "Mateus da Silveira Lima"
 * Ex: "RUA PADRE AQUILES SILVESTRE" -> "Rua Padre Aquiles Silvestre"
 */
export function capitalizarPalavrasLongas(texto: string): string {
  if (!texto) return texto;
  
  const preposicoes = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'o', 'a', 'os', 'as']);
  
  return texto
    .toLowerCase()
    .split(/\s+/)
    .map((palavra, index) => {
      // Primeira palavra sempre maiúscula
      if (index === 0) {
        return palavra.charAt(0).toUpperCase() + palavra.slice(1);
      }
      
      // Preposições e artigos em minúscula
      if (preposicoes.has(palavra)) {
        return palavra;
      }
      
      // Demais palavras: primeira letra maiúscula
      return palavra.charAt(0).toUpperCase() + palavra.slice(1);
    })
    .join(' ');
}

/** Formato de RG de nove dígitos; documentos de outros formatos são preservados. */
export function formatRG(rg: string = ''): string {
  if (!/^[\d.\-\s]+$/.test(rg)) return rg;
  const limpo = rg.replace(/\D/g, '');
  if (limpo.length > 9) return rg;
  return limpo.slice(0, 2) + (limpo.length > 2 ? `.${limpo.slice(2, 5)}` : '') + (limpo.length > 5 ? `.${limpo.slice(5, 8)}` : '') + (limpo.length > 8 ? `-${limpo.slice(8)}` : '');
}

/**
 * Remove formatação do CEP
 */
export function unformatCEP(cep: string): string {
  return cep.replace(/\D/g, '');
}

/**
 * Formata valor monetário: R$ 0.000,00
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Formata data: DD/MM/YYYY
 */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR').format(date);
}

/**
 * Formata data com hora: DD/MM/YYYY HH:MM
 */
export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}
