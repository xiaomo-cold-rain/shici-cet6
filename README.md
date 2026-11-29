# 拾词 · 六级十词

每天十个六级单词：4 个复习，6 个新词。先只看单词，选「会 / 不会」，再看音标、释义、例句和记忆钩子。

这是可直接部署到 GitHub Pages 的静态 PWA 版本。

- 无构建步骤
- 可添加到手机桌面
- 支持离线使用
- 学习数据只保存在浏览器本地

## 部署到 GitHub Pages

1. 新建一个 Public 仓库。
2. 把本目录的全部文件和文件夹上传到仓库根目录，确保根目录直接有 index.html。
3. 进入仓库 Settings → Pages。
4. Source 选择 Deploy from a branch，Branch 选 main，目录选 /(root)，保存。
5. 等待 1–2 分钟，访问：

~~~text
https://<用户名>.github.io/<仓库名>/
~~~

所有 CSS、JS、词库、图标和 PWA 路径都是相对路径，可以部署在仓库子路径下。

## 手机使用

用 Safari / Chrome 打开 Pages 地址：

- Android：菜单 → 安装应用 / 添加到主屏幕。
- iPhone Safari：分享 → 添加到主屏幕。

GitHub Pages 提供 HTTPS，因此 Service Worker、离线缓存和完整 PWA 安装都可用。

## 来源

内置词库整理自公开开源项目，不是官方指定词表。详细来源和许可见 ATTRIBUTION.md。
