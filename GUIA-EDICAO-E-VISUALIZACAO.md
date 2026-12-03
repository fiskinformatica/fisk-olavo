# 📖 Guia de Uso - Funcionalidades de Edição e Visualização

## 🎯 Como Acessar as Páginas

### 1️⃣ Página de Visualização com Botões de Editar e Excluir

**Caminho:** `/visualizacao`

**O que você verá:**
- 3 abas: Responsáveis, Alunos, Despesas
- Cada linha da tabela tem 3 botões:
  - **Ver** (azul Fisk) - Abre página de detalhes
  - **Editar** (azul) - Abre página de edição dedicada
  - **Excluir** (vermelho) - Abre modal de confirmação

**Como testar:**
1. Acesse http://localhost:5174/visualizacao
2. Você verá uma tabela com registros
3. Na coluna "Ações" à direita, verá os 3 botões

---

### 2️⃣ Páginas de Detalhes Individuais

#### Detalhes de Responsável
**Caminho:** `/responsaveis/:id`

**Como acessar:**
- Clique no botão "Ver" na tabela de responsáveis
- Ou acesse diretamente: http://localhost:5174/responsaveis/[ID_DO_RESPONSAVEL]

**O que você verá:**
- Informações completas do responsável
- Lista de alunos vinculados
- Timeline financeira de cada aluno
- Botões de ação

---

#### Detalhes de Aluno
**Caminho:** `/alunos/:id`

**Como acessar:**
- Clique no botão "Ver" na tabela de alunos
- Ou acesse diretamente: http://localhost:5174/alunos/[ID_DO_ALUNO]

**O que você verá:**
- Dados pessoais do aluno
- Informações do responsável vinculado
- Botão para ver financeiro completo

---

#### Detalhes de Despesa
**Caminho:** `/financeiro/despesas/:id`

**Como acessar:**
- Clique no botão "Ver" na tabela de despesas
- Ou acesse diretamente: http://localhost:5174/financeiro/despesas/[ID_DA_DESPESA]

**O que você verá:**
- Detalhes completos da despesa
- Status de pagamento
- Histórico
- Opções de editar e pagar

---

### 3️⃣ Páginas de Edição Dedicadas

#### Editar Responsável
**Caminho:** `/responsaveis/:id/editar`

**Como acessar:**
- Na tabela de visualização, clique no botão **"Editar"** (azul) ao lado do responsável
- Ou na página de detalhes do responsável, clique em "Editar"

**Campos editáveis:**
- Nome completo
- CPF
- Telefone
- Email
- Parentesco
- CEP
- Endereço

---

#### Editar Aluno
**Caminho:** `/alunos/:id/editar`

**Como acessar:**
- Na tabela de visualização, clique no botão **"Editar"** (azul) ao lado do aluno
- Ou na página de detalhes do aluno, clique em "Editar"

**Campos editáveis:**
- Nome completo
- CPF
- Email
- Data de nascimento
- Turma
- Ano letivo
- Status (Ativo/Inativo)

---

#### Editar Despesa
**Caminho:** `/financeiro/despesas/:id/editar`

**Como acessar:**
- Na tabela de visualização, clique no botão **"Editar"** (azul) ao lado da despesa
- Ou na página de detalhes da despesa, clique em "Editar"

**Campos editáveis:**
- Aluno
- Responsável
- Tipo (Mensalidade/Adesão/Outra)
- Status (Pendente/Pago/Atrasado/Cancelado)
- Valor
- Data de vencimento
- Referência
- Observações

---

## 🔍 Solução de Problemas

### Não estou vendo os botões "Editar"

**Possíveis causas:**

1. **Cache do navegador**
   - Pressione `Ctrl + Shift + R` (Windows) ou `Cmd + Shift + R` (Mac) para recarregar sem cache

2. **Servidor não atualizado**
   - Pare o servidor (Ctrl + C)
   - Execute novamente: `npm run dev`

3. **Verificar se está na página correta**
   - A URL deve ser: `http://localhost:5174/visualizacao`
   - Não confunda com outras páginas similares

4. **Limpar node_modules e reinstalar**
   ```bash
   rm -rf node_modules
   npm install
   npm run dev
   ```

---

### Não estou vendo as páginas de detalhes

**Possíveis causas:**

1. **Clicando no lugar errado**
   - Certifique-se de clicar no botão "Ver" (não em "Editar" ou "Excluir")

2. **ID inválido**
   - Verifique se o registro existe no banco de dados
   - A URL deve ter um ID válido no final

3. **Erro de rota**
   - Verifique o console do navegador (F12) para erros
   - As rotas foram adicionadas no App.tsx

---

## 📸 Como Deve Parecer

### Tabela de Visualização
```
┌─────────────┬─────────┬──────────────┬────────────────────────┐
│ Nome        │ CPF     │ Telefone     │ Ações                  │
├─────────────┼─────────┼──────────────┼────────────────────────┤
│ João Silva  │ 123...  │ (11) 9...    │ Ver | Editar | Excluir│
└─────────────┴─────────┴──────────────┴────────────────────────┘
```

### Botões na coluna "Ações"
- **Ver** → Cor: azul Fisk (#0066CC)
- **Editar** → Cor: azul (#2563EB)
- **Excluir** → Cor: vermelho (#DC2626)

---

## ✅ Checklist de Verificação

- [ ] Servidor está rodando (`npm run dev`)
- [ ] Acesso à URL correta: `http://localhost:5174/visualizacao`
- [ ] Cache do navegador limpo (Ctrl + Shift + R)
- [ ] Há registros cadastrados no banco de dados
- [ ] Console do navegador não mostra erros (F12)
- [ ] Está logado no sistema

---

## 🆘 Se Nada Funcionar

Execute estes comandos na ordem:

```bash
# 1. Parar o servidor
Ctrl + C

# 2. Limpar e reinstalar
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install

# 3. Rodar novamente
npm run dev

# 4. Limpar cache do navegador
# Pressione Ctrl + Shift + Del
# Selecione "Cache" e "Cookies"
# Limpar dos últimos 7 dias

# 5. Acesse a URL completa
http://localhost:5174/visualizacao
```

---

## 📞 Contato

Se mesmo assim não funcionar, me avise e eu vou:
1. Verificar o código linha por linha
2. Criar uma captura de tela mostrando onde estão os botões
3. Fazer debug em tempo real
