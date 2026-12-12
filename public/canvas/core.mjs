// Shared by the browser and the dependency-free local CLI.
export const MAX_TEXT = 60000;
export const MAX_SENTENCES = 600;
export function sentences(text) {
  // Keep every character, including punctuation and whitespace.
  const parts =
    text.match(/[\s\S]+?(?:[。！？!?；;\n]+|[.](?=\s|$)|$)/gu) || [];
  return parts.flatMap((part) => {
    const chars = Array.from(part);
    const result = [];
    for (let i = 0; i < chars.length; i += 100)
      result.push(chars.slice(i, i + 100).join(''));
    return result;
  });
}
export function validateSession(value) {
  if (
    !value ||
    value.version !== 1 ||
    typeof value.title !== 'string' ||
    !Array.isArray(value.turns) ||
    !Array.isArray(value.artifacts)
  )
    throw new Error('需要 version: 1、title、turns 和 artifacts 的会话 JSON。');
  if (
    !value.turns.length ||
    !value.artifacts.length ||
    value.turns.length > 100 ||
    value.artifacts.length > 50
  )
    throw new Error('会话须包含 1–100 轮 prompt 和 1–50 个产出物。');
  const ids = new Set();
  let size = 0;
  const turns = value.turns.map((turn) => {
    if (
      !turn ||
      typeof turn.id !== 'string' ||
      !turn.id ||
      ids.has(turn.id) ||
      typeof turn.text !== 'string' ||
      !turn.text.trim()
    )
      throw new Error('Prompt 必须有唯一 id 和非空 text。');
    ids.add(turn.id);
    size += turn.text.length;
    return {
      id: turn.id,
      text: turn.text,
      label: typeof turn.label === 'string' ? turn.label : turn.id,
    };
  });
  const artifactIds = new Set();
  const artifacts = value.artifacts.map((item) => {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id ||
      artifactIds.has(item.id) ||
      typeof item.text !== 'string' ||
      !item.text.trim() ||
      !ids.has(item.turnId)
    )
      throw new Error('产出物需要唯一 id、非空 text 和有效 turnId。');
    artifactIds.add(item.id);
    size += item.text.length;
    return {
      id: item.id,
      title: typeof item.title === 'string' ? item.title : item.id,
      text: item.text,
      turnId: item.turnId,
      format: ['text', 'markdown', 'json', 'csv', 'code', 'html'].includes(
        item.format,
      )
        ? item.format
        : 'text',
    };
  });
  if (size > MAX_TEXT)
    throw new Error('单个会话最多 60,000 字符，请缩小导出范围。');
  return { version: 1, title: value.title.slice(0, 200), turns, artifacts };
}
function grams(text) {
  const chars = Array.from(text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  return new Set(
    chars.length < 2 ? chars : chars.slice(1).map((c, i) => chars[i] + c),
  );
}
export function lexical(a, b) {
  if (a === b) return 1;
  return dice(grams(a), grams(b));
}
function dice(x, y) {
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const gram of x) if (y.has(gram)) shared++;
  return (2 * shared) / (x.size + y.size);
}

function vectorInfo(values, dimensions) {
  if (
    !Array.isArray(values) ||
    !values.length ||
    (dimensions !== undefined && values.length !== dimensions) ||
    values.some((n) => !Number.isFinite(n))
  )
    throw new Error('无效的语义向量。');
  const norm = Math.hypot(...values);
  if (!norm || !Number.isFinite(norm)) throw new Error('语义向量长度无效。');
  return { values, norm };
}
function similarity(a, b) {
  let sum = 0;
  for (let i = 0; i < a.values.length; i++) sum += a.values[i] * b.values[i];
  return Math.max(-1, Math.min(1, sum / a.norm / b.norm));
}
export function cosine(a, b) {
  return similarity(vectorInfo(a), vectorInfo(b, a.length));
}

export function validateComparison(source, target) {
  if (!source.length) throw new Error('请选择至少一轮 prompt 开始比对。');
  if (!target.length)
    throw new Error('产出没有可比对的正文，标题与表头不计分。');
  if (source.length + target.length > MAX_SENTENCES)
    throw new Error('本次比对最多 600 个句子，请减少轮次或缩短产出物。');
}

