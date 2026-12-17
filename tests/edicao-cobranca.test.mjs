import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: `
    export { preencherEdicao, camposComuns, alteracoesEdicao } from './src/utils/camposEdicao';
    export { editarLote } from './src/services/edicaoLoteService';
    export { atualizarDespesa } from './src/services/crudService';
    export { excluirDespesa } from './src/services/pagamentosService';
    export { registro } from 'firebase/firestore';
  `, resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'esm', write: false,
  plugins: [{ name: 'simulacao', setup(b) {
    b.onResolve({filter: /^(firebase\/firestore|\.\.\/lib\/firebase)$/}, () => ({path:'firebase',namespace:'mock'}));
    b.onLoad({filter: /.*/,namespace:'mock'}, () => ({contents: `
      export const auth={currentUser:{uid:'admin'}}, db={}, registro={};
      export const doc=(_db,_colecao,id)=>id, arrayUnion=x=>[x], Timestamp={now:()=>1,fromDate:x=>x};
      export const updateDoc=doc, collection=doc, query=doc, where=doc, getDocs=doc;
      export const runTransaction=(_,fn)=>fn({
        get:()=>({exists:()=>true,data:()=>registro.atual}),
        update:(id,dados)=>{registro.gravado=dados; registro.escritas?.set(id,dados)}
      });
    `}));
  }}],
});
const { preencherEdicao, camposComuns, alteracoesEdicao, editarLote, atualizarDespesa, excluirDespesa, registro } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const original = { anoLetivo:'2026', valor:100, status:'pendente', referencia:'2026-05' };

for (const tipo of ['mensalidade','material']) {
  test('edita e registra valores anteriores de ' + tipo, async () => {
    registro.atual = {...original,tipo};
    const dados = {anoLetivo:'2027', titulo:'Livro', valor:125, observacoes:'Entregue', dataVencimento:new Date('2027-05-10')};
    assert.ok((await atualizarDespesa('id',dados)).sucesso);
    for (const [campo,valor] of Object.entries(dados)) assert.equal(registro.gravado[campo],valor);
    assert.equal(registro.gravado.historicoAlteracoes[0].anoLetivoAnterior,'2026');
    assert.equal(registro.gravado.referencia,undefined);
  });
  test('exclui apenas sem recebimentos em ' + tipo, async t => {
    t.mock.method(console,'error',()=>{});
    registro.atual = {...original,tipo,valorPago:50};
    registro.gravado = null;
    const excluir = () => excluirDespesa('id','admin',true);
    assert.equal((await excluir()).sucesso,false);
    assert.equal((await atualizarDespesa('id',{valor:10})).sucesso,false);
    assert.equal(registro.gravado,null);
    registro.atual.valorPago=0;
    assert.ok((await excluir()).sucesso);
    assert.equal(registro.gravado.excluido,true);
    assert.ok(!('motivoExclusao' in registro.gravado));
  });
}

test('edita várias parcelas quitadas preservando o recebido sem estorno', async () => {
  registro.atual = {...original,tipo:'mensalidade',status:'pago'};
  const resposta = await editarLote(['1','2'], { valor:120, meses:0, titulo:'Curso', anoLetivo:'2027', observacoes:'Atualizado' });
  assert.deepEqual(resposta, {alteradas:['1','2'], falhas:[]});
  assert.equal(registro.gravado.valorPago,100);
  assert.equal(registro.gravado.status,'pendente');
  assert.equal(registro.gravado.anoLetivo,'2027');
  assert.equal(registro.gravado.observacoes,'Atualizado');
  assert.equal(registro.gravado.titulo,'Curso');
  assert.equal(registro.gravado.valor,120);
});

test('permite apagar observações sem alterar outros campos', async () => {
  registro.atual = {...original,tipo:'material',observacoes:'Antiga'};
  await editarLote(['1','2'], {meses:0,observacoes:''});
  assert.equal(registro.gravado.observacoes,'');
  assert.ok(!('valor' in registro.gravado));
  assert.ok(!('anoLetivo' in registro.gravado));
});

