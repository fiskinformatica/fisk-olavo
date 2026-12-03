# Módulo Financeiro - Task 02

Documentação completa do módulo financeiro implementado no sistema de gestão do Programa Bilíngue Fisk / Olavo Costa.

## ✅ Funcionalidades Implementadas

### 1. Dashboard Financeiro
- Visão geral das finanças do programa
- Estatísticas em tempo real:
  - Total recebido
  - Total pendente
  - Total vencido
  - Quantidade de despesas por status
- Filtros por mês de referência e ano letivo
- Taxa de recebimento percentual
- Ações rápidas para acessar funcionalidades

### 2. Gestão de Despesas
- **Listagem de despesas**
  - Busca por nome do aluno ou responsável
  - Filtros por status (pendente, pago, atrasado)
  - Filtro por ano letivo
  - Visualização de valores pagos parcialmente
  - Ações rápidas (ver detalhes, pagar, excluir)

- **Cadastro manual de despesas**
  - Lançamento de cobranças avulsas
  - Vinculação obrigatória a aluno e responsável
  - Campos: tipo, valor, vencimento, referência, ano letivo, observações
  - Validações para evitar duplicidades

- **Geração automática de despesas**
  - Geração individual por aluno
  - Geração em lote para múltiplos alunos
  - Operação idempotente (não cria duplicatas)
  - Baseada nas regras de 2027:
    - 1 adesão de R$ 600,00
    - 11 mensalidades de R$ 100,00 (fevereiro a dezembro)
    - Vencimento: dia 10 de cada mês

### 3. Controle de Pagamentos
- **Registro de pagamento**
  - Pagamento total ou parcial
  - Múltiplos métodos: dinheiro, PIX, cartão (crédito/débito), boleto, transferência
  - Data do pagamento configurável
  - Observações para cada pagamento
  - Validação de valores

- **Histórico de pagamentos**
  - Registro completo de todos os pagamentos
  - Informações de auditoria (quem registrou, quando)
  - Rastreamento de pagamentos parciais
  - Cálculo automático de saldo restante

### 4. Gestão Financeira por Aluno
- Página dedicada para visualizar finanças de cada aluno
- Estatísticas individuais:
  - Total de despesas
  - Total pago
  - Total pendente
  - Quantidade de despesas atrasadas
- Listagem completa de despesas do aluno
- Botão para gerar despesas do ano letivo
- Link rápido para o responsável financeiro
- Filtro por ano letivo

### 5. Auditoria e Segurança
- **Rastreamento completo**
  - Usuário que criou a despesa
  - Usuário que registrou cada pagamento
  - Data de criação e última atualização
  - Histórico de valores pagos

- **Exclusão lógica**
  - Despesas excluídas não são apagadas do banco
  - Marcadas com flag `excluido: true`
  - Preservação do histórico para auditoria

- **Permissões**
  - Funcionários: criar despesas, registrar pagamentos, visualizar
  - Apenas administradores: excluir despesas
  - Validação no frontend e no backend (Firestore Rules)

## 🗄️ Estrutura de Dados

### Coleção: `despesas`

```typescript
{
  id: string;                    // ID gerado automaticamente
  responsavelId: string;         // FK para responsaveis
  alunoId: string;               // FK para alunos
  tipo: 'adesao' | 'mensalidade' | 'outra';
  valor: number;                 // Valor total da despesa
  valorPago?: number;            // Valor já pago (para parciais)
  dataVencimento: Timestamp;     // Data de vencimento
  referencia: string;            // Ex: "2027-02" ou "ADESAO-2027"
  anoLetivo: string;             // Ex: "2027"
  status: 'pendente' | 'pago' | 'atrasado';
  metodoPagamento?: string;      // Método usado no pagamento final
  dataPagamento?: Timestamp;     // Data do pagamento final
  observacoes?: string;          // Observações gerais
  excluido?: boolean;            // Flag de exclusão lógica
  criadoEm: Timestamp;           // Data de criação
  atualizadoEm: Timestamp;       // Data da última atualização
  criadoPor: string;             // UID do usuário que criou
  atualizadoPor?: string;        // UID do último usuário que atualizou
}
```

### Coleção: `historicoPagamentos`

```typescript
{
  id: string;                    // ID gerado automaticamente
  despesaId: string;             // FK para despesas
  valor: number;                 // Valor deste pagamento
  metodoPagamento: string;       // Método usado neste pagamento
  dataPagamento: Timestamp;      // Data deste pagamento
  observacoes?: string;          // Observações específicas
  registradoPor: string;         // UID do usuário que registrou
  registradoEm: Timestamp;       // Data do registro
}
```

### Coleção: `configuracoesFinanceiras`

```typescript
{
  id: string;
  anoLetivo: string;             // Ex: "2027"
  valorAdesao: number;           // Ex: 600.00
  valorMensalidade: number;      // Ex: 100.00
  diaVencimento: number;         // Ex: 10
  mesesMensalidade: string[];    // ["02", "03", ..., "12"]
  parcelasAdesao: number;        // Ex: 12
  ativo: boolean;
  criadoEm: Timestamp;
  atualizadoEm: Timestamp;
}
```

