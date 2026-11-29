import { escapeHtml as esc } from './core.js';
import {
  formatCount, icon, overlaySheet, relativeDateLabel, shortGloss, wordDetailMarkup
} from './ui.js';

function storageRow() {
  return '<div class="sheet-row compact"><span class="sheet-row-icon">' + icon('shield', 19) + '</span>' +
    '<span class="sheet-row-main"><span class="sheet-row-title">只保存在本机</span><span class="sheet-row-desc">不需要账号，也不会上传学习记录。</span></span></div>';
}

export function settingsSheet(model) {
  let installBlock;
  if (model.installed) {
    installBlock = '<div class="install-card"><span class="install-icon">' + icon('check', 20) + '</span><div><strong>已经在桌面运行</strong><p>像普通 App 一样打开，断网也能学习。</p></div></div>';
  } else if (model.canInstall) {
    installBlock = '<button type="button" class="install-card is-button" data-action="install-app"><span class="install-icon">' + icon('install', 20) + '</span><div><strong>添加到手机桌面</strong><p>全屏打开，更像一个真正的学习 App。</p></div>' + icon('chevronRight', 18) + '</button>';
  } else {
    installBlock = '<div class="install-card"><span class="install-icon">' + icon('install', 20) + '</span><div><strong>添加到手机桌面</strong><p>打开浏览器菜单，选择“添加到主屏幕”。部署到 HTTPS 后支持离线打开。</p></div></div>';
  }

  const body = '<div class="settings-sections">' +
    '<section class="settings-section">' +
      '<h3 class="settings-heading">学习数据</h3>' +
      '<div class="settings-list">' +
        '<button type="button" class="sheet-row" data-action="export-backup"><span class="sheet-row-icon">' + icon('download', 19) + '</span><span class="sheet-row-main"><span class="sheet-row-title">导出学习备份</span><span class="sheet-row-desc">已学、忘记本与导入词书，保存成一个 JSON 文件。</span></span>' + icon('chevronRight', 18) + '</button>' +
        '<label class="sheet-row" for="backup-file" tabindex="0"><span class="sheet-row-icon">' + icon('upload', 19) + '</span><span class="sheet-row-main"><span class="sheet-row-title">导入学习备份</span><span class="sheet-row-desc">用备份文件恢复记录，会覆盖当前学习数据。</span></span>' + icon('chevronRight', 18) + '<input class="hidden-file" tabindex="-1" id="backup-file" type="file" accept=".json,application/json" data-backup-file></label>' +
        '<button type="button" class="sheet-row danger-row" data-action="reset-progress"><span class="sheet-row-icon">' + icon('trash', 19) + '</span><span class="sheet-row-main"><span class="sheet-row-title">清空学习进度</span><span class="sheet-row-desc">保留导入词书，清空已学、忘记本和今日记录。</span></span>' + icon('chevronRight', 18) + '</button>' +
      '</div>' +
      (model.storageAvailable ? '' : '<p class="settings-warning">当前浏览器无法写入本地存储，关闭页面后进度可能丢失。</p>') +
    '</section>' +
    '<section class="settings-section">' +
      '<h3 class="settings-heading">应用</h3>' +
      installBlock +
      storageRow() +
    '</section>' +
    '<section class="settings-section">' +
      '<h3 class="settings-heading">关于拾词</h3>' +
      '<div class="about-card">' +
        '<div class="about-brand"><img src="icons/icon-192.png" alt="" width="44" height="44"><div><strong>拾词 · 六级</strong><p>每天 10 个词，先想再看。</p></div></div>' +
        '<p class="about-copy">内置 ' + formatCount(model.wordCount) + ' 个六级词条，含音标、释义、例句与记忆提示。词表整理自公开开源项目，非官方指定词表。</p>' +
        '<div class="source-links">' +
          '<a href="https://github.com/KyleBing/english-vocabulary" target="_blank" rel="noreferrer">词表来源 · KyleBing</a>' +
          '<a href="https://github.com/1103ph/cet-vocab" target="_blank" rel="noreferrer">结构化整理 · cet-vocab</a>' +
        '</div>' +
        '<p class="about-version">版本 ' + esc(model.version) + ' · 仅用于个人学习</p>' +
      '</div>' +
    '</section>' +
  '</div>';

  return overlaySheet({ title: '设置', eyebrow: '拾词', body: body });
}

function importIntro() {
  return '<div class="import-intro">' +
    '<div class="import-hero-icon">' + icon('upload', 25) + '</div>' +
    '<h3>把另一本词书带进来</h3>' +
    '<p>支持 UTF-8 编码的 CSV。至少要有「单词」和「释义」两列，其余字段可留空。</p>' +
    '<label class="dropzone" for="csv-file" tabindex="0">' +
      '<span class="dropzone-icon">' + icon('plus', 20) + '</span>' +
      '<span><strong>选择 CSV 文件</strong><small>文件只在本机读取，不会上传</small></span>' +
      '<input class="hidden-file" tabindex="-1" id="csv-file" type="file" accept=".csv,text/csv,text/plain" data-csv-file>' +
    '</label>' +
    '<button type="button" class="text-button template-button" data-action="download-template">' + icon('download', 16) + '下载 CSV 模板</button>' +
  '</div>' +
  '<div class="field-guide">' +
    '<h4>列名说明</h4>' +
    '<div class="field-tags"><span class="field-tag required">单词 *</span><span class="field-tag required">释义 *</span><span class="field-tag">音标</span><span class="field-tag">词性</span><span class="field-tag">例句</span><span class="field-tag">例句翻译</span><span class="field-tag">记忆提示</span></div>' +
    '<p>词性可以写 <code>adj.</code>、<code>v.</code> 等；例句、释义里包含英文逗号时，用英文双引号包住整个单元格。</p>' +
  '</div>' +
  '<p class="import-note">' + icon('info', 15) + '导入后，这本词书会拥有独立的已学与忘记记录。</p>';
}

