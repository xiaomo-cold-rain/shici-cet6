import { escapeHtml as esc } from './core.js';
import {
  dateLabel, exampleBlock, icon, meaningList, memoryBlock,
  progressBar, shortGloss, sourceBadge, speakButton
} from './ui.js';

function wordLengthClass(word) {
  const length = String(word || '').length;
  if (length >= 18) return 'word-xxlong';
  if (length >= 12) return 'word-long';
  return '';
}

function studyTopbar(daily, withWord) {
  const total = daily.wordIds.length;
  const current = Math.min(daily.index + 1, total);
  const percent = total ? Math.round((current / total) * 100) : 0;
  return '<header class="study-topbar">' +
    '<button type="button" class="icon-button session-close" data-action="leave-study" aria-label="暂时离开，返回今日">' + icon('x', 20) + '</button>' +
    '<div class="session-progress">' +
      '<div class="session-progress-top">' +
        '<span class="session-progress-text">' + (withWord ? '词卡 ' : '第 ') + current + ' / ' + total + '</span>' +
        '<span class="session-progress-side">拾词</span>' +
      '</div>' +
      progressBar(percent, 'session-bar') +
    '</div>' +
  '</header>';
}

function choiceStage(word) {
  return '<main class="study-main">' +
    '<section class="word-stage" aria-labelledby="front-word">' +
      '<p class="stage-eyebrow"><span></span>只看单词，凭第一反应<span></span></p>' +
      '<div class="front-word-wrap">' +
        '<span class="front-ornament" aria-hidden="true">·</span>' +
        '<h1 class="word-front ' + wordLengthClass(word.w) + '" id="front-word">' + esc(word.w) + '</h1>' +
      '</div>' +
      '<p class="stage-question">你记得它的意思吗？</p>' +
    '</section>' +
  '</main>' +
  '<footer class="choice-footer">' +
    '<p class="choice-hint">不需要想太久，第一反应就好。</p>' +
    '<div class="choice-grid">' +
      '<button type="button" class="choice-btn choice-unknown" data-action="answer" data-known="false">' +
        '<span class="choice-symbol" aria-hidden="true">' + icon('x', 18) + '</span><span>不会</span>' +
      '</button>' +
      '<button type="button" class="choice-btn choice-known" data-action="answer" data-known="true">' +
        '<span class="choice-symbol" aria-hidden="true">' + icon('check', 18) + '</span><span>会</span>' +
      '</button>' +
    '</div>' +
    '<p class="choice-note">选“不会”的词会进入忘记本</p>' +
  '</footer>';
}

function answerStage(model) {
  const word = model.word;
  const answer = model.answer;
  const isLast = model.daily.index === model.daily.wordIds.length - 1;
  const resultBadge = answer.known
    ? '<span class="badge badge-known">' + icon('check', 13) + '会</span>'
    : '<span class="badge badge-unknown">' + icon('x', 13) + '不会 · 已收进忘记本</span>';
  const phonetic = word.p
    ? '<span class="phonetic">' + esc(word.p) + '</span>'
    : '<span class="phonetic is-missing">音标待补充</span>';
  return '<main class="answer-main">' +
    '<article class="answer-card" aria-labelledby="answer-word">' +
      '<div class="answer-badges">' + sourceBadge(model.kind) + resultBadge + '</div>' +
      '<div class="answer-title-row">' +
        '<h1 class="word-answer ' + wordLengthClass(word.w) + '" id="answer-word">' + esc(word.w) + '</h1>' +
        speakButton(word.w, model.canSpeak) +
      '</div>' +
      '<div class="phonetic-row">' + phonetic + '<span class="answer-book">《' + esc(model.bookName) + '》</span></div>' +
      '<section class="answer-section meaning-section"><p class="section-label">词义</p>' + meaningList(word) + '</section>' +
      exampleBlock(word) +
      memoryBlock(word) +
      (!answer.known ? '<p class="forgotten-flag">' + icon('bookmark', 15) + '这个词已在忘记本里。之后仍可能被随机抽到。</p>' : '') +
    '</article>' +
  '</main>' +
  '<footer class="session-footer answer-footer">' +
    '<button type="button" class="btn btn-block btn-ink next-btn" data-action="next-card">' +
      '<span>' + (isLast ? '完成今日十词' : '下一个') + '</span>' + icon('arrowRight', 19) +
    '</button>' +
  '</footer>';
}

