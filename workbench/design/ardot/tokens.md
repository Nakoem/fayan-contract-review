# ardot 设计导出 · 规范摘要

> 来源：ardot 文件 `749176301343656`（5 个 1440×900 页面）
> 导出时间：2026-11-19
> 原始资产：`screenshots/`（5 张 PNG）、`export/`（HTML ZIP + 字体）、`icons/`（90 个 SVG）

## 页面

| 页面 | nodeId |
|---|---|
| P1 案头 · 合同工作台 | 2:1 |
| P2 审查台 | 2:235 |
| P3 合同台账 | 2:588 |
| P4 文书起草 | 2:969 |
| P5 范本条款库 | 2:1255 |

## 框架尺寸

| 节点 | 名称 | 宽 | 高 | 布局 | 圆角 |
|---|---|---|---|---|---|
| 2:1 | P1 案头 · 合同工作台 | 1440 | 900 | padding 14 | 22 |
| 2:2 | Shell | fill | fill | — | 14 |
| 2:3 | Sidebar | 236 | fill | padding 14 / 18，gap 16 | — |
| 2:4 | Main | fill | fill | padding 26 / 18 / 14，gap 16 | — |
| 2:5 | TopBar | fill | 60 | — | — |
| 2:6 | Body | fill | fill | gap 16 | — |
| 2:78 | Stat Row | fill | hug | gap 16 | — |
| 2:79 | Stat 卡片 | fill | 116 | padding 16，gap 10 | 16 |
| 2:118 | Bottom Row | fill | fill | gap 16 | — |
| 2:119 | Contract List Card | fill | fill | — | 16 |
| 2:153 | Todo Card | 340 | fill | padding 18，gap 12 | 16 |
| 2:24 | Nav 行 | fill | 38 | padding 10，gap 10 | 10 |
| 2:18 | Search | fill | 36 | padding 11，gap 8 | 10 |
| 2:60 | Contract Switcher | 236 | 40 | padding 14 / 12，gap 8 | 12 |
| 2:64 | Model Pill | hug | 40 | padding 13 / 14，gap 7 | 12 |
| 2:68 / 2:72 / 2:76 | 图标按钮 / 头像 | 40 | 40 | — | 12 / 20 |
| 2:12 | Brand Mark | 30 | 30 | — | 9 |
| 2:125 | Card Foot | fill | hug | padding 20 / 12 / 14 | — |

## 字号 / 字重角色（从样例归纳）

| 角色 | 字体 | 字号 | 颜色 |
|---|---|---|---|
| 页面标题 | Noto Sans SC Medium | 25 | `#16232C` |
| 品牌名 | Noto Sans SC SemiBold | 15 | `#16232C` |
| 卡片标题 / 区块标题 | Noto Sans SC SemiBold | 13 | `#16232C` |
| 侧栏导航 | Noto Sans SC Regular / 选中 SemiBold | 13.5 | `#63727E` / `#16232C` |
| 正文 / 合同原文 | Noto Sans SC Regular | 12 | `#33454F` |
| 列表标题 | Noto Sans SC Medium | 12 | `#1B2A34` |
| 说明 / 依据 | Noto Sans SC Regular | 10.5–11.5 | `#8A99A6` |
| 徽章 / 标签 | Noto Sans SC Medium | 10–10.5 | 语义色 |
| 大数字 | Noto Sans SC Medium | 21 | `#16232C` |

## 语义色

| 用途 | 色值 |
|---|---|
| 高风险 / 逾期 | `#B4352A`（正文高亮 `#7A2B22`） |
| 中风险 | `#B8873A`（正文高亮 `#79561F`） |
| 低风险 / 安全 / 主色 | `#2F6E58` |
| 主按钮渐变 | `#21473D → #1A362E` |
| 页面背景渐变 | `#D9EBF7 → #F7FCFF` |
| 卡片底 | `#FFFFFF`，次级底 `#F2F7FA` / `#F1F5F7` |

## 字体

| family | style | 出现次数 |
|---|---|---|
| Noto Sans SC | Regular | 122 |
| Noto Sans SC | Medium | 81 |
| Noto Sans SC | SemiBold | 34 |

