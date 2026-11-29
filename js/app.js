import {
  BUILTIN_BOOK_ID, CSV_TEMPLATE, escapeHtml as esc,
  localDateKey, normalizeWord, parseWordbookCsv
} from './core.js';
import { Store, STORAGE_KEY, memoryStorage } from './store.js';
import { loadBuiltinBook, findBook, makeWordIndex } from './data.js';
import { todayView, forgottenView, booksView } from './views.js';
import { studyView, summaryView } from './views-study.js';
import { settingsSheet, importSheet, wordSheet, confirmSheet } from './sheets.js';
import { brandHeader, icon } from './ui.js';

const APP_VERSION = '1.0.0';
const appEl = document.getElementById('app');
const overlayRoot = document.getElementById('overlay-root');
const toastEl = document.getElementById('toast');

const ui = {
  ready: false,
  store: null,
  builtin: null,
  books: [],
  route: 'today',
  canSpeak: 'speechSynthesis' in window,
  storageAvailable: true,
  installPrompt: null,
  pendingImport: null,
  wordIndexes: new Map(),
  lastFocused: null,
  bootedAt: Date.now()
};

let pendingConfirm = null;
let toastTimer = null;
let overlayVisible = false;

function showToast(message, tone) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.className = 'toast is-visible' + (tone ? ' toast-' + tone : '');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(function () {
    toastEl.classList.remove('is-visible');
  }, 2600);
}

function haptic(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern || 8);
  } catch (error) {
    // Haptics are a bonus; never block the study flow.
  }
}

function safeStorage() {
  try {
    const storage = window.localStorage;
    const probe = '__shici_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch (error) {
    return null;
  }
}

function getBook(bookId) {
  return findBook(ui.books, bookId);
}

function activeBook() {
  return getBook(ui.store.state.activeBookId) || ui.builtin;
}

function planBook() {
  const daily = ui.store.state.daily;
  if (!daily) return activeBook();
  return getBook(daily.bookId) || activeBook();
}

function getWordIndex(book) {
  if (!book) return new Map();
  if (!ui.wordIndexes.has(book.id)) ui.wordIndexes.set(book.id, makeWordIndex(book));
  return ui.wordIndexes.get(book.id);
}

function rebuildBooks() {
  ui.books = [ui.builtin].concat(ui.store.getCustomBooks()).filter(Boolean);
  ui.wordIndexes.clear();
}

function ensureDailyForToday() {
  if (!ui.store || !ui.builtin) return null;
  let book = activeBook();
  if (!book) book = ui.builtin;
  if (ui.store.state.activeBookId !== book.id) ui.store.state.activeBookId = book.id;
  const daily = ui.store.state.daily;
  if (!daily || daily.date !== ui.store.today()) {
    return ui.store.ensureDaily(book);
  }
  if (!getBook(daily.bookId)) {
    ui.store.state.daily = null;
    return ui.store.ensureDaily(book);
  }
  return daily;
}