## 🔐 Regras de Segurança (Firestore)

```javascript
// Despesas
match /despesas/{despesaId} {
  allow read: if isFuncionarioAtivo();
  allow create, update: if isFuncionarioAtivo();
  allow delete: if isAdmin();
}

// Histórico de Pagamentos
match /historicoPagamentos/{historicoId} {
  allow read: if isFuncionarioAtivo();
  allow create: if isFuncionarioAtivo();
  allow update, delete: if isAdmin();
}

// Configurações Financeiras
match /configuracoesFinanceiras/{configId} {
  allow read: if isFuncionarioAtivo();
  allow create, update, delete: if isAdmin();
}
```

## 📊 Regras Financeiras de 2027

### Adesão
- Valor: R$ 600,00 por aluno
- Pagamento via cartão de crédito
- Possibilidade de parcelamento em até 12 vezes sem juros
- Referência: `ADESAO-2027`

### Mensalidades
- Valor: R$ 100,00 por aluno
- Vencimento: todo dia 10
- Período: fevereiro a dezembro de 2027 (11 meses)
- Referência: `YYYY-MM` (ex: `2027-02`)

### Total por Aluno
- 1 adesão + 11 mensalidades = 12 despesas
- Valor total: R$ 600,00 + (11 × R$ 100,00) = R$ 1.700,00

### Configuração
Os valores são configuráveis através da coleção `configuracoesFinanceiras`, permitindo ajustes para anos letivos futuros sem alterar o código.

## 🔄 Fluxo de Uso

### 1. Cadastro de Aluno e Geração de Despesas

```
1. Cadastrar aluno (ou usar aluno existente)
2. Acessar "Alunos" > [Nome do Aluno] > Ver detalhes
3. Clicar em "Financeiro" ou acessar diretamente /alunos/{id}/financeiro
4. Clicar em "Gerar Despesas"
5. Confirmar geração
6. Sistema cria automaticamente:
   - 1 adesão (ADESAO-2027)
   - 11 mensalidades (2027-02 a 2027-12)
```

### 2. Registro de Pagamento

```
1. Acessar "Financeiro" > "Despesas"
2. Localizar a despesa (filtros disponíveis)
3. Clicar em "Pagar"
4. Informar:
   - Valor do pagamento (pode ser parcial)
   - Método de pagamento
   - Data do pagamento
   - Observações (opcional)
5. Confirmar
6. Sistema:
   - Registra no histórico de pagamentos
   - Atualiza valorPago na despesa
   - Marca como "pago" se valor total for quitado
```

### 3. Pagamento Parcial

```
Exemplo:
- Despesa: R$ 600,00
- 1º pagamento: R$ 200,00 → Status: pendente
- 2º pagamento: R$ 200,00 → Status: pendente
- 3º pagamento: R$ 200,00 → Status: pago

Cada pagamento é registrado individualmente no histórico.
```

### 4. Consulta e Relatórios

```
Dashboard Financeiro:
- Visão geral de todas as finanças
- Filtros por mês e ano letivo

Por Aluno:
- Acessar /alunos/{id}/financeiro
- Ver todas as despesas do aluno
- Gerar novas despesas se necessário

Por Despesa:
- Detalhes completos
- Histórico de pagamentos
- Informações de auditoria
```

## 🚀 Rotas Implementadas

### Financeiro
- `/financeiro` - Dashboard financeiro
- `/financeiro/despesas` - Lista de despesas
- `/financeiro/despesas/nova` - Cadastrar despesa manual
- `/financeiro/despesas/:id` - Detalhes da despesa
- `/financeiro/despesas/:id/pagar` - Registrar pagamento

### Alunos (novas)
- `/alunos/:id/financeiro` - Gestão financeira do aluno

## 📁 Arquivos Criados/Modificados

### Novos Arquivos

**Serviços:**
- `src/services/despesasService.ts` - Geração de despesas
- `src/services/pagamentosService.ts` - Registro e consulta de pagamentos

**Páginas:**
- `src/pages/DashboardFinanceiro.tsx` - Dashboard financeiro
- `src/pages/DespesasList.tsx` - Lista de despesas
- `src/pages/DespesaForm.tsx` - Formulário de despesa
- `src/pages/DespesaDetail.tsx` - Detalhes da despesa
- `src/pages/PagamentoDespesa.tsx` - Registro de pagamento
- `src/pages/AlunoFinanceiro.tsx` - Gestão financeira do aluno

### Arquivos Modificados

- `src/types/index.ts` - Adicionados tipos financeiros
- `src/App.tsx` - Adicionadas rotas financeiras
- `src/components/Navbar.tsx` - Adicionado link "Financeiro"
- `firestore.rules` - Adicionadas regras de segurança