## 字号

| 字号 | 出现次数 |
|---|---|
| 10.5px | 55 |
| 11.5px | 39 |
| 13.5px | 24 |
| 11px | 24 |
| 12.5px | 22 |
| 12px | 21 |
| 13px | 18 |
| 10px | 17 |
| 15px | 4 |
| 25px | 4 |
| 14px | 4 |
| 21px | 3 |
| 14.5px | 2 |

## 文字颜色

| 色值 | 出现次数 |
|---|---|
| `#16232C` | 31 |
| `#1B2A34` | 28 |
| `#63727E` | 26 |
| `#54636E` | 26 |
| `#8A99A6` | 26 |
| `#9AAAB6` | 17 |
| `#2F6E58` | 12 |
| `#33454F` | 10 |
| `#EAF3EF` | 8 |
| `#7A8B98` | 7 |
| `#B4352A` | 6 |
| `#B8873A` | 6 |
| `#A3B1BC` | 5 |
| `#F1F7F4` | 4 |
| `#A9C3B9` | 4 |
| `#7E8F9C` | 4 |
| `#2B3B45` | 4 |
| `#2A4A3E` | 4 |
| `#4C5C68` | 3 |
| `#7A2B22` | 1 |

## 填充色

| 色值 | 出现次数 |
|---|---|
| `#FFFFFF` | 63 |
| `#16232C` | 31 |
| `#1B2A34` | 28 |
| `#63727E` | 26 |
| `#54636E` | 26 |
| `#8A99A6` | 26 |
| `#2F6E58` | 21 |
| `#9AAAB6` | 18 |
| `#33454F` | 10 |
| `#B8873A` | 10 |
| `#1C3A32` | 8 |
| `#EAF3EF` | 8 |
| `#B4352A` | 8 |
| `#F2F7FA` | 7 |
| `#7A8B98` | 7 |
| `#A3B1BC` | 5 |
| `#F1F5F7` | 5 |
| `gradient #D9EBF7 → #F7FCFF` | 4 |
| `gradient #21473D → #1A362E` | 4 |
| `#F1F7F4` | 4 |
| `#A9C3B9` | 4 |
| `#7E8F9C` | 4 |
| `#2B3B45` | 4 |
| `#DDEAE4` | 4 |
| `#2A4A3E` | 4 |
| `#FAEDE8` | 4 |
| `#EDF1F4` | 3 |
| `#FAF2E3` | 3 |
| `#4C5C68` | 3 |
| `#EBF5F0` | 2 |

## 描边色

| 色值 | 出现次数 |
|---|---|
| `#6B7A88` | 56 |
| `#EAF3EF` | 19 |
| `#54636E` | 18 |
| `#EDF2F5` | 17 |
| `#E3EDF2` | 16 |
| `#96A6B2` | 12 |
| `#1F3B33` | 8 |
| `#7E8F9C` | 5 |
| `#E5EDF2` | 5 |
| `#E5F0F5` | 4 |
| `#EBF2F7` | 4 |
| `#FFFFFF` | 3 |
| `#2F6E58` | 2 |
| `#B8873A` | 1 |
| `#DCE5EA` | 1 |
| `#E8EDF2` | 1 |
| `#E0EBF0` | 1 |

## 圆角

| 圆角 | 出现次数 |
|---|---|
| 10px | 36 |
| 9px | 22 |
| 12px | 16 |
| 14px | 14 |
| 16px | 11 |
| 1.42px | 8 |
| 6px | 8 |
| 2px | 6 |
| 22px | 4 |
| 20px | 4 |
| 5px | 3 |
| 8px | 2 |
| 7px | 2 |
| 1.46px | 1 |
| 1.08px | 1 |

## 间距（gap）

| gap | 出现次数 |
|---|---|
| 0px | 101 |
| 10px | 37 |
| 8px | 14 |
| 7px | 12 |
| 5px | 12 |
| 6px | 12 |
| 16px | 10 |
| 3px | 10 |
| 14px | 10 |
| 2px | 10 |
| 12px | 9 |
| 4px | 8 |
| 9px | 4 |

