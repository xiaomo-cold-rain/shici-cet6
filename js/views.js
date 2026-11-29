import { escapeHtml as esc, planComposition, summarizeAnswers } from './core.js';
import {
  bottomNav, brandHeader, dateLabel, formatCount, icon, progressBar,
  shortDateLabel, shortGloss
} from './ui.js';

function planButton(daily, summary, total) {
  if (daily.completedAt) {
    return '<a class="btn btn-block btn-paper plan-cta" href="#summary">' +
      '<span>查看今日总结</span>' + icon('arrowRight', 19) +
    '</a>';
  }
  const fullSet = total === 10;
  const label = !daily.answers.length
    ? (fullSet ? '开始今日十词' : '开始今天的学习')
    : (summary.answered >= summary.total ? '做最后收尾' : (fullSet ? '继续今日十词' : '继续今天的学习'));
  return '<button type="button" class="btn btn-block btn-paper plan-cta" data-action="start-study">' +
    '<span>' + label + '</span>' + icon('arrowRight', 19) +
  '</button>';
}

function compositionChips(composition) {
  let html = '';
  if (composition.review) {
    html += '<span class="meta-chip"><i class="chip-dot chip-dot-review"></i>复习 ' + composition.review + '</span>';
  }
  if (composition.new) {
    html += '<span class="meta-chip"><i class="chip-dot chip-dot-new"></i>新词 ' + composition.new + '</span>';
  }
  if (!html) html = '<span class="meta-chip">今日词表</span>';
  return html;
}

function homeStat(value, label, extraClass) {
  return '<div class="overview-card ' + (extraClass || '') + '">' +
    '<strong class="overview-number">' + formatCount(value) + '</strong>' +
    '<span class="overview-label">' + label + '</span>' +
  '</div>';
}

export function todayView(model) {
  const daily = model.daily;
  const summary = summarizeAnswers(daily);
  const composition = planComposition(daily);
  const total = daily.wordIds.length;
  const percent = total ? Math.round((summary.answered / total) * 100) : 0;
  const completed = Boolean(daily.completedAt);
  const started = Boolean(daily.startedAt) || summary.answered > 0;
  const planBook = model.planBook;
  const activeBook = model.activeBook;
  const stats = model.stats;
  const mismatch = activeBook && planBook && activeBook.id !== planBook.id;
  const statusClass = completed ? 'is-complete' : (started ? 'is-started' : '');
  const statusText = completed ? '今日完成' : (started ? '进行中' : '待开始');
  let planNote;
  if (completed) planNote = '今天的词读完了。答案与选择都留在了今日总结里。';
  else if (started) planNote = '已答 ' + summary.answered + ' 个。回到这里，随时接着来。';
  else planNote = '两组词混合打乱。先凭第一反应选择，答案随后揭晓。';
  const countNote = total < 10
    ? '这本词书只有 ' + total + ' 个词，今天先读这些。'
    : '这一组今天固定，刷新不会换题。';

  const planCard = '<section class="plan-card ' + statusClass + '">' +
    '<div class="plan-top">' +
      '<span class="plan-title">' + (total === 10 ? '今日十词' : '今日词卡') + '</span>' +
      '<span class="plan-status">' + statusText + '</span>' +
    '</div>' +
    '<div class="plan-main">' +
      '<div class="progress-ring" style="--progress:' + percent + '%" aria-hidden="true">' +
        '<div class="ring-inner"><strong class="ring-number">' + summary.answered + '</strong><span class="ring-total">/ ' + total + '</span></div>' +
      '</div>' +
      '<div class="plan-copy">' +
        '<div class="composition">' + compositionChips(composition) + '</div>' +
        '<p class="plan-note">' + planNote + '</p>' +
      '</div>' +
    '</div>' +
    planButton(daily, summary, total) +
    '<p class="plan-hint">' + countNote + '</p>' +
  '</section>';

  const overview = '<div class="overview-grid">' +
    homeStat(stats.learned, '本书已学') +
    homeStat(stats.forgotten, '忘记本', 'accent-number') +
    homeStat(stats.unseen, '还未学') +
  '</div>';

  const bookCard = '<section class="book-card">' +
    '<div class="book-card-head">' +
      '<div>' +
        '<p class="mini-label">今日词书</p>' +
        '<h2 class="book-name">' + esc(planBook.name) + '</h2>' +
      '</div>' +
      '<a class="text-link" href="#books">管理词书' + icon('chevronRight', 15) + '</a>' +
    '</div>' +
    '<div class="book-stat-line"><span>已学 ' + formatCount(stats.learned) + ' / ' + formatCount(stats.total) + '</span><strong>' + stats.percent + '%</strong></div>' +
    progressBar(stats.percent) +
    '<p class="book-footnote">每天 6 个新词，按自己的节奏来。</p>' +
  '</section>';

  const rules = '<section class="rules-card">' +
    '<div class="rules-head"><span class="rules-mark">' + icon('spark', 16) + '</span><h2>十词规则</h2></div>' +
    '<div class="rule-row"><span class="rule-index">01</span><p><b>4 个复习 + 6 个新词</b>，从当前词书随机抽取；数量不足时自动补满 10 个。</p></div>' +
    '<div class="rule-row"><span class="rule-index">02</span><p>卡片只给单词。选完“会”或“不会”，才展示音标、释义、例句与记忆钩子。</p></div>' +
    '<div class="rule-row"><span class="rule-index">03</span><p>选“不会”的词会进入忘记本，之后仍可能被随机的复习词抽中。</p></div>' +
  '</section>';

  const mismatchNote = mismatch
    ? '<div class="inline-note">' + icon('info', 17) + '<p>今天这组来自《' + esc(planBook.name) + '》。已切换到《' + esc(activeBook.name) + '》，下一组起生效。</p></div>'
    : '';

  return brandHeader() +
    '<main class="app-main home-main">' +
      '<section class="home-primary">' +
        '<div class="home-hero">' +
          '<div class="date-row"><span class="kicker">' + dateLabel(model.today) + '</span>' +
            (model.streak > 0 ? '<span class="streak-pill">连续 ' + model.streak + ' 天</span>' : '') +
          '</div>' +
          '<h1 class="home-title">今天，读<br class="mobile-break">' + (total === 10 ? '十个词。' : formatCount(total) + ' 个词。') + '</h1>' +
          '<p class="lede">先凭第一反应判断，再看答案。不会的词，自动收进忘记本。</p>' +
        '</div>' +
        mismatchNote +
        planCard +
        '<p class="quiet-line">' + (daily.completedAt ? '明天会重新抽一组：4 个复习词，6 个新词。' : '先想，再看。把判断留给第一反应。') + '</p>' +
      '</section>' +
      '<aside class="home-aside">' +
        overview +
        bookCard +
        rules +
        '<p class="privacy-note">' + icon('shield', 14) + '<span>学习记录只保存在这台设备上，不需要登录。</span></p>' +
      '</aside>' +
    '</main>' +
    bottomNav('today');
}

