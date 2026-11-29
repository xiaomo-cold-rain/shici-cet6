import {
  BUILTIN_BOOK_ID, buildDailyPlan, localDateKey, normalizeWord,
  summarizeAnswers, uniqueNormalized
} from './core.js';

export const STORAGE_KEY = 'shici.state.v1';
export const SCHEMA_VERSION = 1;

function plainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function defaultState() {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    activeBookId: BUILTIN_BOOK_ID,
    customBooks: [],
    progress: {},
    forgotten: {},
    daily: null,
    history: {},
    settings: {}
  };
}

function validWordRecord(word) {
  return plainObject(word) && typeof word.w === 'string' && word.w.trim().length > 0 &&
    Array.isArray(word.m) && word.m.some((m) => plainObject(m) && String(m.c || '').trim());
}

function sanitizeCustomBooks(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const books = [];
  for (const book of value) {
    if (!plainObject(book)) continue;
    if (typeof book.id !== 'string' || !/^custom-/.test(book.id)) continue;
    if (seen.has(book.id)) continue;
    if (typeof book.name !== 'string' || !book.name.trim()) continue;
    if (!Array.isArray(book.words)) continue;
    const words = book.words.filter(validWordRecord);
    if (!words.length) continue;
    seen.add(book.id);
    books.push({
      id: book.id,
      name: book.name.trim().slice(0, 40),
      builtin: false,
      createdAt: typeof book.createdAt === 'string' ? book.createdAt : new Date().toISOString(),
      words,
      description: typeof book.description === 'string' ? book.description.slice(0, 120) : ''
    });
  }
  return books;
}

function sanitizeAnswers(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const answers = [];
  for (const answer of value) {
    if (!plainObject(answer)) continue;
    const wordId = normalizeWord(answer.wordId);
    if (!wordId || seen.has(wordId)) continue;
    seen.add(wordId);
    answers.push({
      wordId,
      known: Boolean(answer.known),
      at: typeof answer.at === 'string' ? answer.at : new Date().toISOString()
    });
  }
  return answers;
}

function sanitizeDaily(value) {
  if (!plainObject(value)) return null;
  if (typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return null;
  if (typeof value.bookId !== 'string' || !value.bookId) return null;
  if (!Array.isArray(value.wordIds) || !value.wordIds.length) return null;
  const wordIds = uniqueNormalized(value.wordIds);
  if (!wordIds.length) return null;
  const kinds = {};
  for (const id of wordIds) {
    kinds[id] = value.kinds && value.kinds[id] === 'review' ? 'review' : 'new';
  }
  const answers = sanitizeAnswers(value.answers).filter((a) => wordIds.includes(a.wordId));
  let index = Number.isInteger(value.index) ? value.index : 0;
  index = Math.max(0, Math.min(index, wordIds.length - 1));
  return {
    date: value.date,
    bookId: value.bookId,
    wordIds,
    kinds,
    generatedAt: typeof value.generatedAt === 'number' ? value.generatedAt : Date.now(),
    index,
    answers,
    startedAt: typeof value.startedAt === 'string' ? value.startedAt : null,
    completedAt: typeof value.completedAt === 'string' ? value.completedAt : null
  };
}

function sanitizeState(value) {
  if (!plainObject(value) || value.version !== SCHEMA_VERSION) return defaultState();
  const state = {
    version: SCHEMA_VERSION,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    activeBookId: typeof value.activeBookId === 'string' && value.activeBookId ? value.activeBookId : BUILTIN_BOOK_ID,
    customBooks: sanitizeCustomBooks(value.customBooks),
    progress: plainObject(value.progress) ? value.progress : {},
    forgotten: plainObject(value.forgotten) ? value.forgotten : {},
    daily: sanitizeDaily(value.daily),
    history: plainObject(value.history) ? value.history : {},
    settings: plainObject(value.settings) ? value.settings : {}
  };

  // Drop malformed per-book maps rather than letting one corrupt record break a whole book.
  for (const bookId of Object.keys(state.progress)) {
    if (!plainObject(state.progress[bookId])) {
      delete state.progress[bookId];
      continue;
    }
    for (const wordId of Object.keys(state.progress[bookId])) {
      const item = state.progress[bookId][wordId];
      if (!plainObject(item) || !Number.isFinite(Number(item.seenCount))) delete state.progress[bookId][wordId];
    }
  }
  for (const bookId of Object.keys(state.forgotten)) {
    if (!plainObject(state.forgotten[bookId])) {
      delete state.forgotten[bookId];
      continue;
    }
    for (const wordId of Object.keys(state.forgotten[bookId])) {
      const item = state.forgotten[bookId][wordId];
      if (!plainObject(item)) delete state.forgotten[bookId][wordId];
    }
  }
  return state;
}

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); }
  };
}