function readRoute() {
  const raw = String(location.hash || '').replace(/^#\/?/, '');
  const routes = ['today', 'forgotten', 'books', 'study', 'summary'];
  return routes.includes(raw) ? raw : 'today';
}

function replaceRoute(route) {
  const target = '#' + route;
  if (location.hash !== target) history.replaceState(null, '', target);
}

function navigate(route) {
  const target = '#' + route;
  closeSheet(true);
  if (location.hash === target) {
    renderRoute();
    return;
  }
  location.hash = target;
}

function setInstalledState() {
  return Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
}

function settingsModel() {
  return {
    installed: setInstalledState(),
    canInstall: Boolean(ui.installPrompt),
    wordCount: ui.builtin ? ui.builtin.words.length : 0,
    version: APP_VERSION,
    storageAvailable: ui.storageAvailable
  };
}

function openSheet(html) {
  if (!overlayVisible) ui.lastFocused = document.activeElement;
  overlayRoot.innerHTML = html;
  overlayRoot.classList.add('is-open');
  document.body.classList.add('sheet-open');
  appEl.inert = true;
  overlayVisible = true;
  window.requestAnimationFrame(function () {
    const close = overlayRoot.querySelector('.sheet-close');
    if (close) close.focus({ preventScroll: true });
  });
}

function closeSheet(silent) {
  if (!overlayVisible && !overlayRoot.innerHTML) {
    pendingConfirm = null;
    return;
  }
  overlayRoot.classList.remove('is-open');
  overlayRoot.innerHTML = '';
  document.body.classList.remove('sheet-open');
  appEl.inert = false;
  overlayVisible = false;
  pendingConfirm = null;
  if (!silent && ui.lastFocused && document.contains(ui.lastFocused)) {
    try { ui.lastFocused.focus({ preventScroll: true }); } catch (error) { /* no-op */ }
  }
}

function openSettings() {
  openSheet(settingsSheet(settingsModel()));
}

function openConfirm(config) {
  pendingConfirm = config.onConfirm || null;
  openSheet(confirmSheet(config));
}

function downloadText(filename, text, mime) {
  try {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    return true;
  } catch (error) {
    showToast('文件没有下载成功，请再试一次。', 'error');
    return false;
  }
}

function exportBackup() {
  const payload = ui.store.exportBackup();
  const date = localDateKey(new Date());
  const ok = downloadText('拾词学习备份-' + date + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  if (ok) showToast('学习备份已导出');
}

function speak(word) {
  if (!ui.canSpeak) {
    showToast('这个浏览器不支持语音朗读。');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.88;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const chosen = voices.find(function (voice) { return /^en[-_]/i.test(voice.lang) && /natural|siri|google|samantha|aria/i.test(voice.name); }) ||
      voices.find(function (voice) { return /^en[-_]US/i.test(voice.lang); });
    if (chosen) utterance.voice = chosen;
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    showToast('朗读暂时不可用。');
  }
}

function openWordSheet(wordId, context) {
  const id = normalizeWord(wordId);
  const inForgotten = context === 'forgotten';
  const book = inForgotten ? activeBook() : planBook();
  if (!book) {
    showToast('没有找到这本书。');
    return;
  }
  const word = getWordIndex(book).get(id);
  if (!word) {
    showToast('这个词不在这本词书里。');
    return;
  }
  const forgottenEntry = ui.store.state.forgotten[book.id] ? ui.store.state.forgotten[book.id][id] : null;
  openSheet(wordSheet({
    word: word,
    bookName: book.name,
    canSpeak: ui.canSpeak,
    context: context || 'summary',
    forgottenEntry: inForgotten ? forgottenEntry : null
  }));
}

function goHomeAfterError() {
  closeSheet(true);
  history.replaceState(null, '', '#today');
  renderRoute();
}

function fatalPage(title, message, actionLabel, action) {
  return '<div class="fatal-shell">' +
    '<img src="icons/icon-192.png" alt="" width="58" height="58" class="fatal-mark">' +
    '<p class="kicker">拾词 · CET-6</p>' +
    '<h1>' + esc(title) + '</h1>' +
    '<p>' + esc(message) + '</p>' +
    '<button type="button" class="btn btn-ink" data-action="' + action + '">' + esc(actionLabel) + '</button>' +
  '</div>';
}

function currentDate() {
  return new Date();
}

function renderToday() {
  ensureDailyForToday();
  const daily = ui.store.state.daily;
  if (!daily) return fatalPage('今天的词卡没有准备好', '请重试，或到词书页换一本词书。', '重新加载', 'reload');
  const book = getBook(daily.bookId) || activeBook();
  const stats = ui.store.bookStats(book);
  return todayView({
    daily: daily,
    planBook: book,
    activeBook: activeBook(),
    stats: stats,
    streak: ui.store.streak(),
    today: currentDate()
  });
}

function renderStudy() {
  const daily = ui.store.state.daily;
  if (!daily) return fatalPage('今天的词卡不在了', '回到今日重新打开。', '回到今日', 'go-home');
  const book = getBook(daily.bookId);
  if (!book) return fatalPage('这本词书不在了', '请回到词书页重新选择。', '回到今日', 'go-home');
  const wordId = daily.wordIds[daily.index];
  const word = getWordIndex(book).get(wordId);
  const answer = ui.store.currentAnswer;
  return studyView({
    daily: daily,
    word: word,
    answer: answer,
    kind: daily.kinds[wordId] || 'new',
    bookName: book.name,
    canSpeak: ui.canSpeak
  });
}

function renderSummary() {
  const daily = ui.store.state.daily;
  if (!daily || !daily.completedAt) return fatalPage('今天还没有完成', '先把今天的词卡读完吧。', '继续学习', 'resume-study');
  const book = getBook(daily.bookId) || activeBook();
  const index = getWordIndex(book);
  const rows = daily.wordIds.map(function (id) {
    const answer = daily.answers.find(function (item) { return item.wordId === id; });
    return { word: index.get(id), kind: daily.kinds[id], known: Boolean(answer && answer.known) };
  }).filter(function (row) { return row.word; });
  return summaryView({ daily: daily, bookName: book.name, rows: rows, today: currentDate() });
}

function renderForgotten() {
  const book = activeBook();
  return forgottenView({ book: book, entries: ui.store.forgottenEntries(book) });
}

function renderBooks() {
  const rows = ui.books.map(function (book) {
    return { book: book, stats: ui.store.bookStats(book) };
  });
  return booksView({
    rows: rows,
    activeBookId: ui.store.state.activeBookId,
    dailyBookId: ui.store.state.daily ? ui.store.state.daily.bookId : null
  });
}

function renderRoute() {
  if (!ui.ready) return;
  let route = readRoute();
  const beforeDate = ui.store.today();

  if (route !== 'study') ensureDailyForToday();
  let daily = ui.store.state.daily;

  if (route === 'study') {
    if (!daily) {
      route = 'today';
      replaceRoute(route);
    } else if (daily.completedAt) {
      route = 'summary';
      replaceRoute(route);
    }
  }

  if (route === 'summary') {
    if (!daily || !daily.completedAt) {
      if (daily && daily.date !== beforeDate) {
        route = 'today';
      } else {
        route = daily ? 'study' : 'today';
      }
      replaceRoute(route);
    }
  }

  if (route === 'forgotten' || route === 'books') {
    ensureDailyForToday();
    daily = ui.store.state.daily;
  }

  ui.route = route;
  document.body.dataset.route = route;
  const titles = {
    today: '拾词 · 六级十词',
    forgotten: '忘记本 · 拾词',
    books: '词书 · 拾词',
    study: '学习 · 拾词',
    summary: '今日总结 · 拾词'
  };
  document.title = titles[route] || '拾词';

  let html;
  try {
    if (route === 'today') html = renderToday();
    else if (route === 'study') html = renderStudy();
    else if (route === 'summary') html = renderSummary();
    else if (route === 'forgotten') html = renderForgotten();
    else if (route === 'books') html = renderBooks();
    else html = fatalPage('页面走丢了', '回到今日重新开始。', '回到今日', 'go-home');
  } catch (error) {
    console.error(error);
    html = '<div class="app-main">' + brandHeader() + fatalPage('出现了一点问题', '学习记录还在。刷新页面再试一次。', '刷新页面', 'reload') + '</div>';
  }
  appEl.innerHTML = html;
  window.scrollTo(0, 0);
}

async function handleCsvFile(file) {
  if (!file) return;
  const pending = { fileName: file.name, bookName: '', result: null, error: null };
  if (file.size > 8 * 1024 * 1024) {
    pending.error = '文件超过 8MB，建议先拆分成更小的词书。';
    ui.pendingImport = pending;
    openSheet(importSheet({ pending: pending }));
    return;
  }
  try {
    const text = await file.text();
    const replacementCount = (text.match(/\uFFFD/g) || []).length;
    if (replacementCount > 2) {
      pending.error = '文件里出现了乱码。请把表格另存为“CSV UTF-8”后再试。';
      ui.pendingImport = pending;
      openSheet(importSheet({ pending: pending }));
      return;
    }
    const result = parseWordbookCsv(text);
    if (result.words.length > 4000) {
      pending.error = '一次最多导入 4000 个词，请拆分成两本词书。';
    } else {
      pending.result = result;
      pending.bookName = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 40) || '我的词书';
    }
  } catch (error) {
    pending.error = '读取这个文件时出错了。请确认它是 CSV 格式。';
  }
  ui.pendingImport = pending;
  openSheet(importSheet({ pending: pending }));
}

async function handleBackupFile(file) {
  if (!file) return;
  if (file.size > 12 * 1024 * 1024) {
    showToast('备份文件太大，无法导入。', 'error');
    return;
  }
  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch (error) {
    showToast('这不是一个有效的备份文件。', 'error');
    return;
  }
  const candidate = payload && payload.state ? payload.state : payload;
  if (!candidate || candidate.version !== 1) {
    showToast('备份版本不受支持。', 'error');
    return;
  }
  const customCount = Array.isArray(candidate.customBooks) ? candidate.customBooks.length : 0;
  const learnedBooks = candidate.progress ? Object.keys(candidate.progress).length : 0;
  openConfirm({
    title: '恢复这份备份？',
    eyebrow: '学习数据',
    message: '当前设备上的学习记录会被这份备份覆盖。导入的词书也会一起恢复。',
    detail: '备份包含 ' + learnedBooks + ' 本词书的学习记录，' + customCount + ' 本自定义词书。',
    confirmLabel: '恢复备份',
    danger: true,
    onConfirm: function () {
      const result = ui.store.importBackup(payload);
      if (!result.ok) {
        showToast(result.error || '备份没有恢复成功。', 'error');
        return;
      }
      rebuildBooks();
      ui.store.reconcileBooks(ui.books.map(function (book) { return book.id; }));
      closeSheet(true);
      ensureDailyForToday();
      history.replaceState(null, '', '#today');
      renderRoute();
      showToast('学习备份已恢复');
    }
  });
}

async function installApp() {
  if (!ui.installPrompt) {
    showToast('请打开浏览器菜单，选择“添加到主屏幕”。');
    return;
  }
  const prompt = ui.installPrompt;
  ui.installPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      closeSheet(true);
      showToast('已添加到手机桌面');
    } else {
      showToast('安装已取消');
    }
  } catch (error) {
    showToast('安装没有完成。');
  }
}

