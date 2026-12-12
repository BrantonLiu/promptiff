import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, keyChanges, reviewGaps } from '../public/canvas/core.mjs';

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

test('mutual short quantity edits do not inflate missing or added counts', () => {
  const source = ['限额十二人。', '请自带水杯。'].map((text) => ({ text }));
  const result = compare(source, ['限额二十人。', '现场提供茶点。']);
  const gaps = reviewGaps(result, 0.65);
  assert.deepEqual([...gaps.requirements], [result.coverage[1]]);
  assert.deepEqual([...gaps.additions], [result.rows[1]]);
  assert.equal(result.coverage[0].score, 0.25);
  assert.equal(result.rows[0].changes.length, 1);
  for (const text of ['限额 12 人', '限额十二人']) {
    const same = reviewGaps(compare(source, [text]), 0.65);
    assert.equal(same.additions.size, 0);
  }
  for (const text of ['二十人限额', '取消限额二十人', '二十人']) {
    const other = reviewGaps(compare(source, [text]), 0.95);
    assert.equal(other.additions.size, 1);
  }
});
