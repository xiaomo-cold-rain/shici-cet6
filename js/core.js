export const DAILY_TOTAL = 10;
export const REVIEW_TARGET = 4;
export const NEW_TARGET = 6;

export const BUILTIN_BOOK_ID = 'builtin-cet6';

export function pad2(value) {
  return String(value).padStart(2, '0');
}

/** Local calendar day, deliberately not UTC. */
export function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) throw new TypeError('Invalid date');
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function normalizeWord(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-US');
}

export function shuffle(items, random = Math.random) {
  const result = Array.from(items || []);
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function sample(items, count, random = Math.random) {
  const n = Math.max(0, Math.min(Math.floor(Number(count) || 0), items.length));
  if (!n) return [];
  return shuffle(items, random).slice(0, n);
}

export function uniqueNormalized(items) {
  const seen = new Set();
  const out = [];
  for (const item of items || []) {
    const id = normalizeWord(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Draw the day's 10 cards: 4 known words + 6 unseen words.
 * If either pool is too small, the remaining slots are filled from the other pool.
 * The two groups are shuffled together so the source isn't obvious on the card.
 */
export function buildDailyPlan({ wordIds = [], learnedIds = [], date = localDateKey(), bookId, random = Math.random } = {}) {
  const allWords = uniqueNormalized(wordIds);
  const learnedSet = new Set(uniqueNormalized(learnedIds));
  const reviewPool = allWords.filter((id) => learnedSet.has(id));
  const newPool = allWords.filter((id) => !learnedSet.has(id));

  const reviewPicked = sample(reviewPool, Math.min(REVIEW_TARGET, reviewPool.length), random);
  const newPicked = sample(newPool, Math.min(NEW_TARGET, newPool.length), random);
  const picked = new Set([...reviewPicked, ...newPicked]);
  const target = Math.min(DAILY_TOTAL, allWords.length);

  const remainingReview = reviewPool.filter((id) => !picked.has(id));
  const remainingNew = newPool.filter((id) => !picked.has(id));
  const fillPool = [];

  if (reviewPicked.length < REVIEW_TARGET) fillPool.push(...remainingNew);
  if (newPicked.length < NEW_TARGET) fillPool.push(...remainingReview);

  const uniqueFill = [];
  const queued = new Set();
  for (const id of fillPool) {
    if (picked.has(id) || queued.has(id)) continue;
    queued.add(id);
    uniqueFill.push(id);
  }

  for (const id of sample(uniqueFill, target - picked.size, random)) picked.add(id);

  if (picked.size < target) {
    const leftovers = allWords.filter((id) => !picked.has(id));
    for (const id of sample(leftovers, target - picked.size, random)) picked.add(id);
  }

  const orderedIds = shuffle([...picked], random);
  const kinds = {};
  for (const id of orderedIds) {
    kinds[id] = learnedSet.has(id) ? 'review' : 'new';
  }

  return {
    date,
    bookId,
    wordIds: orderedIds,
    kinds,
    generatedAt: Date.now()
  };
}

export function emptyAnswersSummary(total = DAILY_TOTAL) {
  return { answered: 0, total, known: 0, unknown: 0, review: 0, fresh: 0 };
}

export function summarizeAnswers(daily) {
  if (!daily) return emptyAnswersSummary(0);
  const total = daily.wordIds.length;
  const summary = emptyAnswersSummary(total);
  summary.answered = daily.answers.length;
  for (const answer of daily.answers) {
    if (answer.known) summary.known += 1;
    else summary.unknown += 1;
    if (daily.kinds[answer.wordId] === 'review') summary.review += 1;
    else summary.fresh += 1;
  }
  return summary;
}

export function planComposition(daily) {
  if (!daily) return { review: 0, new: 0 };
  let review = 0;
  let fresh = 0;
  for (const id of daily.wordIds) {
    if (daily.kinds[id] === 'review') review += 1;
    else fresh += 1;
  }
  return { review, new: fresh };
}

const HEADER_ALIASES = {
  word: ['单词', 'word', '词汇', '词'],
  phonetic: ['音标', 'phonetic', 'ipa', '读音'],
  pos: ['词性', 'pos', 'partofspeech', '词类'],
  meaning: ['释义', '词义', '中文释义', 'meaning', 'definition', '中文'],
  example: ['例句', 'example', 'sentence', '英文例句'],
  translation: ['例句翻译', '例句译文', 'exampletranslation', 'sentencetranslation', '英文例句翻译'],
  tip: ['记忆提示', '记忆法', '助记', 'tip', 'mnemonic', 'hint']
};

function normalizeHeader(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLocaleLowerCase('en-US')
    .replace(/[\s_\-/（）()]+/g, '');
}

const HEADER_LOOKUP = (() => {
  const out = new Map();
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    for (const alias of aliases) out.set(normalizeHeader(alias), field);
  }
  return out;
})();

function detectDelimiter(text) {
  const firstLines = String(text).split(/\r?\n/).slice(0, 3).join('\n');
  const tabs = (firstLines.match(/\t/g) || []).length;
  const commas = (firstLines.match(/,/g) || []).length;
  return tabs > commas ? '\t' : ',';
}

/** A small RFC-4180-ish CSV parser: quotes, doubled quotes and embedded newlines are supported. */
export function parseCsv(text, delimiter) {
  const input = String(text ?? '').replace(/^\uFEFF/, '');
  const splitBy = delimiter || detectDelimiter(input);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === splitBy) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char === '\r') {
      if (input[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function cell(row, index) {
  return index === undefined ? '' : String(row[index] ?? '').trim();
}

function cleanPhonetic(value) {
  let s = String(value ?? '').trim();
  if (!s) return '';
  s = s.replace(/^[\[\/]/, '').replace(/[\]\/]$/, '').trim();
  return s ? '/' + s + '/' : '';
}

function fallbackTip(word, hasExample) {
  if (hasExample) return '语境记忆｜把「' + word + '」放回上面的例句里，连同场景再读一遍。';
  return '拼写记忆｜先读三遍「' + word + '」，遮住释义回想一次。';
}

/**
 * Parse a user CSV into word records.
 * Required headers: 单词 + 释义. Other columns are optional.
 */
export function parseWordbookCsv(text) {
  const rows = parseCsv(text);
  const errors = [];
  const words = [];
  const seen = new Set();
  let duplicateCount = 0;
  let headerIndex = -1;
  let columns = {};

  for (let r = 0; r < rows.length; r += 1) {
    if (!rows[r].some((value) => String(value).trim())) continue;
    const mapping = {};
    for (let c = 0; c < rows[r].length; c += 1) {
      const field = HEADER_LOOKUP.get(normalizeHeader(rows[r][c]));
      if (field && !mapping[field]) mapping[field] = c;
    }
    if (mapping.word !== undefined && mapping.meaning !== undefined) {
      headerIndex = r;
      columns = mapping;
      break;
    }
  }

  if (headerIndex < 0) {
    return {
      words: [],
      errors: [{ row: 1, message: '没有找到表头，请至少保留“单词”和“释义”两列。' }],
      totalRows: 0,
      duplicateCount: 0
    };
  }

  let totalRows = 0;
  for (let r = headerIndex + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!row.some((value) => String(value).trim())) continue;
    totalRows += 1;
    const w = cell(row, columns.word).replace(/\s+/g, ' ');
    const meaning = cell(row, columns.meaning).replace(/\s+/g, ' ');
    if (!w) {
      errors.push({ row: r + 1, message: '缺少单词。' });
      continue;
    }
    if (!/^[A-Za-z][A-Za-z'’ .-]*$/.test(w)) {
      errors.push({ row: r + 1, message: '单词“' + w.slice(0, 24) + '”含有不支持的字符。' });
      continue;
    }
    if (!meaning) {
      errors.push({ row: r + 1, message: '单词“' + w.slice(0, 24) + '”缺少释义。' });
      continue;
    }
    if (w.length > 64) {
      errors.push({ row: r + 1, message: '单词过长，最多 64 个字符。' });
      continue;
    }
    const id = normalizeWord(w);
    if (seen.has(id)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(id);

    const phonetic = cleanPhonetic(cell(row, columns.phonetic));
    const pos = cell(row, columns.pos).replace(/\s+/g, ' ');
    const example = cell(row, columns.example).replace(/\s+/g, ' ');
    const translation = cell(row, columns.translation).replace(/\s+/g, ' ');
    let tip = cell(row, columns.tip).replace(/\s+/g, ' ');
    if (!tip) tip = fallbackTip(w, Boolean(example));

    words.push({
      w,
      p: phonetic,
      m: [{ p: pos, c: meaning }],
      e: example,
      ec: translation,
      tip
    });
  }

  return { words, errors, totalRows, duplicateCount };
}

export const CSV_TEMPLATE = [
  '单词,音标,词性,释义,例句,例句翻译,记忆提示',
  'ambiguous,/æmˈbɪɡjuəs/,adj.,模棱两可的；含糊不清的,The wording of the agreement is ambiguous.,协议的措辞含糊不清。,ambi-（两边）+ ig（走）→ 在两边来回走，意思说不清。',
  'abundant,/əˈbʌndənt/,adj.,丰富的；充裕的,There is abundant evidence for his theory.,他的理论有大量证据支持。,ab-（加强）+ und（波浪）→ 像波浪一样涌来，多得用不完。'
].join('\n');

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeRegExp(value) {
  return String(value).replace(/[\\^$.*+?()\[\]{}|]/g, '\\$&');
}

/** Safe HTML highlight for the example sentence. */
export function highlightExample(sentence, word) {
  const escaped = escapeHtml(sentence);
  if (!word) return escaped;
  const stem = escapeRegExp(String(word)).replace(/e$/i, '');
  const pattern = new RegExp('\\b(' + stem + '(?:s|es|ed|d|ing)?)\\b', 'gi');
  return escaped.replace(pattern, '<mark>$1</mark>');
}

export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (seconds < 60) return seconds + ' 秒';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? minutes + ' 分 ' + rest + ' 秒' : minutes + ' 分钟';
}
