import { BUILTIN_BOOK_ID, normalizeWord } from './core.js';

const DATA_URL = new URL('../data/cet6.json', import.meta.url);

function validWord(word) {
  return word && typeof word.w === 'string' && word.w.trim() &&
    Array.isArray(word.m) && word.m.length;
}

export async function loadBuiltinBook() {
  const response = await fetch(DATA_URL, { cache: 'force-cache' });
  if (!response.ok) throw new Error('词库加载失败（HTTP ' + response.status + '）');
  const payload = await response.json();
  const words = (payload.words || []).filter(validWord);
  if (!words.length) throw new Error('词库为空');
  return {
    id: BUILTIN_BOOK_ID,
    name: '六级词汇',
    builtin: true,
    description: '公开六级词表整理',
    createdAt: null,
    words,
    meta: payload.meta || {}
  };
}

export function makeWordIndex(book) {
  const index = new Map();
  for (const word of book.words || []) {
    index.set(normalizeWord(word.w), word);
  }
  return index;
}

export function findBook(books, id) {
  return books.find((book) => book.id === id) || null;
}

export function formatBookCount(count) {
  return new Intl.NumberFormat('zh-CN').format(count);
}
