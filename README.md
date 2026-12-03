# Fisk Olavo Bilíngue

Aplicação administrativa em React, TypeScript, Tailwind e Firebase para cadastros e controle de cobranças.

**A versão 1.0.0 está em preparação e não está liberada para produção.** Antes do deploy, complete a revisão das regras e dos fluxos relacionados abaixo e execute os testes em ambiente isolado.

## Instalação e execução

Requisitos: Node.js, npm e um projeto Firebase configurado com Authentication (e-mail e senha) e Firestore.

```sh
npm ci
```

Copie `.env.example` para `.env.local` e preencha as variáveis `VITE_FIREBASE_*` com a configuração do aplicativo web Firebase. Arquivos de ambiente privados não devem ser versionados. As variáveis do frontend são públicas: a proteção de dados depende das regras do Firestore e da autenticação.

```sh
npm run dev
npm run lint
npm run build
npm run preview
```

## Testes isolados

Os testes puros usam o runner nativo do Node. Para as regras e operações financeiras é necessário Java e Firebase CLI; os comandos usam exclusivamente o projeto de demonstração `demo-fisk-test` e os emuladores locais configurados em `firebase.emulator.json`.

```sh
node --test tests/financeiro.test.mjs
node tests/build-emulator.mjs
firebase emulators:exec --config firebase.emulator.json --project demo-fisk-test --only auth,firestore "node tests/emulator.mjs"
```

## Firestore e compatibilidade

As regras propostas estão em `firestore.rules`, ainda não publicadas. Pagamentos e estornos utilizam o documento de histórico e a cobrança na mesma transação; IDs estáveis protegem novas mensalidades por aluno e competência. Mensalidades antigas são consultadas antes do lançamento. Mensalidades canceladas permanecem no histórico e bloqueiam novo lançamento da mesma competência; uma política segura de relançamento ainda precisa ser definida.

Consultas por `alunoId` + `anoLetivo`, por `responsavelId` + `anoLetivo` e outras combinações podem exigir índices compostos. Verifique os links de criação fornecidos pelo Firestore em um projeto de homologação; não há arquivo de índices completo revisado nesta versão. A reescrita do Hosting em `firebase.json` direciona rotas para `index.html`.

## Pendências que impedem publicação

- Concluir testes de segurança para perfis, operações concorrentes, campos legados e regras em todas as telas. As regras propostas podem bloquear caminhos antigos que ainda precisam ser adaptados.
- O arquivamento de responsáveis está bloqueado: é necessária uma verificação autoritativa de vínculos que não dependa apenas de consulta no cliente.
- A verificação de mensalidades antigas acontece antes da transação; clientes antigos que criam IDs aleatórios podem disputar com o cliente novo. A proteção de repetição de pagamento depende do armazenamento local do navegador e não cobre dispositivos independentes.
- Revisar inconsistências entre histórico e saldo em documentos antigos antes de operar dados reais. As regras de exclusão definitiva são bloqueadas; não execute scripts de limpeza.
- Concluir o formulário unificado de cobranças, revisão de cadastros, acessibilidade e validação visual das rotas.
- Resolver os avisos de lint e validar os fluxos completos de produção com dados de teste.

## Exclusão permanente de uma conta de acesso

O Firebase Authentication não permite que um administrador exclua a conta de outra pessoa pelo SDK de navegador. O procedimento abaixo usa o Firebase Admin SDK em uma máquina administrativa confiável, com Application Default Credentials de uma identidade do Google Cloud autorizada no projeto. Nunca coloque essas credenciais em arquivos do frontend. A credencial privilegiada é a autorização efetiva; o UID do administrador informado serve para verificar o cadastro e registrar a operação, não comprova por si só a identidade de quem executa o comando.

Localize o UID do funcionário no diálogo de exclusão e o UID do administrador no console do Firebase Authentication. Execute em um terminal interativo, depois de conferir o projeto e o alvo:

```sh
npm run excluir-usuario -- --project ID_DO_PROJETO --admin UID_ADMINISTRADOR --uid UID_FUNCIONARIO
```

O comando mostra o impacto e exige digitar `EXCLUIR UID_FUNCIONARIO`. Ele inativa primeiro o cadastro, remove a conta do Authentication, remove o documento `usuarios` e mantém os documentos financeiros. Um registro mínimo é gravado em `auditoriaOperacoes`. Se houver falha após o início, o usuário permanece inativo; repita o mesmo comando para concluir e confira o estado nos dois serviços. Como Authentication e Firestore são serviços distintos, essas etapas não são uma transação única.

O procedimento recusa o próprio UID e contas de administrador. Alterações de acesso de administradores estão bloqueadas no cliente; a gestão dessas contas ainda exige um procedimento de servidor com proteção contra concorrência e verificação do último administrador. Não execute o comando com dados de produção durante testes.

## Publicação futura

Após a aprovação técnica e funcional, o GitHub Pages pode publicar a build estática na branch `gh-pages`:

```sh
npm install
npm run deploy
```

O `predeploy` gera a build automaticamente. O diretório precisa ser um repositório Git com um remoto de publicação configurado e permissão de escrita; nas configurações do GitHub Pages, selecione a branch `gh-pages` e a pasta `/ (root)`. Para domínio próprio, configure o domínio no GitHub Pages e mantenha um arquivo `public/CNAME` com o domínio desejado. Adicione o domínio publicado aos domínios autorizados do Firebase Authentication e confira as regras de acesso e a configuração Firebase do ambiente antes de publicar. A publicação pelo GitHub Pages não atualiza regras ou índices do Firestore.

Para publicar as regras do Firestore e usar o Firebase Hosting, selecione explicitamente o projeto Firebase correto e gere a build:

```sh
npm run build
firebase use <id-do-projeto>
firebase deploy --only firestore:rules,hosting
```

O deploy não é automático. Não use o projeto de produção para testes destrutivos.