export function forgottenView(model) {
  const book = model.book;
  const entries = model.entries;
  const count = entries.length;
  const list = entries.length
    ? '<div class="forgot-list">' + entries.map(function (item) {
        const word = item.word;
        const entry = item.entry;
        const pos = word.m && word.m[0] && word.m[0].p ? word.m[0].p : '';
        return '<button type="button" class="forgot-card" data-action="open-word" data-word-id="' + encodeURIComponent(word.w) + '" data-context="forgotten">' +
          '<div class="forgot-main">' +
            '<div class="forgot-word-row"><span class="forgot-word">' + esc(word.w) + '</span>' +
              (entry.count > 1 ? '<span class="count-badge">忘过 ' + entry.count + ' 次</span>' : '') +
            '</div>' +
            '<p class="forgot-gloss">' + (pos ? '<span class="inline-pos">' + esc(pos) + '</span> ' : '') + esc(shortGloss(word)) + '</p>' +
            '<p class="forgot-meta">最近一次 · ' + shortDateLabel(entry.lastAt) + '</p>' +
          '</div>' +
          icon('chevronRight', 19, 'forgot-chevron') +
        '</button>';
      }).join('') + '</div>'
    : '<div class="empty-wrap">' + '<div class="empty-card">' +
        '<div class="empty-symbol">' + icon('bookmark', 26) + '</div>' +
        '<h2>还没有忘记的词</h2>' +
        '<p>在词卡上选“不会”的词，会安安静静地收在这里。</p>' +
        '<a class="btn btn-outline empty-action" href="#today">去看看今天的十词</a>' +
      '</div>' + '</div>';

  return brandHeader() +
    '<main class="app-main subpage">' +
      '<header class="page-heading">' +
        '<p class="kicker">忘记本</p>' +
        '<h1>想不起来的词，<br>都留在这里。</h1>' +
        '<p class="lede">不急着消灭它们。下一次再遇见时，能想起来就好。</p>' +
      '</header>' +
      '<div class="section-row">' +
        '<p class="section-caption">当前词书 · ' + esc(book.name) + '</p>' +
        '<span class="count-pill">' + count + ' 个词</span>' +
      '</div>' +
      (count ? '<div class="info-strip">' + icon('info', 16) + '<p>每天的 4 个复习词仍从全部已学词中随机抽取，不会只从忘记本里选。</p></div>' : '') +
      list +
      (count ? '<p class="privacy-note">' + icon('pen', 14) + '<span>点开单词可以查看完整词卡；确有把握后，也可以把它移出忘记本。</span></p>' : '') +
    '</main>' +
    bottomNav('forgotten');
}

