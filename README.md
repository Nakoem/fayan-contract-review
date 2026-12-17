# 合同工作台 · Contract Workbench

> 给没有法务部的人，一个「一个人的法务部」。
>
> 单文件、本地优先的合同审查工作台：合同审查、台账、文书、范本、版本对比和 AI 审批，都装在一个 `index.html` 里。

[![Single-file](https://img.shields.io/badge/delivery-single--file-1D5146)](workbench/dist/index.html)
[![Vanilla JS](https://img.shields.io/badge/frontend-vanilla%20JS-4E7A4E)](workbench/src/app.js)
[![WebCrypto](https://img.shields.io/badge/auth-WebCrypto%20PBKDF2-5F7F55)](workbench/src/auth.js)
[![IndexedDB](https://img.shields.io/badge/storage-IndexedDB-214C40)](workbench/src/storage.js)
[![Tests](https://img.shields.io/badge/tests-73%20pytest%20%2B%20168%20UI-9DB58A)](#测试)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![合同工作台首页](workbench/docs/screenshots/03-workbench.png)

**合同工作台**是仓库里的 C 端个人版：不装 Python、不连数据库、不需要后端，双击一个 HTML 就能开始审合同。

它和「把合同丢给聊天框」的区别是：审查走固定的五步流水线，规则、法条和判例在本地预筛，输出的是可核对的风险条目和五段式报告；AI 助手默认只读，改稿只生成提案，必须经过审批中心单次授权才会写入，而且可以撤销。

- 📚 完整使用说明：[workbench/README.md](workbench/README.md)
- 🖼️ 15 张界面截图与功能导览：[workbench/docs/SCREENSHOTS.md](workbench/docs/SCREENSHOTS.md)
- 🏢 同仓库的企业版：[法眼企业版说明](docs/FAYAN-ENTERPRISE.md)

---

## 核心能力

### 合同审查

- 支持房屋租赁、劳动、买卖、服务、合作协议、借款六类合同，以及自定义合同
- 支持按合同角色切换审查视角：承租人 / 出租人、劳动者 / 用人单位等
- 五步审查：抽取条款 → 匹配法条 → 逐条评估 → 质量复核 → 生成报告
- 113 条内置审查规则，覆盖高频高风险条款；规则可修改、停用、扩展，改完立即参与下一次审查
- 本地知识库包含法规、判例、地方政策、税务口径和新规动态，先本地检索再交给模型判断
- 输出五段式报告：总体概览、高风险详解、中风险详解、修改优先级、签约建议
- 支持高 / 中 / 低风险清单、原文定位光束、综合评分、审查轨迹、人工复核状态
- 报告可导出 Word 或打印，台账可导出 CSV / `.ics` 日历

### 一个人的合同台账

- 审查结果一键加入台账：名称、类型、状态、对方、金额、起止日期、续签日、多期付款节点
- 工作台汇总 30 天内到期、续签和付款待办
- 按状态、类型、关键词筛选；对方主体档案按合同聚合
- 合同原件、补充协议、履约证据、付款凭证等材料可以挂在台账条目下，单份 ≤ 25MB
- 所有数据默认只存在本机 IndexedDB，可导出 / 导入 JSON 备份

### 文书、范本与版本对比

- 六类文书起草：催款函、解除 / 终止通知、整改函、律师函（草稿）、续签提醒函、变更通知函
- 从当前审查、历史记录或台账自动带入合同事实，只把事实和勾选条款交给模型
- 六类合同范本本地生成，填关键信息即可得到可编辑初稿，支持导出 `.docx` 和送去审查
- 版本对比：条款级对齐、差异高亮、风险数量与评分变化，支持导出对比报告

### AI 助手与人工审批

- 8 个快捷模板：报告白话版、最危险 3 条、风险简报、谈判要点、修订说明、30 天到期、逾期催办、草稿润色
- 按关键词、当前页面和模板偏好读取最多 2 个模块，默认只发摘要，勾选后才带合同全文
- 发送前自动脱敏证件号、手机号、银行卡、邮箱和自定义名称
- 全局「允许 AI 修改」默认关闭；本版只开放「文书草稿」一个写入目标
- AI 只生成修改提案，审批中心展示参数、风险级别和行级 diff，批准后才写入；执行前留快照，可撤销

### 本机登录与隐私边界

- 首次使用创建本机用户名 / 密码，密码只存 WebCrypto PBKDF2-HMAC-SHA256 哈希
- 创建时展示一次 16 位恢复码；忘记密码可用恢复码重设，业务数据保留
- 登录会话存 `sessionStorage`，刷新保持，关闭标签页失效
- 登录成功前不加载合同、台账、文书或审批记录
- 恢复码也丢失时，只能清空本机工作区重建：登录页「创建新的本机工作区」或恢复页输入 `RESET`，账号、合同、台账、文书、规则、审批记录、设置和 API Key 一起删除
- 登录页的「创建新的本机工作区」是替换当前工作区，不是保留旧数据的第二账号；这是单账号数据模型的边界，界面上会明确提示
- 这是本机访问锁，不是服务器鉴权；不防开发者工具和本机磁盘访问，登录页已明确写明

### 数据存在哪里

工作台没有云端数据库，数据只存在**打开它的那台电脑的浏览器**里，不跟着 `index.html` 文件走：

| 数据 | 存储位置 |
|:---|:---|
| 设置、API Key、审查规则、文书草稿、人工复核状态、审批日志 | IndexedDB `contract-workbench` 的 `settings` store |
| 当前审查 | IndexedDB `contract-workbench` 的 `current` |
| 历史审查 | IndexedDB `contract-workbench` 的 `reviews` |
| 合同台账 | IndexedDB `contract-workbench` 的 `ledger` |
| 合同附件、付款凭证等文件 | 独立 IndexedDB `contract-workbench-files` |
| 本机账号、密码哈希、恢复码哈希 | 独立 IndexedDB `contract-workbench-auth` |
| 登录状态 | `sessionStorage` 的 `contract-workbench-auth-session` |
| 本地降级 / 兼容副本（部分数据会同步一份） | `localStorage` 中 `contract-workbench:` 开头的键 |

工作台是单文件版，不连 MySQL / Redis；只有送审文本和你主动触发的 OCR 图片会发给你选择的模型服务商。

- **换电脑不会自动同步**：另一台电脑打开同一个文件时，会创建它自己的本机账号，数据写在那台电脑的浏览器里。两台电脑的账号、恢复码、合同和台账互不相通。
- **换浏览器 / 浏览器配置 / 无痕模式**：也是独立存储；清站点数据、清浏览器缓存或换设备前，请先导出 JSON 备份。
- **迁移数据**：旧电脑登录 → 设置 → 导出 JSON；新电脑创建账号 → 登录 → 导入 JSON。备份不含 API Key 和附件文件，需要重新填 Key、手动拷贝并重新挂附件。
- **API Key 没有额外加密**，存在本机 `settings` 里；本机登录锁只防随手打开，不防开发者工具。
- 可以在 Chrome / Edge 的 `F12` → `Application` → `Storage` 中查看上述 IndexedDB 和 `localStorage`。

---

## 界面预览

| 工作台 | 合同审查 |
|:---:|:---:|
| ![工作台](workbench/docs/screenshots/03-workbench.png) | ![合同审查](workbench/docs/screenshots/04-review-risks.png) |
| **合同台账** | **AI 助手** |
| ![合同台账](workbench/docs/screenshots/06-ledger.png) | ![AI 助手](workbench/docs/screenshots/08-assistant.png) |
| **文书起草** | **审批中心** |
| ![文书起草](workbench/docs/screenshots/07-documents.png) | ![审批中心](workbench/docs/screenshots/09-approvals.png) |

[查看 15 张完整截图与逐页说明 →](workbench/docs/SCREENSHOTS.md)

> 截图来自真实构建产物，合同和金额为示例数据，审查输出为 mock 模型结果。

---

## 快速开始

不需要安装依赖：

```bash
git clone https://github.com/Nakoem/fayan-contract-review.git
cd fayan-contract-review
```

用 Chrome / Edge 打开：

```text
workbench/dist/index.html
```

第一次打开：

1. 创建本机用户名和密码，保存一次性恢复码
2. 右上角「设置」→ 选择模型服务商 → 填 API Key → 保存
3. 粘贴合同、上传 PDF / Word / 照片，或点一份示例合同 → 选择合同类型和审查视角 → 开始审查

也可以直接下载 [`workbench/dist/index.html`](workbench/dist/index.html) 单文件使用。合同原文只会发送给你选择的模型服务商；文件解析、台账、文书和附件默认留在本机。

### 构建与测试

```bash
# 生成单文件 dist/index.html（内联 CSS / JS / PDF.js / Mammoth）
python workbench/build.py

# 73 个 pytest 逻辑 / 构建测试
python -m pytest workbench/tests -q

# 168 项真 Chrome UI 冒烟（含登录、新建工作区、自定义确认框、审查、台账、文书、AI 审批）
node workbench/scripts/ui_smoke.mjs
```

---

## 工作流

```text
合同文本 / PDF / DOCX / 照片
        │
        ▼  本地解析（扫描件可手动触发 OCR）
┌─────────────────────────────────────┐
│ 抽取条款 → 匹配法条 → 评估 → 复核 → 报告 │
└─────────────────────────────────────┘
        │
        ├── 风险清单 / 五段式报告 / 审查轨迹
        ├── 合同台账 / 关键日期 / 附件
        ├── 文书草稿 / 合同范本 / 版本对比
        └── AI 助手（只读）
                 │
                 ▼  改稿请求
          修改提案 → 审批中心 → 批准执行 → 可撤销
```

---

## 技术实现

| 模块 | 实现 |
|:---|:---|
| 交付形态 | 单文件 `dist/index.html`，零外链、零 CDN、零后端 |
| 前端 | 原生 JavaScript IIFE 模块，无框架、无构建工具链依赖 |
| 模型接入 | 阿里云百炼 DashScope / DeepSeek，OpenAI 兼容接口，浏览器直连 |
| 合同解析 | PDF.js + Mammoth，本地提取 PDF / DOCX / TXT / 图片 |
| OCR | 多模态模型，PDF 本地渲染成页图，用户明确点击后才上传 |
| 存储 | IndexedDB 主库 + 附件独立库；不可用时回退 `localStorage` |
| 登录 | WebCrypto PBKDF2-HMAC-SHA256（310,000 次迭代），独立账号库 |
| 报告导出 | 真 `.docx`（OOXML ZIP + altChunk）、打印样式 |
| 测试 | pytest + Node 逻辑测试 + 真 Chrome headless UI 冒烟 |

### 项目结构

```text
workbench/
├─ dist/index.html         # 最终交付物（单文件）
├─ src/
│  ├─ app.js               # UI 逻辑 / 视图切换 / 审批中心
│  ├─ auth.js              # 本机账号、PBKDF2、恢复码、会话
│  ├─ login.js             # 登录 / 创建 / 恢复 / 清空状态机
│  ├─ pipeline.js          # 五步审查流水线
│  ├─ assistant.js         # AI 助手模板 / 上下文路由 / 修改提案
│  ├─ storage.js           # IndexedDB + localStorage 降级
│  ├─ attachments.js       # 附件独立库
│  ├─ ledger.js            # 台账 / 提醒 / ICS / CSV
│  ├─ documents.js         # 六类文书
│  ├─ templates.js         # 合同范本
│  ├─ compare.js           # 版本对比
│  ├─ rule_store.js / rule_pack.js
│  └─ data/                # 113 条规则（rules.js）+ 法规库 + 示例合同
├─ docs/
│  ├─ SCREENSHOTS.md       # 15 张界面截图与功能导览
│  └─ screenshots/
├─ scripts/                # UI 冒烟 / 解析 / 离线 / 验收脚本
├─ tests/                  # pytest + 测试夹具
└─ build.py                # 零依赖构建脚本
```

---

## 设计取舍

- **单文件优先**：个人版的核心场景是「拿到就能用」，不要求用户装 Python、数据库或服务端
- **本地优先**：合同、台账、文书、附件和 API Key 默认只存在本机；只有送审文本和用户主动触发的 OCR 图片会发给模型服务商
- **人在回路**：AI 可以读、可以起草、可以提出修改，但不能绕过审批直接改工作区
- **可核对**：每条风险带原文、法条依据和修改建议；报告可以导出、打印、逐条复核
- **诚实边界**：本机登录不是服务器鉴权；AI 输出不构成法律意见，正式签约 / 发函前仍需执业律师复核

---

## 同仓库：法眼企业版

工作台是 C 端单文件版；仓库同时保留法眼企业版——一个更完整的后端工程：

- LangGraph Supervisor 协调 5 个专业 Agent
- ChromaDB RAG + 关键词混合检索 + 52 个判例要点
- MySQL 持久化 + Redis 缓存 + FastAPI REST 接口
- MCP Server，可被 Claude Code、Cursor 等工具调用
- Streamlit Web 界面 + 流式审查 + 断点恢复

企业版详细说明、架构图、工具集和踩坑记录见：

➡️ [法眼企业版 · Fayan](docs/FAYAN-ENTERPRISE.md)

---

## License

MIT