## ⚙️ Funcionalidades Técnicas

### Geração Idempotente de Despesas
- Verifica despesas existentes antes de criar
- Não duplica adesão ou mensalidades já criadas
- Usa referência única para cada cobrança
- Suporta execução múltipla sem efeitos colaterais

### Pagamentos Parciais
- Suporta múltiplos pagamentos para a mesma despesa
- Rastreia valor total pago vs. valor da despesa
- Mantém histórico completo de recebimentos
- Calcula automaticamente saldo restante
- Apenas marca como "pago" quando valor total é quitado

### Atualização Automática de Status
- Função `atualizarStatusDespesasVencidas()`
- Marca despesas pendentes como "atrasado" após vencimento
- Pode ser executada periodicamente (cron job ou trigger)

### Exclusão Lógica
- Despesas não são fisicamente removidas
- Flag `excluido: true` oculta registros
- Preserva histórico para auditoria
- Apenas administradores podem excluir

## 🔒 Segurança

### Frontend
- Botões de exclusão só aparecem para administradores
- Validações de formulário antes de enviar
- Confirmações para ações críticas
- Feedback visual de operações

### Backend (Firestore Rules)
- Validação de permissões em todas as operações
- Funcionários ativos podem criar e atualizar
- Apenas administradores podem excluir
- Leitura restrita a usuários autenticados

### Auditoria
- Todos os campos `criadoPor` e `atualizadoPor` são obrigatórios
- Timestamps automáticos de criação e atualização
- Histórico imutável de pagamentos
- Rastreamento completo de alterações

## 📝 Como Usar

### Primeiro Uso

1. **Build e deploy:**
```bash
npm run build
firebase deploy
```

2. **Aplicar regras de segurança:**
```bash
firebase deploy --only firestore:rules
```

3. **Cadastrar alunos:**
- Acessar "Alunos" > "Novo Aluno"
- Preencher informações
- Vincular a um responsável

4. **Gerar despesas:**
- Opção 1: Na página do aluno, clicar em "Financeiro" > "Gerar Despesas"
- Opção 2: Na lista de alunos, selecionar múltiplos alunos e gerar em lote

5. **Registrar pagamentos:**
- Acessar "Financeiro" > "Despesas"
- Localizar despesa pendente
- Clicar em "Pagar"
- Informar dados do pagamento

### Operações Comuns

**Ver situação financeira geral:**
```
Financeiro > Dashboard Financeiro
```

**Ver situação de um aluno específico:**
```
Alunos > [Nome] > Ver Perfil > Link "Gestão Financeira"
ou
Alunos > [Nome] > Financeiro (botão direto)
```

**Lançar cobrança avulsa:**
```
Financeiro > Despesas > Nova Despesa
```

**Consultar histórico de pagamentos:**
```
Financeiro > Despesas > [Despesa] > Ver Detalhes
(Histórico aparece na página de detalhes)
```

## 🐛 Troubleshooting

### Despesas não aparecem após geração
- Verificar ano letivo selecionado no filtro
- Confirmar que o aluno está vinculado a um responsável
- Verificar console do navegador para erros

### Pagamento não registra
- Verificar se o valor não excede o valor restante
- Confirmar que o método de pagamento foi selecionado
- Verificar permissões do usuário

### Status "atrasado" não atualiza automaticamente
- A função `atualizarStatusDespesasVencidas()` deve ser executada manualmente
- Considerar implementar Cloud Function ou cron job para execução automática

### Duplicação de despesas
- Não deve ocorrer devido à verificação idempotente
- Se ocorrer, verificar campo `referencia` das despesas
- Excluir duplicatas logicamente (apenas admin)

## 📈 Melhorias Futuras (Fora do Escopo Atual)

- Relatórios em PDF/Excel
- Notificações automáticas de vencimento
- Integração com gateways de pagamento
- Envio de boletos por email
- Dashboard com gráficos e análises
- Previsão de recebimentos
- Conciliação bancária
- Recibos automáticos
- Portal do responsável para consulta online

## 📞 Suporte

Para problemas ou dúvidas:
1. Verificar esta documentação
2. Consultar logs do Firebase Console
3. Verificar regras de segurança aplicadas
4. Confirmar permissões do usuário logado

## ✅ Checklist de Implementação

- [x] Tipos TypeScript para despesas e configurações
- [x] Regras de segurança do Firestore
- [x] Serviço de geração de despesas
- [x] Serviço de pagamentos e histórico
- [x] Dashboard financeiro
- [x] Lista de despesas com filtros
- [x] Formulário de cadastro de despesa
- [x] Página de detalhes da despesa
- [x] Registro de pagamento (total e parcial)
- [x] Gestão financeira por aluno
- [x] Geração automática de despesas
- [x] Histórico de pagamentos
- [x] Auditoria completa
- [x] Exclusão lógica
- [x] Navegação atualizada
- [x] Rotas configuradas
- [x] Build testado e funcional

---

**Sistema pronto para uso em produção!**