async function handleAction(actionEl) {
  const action = actionEl.getAttribute('data-action');
  if (!action) return;

  if (action === 'open-settings') { openSettings(); return; }
  if (action === 'close-sheet') { closeSheet(); return; }
  if (action === 'reload') { location.reload(); return; }
  if (action === 'go-home') { goHomeAfterError(); return; }

  if (action === 'start-study') {
    const daily = ensureDailyForToday();
    if (!daily) { showToast('词书还是空的。', 'error'); return; }
    if (daily.completedAt) { navigate('summary'); return; }
    ui.store.startDaily();
    navigate('study');
    return;
  }

  if (action === 'leave-study') {
    const answered = ui.store.state.daily ? ui.store.state.daily.answers.length : 0;
    navigate('today');
    if (answered) showToast('进度已保存，回来还能接着学。');
    return;
  }

  if (action === 'answer') {
    if (ui.store.currentAnswer) return;
    const known = actionEl.getAttribute('data-known') === 'true';
    try {
      ui.store.answerCurrent(known);
      haptic(known ? 6 : [5, 30, 8]);
      if (ui.store.lastError) showToast('浏览器存储空间不足，进度可能没有保存。', 'error');
      renderRoute();
    } catch (error) {
      showToast('没有记录成功，请再试一次。', 'error');
    }
    return;
  }

  if (action === 'next-card') {
    try {
      const finished = ui.store.advance();
      haptic(10);
      if (finished) navigate('summary');
      else renderRoute();
    } catch (error) {
      showToast('还没有完成这一张词卡。', 'error');
    }
    return;
  }

  if (action === 'speak') {
    speak(actionEl.getAttribute('data-speak') || '');
    return;
  }

  if (action === 'open-word') {
    let wordId = actionEl.getAttribute('data-word-id') || '';
    try { wordId = decodeURIComponent(wordId); } catch (error) { /* keep raw */ }
    openWordSheet(wordId, actionEl.getAttribute('data-context') || 'summary');
    return;
  }

  if (action === 'resolve-forgotten') {
    let wordId = actionEl.getAttribute('data-word-id') || '';
    try { wordId = decodeURIComponent(wordId); } catch (error) { /* keep raw */ }
    const book = activeBook();
    ui.store.resolveForgotten(book.id, normalizeWord(wordId));
    closeSheet(true);
    renderRoute();
    showToast('已移出忘记本');
    return;
  }

  if (action === 'switch-book') {
    const bookId = actionEl.getAttribute('data-book-id');
    const book = getBook(bookId);
    if (!book) return;
    if (book.id === ui.store.state.activeBookId) { showToast('已经在学这本词书了。'); return; }
    const previouslyStarted = ui.store.state.daily && ui.store.state.daily.bookId !== book.id &&
      (ui.store.state.daily.startedAt || ui.store.state.daily.answers.length > 0 || ui.store.state.daily.completedAt);
    ui.store.setActiveBook(book.id, book);
    if (ui.store.lastError) {
      showToast('浏览器存储空间不足，切换可能没有保存。', 'error');
    }
    renderRoute();
    if (previouslyStarted) {
      showToast('已切换到《' + book.name + '》 · 今天的词仍属于上一本');
    } else {
      showToast('已切换到《' + book.name + '》');
    }
    return;
  }

  if (action === 'delete-book') {
    const bookId = actionEl.getAttribute('data-book-id');
    const book = getBook(bookId);
    if (!book || book.builtin) return;
    const stats = ui.store.bookStats(book);
    if (book.id === ui.store.state.activeBookId) { showToast('先切换到另一本词书，再删除这本。'); return; }
    if (ui.store.state.daily && ui.store.state.daily.bookId === book.id) { showToast('今天的词来自这本词书，今天结束后再删除。'); return; }
    openConfirm({
      title: '删除这本词书？',
      eyebrow: '词书',
      message: '《' + book.name + '》以及它的学习记录、忘记记录都会删除，无法撤销。',
      detail: '共 ' + stats.total + ' 个词，已学 ' + stats.learned + ' 个。',
      confirmLabel: '删除词书',
      danger: true,
      onConfirm: function () {
        ui.store.deleteCustomBook(book.id);
        rebuildBooks();
        ensureDailyForToday();
        closeSheet(true);
        renderRoute();
        showToast('词书已删除');
      }
    });
    return;
  }

  if (action === 'open-import') {
    ui.pendingImport = null;
    openSheet(importSheet({ pending: null }));
    return;
  }

  if (action === 'download-template') {
    downloadText('拾词-词书模板.csv', '\uFEFF' + CSV_TEMPLATE, 'text/csv;charset=utf-8');
    return;
  }

  if (action === 'confirm-import') {
    const pending = ui.pendingImport;
    if (!pending || !pending.result || !pending.result.words.length) return;
    const nameInput = overlayRoot.querySelector('[data-import-name]');
    const name = nameInput ? nameInput.value.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
    if (!name) { showToast('给这本词书起一个名字。'); if (nameInput) nameInput.focus(); return; }
    if (ui.books.some(function (book) { return book.name.trim().toLowerCase() === name.toLowerCase(); })) {
      showToast('已有同名词书，换个名字吧。');
      if (nameInput) nameInput.focus();
      return;
    }
    const book = {
      id: 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      name: name,
      builtin: false,
      createdAt: new Date().toISOString(),
      description: '导入自 ' + pending.fileName,
      words: pending.result.words
    };
    try {
      ui.store.addCustomBook(book);
      ui.store.setActiveBook(book.id, book);
      rebuildBooks();
      if (ui.store.state.daily === null) ensureDailyForToday();
      ui.pendingImport = null;
      closeSheet(true);
      navigate('today');
      showToast('已导入 ' + book.words.length + ' 个词 · 已设为当前词书');
    } catch (error) {
      showToast(error.message && error.message.indexOf('space') !== -1 ? '浏览器存储空间不足，导入失败。' : '导入没有完成，请重试。', 'error');
    }
    return;
  }

  if (action === 'export-backup') { exportBackup(); return; }

  if (action === 'reset-progress') {
    openConfirm({
      title: '清空学习进度？',
      eyebrow: '学习数据',
      message: '已学记录、忘记本和今日十词都会被清空。导入的词书会保留。',
      detail: '这个操作不能撤销。建议先导出一份备份。',
      confirmLabel: '清空进度',
      danger: true,
      onConfirm: function () {
        ui.store.resetProgress();
        closeSheet(true);
        ensureDailyForToday();
        navigate('today');
        showToast('学习进度已清空');
      }
    });
    return;
  }

  if (action === 'install-app') { installApp(); return; }

  if (action === 'confirm-accept') {
    const callback = pendingConfirm;
    pendingConfirm = null;
    closeSheet(true);
    if (callback) callback();
    return;
  }
}