## 文字样例（前 60 条）

| 页面 | 图层名 | 文案 | 字体 | 字号 | 颜色 |
|---|---|---|---|---|---|
| P2 审查台 | Brand Name | 合同工作台 | Noto Sans SC SemiBold | 15 | `#16232C` |
| P2 审查台 | Search Placeholder | 搜索合同、对方、条款 | Noto Sans SC Regular | 12.5 | `#9AAAB6` |
| P2 审查台 | Label | 案头 | Noto Sans SC Regular | 13.5 | `#63727E` |
| P2 审查台 | Label | 审查台 | Noto Sans SC SemiBold | 13.5 | `#16232C` |
| P2 审查台 | Label | 合同台账 | Noto Sans SC Regular | 13.5 | `#63727E` |
| P2 审查台 | Label | 文书起草 | Noto Sans SC Regular | 13.5 | `#63727E` |
| P2 审查台 | Label | 范本条款库 | Noto Sans SC Regular | 13.5 | `#63727E` |
| P2 审查台 | Group Label | 本地与安全 | Noto Sans SC Regular | 11 | `#A3B1BC` |
| P2 审查台 | Label | 设置 | Noto Sans SC Regular | 13.5 | `#63727E` |
| P2 审查台 | Promo Title | 省事包 | Noto Sans SC SemiBold | 13 | `#F1F7F4` |
| P2 审查台 | Promo Desc | 配好能跑的版本 + 离线使用指南 | Noto Sans SC Regular | 11 | `#A9C3B9` |
| P2 审查台 | Label | 查看方案 | Noto Sans SC Medium | 11.5 | `#EAF3EF` |
| P2 审查台 | Greeting Title | 审查台 | Noto Sans SC Medium | 25 | `#16232C` |
| P2 审查台 | Greeting Sub | XX商铺租赁合同 · 46 条已抽取 · 上次审 | Noto Sans SC Regular | 12.5 | `#7E8F9C` |
| P2 审查台 | Switcher Label | 正在查看 · XX商铺租赁 | Noto Sans SC Medium | 12.5 | `#2B3B45` |
| P2 审查台 | Model Label | DeepSeek V4.1 Flash | Noto Sans SC Regular | 12 | `#54636E` |
| P2 审查台 | Initial | 李 | Noto Sans SC SemiBold | 14 | `#2A4A3E` |
| P2 审查台 | Doc Title | XX商铺租赁合同 | Noto Sans SC SemiBold | 14.5 | `#16232C` |
| P2 审查台 | Doc Meta | 房屋租赁 · 46 条 · 甲方立场 · 风险条 | Noto Sans SC Regular | 11.5 | `#8A99A6` |
| P2 审查台 | Page Number | 第 2 / 8 页 | Noto Sans SC Regular | 11.5 | `#8A99A6` |
| P2 审查台 | Para 1 | 出租方（甲方）：XX商贸有限公司　　承租方（乙方 | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Para 2 | 第二条　租赁期限自 2025 年 3 月 15  | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Text | 第三条　乙方应于签约当日支付押金人民币伍万肆仟元 | Noto Sans SC Regular | 12 | `#7A2B22` |
| P2 审查台 | Tag | 高风险 · 押金超过两个月租金 · 民法典第 7 | Noto Sans SC Medium | 10.5 | `#B4352A` |
| P2 审查台 | Para 4 | 第四条　租金为每月人民币 18,000 元（大写 | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Text | 第五条　甲方有权提前 15 日通知乙方调整租金， | Noto Sans SC Regular | 12 | `#79561F` |
| P2 审查台 | Tag | 中风险 · 单方调价权 · 建议改为双方协商一致 | Noto Sans SC Medium | 10.5 | `#B8873A` |
| P2 审查台 | Para 6 | 第六条　租赁期间房屋的日常维修由乙方负责，主体结 | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Para 7 | 第七条　乙方逾期支付租金超过 10 日的，甲方有 | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Para 8 | 第八条　本合同一式两份，甲乙双方各持一份，自双方 | Noto Sans SC Regular | 12 | `#33454F` |
| P2 审查台 | Foot Text | 已高亮 2 处风险条款 · 共 46 条 · 点 | Noto Sans SC Regular | 10.5 | `#9AAAB6` |
| P2 审查台 | Title | 三维评分 | Noto Sans SC SemiBold | 13 | `#16232C` |
| P2 审查台 | Verdict | 不建议直接签署 | Noto Sans SC Medium | 10.5 | `#B4352A` |
| P2 审查台 | Label | 公平性 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Value | 62 | Noto Sans SC Medium | 21 | `#16232C` |
| P2 审查台 | Label | 明确性 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Value | 78 | Noto Sans SC Medium | 21 | `#16232C` |
| P2 审查台 | Label | 风险敞口 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Value | 45 | Noto Sans SC Medium | 21 | `#B4352A` |
| P2 审查台 | Title | 风险清单 | Noto Sans SC SemiBold | 13 | `#16232C` |
| P2 审查台 | Label | 高 3 | Noto Sans SC Medium | 10.5 | `#B4352A` |
| P2 审查台 | Label | 中 5 | Noto Sans SC Medium | 10.5 | `#B8873A` |
| P2 审查台 | Label | 低 2 | Noto Sans SC Medium | 10.5 | `#2F6E58` |
| P2 审查台 | Level Text | 高 | Noto Sans SC Medium | 10 | `#B4352A` |
| P2 审查台 | Title | 押金条款：押三付一，超出两个月租金上限 | Noto Sans SC Medium | 12 | `#1B2A34` |
| P2 审查台 | Basis | 依据：民法典第 703 条 · 押金不得超过两个 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Advice | 建议：改为「押一付三」，并约定退租验房后 7 日 | Noto Sans SC Regular | 10.5 | `#4C5C68` |
| P2 审查台 | Copy Action | 复制修改条款 | Noto Sans SC Medium | 10.5 | `#2F6E58` |
| P2 审查台 | Level Text | 中 | Noto Sans SC Medium | 10 | `#B8873A` |
| P2 审查台 | Title | 调价条款：甲方可提前 15 日单方涨租 20% | Noto Sans SC Medium | 12 | `#1B2A34` |
| P2 审查台 | Basis | 依据：民法典第 543 条 · 变更合同需双方协 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Advice | 建议：删除单方调价权，改为「双方协商一致后书面确 | Noto Sans SC Regular | 10.5 | `#4C5C68` |
| P2 审查台 | Copy Action | 复制修改条款 | Noto Sans SC Medium | 10.5 | `#2F6E58` |
| P2 审查台 | Level Text | 高 | Noto Sans SC Medium | 10 | `#B4352A` |
| P2 审查台 | Title | 违约金条款：年租金 30% 且没收押金 | Noto Sans SC Medium | 12 | `#1B2A34` |
| P2 审查台 | Basis | 依据：民法典第 585 条 · 违约金过高可请求 | Noto Sans SC Regular | 10.5 | `#8A99A6` |
| P2 审查台 | Advice | 建议：违约金降至年租金 10%，押金扣除需双方书 | Noto Sans SC Regular | 10.5 | `#4C5C68` |
| P2 审查台 | Copy Action | 复制修改条款 | Noto Sans SC Medium | 10.5 | `#2F6E58` |
| P2 审查台 | Label | 导出审查报告（.doc） | Noto Sans SC Medium | 12 | `#EAF3EF` |
| P2 审查台 | Title | 审查流水线 · 4 / 5 复核中 | Noto Sans SC SemiBold | 12 | `#16232C` |

## 备注

- `fetch_styles`：该文件没有本地共享样式。
- `export_variables`：该文件没有变量，`tokens.css` 为空。
- HTML 导出是绝对定位的视觉还原（7680×900，5 屏并排），适合对照，不适合直接当业务 HTML。
- 字体文件在 `export/html/assets/fonts/*.woff2`（3 个有效字体，另 2 个约 1KB）；单文件内联前需评估体积。