export function studyView(model) {
  const daily = model.daily;
  const word = model.word;
  if (!daily || !word) {
    return '<div class="fatal-card"><h1>这个词卡不在了</h1><p>请回到今日重新打开。</p><a class="btn btn-ink" href="#today">回到今日</a></div>';
  }
  const answered = model.answer;
  return '<div class="study-page">' +
    studyTopbar(daily, Boolean(answered)) +
    (answered ? answerStage(model) : choiceStage(word)) +
  '</div>';
}

export function summaryView(model) {
  const daily = model.daily;
  const total = daily.wordIds.length;
  const known = model.rows.filter(function (row) { return row.known; }).length;
  const unknown = total - known;
  const rows = model.rows.map(function (row, index) {
    const source = row.kind === 'review' ? '复习' : '新词';
    return '<button type="button" class="result-row' + (row.known ? '' : ' is-unknown') + '" data-action="open-word" data-word-id="' + encodeURIComponent(row.word.w) + '" data-context="summary">' +
      '<span class="result-index">' + String(index + 1).padStart(2, '0') + '</span>' +
      '<span class="result-main"><strong class="result-word">' + esc(row.word.w) + '</strong><span class="result-gloss">' + esc(shortGloss(row.word)) + '</span></span>' +
      '<span class="result-side"><span class="result-kind">' + source + '</span><span class="result-status ' + (row.known ? 'status-known' : 'status-unknown') + '">' + (row.known ? icon('check', 13) + '会' : icon('x', 13) + '不会') + '</span></span>' +
    '</button>';
  }).join('');

  return '<div class="summary-page">' +
    '<header class="topbar summary-topbar">' +
      '<a class="brand" href="#today" aria-label="拾词，回到今日">' +
        '<img class="brand-mark" src="icons/icon-192.png" alt="" width="36" height="36">' +
        '<span class="brand-text"><strong>拾词</strong><small>今日总结</small></span>' +
      '</a>' +
      '<a class="icon-button" href="#today" aria-label="回到今日">' + icon('x', 20) + '</a>' +
    '</header>' +
    '<main class="app-main summary-main">' +
      '<section class="summary-hero">' +
        '<p class="kicker">' + dateLabel(model.today) + ' · 已完成</p>' +
        '<div class="summary-seal" aria-hidden="true"><span>' + String(total).padStart(2, '0') + '</span><small>/ ' + String(total).padStart(2, '0') + '</small></div>' +
        '<h1 class="summary-title">今天的词，<br>读完了。</h1>' +
        '<p class="summary-copy">不着急全部记住。今天认真判断过的每一个词，都已经留下痕迹。</p>' +
        '<div class="summary-score">' +
          '<div class="score-item score-known"><strong>' + known + '</strong><span>会</span></div>' +
          '<span class="score-divider" aria-hidden="true"></span>' +
          '<div class="score-item score-unknown"><strong>' + unknown + '</strong><span>不会</span></div>' +
        '</div>' +
        '<p class="summary-book-line">今天读的是《' + esc(model.bookName) + '》</p>' +
      '</section>' +
      '<section class="results-section">' +
        '<div class="section-row"><h2 class="section-title">今日词单</h2><span class="section-caption">点开任意一词，再看一遍词卡。</span></div>' +
        '<div class="result-list">' + rows + '</div>' +
      '</section>' +
      '<div class="summary-actions">' +
        '<a class="btn btn-block btn-ink" href="#today">回到今日</a>' +
        (unknown ? '<a class="btn btn-block btn-outline" href="#forgotten">看看忘记本 · ' + unknown + ' 个</a>' : '<p class="all-known-note">' + icon('spark', 16) + '今天十个词都会。明天换一组再来。</p>') +
      '</div>' +
      '<p class="summary-next">下一组见。' + icon('sun', 15) + '</p>' +
    '</main>' +
  '</div>';
}
