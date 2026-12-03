import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capitalizarPalavrasLongas, formatCEP, formatCPF, formatPhone, formatRG } from '../src/utils/formatters.ts';

test('formata documentos e contatos sem modificar formatos de RG diferentes', () => {
  assert.equal(formatCPF('12345678901'), '123.456.789-01');
  assert.equal(formatPhone('31987654321'), '(31) 98765-4321');
  assert.equal(formatCEP('36000000'), '36000-000');
  assert.equal(formatRG('123456789'), '12.345.678-9');
  assert.equal(formatRG('MG-12345X'), 'MG-12345X');
});

test('capitaliza somente palavras com mais de quatro letras', () => {
  assert.equal(capitalizarPalavrasLongas('maria de oliveira'), 'Maria de Oliveira');
  assert.equal(capitalizarPalavrasLongas('RUA dos FLORES'), 'RUA dos Flores');
});