document.addEventListener('click', function (event) {
  const target = event.target instanceof Element ? event.target.closest('[data-action]') : null;
  if (!target) return;
  const action = target.getAttribute('data-action');
  if (!action) return;
  if (target.tagName === 'A' && target.getAttribute('href')) return;
  event.preventDefault();
  handleAction(target).catch(function (error) {
    console.error(error);
    showToast('操作没有完成，请再试一次。', 'error');
  });
});

document.addEventListener('change', function (event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
  const file = input.files && input.files[0];
  if (!file) return;
  if (input.hasAttribute('data-csv-file')) {
    handleCsvFile(file).catch(function (error) {
      console.error(error);
      showToast('文件读取失败。', 'error');
    });
  } else if (input.hasAttribute('data-backup-file')) {
    handleBackupFile(file).catch(function (error) {
      console.error(error);
      showToast('备份读取失败。', 'error');
    });
  }
  input.value = '';
});

document.addEventListener('keydown', function (event) {
  if (!overlayVisible) return;
  if (event.key === 'Escape') {
    closeSheet();
    return;
  }
  if ((event.key === 'Enter' || event.key === ' ') && document.activeElement instanceof HTMLElement && document.activeElement.matches('label[for]')) {
    event.preventDefault();
    document.activeElement.click();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = Array.from(overlayRoot.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]):not(.hidden-file), [tabindex]:not([tabindex="-1"])')).filter(function (element) {
    return element.getClientRects().length > 0;
  });
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

