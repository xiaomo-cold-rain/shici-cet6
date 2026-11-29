import { escapeHtml as esc, highlightExample } from './core.js';

const ICON_PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/>',
  bookmark: '<path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.4L5 21V4.5A1.5 1.5 0 0 1 6.5 3Z"/>',
  books: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16.5H6.5A2.5 2.5 0 0 0 4 22V5.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M8 7h8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
  install: '<path d="M12 3v11"/><path d="m8 10 4 4 4-4"/><path d="M5 17v3h14v-3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m5 16 .7 2.3L8 19l-2.3.7L5 22l-.7-2.3L2 19l2.3-.7L5 16Z"/>',
  pen: '<path d="m4 20 4.2-1 10.4-10.4a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z"/><path d="m13.5 7.5 3 3"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 7.9 7.5 9.5 4.3-1.6 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  bookOpen: '<path d="M12 6.5C10.6 5.1 8.6 4.4 6 4.4c-1.1 0-2 .2-3 .6v14.4c1-.3 1.9-.4 3-.4 2.6 0 4.6.7 6 2.1 1.4-1.4 3.4-2.1 6-2.1 1.1 0 2 .1 3 .4V5c-1-.4-1.9-.6-3-.6-2.6 0-4.6.7-6 2.1Z"/><path d="M12 6.5v15"/>'
};

export function icon(name, size, className) {
  const path = ICON_PATHS[name] || '';
  const px = Number(size) || 20;
  return '<svg class="icon ' + (className || '') + '" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + path + '</svg>';
}

