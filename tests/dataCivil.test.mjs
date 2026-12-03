import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataCivilParaCampo, dataCivilParaDate } from '../src/utils/dataCivil.ts';

test('datas antigas e novas mantêm o dia de nascimento', () => {
  assert.equal(dataCivilParaCampo(new Date('2005-02-28T00:00:00.000Z')), '2005-02-28');
  assert.equal(dataCivilParaCampo(dataCivilParaDate('2005-02-28')), '2005-02-28');
});

test('datas inexistentes são rejeitadas', () => {
  assert.throws(() => dataCivilParaDate('2025-02-30'));
  assert.throws(() => dataCivilParaDate(''));
});
