import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compare,
  lexical,
  keyChanges,
  cosine,
} from '../public/canvas/core.mjs';
import { prepareDocument } from '../public/canvas/document.mjs';
import { compareSession } from '../cli/compare.mjs';

test('key changes remain visible even on a perfect match and with identical vectors', () => {
  for (const [text, output, type] of [
    ['金额不超过1000元。', '金额不超过10000元。', 'number'],
    ['增长 10%。', '增长 1.0%。', 'number'],
    ['金额为 +500 元。', '金额为 -500 元。', 'number'],
    ['版本 v1.2.3', '版本 v1.2.4', 'number'],
    ['保留 3 天', '保留 3 小时', 'number'],
    ['所有数据只允许在本地处理。', '所有数据不允许在本地处理。', 'negation'],
    ['可以上传。', '禁止上传。', 'negation'],
    ['至少 2 人', '至多 2 人', 'condition'],
    ['必须提交', '可以提交', 'condition'],
    ['We must send it.', 'We must not send it.', 'negation'],
  ]) {
    for (const vectors of [null, { [text]: [1], [output]: [1] }]) {
      const {
        rows: [row],
      } = compare([{ text }], [output], vectors);
      assert.ok(
        row.changes.some((change) => change.type === type),
        text,
      );
    }
  }
  assert.deepEqual(keyChanges('保留 3 天', '保留3天。'), []);
  assert.deepEqual(keyChanges('不超过1000元。', '不超过1000元。'), []);
  assert.deepEqual(
    compare([{ text: '必须下载文件' }], ['发布新闻。']).rows[0].changes,
    [],
  );
});

test('optimized matching preserves scores, stable top three and reverse best location', () => {
  const all = [
    '甲乙',
    '甲丙',
    '甲乙丙',
    'Hello world!',
    'Hello',
    '!!!',
    '甲乙',
  ];
  const source = all.map((text) => ({ text }));
  const target = [...all].reverse();
  const semantic = Object.fromEntries(
    all.map((t, i) => [t, [i - 3, 1, i % 2]]),
  );
  for (const vectors of [null, semantic]) {
    const score = (a, b) =>
      vectors ? cosine(vectors[a], vectors[b]) : lexical(a, b);
    const { rows, coverage } = compare(source, target, vectors);
    for (const row of rows) {
      const expected = source
        .map(({ text }, index) => ({ index, score: score(row.text, text) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      assert.deepEqual(row.candidates, expected);
    }
    for (const ref of coverage) {
      const scores = target.map((text) => score(text, ref.text));
      assert.equal(ref.score, Math.max(...scores));
      assert.equal(ref.targetIndex, scores.indexOf(ref.score));
    }
  }
  assert.throws(() => compare([{ text: 'a' }], ['b'], { a: [1], b: [1, 2] }));
});

test('JSON source survives preview and scoring without numeric or key loss', async () => {
  const raw = '{"id":9007199254740993,"v":1.00,"v":1e400}';
  const doc = prepareDocument(raw, 'json');
  assert.equal(doc.blocks[0].plain, raw);
  assert.equal(doc.units[0].text, raw);
  const report = await compareSession({
    version: 1,
    title: 'JSON',
    turns: [{ id: 't', text: raw.replace('993', '992') }],
    artifacts: [{ id: 'a', turnId: 't', text: raw, format: 'json' }],
  });
  assert.equal(report.rows[0].text, raw);
  assert.equal(report.rows[0].changes[0].to[0], '9007199254740993');
});

test('no embeddings request on empty or over-limit documents even with duplicate sentences', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('unexpected request');
  });
  for (const text of ['# 无正文', '条款。'.repeat(600)]) {
    await assert.rejects(
      compareSession(
        {
          version: 1,
          title: 'test',
          turns: [{ id: 't', text: '要求。' }],
          artifacts: [{ id: 'a', turnId: 't', text, format: 'markdown' }],
        },
        { engine: 'remote', remote: {} },
      ),
      /正文|600/,
    );
  }
  assert.equal(fetch.mock.callCount(), 0);
});