for (const tipo of ['material','mensalidade']) {
  test('altera só o ano das 57 parcelas selecionadas em vários grupos de ' + tipo, async () => {
    const ids = Array.from({length:57},(_,i)=>tipo + '-' + i);
    registro.atual = {...original,tipo,status:'pago',valorPago:100};
    registro.escritas = new Map();
    const resultado = await editarLote(ids,{anoLetivo:'2027',meses:0});
    assert.deepEqual(resultado,{alteradas:ids,falhas:[]});
    assert.deepEqual([...registro.escritas.keys()],ids);
    for (const dados of registro.escritas.values()) {
      assert.equal(dados.anoLetivo,'2027');
      assert.deepEqual(Object.keys(dados).sort(),['anoLetivo','atualizadoEm','atualizadoPor','historicoAlteracoes']);
    }
  });
}

test('preenche dados comuns e ao editar o ano preserva os demais campos', async () => {
  const linha = {...original,tipo:'material', titulo:'Livro', observacoes:'Entregue', dataVencimento:new Date('2026-05-10T15:00:00Z')};
  const atuais = camposComuns([linha, {...linha}]);
  assert.deepEqual(atuais,{ano:'2026',titulo:'Livro',valor:'100.00',observacoes:'Entregue',vencimento:'2026-05-10'});
  registro.atual = linha;
  await editarLote(['1','2'],alteracoesEdicao(atuais,{ano:'2027'},0,false));
  assert.equal(registro.gravado.anoLetivo,'2027');
  for (const chave of ['titulo','valor','observacoes','dataVencimento']) assert.ok(!(chave in registro.gravado));
});

test('não copia valores diferentes da primeira parcela e permite definir vencimento comum', async () => {
  const linha = {...original,tipo:'mensalidade',dataVencimento:new Date('2026-05-10T15:00:00Z')};
  const atuais = camposComuns([linha,{...linha,valor:200,observacoes:'Obs',dataVencimento:new Date('2026-06-10T15:00:00Z')}]);
  assert.deepEqual(atuais,{ano:'2026',titulo:'Mensalidade',valor:undefined,observacoes:undefined,vencimento:undefined});
  registro.atual = linha;
  await editarLote(['1','2'],alteracoesEdicao(atuais,{vencimento:'2026-07-01'},0,false));
  assert.equal(registro.gravado.dataVencimento.toISOString(),'2026-07-01T15:00:00.000Z');
  assert.ok(!('valor' in registro.gravado));
  assert.ok(!('observacoes' in registro.gravado));
});

test('exibe a primeira parcela marcada e só envia o ano editado quando os dados divergem', async () => {
  const primeira = {...original,tipo:'mensalidade',anoLetivo:'2028',observacoes:'Turma A',dataVencimento:new Date('2027-12-10T15:00:00Z')};
  const segunda = {...primeira,anoLetivo:'2026',valor:200,observacoes:'Turma B',dataVencimento:new Date('2026-05-12T15:00:00Z')};
  const lista = [primeira,segunda];
  assert.deepEqual(preencherEdicao(lista,{}),{titulo:'Mensalidade',ano:'2028',valor:'100.00',vencimento:'2027-12-10',observacoes:'Turma A'});
  assert.equal(preencherEdicao([segunda,primeira],{}).valor,'200.00');
  const edicao = {ano:'2027'};
  assert.equal(preencherEdicao(lista,edicao).ano,'2027');
  registro.atual = segunda;
  await editarLote(['1','2'],alteracoesEdicao(camposComuns(lista),edicao,0,false));
  assert.equal(registro.gravado.anoLetivo,'2027');
  for (const campo of ['valor','observacoes','dataVencimento','titulo']) assert.ok(!(campo in registro.gravado));
});
