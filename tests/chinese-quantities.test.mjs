import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, keyChanges } from '../public/canvas/core.mjs';

test('book club capacity changes survive low lexical scores and optional punctuation', () => {
  for (const text of ['限额十二人。', '限额十二人']) {
    const { rows } = compare(
      [{ text: '周六下午开场。' }, { text }, { text: '请自带水杯。' }],
      ['周六下午开场。', '限额二十人。', '现场提供茶点。'],
    );
    const [best] = rows[1].candidates;
    assert.equal(best.index, 1);
    assert.ok(best.score < 0.35);
    assert.deepEqual(rows[1].changes, [
      { type: 'number', from: ['十二人'], to: ['二十人'] },
    ]);
    assert.deepEqual(rows[2].changes, []);
  }
});

test('Chinese integer quantities compare by value while findings retain original tokens', () => {
  for (const [before, after] of [
    ['限额十二人', '限额 12 人'],
    ['等待十天', '等待10天'],
    ['两千克', '2 千克'],
    ['两千零三十名', '2030 名'],
    ['一百零一位', '101位'],
    ['二〇二六年', '2026年'],
    ['三万元', '3万元'],
    ['统一要求，三思而后行。', '深思熟虑。'],
    ['单位使用千克', '单位使用公斤'],
  ]) {
    assert.deepEqual(keyChanges(before, after), [], before);
  }
  assert.deepEqual(keyChanges('十二人，支付 20 元', '12人，支付三十元'), [
    { type: 'number', from: ['十二人', '20 元'], to: ['12人', '三十元'] },
  ]);
  assert.deepEqual(keyChanges('保留三天', '保留三小时'), [
    { type: 'number', from: ['三天'], to: ['三小时'] },
  ]);
  assert.deepEqual(keyChanges('一百二人', '102人'), [
    { type: 'number', from: ['一百二人'], to: ['102人'] },
  ]);
  assert.deepEqual(keyChanges('两三天', '23天'), [
    { type: 'number', from: ['两三天'], to: ['23天'] },
  ]);
});