window.addEventListener('hashchange', function () {
  closeSheet(true);
  renderRoute();
});

window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  ui.installPrompt = event;
});

window.addEventListener('appinstalled', function () {
  ui.installPrompt = null;
  showToast('已安装到桌面');
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function (error) {
      console.warn('Service worker registration failed:', error);
    });
  });
}

function refreshOnNewDay() {
  if (!ui.ready || ui.route === 'study') return;
  if (!ui.store.state.daily || ui.store.state.daily.date !== ui.store.today()) {
    ensureDailyForToday();
    navigate('today');
  }
}

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') refreshOnNewDay();
});
window.setInterval(refreshOnNewDay, 60000);

async function boot() {
  const storage = safeStorage();
  ui.storageAvailable = Boolean(storage);
  try {
    ui.builtin = await loadBuiltinBook();
    ui.store = new Store(storage || memoryStorage());
    rebuildBooks();
    ui.store.reconcileBooks(ui.books.map(function (book) { return book.id; }));
    ensureDailyForToday();
    ui.ready = true;
    renderRoute();
    if (!ui.storageAvailable) {
      showToast('浏览器不允许本地保存，关闭页面后进度可能会丢失。', 'error');
    }
    if (!ui.canSpeak) {
      // No need to interrupt the first visit; the speaking button simply won't appear.
    }
  } catch (error) {
    console.error(error);
    appEl.innerHTML = '<div class="fatal-shell">' +
      '<img src="icons/icon-192.png" alt="" width="58" height="58" class="fatal-mark">' +
      '<p class="kicker">拾词 · CET-6</p>' +
      '<h1>词库没有加载出来</h1>' +
      '<p>请检查网络后再试。第一次打开需要联网，之后就会离线可用。</p>' +
      '<button type="button" class="btn btn-ink" data-action="reload">重新加载</button>' +
    '</div>';
  }
}

boot();