export class Store {
  constructor(storage, options = {}) {
    this.storage = storage || createMemoryStorage();
    this.now = typeof options.now === 'function' ? options.now : () => new Date();
    this.lastError = null;
    this.state = this.read();
  }

  today() {
    return localDateKey(this.now());
  }

  read() {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (error) {
      this.lastError = error;
      return defaultState();
    }
  }

  save() {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      this.lastError = null;
      return true;
    } catch (error) {
      this.lastError = error;
      return false;
    }
  }

  reconcileBooks(validBookIds) {
    const valid = new Set(validBookIds);
    if (!valid.has(this.state.activeBookId)) this.state.activeBookId = BUILTIN_BOOK_ID;
    if (this.state.daily && !valid.has(this.state.daily.bookId)) this.state.daily = null;
    this.save();
  }

  getCustomBooks() {
    return this.state.customBooks;
  }

  addCustomBook(book) {
    if (!plainObject(book) || !/^custom-/.test(String(book.id || ''))) throw new Error('Invalid custom book');
    if (this.state.customBooks.some((item) => item.id === book.id)) throw new Error('Book id already exists');
    const sanitized = sanitizeCustomBooks([book])[0];
    if (!sanitized) throw new Error('Book has no valid words');
    this.state.customBooks.push(sanitized);
    if (!this.save()) {
      this.state.customBooks.pop();
      throw new Error('浏览器存储空间不足，无法保存这本词书。');
    }
    return sanitized;
  }

  deleteCustomBook(bookId) {
    if (bookId === BUILTIN_BOOK_ID) return false;
    const before = this.state.customBooks.length;
    this.state.customBooks = this.state.customBooks.filter((book) => book.id !== bookId);
    delete this.state.progress[bookId];
    delete this.state.forgotten[bookId];
    if (this.state.daily && this.state.daily.bookId === bookId) this.state.daily = null;
    if (this.state.activeBookId === bookId) this.state.activeBookId = BUILTIN_BOOK_ID;
    this.save();
    return this.state.customBooks.length !== before;
  }

  setActiveBook(bookId, book) {
    this.state.activeBookId = bookId;
    const current = this.state.daily;
    const untouched = current && current.date === this.today() &&
      current.answers.length === 0 && !current.startedAt && !current.completedAt;
    if (untouched && current.bookId !== bookId && book && Array.isArray(book.words)) {
      this.createDaily(book);
    } else {
      this.save();
    }
  }

  learnedIdsFor(bookId) {
    const progress = this.state.progress[bookId] || {};
    return Object.keys(progress).filter((id) => Number(progress[id]?.seenCount) > 0);
  }

  createDaily(book) {
    const wordIds = uniqueNormalized((book.words || []).map((word) => word.w));
    const date = this.today();
    if (!wordIds.length) {
      this.state.daily = null;
      this.save();
      return null;
    }
    const plan = buildDailyPlan({
      wordIds,
      learnedIds: this.learnedIdsFor(book.id),
      date,
      bookId: book.id
    });
    this.state.daily = {
      ...plan,
      index: 0,
      answers: [],
      startedAt: null,
      completedAt: null
    };
    this.save();
    return this.state.daily;
  }

  /** Ensure there is one frozen plan for today. An untouched plan from another book is kept. */
  ensureDaily(book) {
    if (this.state.daily && this.state.daily.date === this.today()) return this.state.daily;
    return this.createDaily(book);
  }

  startDaily() {
    if (!this.state.daily) return false;
    if (!this.state.daily.startedAt) {
      this.state.daily.startedAt = this.now().toISOString();
      return this.save();
    }
    return true;
  }

  get currentWordId() {
    const daily = this.state.daily;
    if (!daily || daily.completedAt) return null;
    return daily.wordIds[daily.index] || null;
  }

  get currentAnswer() {
    const daily = this.state.daily;
    const id = this.currentWordId;
    if (!daily || !id) return null;
    return daily.answers.find((answer) => answer.wordId === id) || null;
  }

  answerCurrent(known) {
    const daily = this.state.daily;
    const wordId = this.currentWordId;
    if (!daily || !wordId) throw new Error('No active word');
    if (daily.completedAt) throw new Error('Today is already complete');
    const existing = daily.answers.find((answer) => answer.wordId === wordId);
    if (existing) return existing;

    const at = this.now().toISOString();
    const progress = this.state.progress[daily.bookId] || (this.state.progress[daily.bookId] = {});
    const previous = progress[wordId] || {};
    progress[wordId] = {
      seenCount: Number(previous.seenCount || 0) + 1,
      firstAt: previous.firstAt || at,
      lastAt: at,
      lastResult: known ? 'known' : 'forgotten'
    };

    if (!known) {
      const forgotten = this.state.forgotten[daily.bookId] || (this.state.forgotten[daily.bookId] = {});
      const before = forgotten[wordId] || {};
      forgotten[wordId] = {
        count: Number(before.count || 0) + 1,
        addedAt: before.addedAt || at,
        lastAt: at
      };
    }

    const answer = { wordId, known: Boolean(known), at };
    daily.answers.push(answer);
    if (!daily.startedAt) daily.startedAt = at;
    this.save();
    return answer;
  }

  /** Move to the next card. Returns true once the whole set is complete. */
  advance() {
    const daily = this.state.daily;
    if (!daily) return false;
    if (!daily.answers.some((answer) => answer.wordId === daily.wordIds[daily.index])) {
      throw new Error('Answer the current word first');
    }
    if (daily.completedAt) return true;
    if (daily.index < daily.wordIds.length - 1) {
      daily.index += 1;
      this.save();
      return false;
    }

    daily.completedAt = this.now().toISOString();
    if (!daily.startedAt) daily.startedAt = daily.completedAt;
    const summary = summarizeAnswers(daily);
    this.state.history[daily.date] = {
      bookId: daily.bookId,
      total: summary.total,
      known: summary.known,
      unknown: summary.unknown,
      completedAt: daily.completedAt
    };
    this.save();
    return true;
  }

  dailySummary() {
    return summarizeAnswers(this.state.daily);
  }

  resolveForgotten(bookId, wordId) {
    const word = normalizeWord(wordId);
    if (!this.state.forgotten[bookId] || !this.state.forgotten[bookId][word]) return false;
    delete this.state.forgotten[bookId][word];
    this.save();
    return true;
  }

  forgottenEntries(book) {
    const map = this.state.forgotten[book.id] || {};
    const words = new Map(book.words.map((word) => [normalizeWord(word.w), word]));
    return Object.entries(map)
      .filter(([id]) => words.has(id))
      .map(([id, entry]) => ({ word: words.get(id), entry: { ...entry } }))
      .sort((a, b) => String(b.entry.lastAt || '').localeCompare(String(a.entry.lastAt || '')));
  }

  bookStats(book) {
    const ids = uniqueNormalized((book.words || []).map((word) => word.w));
    const progress = this.state.progress[book.id] || {};
    const forgotten = this.state.forgotten[book.id] || {};
    let learned = 0;
    let forgottenCount = 0;
    for (const id of ids) {
      if (Number(progress[id]?.seenCount) > 0) learned += 1;
      if (forgotten[id]) forgottenCount += 1;
    }
    return {
      total: ids.length,
      learned,
      unseen: ids.length - learned,
      forgotten: forgottenCount,
      percent: ids.length ? Math.round((learned / ids.length) * 100) : 0,
      daysToFinish: Math.max(0, Math.ceil((ids.length - learned) / 6))
    };
  }

  streak() {
    const dates = new Set(Object.keys(this.state.history));
    const cursor = this.now();
    const today = localDateKey(cursor);
    if (!dates.has(today)) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (dates.has(localDateKey(cursor))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  completedToday() {
    return Boolean(this.state.daily?.completedAt);
  }

  resetProgress() {
    this.state.progress = {};
    this.state.forgotten = {};
    this.state.daily = null;
    this.state.history = {};
    return this.save();
  }

  setSetting(key, value) {
    if (!key) return false;
    this.state.settings[key] = value;
    return this.save();
  }

  exportBackup() {
    return {
      app: '拾词',
      schema: SCHEMA_VERSION,
      exportedAt: this.now().toISOString(),
      state: JSON.parse(JSON.stringify(this.state))
    };
  }

  importBackup(payload) {
    if (!plainObject(payload)) return { ok: false, error: '备份文件不是有效对象。' };
    const candidate = payload.app === '拾词' && plainObject(payload.state) ? payload.state : payload;
    if (!plainObject(candidate) || candidate.version !== SCHEMA_VERSION) {
      return { ok: false, error: '备份版本不受支持。' };
    }
    const previous = this.state;
    const next = sanitizeState(candidate);
    this.state = next;
    if (!this.save()) {
      this.state = previous;
      return { ok: false, error: '浏览器存储空间不足，无法导入备份。' };
    }
    return { ok: true };
  }
}

export function memoryStorage() {
  return createMemoryStorage();
}
