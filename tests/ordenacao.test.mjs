import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPor, proximaOrdem } from '../src/utils/ordenacao.ts';

test('clique repetido inverte e nova coluna inicia crescente', () => {
  const inicio = proximaOrdem({ordem:'', inversa:false}, 'Valor');
  assert.deepEqual(inicio, {ordem:'Valor', inversa:false});
  const inversa = proximaOrdem(inicio,'Valor');
  assert.equal(inversa.inversa,true);
  assert.deepEqual(proximaOrdem(inversa,'Aluno'), {ordem:'Aluno', inversa:false});
});

test('ordena valores antes de paginar sem modificar a seleção', () => {
  const dados = [100, 20, 91, 14, 15, 11, 33, 23, 77, 31, 92, 60, 2.05];
  assert.deepEqual(ordenarPor(dados, n => n).slice(0, 3), [2.05,11,14]);
  assert.deepEqual(ordenarPor(dados, n => n,true).slice(0, 3), [100,92,91]);
  assert.equal(dados[0],100);
});

test('nomes, acentos e números nos títulos', () => {
  assert.deepEqual(ordenarPor(['Bruna','álvaro','Ana'], n=>n), ['álvaro','Ana','Bruna']);
  assert.deepEqual(ordenarPor(['Livro 10','Livro 2'], n=>n), ['Livro 2','Livro 10']);
});

test('datas em ordem cronológica com campos vazios no final', () => {
  const a = new Date('2026-12-31'), b = new Date('2027-01-01');
  assert.deepEqual(ordenarPor([null,b,a], d=>d), [a,b,null]);
  assert.deepEqual(ordenarPor([null,a,b], d=>d,true), [b,a,null]);
});