function errorList(errors) {
  if (!errors.length) return '';
  const shown = errors.slice(0, 6).map(function (error) {
    return '<li><span>第 ' + error.row + ' 行</span>' + esc(error.message) + '</li>';
  }).join('');
  return '<div class="error-panel"><h4>' + icon('info', 16) + '有 ' + errors.length + ' 行没有通过检查</h4><ul>' + shown + '</ul>' +
    (errors.length > 6 ? '<p>还有 ' + (errors.length - 6) + ' 行未显示。</p>' : '') + '</div>';
}

function importPreview(result) {
  const preview = result.words.slice(0, 3).map(function (word) {
    return '<div class="preview-row"><strong>' + esc(word.w) + '</strong><span>' + esc(shortGloss(word)) + '</span></div>';
  }).join('');
  return '<div class="import-summary">' +
    '<div><strong>' + formatCount(result.words.length) + '</strong><span>个词可导入</span></div>' +
    '<div><strong>' + formatCount(result.totalRows) + '</strong><span>行数据</span></div>' +
    '<div><strong>' + formatCount(result.duplicateCount) + '</strong><span>个重复已跳过</span></div>' +
  '</div>' +
  (result.words.length ? '<div class="import-preview"><p class="mini-label">预览</p>' + preview + '</div>' : '') +
  errorList(result.errors || []);
}

export function importSheet(model) {
  const pending = model.pending;
  if (!pending) {
    return overlaySheet({ title: '导入词书', eyebrow: '词书', body: importIntro(), footer: '<button type="button" class="btn btn-block btn-outline" data-action="close-sheet">先不导入</button>' });
  }

  if (pending.error) {
    return overlaySheet({
      title: '文件读不了',
      eyebrow: '导入词书',
      body: '<div class="error-panel large"><h4>' + icon('info', 17) + '导入没有完成</h4><p>' + esc(pending.error) + '</p></div>' +
        '<label class="dropzone compact" for="csv-file" tabindex="0"><span class="dropzone-icon">' + icon('upload', 19) + '</span><span><strong>换一个 CSV 文件</strong><small>建议用 Excel 另存为“CSV UTF-8”</small></span><input class="hidden-file" tabindex="-1" id="csv-file" type="file" accept=".csv,text/csv,text/plain" data-csv-file></label>',
      footer: '<button type="button" class="btn btn-block btn-outline" data-action="close-sheet">关闭</button>'
    });
  }

  const result = pending.result;
  const disabled = !result.words.length;
  const body = '<div class="import-file-line"><span class="file-pill">' + esc(pending.fileName) + '</span><label class="text-button" for="csv-file" tabindex="0">重新选择<input class="hidden-file" tabindex="-1" id="csv-file" type="file" accept=".csv,text/csv,text/plain" data-csv-file></label></div>' +
    '<label class="field"><span class="field-label">词书名称</span><input class="field-input" data-import-name maxlength="40" value="' + esc(pending.bookName) + '" placeholder="例如：恋练有词"></label>' +
    importPreview(result) +
    '<p class="import-note">' + icon('info', 15) + '导入后会切换为当前词书。若今天的十词尚未开始，会立刻按新词书重抽。</p>';

  return overlaySheet({
    title: '确认导入',
    eyebrow: '词书',
    body: body,
    footer: '<div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-sheet">取消</button><button type="button" class="btn btn-ink" data-action="confirm-import"' + (disabled ? ' disabled' : '') + '>导入这本词书</button></div>'
  });
}

export function wordSheet(model) {
  const forgotten = model.forgottenEntry;
  const contextText = forgotten
    ? '<div class="forgotten-sheet-meta">' + icon('bookmark', 16) + '<span>忘过 ' + forgotten.count + ' 次，最近一次是' + relativeDateLabel(forgotten.lastAt) + '。标记为“已记住”后会移出忘记本。</span></div>'
    : '';
  const footer = forgotten
    ? '<div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-sheet">保留</button><button type="button" class="btn btn-ink" data-action="resolve-forgotten" data-word-id="' + encodeURIComponent(model.word.w) + '">已记住，移出</button></div>'
    : '<button type="button" class="btn btn-block btn-outline" data-action="close-sheet">收起</button>';

  return overlaySheet({
    title: model.context === 'forgotten' ? '忘记的词' : '单词词卡',
    eyebrow: model.context === 'summary' ? '今日词单' : '拾词',
    body: wordDetailMarkup(model.word, { canSpeak: model.canSpeak, bookName: model.bookName }) + contextText,
    footer: footer
  });
}

export function confirmSheet(model) {
  return overlaySheet({
    title: model.title,
    eyebrow: model.eyebrow || '请确认',
    body: '<div class="confirm-body">' +
      '<div class="confirm-icon ' + (model.danger ? 'is-danger' : '') + '">' + icon(model.danger ? 'trash' : 'info', 24) + '</div>' +
      '<p class="confirm-message">' + esc(model.message) + '</p>' +
      (model.detail ? '<p class="confirm-detail">' + esc(model.detail) + '</p>' : '') +
    '</div>',
    footer: '<div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-sheet">取消</button><button type="button" class="btn ' + (model.danger ? 'btn-danger' : 'btn-ink') + '" data-action="confirm-accept">' + esc(model.confirmLabel || '确定') + '</button></div>'
  });
}
