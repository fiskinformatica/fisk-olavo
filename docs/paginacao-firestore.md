# Paginação e classificação de cobranças

O campo `classeCobranca` representa a classificação existente da aplicação:
`material` inclui cobranças do tipo material e registros antigos do tipo outra
cujo título identifica material didático; os demais são `cobranca`. A edição
recalcula o campo a partir do título e do tipo efetivamente gravados.

O script `scripts/migrar-classe-cobranca.mjs` percorre despesas por cursor e,
por padrão, apenas informa quantos registros precisam ser atualizados:

```powershell
node scripts/migrar-classe-cobranca.mjs --project ID_DO_PROJETO
```

Este comando de leitura pode consumir quota do projeto informado. A opção
`--apply` está bloqueada fora do emulador. No emulador, a escrita usa transações,
reavalia cada documento antes de atualizá-lo e pode ser repetida sem alterar
registros já normalizados. Nenhuma migração de produção foi executada.

O índice local de ano letivo e classe dá suporte à consulta de classificação.
Na consulta remota realizada durante esta implementação, o projeto configurado
não possuía índices compostos nem overrides. Antes de qualquer publicação futura,
confira novamente os índices remotos e reconcilie eventuais alterações posteriores.

As telas financeiras ainda não usam esse campo. Não devem ser alteradas para
depender dele até que os registros antigos estejam normalizados e que todos os
filtros, valores agregados e operações de escrita sejam compatíveis. Em especial,
documentos antigos podem não conter `valorPago`, e a situação financeira depende
do saldo e da data atual; uma soma simples desses campos não reproduz os totais
e filtros existentes.