function bookRow(item, model) {
  const book = item.book;
  const stats = item.stats;
  const isActive = book.id === model.activeBookId;
  const isToday = book.id === model.dailyBookId;
  const custom = !book.builtin;
  const canDelete = custom && !isActive && !isToday;
  return '<article class="book-row' + (isActive ? ' is-active' : '') + '">' +
    '<div class="book-row-icon">' + icon(book.builtin ? 'bookOpen' : 'books', 21) + '</div>' +
    '<div class="book-row-main">' +
      '<div class="book-row-title-row"><h3 class="book-row-title">' + esc(book.name) + '</h3>' +
        (isActive ? '<span class="active-badge">当前</span>' : '') +
        (isToday && !isActive ? '<span class="today-badge">今日</span>' : '') +
      '</div>' +
      '<p class="book-row-meta">' + (book.builtin ? '内置词书' : '导入词书') + ' · ' + formatCount(stats.total) + ' 词 · 已学 ' + formatCount(stats.learned) + '</p>' +
      progressBar(stats.percent, 'book-row-progress') +
    '</div>' +
    '<div class="book-row-actions">' +
      (!isActive ? '<button type="button" class="switch-btn" data-action="switch-book" data-book-id="' + esc(book.id) + '">切到这本</button>' : '') +
      (canDelete ? '<button type="button" class="icon-button delete-btn" data-action="delete-book" data-book-id="' + esc(book.id) + '" aria-label="删除词书 ' + esc(book.name) + '">' + icon('trash', 17) + '</button>' : '') +
    '</div>' +
  '</article>';
}

export function booksView(model) {
  const active = model.rows.find(function (row) { return row.book.id === model.activeBookId; }) || model.rows[0];
  const dailyRow = model.rows.find(function (row) { return row.book.id === model.dailyBookId; });
  const activeStats = active.stats;
  const mismatch = dailyRow && active && dailyRow.book.id !== active.book.id;
  const rows = model.rows.map(function (row) { return bookRow(row, model); }).join('');

  return brandHeader() +
    '<main class="app-main subpage books-page">' +
      '<header class="page-heading">' +
        '<p class="kicker">词书</p>' +
        '<h1>换一本，<br>继续读。</h1>' +
        '<p class="lede">不同词书的进度彼此独立。今天抽好的十词不会被中途换掉。</p>' +
      '</header>' +
      '<section class="active-book-card">' +
        '<div class="active-book-top"><span class="mini-label">当前词书</span><span class="active-stamp">' + (active.book.builtin ? '内置' : '已导入') + '</span></div>' +
        '<div class="active-book-main">' +
          '<h2 class="active-book-name">' + esc(active.book.name) + '</h2>' +
          '<div class="active-book-percent">' + activeStats.percent + '<small>%</small></div>' +
        '</div>' +
        progressBar(activeStats.percent, 'active-progress') +
        '<div class="active-book-stats">' +
          '<span><strong>' + formatCount(activeStats.learned) + '</strong> 已学</span>' +
          '<span><strong>' + formatCount(activeStats.forgotten) + '</strong> 忘记</span>' +
          '<span><strong>' + formatCount(activeStats.unseen) + '</strong> 未学</span>' +
        '</div>' +
      '</section>' +
      (mismatch ? '<div class="inline-note">' + icon('info', 17) + '<p>今日十词来自《' + esc(dailyRow.book.name) + '》，已切换的词书会从下一组开始使用。</p></div>' : '') +
      '<div class="section-row"><p class="section-caption">全部词书 · ' + model.rows.length + ' 本</p></div>' +
      '<div class="book-list">' + rows + '</div>' +
      '<button type="button" class="import-card" data-action="open-import">' +
        '<span class="import-icon">' + icon('plus', 21) + '</span>' +
        '<span class="import-copy"><strong>导入自己的词书</strong><small>CSV 格式，支持音标、释义、例句与记忆提示</small></span>' +
        icon('chevronRight', 18) +
      '</button>' +
      '<p class="privacy-note">' + icon('info', 14) + '<span>切换词书后，若今天还没开始学习，会立即按新词书重抽；若已开始，则今日这组保持不变。</span></p>' +
    '</main>' +
    bottomNav('books');
}