// Inspect the closest sentence independently of the similarity threshold.
// Keep the original tokens so a reviewer can see exactly what changed.
const measures =
  /万元|亿元|元|美元|人民币|天|年|月|日|小时|分钟|毫秒|秒|公斤|千克|克|公里|米|次|个|人|名|位/;
const number = /(?:[+\-−]\s*)?[$¥€£]?\d+(?:,\d{3})*(?:\.\d+)*(?:[eE][+-]?\d+)?/;
const otherUnits =
  /%|‰|(?:[kmgt]?i?b|kg|ms|km|cm|hours?|days?|minutes?|seconds?)\b/;
// Require a measure after a Chinese numeral to avoid matching words such as
// “统一” and “三思而后行”. Prefer the complete measure in “两千克”.
const hanQuantity = String.raw`([零〇一二两三四五六七八九十][零〇一二两三四五六七八九十百千]*?)\s*(${measures.source})`;
const numericSignal = new RegExp(
  String.raw`${number.source}(?:\s*(?:${measures.source}|${otherUnits.source}))?|${hanQuantity}`,
  'giu',
);
const wholeQuantity = new RegExp(`^${hanQuantity}$`, 'u');

function quantityKey(token) {
  const match = wholeQuantity.exec(token);
  if (!match) return token;
  const [, text, unit] = match;
  const digits = text
    .replaceAll('两', '二')
    .replaceAll('〇', '零')
    .replace(/[零一二三四五六七八九]/gu, (c) =>
      '零一二三四五六七八九'.indexOf(c),
    );
  // Years can be read digit by digit. Keep ranges like “两三天” literal.
  if (unit === '年' && /^\d{4}$/.test(digits)) return digits + unit;
  // Do not interpret the abbreviated “一百二” (often 120) as “一百零二”.
  if (/[百千][1-9]$/u.test(digits)) return token;
  // Match explicit thousands, hundreds, tens and ones in descending order.
  const places =
    /^(?:([1-9])千)?(?:0?([1-9])百)?(?:0?([1-9])十)?(?:0?(\d))?$/.exec(
      digits.replace(/^十/, '1十'),
    );
  if (!places) return token;
  const [, thousands = 0, hundreds = 0, tens = 0, ones = 0] = places;
  return (
    String(thousands * 1000 + hundreds * 100 + tens * 10 + Number(ones)) + unit
  );
}
const signals = [
  ['number', numericSignal],
  [
    'negation',
    /禁止|没有|不得|无需|不可|不能|不许|不要|不|严禁|拒绝|未曾|未能|无须|\b(?:not|never|no|without|cannot|forbidden|prohibited)\b|n['’]t\b/giu,
  ],
  [
    'condition',
    /至少|至多|最多|最少|超过|低于|高于|少于|大于|小于|必须|应当|可以|允许|仅限|仅当|只有|除非|只允许|>=?|<=?|[≤≥]|\b(?:must|may|shall|should|optional|required|only|unless|at (?:least|most)|more than|less than)\b/giu,
  ],
];
export function keyChanges(before, after) {
  if (before === after) return [];
  const changes = [];
  for (const [type, pattern] of signals) {
    const tokens = (text) =>
      (text.match(pattern) || []).map((token) => token.trim());
    const from = tokens(before),
      to = tokens(after);
    const normalize = (values) =>
      (type === 'number' ? values.map(quantityKey) : values)
        .join('|')
        .replace(/\s/g, '');
    if (normalize(from) !== normalize(to)) changes.push({ type, from, to });
  }
  return changes;
}

export function compare(source, target, vectors = null) {
  validateComparison(source, target);
  // Never retain user text or vector data across comparisons.
  const features = new Map();
  let dimensions;
  for (const text of [...source.map((item) => item.text), ...target]) {
    if (features.has(text)) continue;
    const feature = vectors
      ? vectorInfo(vectors[text], dimensions)
      : grams(text);
    if (vectors) dimensions = feature.values.length;
    features.set(text, feature);
  }
  const coverage = source.map((ref, index) => ({
    ...ref,
    index,
    score: -Infinity,
    targetIndex: -1,
  }));
  const rows = target.map((text, index) => {
    const current = features.get(text);
    const candidates = [];
    for (let i = 0; i < source.length; i++) {
      const ref = source[i].text;
      const other = features.get(ref);
      const score = vectors
        ? similarity(current, other)
        : text === ref
          ? 1
          : dice(current, other);
      if (score > coverage[i].score) {
        coverage[i].score = score;
        coverage[i].targetIndex = index;
      }
      // Insertion in source order preserves the original stable tie break.
      if (candidates.length === 3 && score <= candidates[2].score) continue;
      let at = candidates.length;
      while (at && candidates[at - 1].score < score) at--;
      candidates.splice(at, 0, { index: i, score });
      if (candidates.length > 3) candidates.pop();
    }
    const best = candidates[0];
    const ref = source[best.index].text;
    // Avoid flagging unrelated low-score matches. Keep short edits such as
    // "至少" → "至多" if the surrounding text still matches.
    const context = (value) =>
      signals
        .reduce((s, [, pattern]) => s.replace(pattern, ''), value)
        .replace(/\s/g, '')
        .replace(/[。！？!?；;.,，]+$/u, '');
    const changes =
      best.score >= (vectors ? 0.8 : 0.35) ||
      (vectors && lexical(ref, text) >= 0.35) ||
      context(ref) === context(text)
        ? keyChanges(ref, text)
        : [];
    return { text, index, candidates, changes };
  });
  return { rows, coverage, semantic: !!vectors };
}

// Keep the raw scores in the CLI report. In the canvas a short quantity edit
// can score below the threshold even when both sides refer to the same limit.
export function reviewGaps({ rows, coverage }, threshold) {
  const requirements = new Set(coverage.filter((ref) => ref.score < threshold));
  const additions = new Set(rows.filter((row) => row.candidates[0].score < threshold));
  function frame(text) {
    const parts = [];
    let start = 0;
    for (const match of text.matchAll(numericSignal)) {
      parts.push(text.slice(start, match.index).replace(/\s/g, ''));
      start = match.index + match[0].length;
    }
    if (!parts.length) return null;
    parts.push(text.slice(start).replace(/\s/g, '').replace(/[。！？!?；;.,，]+$/u, ''));
    return parts.some((part) => /\p{L}/u.test(part)) ? parts : null;
  }
  for (const row of additions) {
    const ref = coverage[row.candidates[0].index];
    if (ref.targetIndex !== row.index) continue;
    const before = frame(ref.text);
    if (!before) continue;
    const after = frame(row.text);
    // Require a shared, non-numeric context and numbers in the same slots.
    if (after && before.length === after.length &&
        before.every((part, i) => part === after[i])) {
      requirements.delete(ref);
      additions.delete(row);
    }
  }
  return { requirements, additions };
}

const wordSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
export function words(text) {
  return Array.from(wordSegmenter.segment(text), ({ segment }) => segment);
}
export function wordDiff(a, b) {
  return sequenceDiff(words(a), words(b));
}
export function diff(a, b) {
  return sequenceDiff(Array.from(a), Array.from(b));
}
function sequenceDiff(x, y) {
  // Bounded sentence-sized LCS. Full documents are compared by matched rows.
  if (x.length * y.length > 1000000)
    return [
      { type: 'delete', text: x.join('') },
      { type: 'insert', text: y.join('') },
    ];
  const grid = Array.from(
    { length: x.length + 1 },
    () => new Uint32Array(y.length + 1),
  );
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--)
      grid[i][j] =
        x[i] === y[j]
          ? grid[i + 1][j + 1] + 1
          : Math.max(grid[i + 1][j], grid[i][j + 1]);
  const ops = [];
  function add(type, text) {
    const last = ops.at(-1);
    if (last?.type === type) last.text += text;
    else ops.push({ type, text });
  }
  let i = 0,
    j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      add('equal', x[i]);
      i++;
      j++;
    } else if (
      i < x.length &&
      (j === y.length || grid[i + 1][j] >= grid[i][j + 1])
    )
      add('delete', x[i++]);
    else add('insert', y[j++]);
  }
  return ops;
}
