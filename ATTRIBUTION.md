# 数据来源与许可说明

## 内置词库

「拾词」内置的 3,883 个词条，是由公开项目数据清洗得到的学习用词库，**不是官方发布的六级词表**。

### 单词表来源

- 项目：**KyleBing/english-vocabulary**
- 地址：https://github.com/KyleBing/english-vocabulary
- 许可：BSD 3-Clause License
- 用途：词表、基础释义、音标等公开学习数据

### 结构化字段来源

- 项目：**1103ph/cet-vocab**
- 地址：https://github.com/1103ph/cet-vocab
- 用途：整理后的例句、例句翻译、词根/记忆提示、词性结构等
- 该仓库未声明独立许可证。本项目将其作为个人、非商业的六级学习材料使用；若要商业分发或再发布，请自行核实并取得相应授权。

清洗脚本见 [tools/build-vocab.mjs](tools/build-vocab.mjs)，原始数据快照保存在 tools/source-cet6.json，仅用于重新生成 data/cet6.json。

内置词库中的例句和记忆提示来自公开学习材料的整理，其原始版权归相应作者或出版方所有。本项目仅用于个人学习，不构成对这些内容的商业授权。

## KyleBing/english-vocabulary BSD 3-Clause License

Copyright (c) 2022-2026, KyleBing

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## 应用代码

应用自身的界面、交互、状态机和 PWA 代码为本次项目实现。本 README 不另外声明应用代码的再分发许可；如需公开分发，请根据使用场景自行选择许可。