export function formatCount(value) {
  return new Intl.NumberFormat('zh-CN').format(Number(value) || 0);
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export function dateLabel(date) {
  return (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + WEEKDAYS[date.getDay()];
}

export function fullDateLabel(date) {
  return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + WEEKDAYS[date.getDay()];
}

export function shortDateLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

export function relativeDateLabel(iso, now) {
  if (!iso) return '';
  const d = new Date(iso);
  const n = now || new Date();
  if (Number.isNaN(d.getTime())) return '';
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const diff = Math.round((today.getTime() - day.getTime()) / 86400000);
  if (diff === 0) return '今天';
  if (diff === 1) return '昨天';
  if (diff > 1 && diff < 7) return diff + ' 天前';
  return shortDateLabel(iso);
}

export function brandHeader() {
  return '<header class="topbar">' +
    '<a class="brand" href="#today" aria-label="拾词，回到今日">' +
      '<img class="brand-mark" src="icons/icon-192.png" alt="" width="36" height="36">' +
      '<span class="brand-text"><strong>拾词</strong><small>六级 · 每天十词</small></span>' +
    '</a>' +
    '<button type="button" class="icon-button" data-action="open-settings" aria-label="打开设置">' + icon('settings', 20) + '</button>' +
  '</header>';
}

export function bottomNav(active) {
  const items = [
    { id: 'today', label: '今日', icon: 'sun' },
    { id: 'forgotten', label: '忘记本', icon: 'bookmark' },
    { id: 'books', label: '词书', icon: 'books' }
  ];
  return '<nav class="tabbar" aria-label="主导航">' +
    items.map(function (item) {
      const isActive = active === item.id;
      return '<a class="tab-item' + (isActive ? ' is-active' : '') + '" href="#' + item.id + '"' + (isActive ? ' aria-current="page"' : '') + '>' +
        icon(item.icon, 21) +
        '<span class="tab-label">' + item.label + '</span>' +
      '</a>';
    }).join('') +
  '</nav>';
}

export function overlaySheet(options) {
  const opts = options || {};
  return '<div class="sheet-layer">' +
    '<button type="button" class="sheet-scrim" data-action="close-sheet" aria-label="关闭弹窗" tabindex="-1"></button>' +
    '<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
      '<div class="sheet-grabber" aria-hidden="true"></div>' +
      '<header class="sheet-header">' +
        '<div>' +
          (opts.eyebrow ? '<p class="sheet-eyebrow">' + esc(opts.eyebrow) + '</p>' : '') +
          '<h2 class="sheet-title" id="sheet-title">' + esc(opts.title || '') + '</h2>' +
        '</div>' +
        '<button type="button" class="icon-button sheet-close" data-action="close-sheet" aria-label="关闭">' + icon('x', 19) + '</button>' +
      '</header>' +
      '<div class="sheet-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<footer class="sheet-footer">' + opts.footer + '</footer>' : '') +
    '</section>' +
  '</div>';
}

export function speakButton(word, canSpeak) {
  if (!canSpeak) return '';
  return '<button type="button" class="speak-button" data-action="speak" data-speak="' + esc(word) + '" aria-label="朗读 ' + esc(word) + '">' + icon('volume', 20) + '</button>';
}

export function sourceBadge(kind) {
  if (kind === 'review') return '<span class="badge badge-review">复习词</span>';
  return '<span class="badge badge-new">新词</span>';
}

export function shortGloss(word) {
  const first = word && Array.isArray(word.m) ? word.m[0] : null;
  if (!first) return '';
  const parts = String(first.c || '').split('；').filter(Boolean);
  return parts.slice(0, 2).join('；');
}

export function meaningList(word) {
  const meanings = (word && Array.isArray(word.m) ? word.m : []).filter(function (item) {
    return item && String(item.c || '').trim();
  });
  if (!meanings.length) return '<p class="muted-text">这本词书没有提供释义。</p>';
  return '<div class="meaning-list">' + meanings.map(function (item) {
    return '<div class="meaning-line">' +
      (item.p ? '<span class="pos-tag">' + esc(item.p) + '</span>' : '') +
      '<span class="meaning-text">' + esc(item.c) + '</span>' +
    '</div>';
  }).join('') + '</div>';
}

export function exampleBlock(word) {
  if (!word || !String(word.e || '').trim()) {
    return '<div class="answer-section example-block example-missing"><p class="section-label">例句</p><p class="muted-text">这本词书没有提供例句。</p></div>';
  }
  return '<div class="answer-section example-block">' +
    '<p class="section-label">例句</p>' +
    '<p class="example-en"><span class="example-quote" aria-hidden="true">“</span>' + highlightExample(word.e, word.w) + '</p>' +
    (word.ec ? '<p class="example-cn">' + esc(word.ec) + '</p>' : '') +
  '</div>';
}

export function memoryBlock(word) {
  const tip = String((word && word.tip) || '').trim() ||
    '语境记忆｜把「' + String((word && word.w) || '') + '」放回上面那句话里，连同场景再读一遍。';
  return '<div class="answer-section memory-card">' +
    '<div class="memory-label">' + icon('spark', 15) + '<span>记忆钩子</span></div>' +
    '<p class="memory-text">' + esc(tip) + '</p>' +
  '</div>';
}

export function wordDetailMarkup(word, options) {
  const opts = options || {};
  if (!word) return '<p class="muted-text">这个单词不在当前词书中。</p>';
  return '<div class="word-detail">' +
    '<div class="word-detail-head">' +
      '<div class="word-detail-title-row">' +
        '<h2 class="word-detail-word">' + esc(word.w) + '</h2>' +
        speakButton(word.w, opts.canSpeak) +
      '</div>' +
      '<p class="word-detail-phonetic">' + (word.p ? esc(word.p) : '<span class="muted-text">音标待补充</span>') + '</p>' +
      (opts.bookName ? '<p class="word-detail-source">来自《' + esc(opts.bookName) + '》</p>' : '') +
    '</div>' +
    '<div class="word-detail-body">' +
      '<section class="answer-section"><p class="section-label">词义</p>' + meaningList(word) + '</section>' +
      exampleBlock(word) +
      memoryBlock(word) +
    '</div>' +
  '</div>';
}

export function emptyState(iconName, title, text) {
  return '<div class="empty-card">' +
    '<div class="empty-symbol">' + icon(iconName || 'bookmark', 26) + '</div>' +
    '<h2>' + esc(title) + '</h2>' +
    '<p>' + esc(text) + '</p>' +
  '</div>';
}

export function progressBar(percent, className) {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  return '<div class="progress-track ' + (className || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '">' +
    '<span class="progress-fill" style="width:' + value + '%"></span>' +
  '</div>';
}
