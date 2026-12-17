/* 合同工作台 · 审查流水线（无 DOM，可在浏览器与 Node 中共用）
 * ① 抽取 → ② 法条 → ③ 评估 → ④ 复核 → ⑤ 报告
 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const LEVEL_RANK = { 高: 3, 中: 2, 低: 1 };
  const MAX_CLAUSE_TEXT = 50000;

  // ───────────────────────── 基础工具 ─────────────────────────

  WB.escapeHtml = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  function clampScore(v) {
    const n = Number(v);
    if (!isFinite(n)) return null;
    return Math.max(0, Math.min(5, Math.round(n)));
  }

  function normText(s) {
    return String(s || "").replace(/\s+/g, "").trim();
  }

  // 审查结论只表达“当前文本下未发现明显风险”，不替当事人做“零风险”背书。
  WB.softenRiskWording = function (value) {
    let out = String(value == null ? "" : value).trim();
    if (!out) return "未发现明显风险";
    out = out.replace(/完全无风险|绝对无风险|无风险/g, (word, offset, src) => {
      const before = src.slice(Math.max(0, offset - 4), offset);
      return /(并非|不是|不等于|不代表|不能视为)$/.test(before) ? word : "未发现明显风险";
    });
    return out.replace(/未发现明显风险未发现明显风险/g, "未发现明显风险");
  };

  // 导出文件名里的“审查视角主体”：按所选视角从合同首部找到对应一方的名称。
  // 找不到时返回空串，由调用方回退为视角名称。
  const STANCE_PARTY_ALIASES = {
    房屋租赁合同: {
      tenant: ["承租方", "承租人", "乙方"],
      landlord: ["出租方", "出租人", "甲方"],
    },
    劳动合同: {
      employee: ["乙方（劳动者）", "劳动者", "员工", "乙方"],
      employer: ["甲方（用人单位）", "用人单位", "甲方"],
    },
    买卖合同: {
      buyer: ["买方", "买受人", "乙方"],
      seller: ["卖方", "出卖人", "甲方"],
    },
    服务合同: {
      client: ["委托方", "客户", "甲方"],
      provider: ["服务方", "乙方"],
    },
    合作协议: {
      partyA: ["甲方"],
      partyB: ["乙方"],
    },
    借款合同: {
      borrower: ["借款方", "借款人", "乙方"],
      lender: ["出借方", "出借人", "甲方"],
    },
    通用: {
      partyA: ["甲方"],
      partyB: ["乙方"],
    },
  };

  function cleanPartyValue(value) {
    let s = String(value || "").trim();
    s = s.replace(/[（(]\s*(?:以下简称|下称|以下称)[^）)]*[）)]/g, "").trim();
    s = s.split(/[：:]/)[0].trim();
    s = s.replace(/[，,；;].*$/, "").trim();
    return s.slice(0, 40);
  }

  WB.stancePartyName = function (contractText, contractType, stance) {
    if (!stance || stance === "neutral") return "";
    const table = STANCE_PARTY_ALIASES[contractType] || STANCE_PARTY_ALIASES["通用"];
    const aliases = (table && table[stance]) || [];
    if (!aliases.length) return "";

    const skipLabel = /(统一社会信用代码|身份证|住所|住址|户籍|现居住|法定代表人|负责人|联系人|联系电话|电话|电子邮箱|邮箱|开户|账号|户名|税号|地址|盖章|签字|签章|日期)/;
    const roleLabel = /(甲方|乙方|丙方|出租方|承租方|出租人|承租人|卖方|买方|出卖人|买受人|委托方|服务方|用人单位|劳动者|员工|出借方|借款方|借款人|出借人|保证人|担保人|合作方)/;
    const parties = [];
    String(contractText || "").split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*([^：:\n]{1,30})[：:]\s*(.+?)\s*$/);
      if (!m) return;
      const label = m[1].trim().replace(/\s+/g, "").replace(/\(/g, "（").replace(/\)/g, "）");
      if (skipLabel.test(label) || !roleLabel.test(label)) return;
      const value = cleanPartyValue(m[2]);
      if (!value || value.length < 2 || /^\d/.test(value)) return;
      parties.push({ label, value });
    });

    for (let i = 0; i < aliases.length; i++) {
      const alias = aliases[i];
      const hit = parties.filter((p) => p.label.indexOf(alias) >= 0)[0];
      if (hit) return hit.value;
    }
    return "";
  };

  WB.deriveLevel = function (f) {
    const dims = [f.fairness, f.clarity, f.exposure];
    if (dims.some((d) => d >= 4)) return "高";
    if (dims.some((d) => d === 3)) return "中";
    return "低";
  };

  WB.computeScore = function (counts) {
    return Math.min(100, counts.high * 15 + counts.mid * 6 + counts.low * 1);
  };

  WB.signAdvice = function (highCount) {
    if (highCount >= 3) return { icon: "❌", text: "不建议签", cls: "sign-no" };
    if (highCount >= 1) return { icon: "⚠️", text: "修改后签", cls: "sign-warn" };
    return { icon: "✅", text: "可签", cls: "sign-ok" };
  };

  // ───────────────────────── 脱敏 ─────────────────────────

  WB.maskText = function (text, hiddenNames) {
    const map = {};
    let out = String(text || "");
    const seq = { name: 0, id: 0, phone: 0, bank: 0, email: 0 };
    // 随机后缀避免与合同原文里已有的【主体1】之类占位符碰撞
    let token = Math.random().toString(36).slice(2, 6);
    while (token.length < 4) token += Math.random().toString(36).slice(2, 6);
    token = token.slice(0, 4);

    const put = (kind, label, original) => {
      seq[kind] += 1;
      const placeholder = "【" + label + seq[kind] + "_" + token + "】";
      map[placeholder] = original;
      return placeholder;
    };

    // 1) 用户指定的公司名 / 人名
    (hiddenNames || [])
      .map((s) => String(s).trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .forEach((name) => {
        if (!name) return;
        out = out.split(name).join(put("name", "主体", name));
      });

    // 2) 身份证
    out = out.replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, (m) => put("id", "证件", m));
    // 3) 手机号
    out = out.replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, (m) => put("phone", "手机", m));
    // 4) 银行卡
    out = out.replace(/(?<!\d)\d{16,19}(?!\d)/g, (m) => put("bank", "账号", m));
    // 5) 邮箱
    out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, (m) => put("email", "邮箱", m));

    return { text: out, map };
  };

  WB.unmaskText = function (text, map) {
    if (!text || !map) return text;
    let out = String(text);
    Object.keys(map)
      .sort((a, b) => b.length - a.length)
      .forEach((ph) => { out = out.split(ph).join(map[ph]); });
    return out;
  };

  WB.unmaskDeep = function (obj, map) {
    if (obj == null || !map) return obj;
    if (typeof obj === "string") return WB.unmaskText(obj, map);
    if (Array.isArray(obj)) return obj.map((x) => WB.unmaskDeep(x, map));
    if (typeof obj === "object") {
      const out = {};
      Object.keys(obj).forEach((k) => { out[k] = WB.unmaskDeep(obj[k], map); });
      return out;
    }
    return obj;
  };

  // ───────────────────────── 规则匹配 ─────────────────────────

  // 确定性条款拆分兜底：模型偷懒把整份合同当成一条时，按「第X条」本地切开
  WB.splitClauses = function (text) {
    const src = String(text || "");
    const re = /(^|\n)\s*(第[一二三四五六七八九十百千零〇\d]+条[^\n]*)/g;
    const matches = [];
    let m;
    while ((m = re.exec(src)) !== null) {
      const start = m.index + m[0].indexOf(m[2]);
      matches.push({ start, title: m[2].trim() });
    }
    if (matches.length < 2) return [];

    const parts = [];
    const prefix = src.slice(0, matches[0].start).trim();
    if (prefix) parts.push({ title: "合同首部", text: prefix });
    matches.forEach((mt, i) => {
      const end = i + 1 < matches.length ? matches[i + 1].start : src.length;
      const body = src.slice(mt.start, end).trim();
      if (body) parts.push({ title: mt.title, text: body });
    });
    return parts.map((c, i) => ({ index: i + 1, title: c.title, text: c.text }));
  };

  WB.matchRules = function (contractType, clauses, rules) {
    const allText = (clauses || []).map((c) => c.text || "").join("\n");
    return (rules || WB.RULES || []).filter((rule) => {
      if (!rule.enabled) return false;
      if (rule.contractType === "通用") return true; // 通用规则始终参与（可提示缺失条款）
      if (rule.contractType !== contractType) return false;
      return rule.keywords.some((k) => allText.indexOf(k) >= 0);
    });
  };

  // ───────────────────────── 法规检索（BM25） ─────────────────────────

  function tokenize(s) {
    const text = String(s || "").toLowerCase();
    const tokens = [];
    const latin = text.match(/[a-z0-9]+/g) || [];
    latin.forEach((t) => tokens.push(t));
    const runs = text.match(/[一-鿿]+/g) || [];
    runs.forEach((run) => {
      if (run.length === 1) { tokens.push(run); return; }
      for (let i = 0; i < run.length - 1; i++) tokens.push(run.slice(i, i + 2));
    });
    return tokens;
  }

  let regIndexCache = null;

  function buildRegIndex() {
    if (regIndexCache) return regIndexCache;
    const reg = (WB.KNOWLEDGE && WB.KNOWLEDGE.regulation) || {};
    const docs = [];
    Object.keys(reg).forEach((topic) => {
      const raw = String(reg[topic] || "").trim();
      if (!raw) return;
      const parts = raw.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
      (parts.length ? parts : [raw]).forEach((p) => {
        if (p.length < 20) return;
        const toks = tokenize(p);
        const tf = {};
        toks.forEach((t) => { tf[t] = (tf[t] || 0) + 1; });
        docs.push({ topic, text: p, tf, len: toks.length });
      });
    });

    const df = {};
    docs.forEach((d) => Object.keys(d.tf).forEach((t) => { df[t] = (df[t] || 0) + 1; }));
    const avgdl = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);

    regIndexCache = { docs, df, avgdl, N: docs.length };
    return regIndexCache;
  }

  function bm25Score(index, queryTokens, doc) {
    const k1 = 1.5;
    const b = 0.75;
    const seen = {};
    let score = 0;
    queryTokens.forEach((t) => {
      if (seen[t]) return;
      seen[t] = 1;
      const tf = doc.tf[t];
      if (!tf) return;
      const df = index.df[t] || 0;
      const idf = Math.log(1 + (index.N - df + 0.5) / (df + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * doc.len) / index.avgdl)));
    });
    return score;
  }

  WB.searchRegulations = function (matchedRules, limit) {
    const index = buildRegIndex();
    if (!index.docs.length) return [];

    const picked = [];
    const byKey = {};
    (matchedRules || []).forEach((rule) => {
      const query = [rule.name, rule.condition, (rule.keywords || []).join(" ")].join(" ");
      const qTokens = tokenize(query);
      if (!qTokens.length) return;
      const scored = index.docs
        .map((d) => ({ doc: d, score: bm25Score(index, qTokens, d) }))
        .filter((x) => x.score > 0)
        .sort((a, b2) => b2.score - a.score)
        .slice(0, 2);

      scored.forEach((x) => {
        const key = x.doc.topic + "|" + normText(x.doc.text).slice(0, 40);
        if (byKey[key]) {
          if (byKey[key].ruleIds.indexOf(rule.id) < 0) byKey[key].ruleIds.push(rule.id);
          return;
        }
        const item = {
          topic: x.doc.topic,
          text: x.doc.text.slice(0, 700),
          score: x.score,
          ruleIds: [rule.id],
        };
        byKey[key] = item;
        picked.push(item);
      });
    });

    picked.sort((a, b2) => b2.score - a.score);
    return picked.slice(0, limit || 8).map((x) => ({
      topic: x.topic,
      text: x.text,
      ruleIds: x.ruleIds,
    }));
  };

  // ───────────────────────── 本地校验 ─────────────────────────

  WB.localChecks = function ({ clauses, findings, lowRiskClauses, rules }) {
    const issues = [];
    const rulesById = {};
    (rules || []).forEach((r) => { rulesById[r.id] = r; });

    // 模型偶尔把 clause_index 写错一位：优先相信原文匹配，声明索引只作兜底。
    const clauseNorms = (clauses || [])
      .map((c) => ({ index: Number(c.index) || 0, norm: normText(c.text) }))
      .filter((c) => c.index && c.norm);

    function resolveClauseIndex(text, declared) {
      const idx = Number(declared) || 0;
      const n = normText(text);
      if (!n || n === "（合同未约定）") return idx;
      const matches = (a, b) => a && b && (
        a === b ||
        (b.length >= 12 && a.indexOf(b) >= 0) ||
        (a.length >= 12 && b.indexOf(a) >= 0)
      );
      const declaredClause = clauseNorms.filter((c) => c.index === idx)[0];
      if (declaredClause && matches(declaredClause.norm, n)) return idx;

      let containsBest = null;
      let containedBest = null;
      for (let i = 0; i < clauseNorms.length; i++) {
        const c = clauseNorms[i];
        if (c.norm === n) return c.index;
        if (n.length >= 12 && c.norm.indexOf(n) >= 0) {
          if (!containsBest || c.norm.length < containsBest.norm.length) containsBest = c;
        }
        if (c.norm.length >= 12 && n.indexOf(c.norm) >= 0) {
          if (!containedBest || c.norm.length > containedBest.norm.length) containedBest = c;
        }
      }
      const hit = containsBest || containedBest;
      return hit ? hit.index : idx;
    }

    const cleaned = [];
    const seenFindings = {};

    (findings || []).forEach((f) => {
      if (!f || !f.rule_id) return;

      let fairness = clampScore(f.fairness);
      let clarity = clampScore(f.clarity);
      let exposure = clampScore(f.exposure);
      if (fairness == null || clarity == null || exposure == null) {
        issues.push({
          severity: "error", type: "scoring",
          description: "存在缺失或非法的三维评分：" + (f.clause_text || "").slice(0, 40),
          suggestion: "请为每条 finding 提供 0-5 的整数 fairness/clarity/exposure",
        });
        fairness = fairness == null ? 3 : fairness;
        clarity = clarity == null ? 3 : clarity;
        exposure = exposure == null ? 3 : exposure;
      }

      let basis = String(f.basis || "").trim();
      if (!basis && rulesById[f.rule_id]) basis = rulesById[f.rule_id].basis;
      if (!/第[一二三四五六七八九十百千零〇\d]+条/.test(basis)) {
        issues.push({
          severity: "error", type: "basis",
          description: "风险点缺少具体法条编号：" + (f.clause_text || "").slice(0, 40),
          suggestion: "请引用候选规则或法规片段中的具体法条",
        });
      }

      const clauseText = String(f.clause_text || "").trim();
      if (!clauseText) {
        issues.push({
          severity: "error", type: "consistency",
          description: "存在 clause_text 为空的 finding",
          suggestion: "请逐字摘录对应条款原文",
        });
        return;
      }

      const key = f.rule_id + "|" + normText(clauseText);
      if (seenFindings[key]) return;
      seenFindings[key] = 1;

      const item = {
        rule_id: f.rule_id,
        rule_name: (rulesById[f.rule_id] && rulesById[f.rule_id].name) || f.rule_name || f.rule_id,
        clause_index: resolveClauseIndex(clauseText, f.clause_index),
        clause_text: clauseText,
        fairness, clarity, exposure,
        risk_reason: String(f.risk_reason || "").trim(),
        basis: basis,
        suggestion: String(f.suggestion || (rulesById[f.rule_id] && rulesById[f.rule_id].advice) || "").trim(),
      };
      item.level = WB.deriveLevel(item);
      cleaned.push(item);
    });

    // 同一 clause_index 已有 finding 时，不再重复归入低风险；
    // 低风险列表内部也按 clause_index / 文本去重，避免报告重复展示。
    const findingIndexes = {};
    cleaned.forEach((f) => { if (f.clause_index) findingIndexes[f.clause_index] = 1; });
    const seenLow = {};
    const low = (lowRiskClauses || [])
      .filter((c) => c && String(c.clause_text || "").trim())
      .map((c) => {
        const clauseText = String(c.clause_text).trim();
        return {
          clause_index: resolveClauseIndex(clauseText, c.clause_index),
          clause_text: clauseText,
          reason: WB.softenRiskWording(c.reason || "未发现明显风险"),
        };
      })
      .filter((c) => {
        if (c.clause_index && findingIndexes[c.clause_index]) return false;
        const key = c.clause_index ? "i" + c.clause_index : "t" + normText(c.clause_text);
        if (seenLow[key]) return false;
        seenLow[key] = 1;
        return true;
      });

    // 确定性放行复核：模型把带有明确缺口的条款误放进 lowRiskClauses 时，
    // 按规则补成 finding（低风险 finding 仍留在低风险档，但保留具体提示）。
    const allClauseText = (clauses || []).map((c) => String(c.text || "")).join("\n");
    const hasEmail = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(allClauseText)
      || /【邮箱\d+_[a-z0-9]+】/.test(allClauseText);
    const guarded = {};

    function addGuardFinding(item, ruleId, scores, riskReason, suggestion) {
      const rule = rulesById[ruleId];
      if (!rule) return false;
      const itemKey = item.clause_index ? "i" + item.clause_index : "t" + normText(item.clause_text);
      if (guarded[itemKey]) return false;
      if (item.clause_index && findingIndexes[item.clause_index]) return false;
      const f = {
        rule_id: ruleId,
        rule_name: rule.name || ruleId,
        clause_index: item.clause_index,
        clause_text: item.clause_text,
        fairness: scores[0],
        clarity: scores[1],
        exposure: scores[2],
        risk_reason: riskReason,
        basis: rule.basis,
        suggestion: suggestion || rule.advice || "",
      };
      f.level = WB.deriveLevel(f);
      cleaned.push(f);
      if (item.clause_index) findingIndexes[item.clause_index] = 1;
      guarded[itemKey] = 1;
      return true;
    }

    low.forEach((item) => {
      const t = normText(item.clause_text);
      let converted = false;

      // 1) 按现状交付：交付清单/照片或重大瑕疵责任没写清，按低风险 finding 提示
      if (/(按现状|现状交付|现状交接)/.test(t)
        && !/(隐蔽工程|主体结构|照片|影像|交付清单|验收清单|交接清单|交付确认书|双方签字确认)/.test(t)) {
        converted = addGuardFinding(
          item, "r_lease_as_is", [2, 2, 2],
          "按现状交付属常见安排，但条款未说明以交付清单、照片或双方确认书固定房屋现状，也未排除主体结构、隐蔽工程及出租人明知未披露重大瑕疵的责任，存在交接争议风险。",
          "建议以附件交付清单及照片固定房屋现状，并写明主体结构、隐蔽工程及出租人明知未披露的重大瑕疵不因现状交付而免责。"
        ) || converted;
      }

      // 2) 优先承租权：不分归责事由“未签约即视为放弃”，按中风险提示
      if (/优先承租/.test(t)
        && /(视为|即视为|自动).{0,8}放弃|放弃.{0,8}优先承租/.test(t)
        && /(签订新合同|签订新约|签约|续签)/.test(t)
        && !/(不放弃|不得放弃|未放弃|不视为放弃|不得视为放弃)/.test(t)
        && !/(因乙方|因承租方|因承租人|非因甲方|不可归责于)/.test(t)) {
        converted = addGuardFinding(
          item, "r_lease_renewal", [3, 2, 3],
          "条款约定未在期满前签订新合同即视为放弃优先承租权，未区分是否因出租方拖延或不可归责于承租方的原因，可能不当限制承租人的法定优先承租权。",
          "建议改为：仅因承租方原因未在期限内提出申请或拒绝同等条件的，视为放弃优先承租权；非因承租方原因未完成签约的，不视为放弃。"
        ) || converted;
      }

      // 3) 不可抗力：过错火灾/减免顺延后果/通知证明缺项按中风险；
      //    仅未复述法定定义时只作低风险提示，避免把依赖法律默认规则的常见写法报重。
      if (/不可抗力/.test(t)) {
        const definitionCount = ["不能预见", "不能避免", "不能克服"].filter((k) => t.indexOf(k) >= 0).length;
        const fireWithoutFault = /火灾/.test(t)
          && !/(过错|故意|重大过失).{0,12}火灾|火灾.{0,12}(过错|故意|重大过失)/.test(t);
        const missingConsequence = !/(减免|顺延|部分或者全部免除|部分或全部免除|免除责任|不承担违约责任)/.test(t);
        const missingNotice = !(/通知/.test(t) && /证明/.test(t));
        const severe = fireWithoutFault || missingConsequence || missingNotice;
        if (severe || definitionCount < 3) {
          const gaps = [];
          if (definitionCount < 3) gaps.push("未明确“不能预见、不能避免且不能克服”的不可抗力定义");
          if (fireWithoutFault) gaps.push("将火灾一概列为不可抗力，未排除因一方过错引发的情形");
          if (missingConsequence) gaps.push("未约定租金减免、履行顺延或部分/全部免责等后果");
          if (missingNotice) gaps.push("未约定及时通知并提供证明的义务");
          converted = addGuardFinding(
            item, "r_common_force_majeure", severe ? [2, 3, 3] : [2, 2, 2],
            "不可抗力条款存在缺口：" + gaps.join("；") + "。",
            "建议明确不可抗力定义，排除因一方过错引发的事件，并约定通知证明期限、履行顺延或租金减免，以及长期不能实现合同目的时的解除权。"
          ) || converted;
        }
      }

      // 4) 送达：条款提到电子邮箱但合同全文没有邮箱，按中风险提示
      if (/(送达地址|送达条款)/.test(t) && /(电子邮箱|邮箱|电子邮件)/.test(t) && !hasEmail) {
        converted = addGuardFinding(
          item, "r_common_notice", [2, 3, 3],
          "条款约定电子邮箱为送达地址，但合同全文未载明双方电子邮箱，电子送达缺少明确地址；同时应确认送达条款是否适用于诉讼/仲裁阶段。",
          "建议在合同首部或送达条款中列明双方电子邮箱，并明确送达地址适用于合同履行及诉讼/仲裁阶段，变更联系方式应书面通知。"
        ) || converted;
      }

      // 5) 明确放弃优先购买权：即使属商业取舍，也要在报告中留下提示
      if (/放弃.{0,16}优先购买权/.test(t)
        && !/(不放弃|不得放弃|未放弃|不视为放弃|不得视为放弃|是否放弃)/.test(t)) {
        converted = addGuardFinding(
          item, "r_lease_priority_purchase", [2, 2, 2],
          "条款明确放弃优先购买权，属于对承租方权利的预先处分，应确认承租方已知悉该商业取舍及其后果。",
          "建议向承租方提示放弃优先购买权的后果；如仍需保留权利，可改为出租人出售前通知、承租人在同等条件下优先购买。"
        ) || converted;
      }

      if (converted) {
        guarded[item.clause_index ? "i" + item.clause_index : "t" + normText(item.clause_text)] = 1;
      }
    });
    const finalLow = low.filter((item) =>
      !guarded[item.clause_index ? "i" + item.clause_index : "t" + normText(item.clause_text)]
    );

    // 覆盖率：每条提取条款必须有归属（用纠正后的索引）
    const covered = {};
    cleaned.forEach((f) => { if (f.clause_index) covered[f.clause_index] = 1; });
    finalLow.forEach((c) => { if (c.clause_index) covered[c.clause_index] = 1; });

    const missing = (clauses || []).filter((c) => !covered[c.index]);
    if (missing.length) {
      issues.push({
        severity: "error", type: "coverage",
        description: "有 " + missing.length + " 条条款未被评估：第 " + missing.map((c) => c.index).join("、") + " 条",
        suggestion: "请把所有条款放入 findings 或 lowRiskClauses",
      });
    }

    return { findings: cleaned, lowRiskClauses: finalLow, missing, issues };
  };

  // ───────────────────────── 报告渲染 ─────────────────────────

  // 同一第 X 条内同一主题的多个 finding（例如 9.1/9.2 不可抗力、10.1/10.2 送达）
  // 在报告里合并成一张卡片，避免同一主题重复占多条；不同条款或不同主题不合并。
  const MERGE_FAMILIES = {
    "force-majeure": "不可抗力条款不完整",
    notice: "通知与送达约定不完整",
  };

  function mergeFamily(f) {
    const name = String((f && (f.rule_name || f.rule_id)) || "");
    if (/不可抗力/.test(name)) return "force-majeure";
    if (/通知|送达/.test(name)) return "notice";
    return "";
  }

  function groupNames(group) {
    if (group.family && MERGE_FAMILIES[group.family]) return [MERGE_FAMILIES[group.family]];
    const names = [];
    (group.findings || []).forEach((f) => {
      const n = f.rule_name || f.rule_id;
      if (names.indexOf(n) < 0) names.push(n);
    });
    return names;
  }

  function groupByClause(findings) {
    const map = {};
    findings.forEach((f, i) => {
      const isMissing = Number(f.clause_index) === 0 || String(f.clause_text || "").trim() === "（合同未约定）";
      const family = isMissing ? "" : mergeFamily(f);
      const key = isMissing
        ? "rule:" + f.rule_id + "|" + normText(f.clause_text)
        : (family && Number(f.clause_index) > 0
            ? "clause:" + f.clause_index + "|family:" + family
            : (normText(f.clause_text) || f.rule_id));
      if (!map[key]) map[key] = { key, family, findings: [], level: "低", maxScore: 0, firstIndex: i };
      const g = map[key];
      g.findings.push(f);
      if (LEVEL_RANK[f.level] > LEVEL_RANK[g.level]) g.level = f.level;
      const maxDim = Math.max(f.fairness, f.clarity, f.exposure);
      if (maxDim > g.maxScore) g.maxScore = maxDim;
    });
    return Object.keys(map).map((k) => map[k]);
  }

  function basisRefHTML(f) {
    if (!f.refs || !f.refs.length) return "";
    const items = f.refs.map((r) =>
      `<div class="basis-ref-item"><span class="basis-ref-topic">${WB.escapeHtml(r.topic)}</span><p>${WB.escapeHtml(r.text)}</p></div>`
    ).join("");
    return `<details class="basis-ref"><summary>法条参考</summary>${items}</details>`;
  }

  function isMissingClause(f) {
    return Number(f && f.clause_index) === 0 ||
      String((f && f.clause_text) || "").trim() === "（合同未约定）";
  }

  function findSourceClause(f, clauses) {
    const idx = Number(f && f.clause_index) || 0;
    const list = clauses || [];
    if (idx) {
      const byIdx = list.filter((c) => Number(c.index) === idx)[0];
      if (byIdx) return byIdx;
    }
    const quote = normText(f && f.clause_text);
    if (!quote || quote === normText("（合同未约定）")) return null;
    return list.filter((c) => normText(c.text).indexOf(quote) >= 0)[0] || null;
  }

  // 同一条款里可能存在多个独立约定：finding 只摘录其中一个风险点，
  // 这里把同条款中未出现在摘录里的其他句子显示出来，避免漏看。
  function extraClauseText(f, clauses) {
    const source = findSourceClause(f, clauses);
    if (!source) return "";
    const quote = normText(f.clause_text);
    if (!quote || quote === normText("（合同未约定）")) return "";
    const parts = String(source.text || "")
      .split(/(?<=[。；;！？\n])/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts
      .filter((s) => {
        const n = normText(s);
        if (!n) return false;
        // 条款标题本身不作为“其他约定”
        if (/^第[一二三四五六七八九十百千零〇\d]+条/.test(s) && n.length < 40) return false;
        if (quote.indexOf(n) >= 0) return false;
        if (n.length >= 20 && n.indexOf(quote) >= 0) return false;
        return true;
      })
      .join(" ");
  }

  function findingCardHTML(g, reportIndex, clauses) {
    const levelCls = g.level === "高" ? "high" : g.level === "中" ? "mid" : "low";
    const markCls = g.level === "高" ? "mark-square" : g.level === "中" ? "mark-diamond" : "mark-ring";
    const names = groupNames(g);
    const rows = g.findings.map((f) => {
      const missing = isMissingClause(f);
      const sourceLabel = missing ? "缺失条款" : "原文";
      const sourceText = missing ? "本合同未约定该条款" : f.clause_text;
      const extra = extraClauseText(f, clauses);
      return `<div class="finding-point">
        <div class="finding-row"><span class="row-label">${sourceLabel}</span><p class="clause-quote${missing ? " clause-missing" : ""}">${WB.escapeHtml(sourceText)}</p></div>
        ${extra ? `<div class="finding-row"><span class="row-label">其他约定</span><p class="clause-extra">${WB.escapeHtml(extra)}</p></div>` : ""}
        <div class="finding-row"><span class="row-label">风险说明</span><p>${WB.escapeHtml(f.risk_reason)}<span class="basis">依据：${WB.escapeHtml(f.basis)}</span></p></div>
        <div class="finding-row"><span class="row-label">修改建议</span><p>${WB.escapeHtml(f.suggestion)}</p></div>
        <button class="copy-btn" type="button" data-copy="${WB.escapeHtml(f.suggestion)}">复制修改条款</button>
        ${basisRefHTML(f)}
      </div>`;
    }).join("");

    return `<article class="finding-card finding-${levelCls}" data-report-index="${reportIndex}">
      <header class="finding-head">
        <span class="risk-mark ${markCls}"></span>
        <span class="finding-name">${WB.escapeHtml(names.join(" / "))}</span>
        <span class="finding-level level-${levelCls}">${g.level}风险</span>
      </header>
      ${rows}
    </article>`;
  }

  function sectionHTML(title, body, emptyText) {
    return `<section class="report-section">
      <h3 class="report-section-title">${title}</h3>
      ${body || `<p class="empty-line">${emptyText || "（无）"}</p>`}
    </section>`;
  }

  const LOW_RISK_NOTE = "低风险表示在当前文本下未发现明显问题，不等于零风险；签约前仍建议核验主体授权、合同原件与交付状态。";

  function lowItems(lowGroups, lowRiskClauses) {
    const fromLlm = (lowRiskClauses || []).map((l) => ({
      clause_text: l.clause_text,
      reason: WB.softenRiskWording(l.reason || "未发现明显风险"),
    }));
    const fromFindings = (lowGroups || []).map((g) => {
      const f = g.findings[0] || {};
      const reason = String(f.risk_reason || "").trim();
      const suggestion = String(f.suggestion || "").trim();
      const detail = [reason, suggestion ? "建议：" + suggestion : ""].filter(Boolean).join(" ");
      return {
        clause_text: f.clause_text,
        reason: WB.softenRiskWording(detail || "综合评分偏低，可接受"),
      };
    });
    return fromLlm.concat(fromFindings);
  }

  WB.renderReport = function ({ contractType, stanceLabel, clauses, findings, lowRiskClauses, summary, dateText }) {
    const groups = groupByClause(findings || []);
    const high = groups.filter((g) => g.level === "高");
    const mid = groups.filter((g) => g.level === "中");
    const lowGroups = groups.filter((g) => g.level === "低");
    const lows = lowItems(lowGroups, lowRiskClauses);

    const counts = { high: high.length, mid: mid.length, low: lows.length };
    const score = WB.computeScore(counts);
    const advice = WB.signAdvice(counts.high);

    const overview = `<div class="overview-grid">
      <div class="overview-stat"><span class="stat-num stat-high">${counts.high}</span><span class="stat-label">高风险</span></div>
      <div class="overview-stat"><span class="stat-num stat-mid">${counts.mid}</span><span class="stat-label">中风险</span></div>
      <div class="overview-stat"><span class="stat-num stat-low">${counts.low}</span><span class="stat-label">低风险</span></div>
      <div class="overview-stat"><span class="stat-num">${score}<i>/100</i></span><span class="stat-label">综合风险评分</span></div>
    </div>
    <p class="overview-summary">${WB.escapeHtml(summary || "已完成审查，请结合下列风险点逐条核对。")}</p>`;

    const highHTML = high.map((g, i) => findingCardHTML(g, i, clauses)).join("");
    const midHTML = mid.map((g, i) => findingCardHTML(g, high.length + i, clauses)).join("");
    const lowHTML = lows.length
      ? `<p class="low-note">${WB.escapeHtml(LOW_RISK_NOTE)}</p><ol class="low-list">${lows.map((l) => `<li><span class="clause-quote">${WB.escapeHtml(l.clause_text)}</span><span class="low-reason">${WB.escapeHtml(l.reason)}</span></li>`).join("")}</ol>`
      : "";

    const priority = `<ul class="priority-list">
      <li><span class="priority-tag p0">P0 必须改</span>${counts.high} 条</li>
      <li><span class="priority-tag p1">P1 建议改</span>${counts.mid} 条</li>
      <li><span class="priority-tag p2">P2 可接受</span>${counts.low} 条</li>
    </ul>`;

    return `<div class="report" id="report-root">
      <header class="report-head">
        <h2 class="report-title">合同审查报告</h2>
        <p class="report-meta">合同类型：${WB.escapeHtml(contractType)}　·　审查视角：${WB.escapeHtml(stanceLabel || "中立（双方）")}　·　审查日期：${WB.escapeHtml(dateText || new Date().toLocaleDateString("zh-CN"))}</p>
      </header>
      ${sectionHTML("一、总体风险概览", overview)}
      ${sectionHTML("二、高风险条款详解", highHTML, "（无）")}
      ${sectionHTML("三、需关注的中风险条款", midHTML, "（无）")}
      ${sectionHTML("四、低风险条款（可接受）", lowHTML, "（无）")}
      ${sectionHTML("五、修改优先级建议", priority)}
      ${sectionHTML("六、签约建议", `<p class="sign-advice ${advice.cls}">${advice.text}</p>`)}
      <footer class="report-foot">
        <span class="report-foot-text">${(WB.REPORT_LABELS && WB.REPORT_LABELS.disclaimer) || "本工具输出为 AI 辅助结果，不构成法律意见。正式签署前请由执业律师复核。"}</span>
        <span class="report-stamp" aria-hidden="true"><b>已审查</b><i>AI 辅助</i></span>
      </footer>
    </div>`;
  };

  WB.highlightContract = function (text, findings) {
    const src = String(text || "");
    if (!src) return "";

    const ranges = [];
    (findings || []).forEach((f, idx) => {
      const needle = String(f.clause_text || "").trim();
      if (!needle || needle === "（合同未约定）" || needle.length < 4) return;
      let start = src.indexOf(needle);
      let len = needle.length;
      if (start < 0 && needle.length > 24) {
        const head = needle.slice(0, 24);
        start = src.indexOf(head);
        len = head.length;
      }
      if (start < 0) return;
      ranges.push({ start, end: start + len, level: f.level, idx });
    });

    // 按风险等级与长度优先，去掉重叠
    ranges.sort((a, b) => (LEVEL_RANK[b.level] - LEVEL_RANK[a.level]) || (b.end - b.start) - (a.end - a.start));
    const chosen = [];
    ranges.forEach((r) => {
      if (chosen.some((c) => r.start < c.end && r.end > c.start)) return;
      chosen.push(r);
    });
    chosen.sort((a, b) => a.start - b.start);

    let html = "";
    let cursor = 0;
    chosen.forEach((r) => {
      html += WB.escapeHtml(src.slice(cursor, r.start));
      const cls = r.level === "高" ? "hl-high" : r.level === "中" ? "hl-mid" : "hl-low";
      html += `<mark class="${cls}" data-risk-index="${r.idx}">${WB.escapeHtml(src.slice(r.start, r.end))}</mark>`;
      cursor = r.end;
    });
    html += WB.escapeHtml(src.slice(cursor));
    return html;
  };

  // Word 导出：不直接复用页面里的 reportHtml。Word 对 inline-block / details /
  // button 的支持很差，这里用表格重新排版，保证打开后是一份正常的文档。
  function wordText(value) {
    return WB.escapeHtml(value == null ? "" : value).replace(/\n/g, "<br>");
  }

  function wordFindingHTML(group, clauses) {
    const levelCls = group.level === "高" ? "high" : group.level === "中" ? "mid" : "low";
    const names = groupNames(group);

    const rows = group.findings.map((f, rowIndex) => {
      const missing = isMissingClause(f);
      const sourceLabel = missing ? "缺失条款" : "原文";
      const sourceText = missing ? "本合同未约定该条款" : f.clause_text;
      const extra = extraClauseText(f, clauses);
      const refs = (f.refs || []).map((r) =>
        `<p class="ref"><span class="ref-title">${wordText(r.topic)}</span>：${wordText(r.text)}</p>`
      ).join("");
      const sep = rowIndex > 0
        ? '<tr><td class="label sep" colspan="2"></td></tr>'
        : "";
      return `${sep}
        <tr><td width="88" class="label">${sourceLabel}</td><td class="content quote${missing ? " missing" : ""}">${wordText(sourceText)}</td></tr>
        ${extra ? `<tr><td width="88" class="label">其他约定</td><td class="content extra">${wordText(extra)}</td></tr>` : ""}
        <tr><td width="88" class="label">风险说明</td><td class="content">${wordText(f.risk_reason)}<span class="basis">依据：${wordText(f.basis)}</span>${refs ? `<div class="ref-block"><div class="ref-title">法条参考</div>${refs}</div>` : ""}</td></tr>
        <tr><td width="88" class="label">修改建议</td><td class="content">${wordText(f.suggestion)}</td></tr>`;
    }).join("");

    const levelColor = group.level === "高" ? "#b4352a" : group.level === "中" ? "#b8873a" : "#2f6e58";
    const headBg = group.level === "高" ? "#fbeeeb" : group.level === "中" ? "#fbf4e6" : "#edf5f0";
    return `<table class="finding finding-${levelCls}" cellspacing="0" cellpadding="0">
      <colgroup><col width="88"><col></colgroup>
      <tr><td colspan="2" class="finding-head" style="background:${headBg};border-top:3pt solid ${levelColor}"><span class="finding-name">${wordText(names.join(" / "))}</span>&nbsp;&nbsp;<span class="finding-level" style="color:${levelColor}">${group.level}风险</span></td></tr>
      ${rows}
    </table>`;
  }

  function wordLowHTML(lows) {
    if (!lows.length) return '<p class="empty">（无）</p>';
    return `<p class="low-note">${wordText(LOW_RISK_NOTE)}</p>
    <table class="low-table" cellspacing="0" cellpadding="0">
      <tr><th class="low-clause">条款</th><th>说明</th></tr>
      ${lows.map((l) => `<tr><td class="low-clause">${wordText(l.clause_text)}</td><td>${wordText(l.reason)}</td></tr>`).join("")}
    </table>`;
  }

  function wordSection(title, body) {
    return `<h2>${title}</h2>${body || '<p class="empty">（无）</p>'}`;
  }

  WB.buildDocHtml = function (result) {
    const data = result || {};
    const contractType = data.contractType || "合同";
    const stanceLabel = data.stanceLabel || "中立（双方）";
    const findings = data.findings || [];
    const clauses = data.clauses || [];
    const groups = groupByClause(findings);
    const high = groups.filter((g) => g.level === "高");
    const mid = groups.filter((g) => g.level === "中");
    const lowGroups = groups.filter((g) => g.level === "低");
    const lows = lowItems(lowGroups, data.lowRiskClauses);
    const counts = {
      high: high.length,
      mid: mid.length,
      low: lows.length,
    };
    const score = WB.computeScore(counts);
    const advice = WB.signAdvice(counts.high);
    const summary = data.summary || "已完成审查，请结合下列风险点逐条核对。";
    const dateText = data.dateText || new Date().toLocaleDateString("zh-CN");
    const highHTML = high.map((g) => wordFindingHTML(g, clauses)).join("");
    const midHTML = mid.map((g) => wordFindingHTML(g, clauses)).join("");
    const priorityHTML = `<table class="priority" cellspacing="0" cellpadding="0">
      <tr><td class="p0">P0 必须改</td><td class="p1">P1 建议改</td><td class="p2">P2 可接受</td></tr>
      <tr><td>${counts.high} 条</td><td>${counts.mid} 条</td><td>${counts.low} 条</td></tr>
    </table>`;
    const statsHTML = `<table class="stats" cellspacing="0" cellpadding="0">
      <tr>
        <td class="high"><div class="num">${counts.high}</div><div class="label">高风险</div></td>
        <td class="mid"><div class="num">${counts.mid}</div><div class="label">中风险</div></td>
        <td class="low"><div class="num">${counts.low}</div><div class="label">低风险</div></td>
        <td class="score"><div class="num">${score}<span class="small">/100</span></div><div class="label">综合风险评分</div></td>
      </tr>
    </table>`;

    const css = `
      @page WordSection1 { size:21.0cm 29.7cm; margin:2.0cm; }
      div.WordSection1 { page:WordSection1; }
      body { font-family:"宋体",SimSun,serif; font-size:10.5pt; line-height:1.65; color:#1f1f1f; margin:0; }
      h1 { font-family:"黑体",SimHei,sans-serif; font-size:20pt; margin:0 0 6pt; letter-spacing:0.5pt; }
      .meta { font-size:9.5pt; color:#666; margin:0 0 16pt; }
      h2 { font-family:"黑体",SimHei,sans-serif; font-size:13.5pt; margin:16pt 0 8pt; padding-bottom:4pt; border-bottom:1pt solid #d8d3c7; page-break-after:avoid; }
      p { margin:0 0 6pt; }
      .summary { font-size:10.5pt; margin:10pt 0 0; }
      .empty { color:#777; }
      .small { font-size:9pt; font-weight:normal; color:#666; }
      .stats { width:100%; border-collapse:collapse; margin:8pt 0 10pt; mso-table-lspace:0pt; mso-table-rspace:0pt; }
      .stats td { width:25%; border:1pt solid #e0dcd2; padding:8pt 6pt; text-align:center; vertical-align:middle; }
      .stats .num { font-size:20pt; font-weight:bold; line-height:1.1; }
      .stats .label { font-size:9pt; color:#666; }
      .stats .high { background:#fbeeeb; } .stats .mid { background:#fbf4e6; } .stats .low { background:#edf5f0; } .stats .score { background:#f5f3ee; }
      .finding { width:100%; table-layout:fixed; border-collapse:collapse; margin:0 0 12pt; border:1pt solid #e0dcd2; page-break-inside:avoid; mso-table-lspace:0pt; mso-table-rspace:0pt; }
      .finding-high { border-left:4pt solid #b4352a; }
      .finding-mid { border-left:4pt solid #b8873a; }
      .finding-low { border-left:4pt solid #2f6e58; }
      .finding-head { background:#f7f4ee; padding:6pt 8pt; font-weight:bold; font-size:11.5pt; }
      .finding-high .finding-head { background:#fbeeeb; }
      .finding-mid .finding-head { background:#fbf4e6; }
      .finding-low .finding-head { background:#edf5f0; }
      .finding-name { margin-right:8pt; }
      .finding-level { font-size:9.5pt; font-weight:bold; }
      .level-high { color:#b4352a; } .level-mid { color:#b8873a; } .level-low { color:#2f6e58; }
      .finding td.label { width:80pt; white-space:nowrap; padding:5pt 6pt 5pt 8pt; color:#666; font-size:9.5pt; vertical-align:top; border-top:1pt solid #eee9df; }
      .finding td.content { padding:5pt 8pt; vertical-align:top; border-top:1pt solid #eee9df; }
      .finding tr, .low-table tr { page-break-inside:avoid; }
      .quote { color:#111; }
      .missing { color:#777; }
      .extra { color:#666; }
      .basis { display:block; color:#666; font-size:9pt; margin-top:2pt; }
      .ref-block { margin-top:4pt; padding:4pt 6pt; background:#f7f5ef; border-left:2pt solid #cfc8b8; font-size:9pt; color:#555; }
      .ref-title { font-weight:bold; color:#333; }
      .ref { margin:2pt 0 0; }
      .low-table { width:100%; table-layout:fixed; border-collapse:collapse; margin:0 0 10pt; mso-table-lspace:0pt; mso-table-rspace:0pt; }
      .low-note { font-size:9pt; color:#666; margin:0 0 6pt; }
      .low-table th { background:#f5f3ee; border:1pt solid #e0dcd2; padding:5pt 6pt; font-size:9.5pt; text-align:left; }
      .low-table td { border:1pt solid #e0dcd2; padding:5pt 6pt; vertical-align:top; font-size:9.5pt; }
      .low-clause { width:42%; color:#333; }
      .priority { width:100%; border-collapse:collapse; margin:4pt 0 8pt; }
      .priority td { border:1pt solid #e0dcd2; padding:6pt; text-align:center; font-size:10pt; }
      .p0 { color:#b4352a; font-weight:bold; } .p1 { color:#b8873a; font-weight:bold; } .p2 { color:#2f6e58; font-weight:bold; }
      .sign-advice { font-size:13pt; font-weight:bold; margin:6pt 0 14pt; }
      .footer { margin-top:18pt; padding-top:6pt; border-top:1pt solid #e0dcd2; color:#777; font-size:8.5pt; }
    `;

    return `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>合同审查报告</title>
      <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
      <style>${css}</style></head><body><div class="WordSection1">
      <h1>合同审查报告</h1>
      <p class="meta">合同类型：${wordText(contractType)}　·　审查视角：${wordText(stanceLabel)}　·　审查日期：${wordText(dateText)}</p>
      <h2>一、总体风险概览</h2>
      ${statsHTML}
      <p class="summary">${wordText(summary)}</p>
      ${wordSection("二、高风险条款详解", highHTML)}
      ${wordSection("三、需关注的中风险条款", midHTML)}
      ${wordSection("四、低风险条款（可接受）", wordLowHTML(lows))}
      ${wordSection("五、修改优先级建议", priorityHTML)}
      ${wordSection("六、签约建议", `<p class="sign-advice">${wordText(advice.text)}</p>`)}
      <p class="footer">${wordText((WB.REPORT_LABELS && WB.REPORT_LABELS.disclaimer) || "本工具输出为 AI 辅助结果，不构成法律意见。正式签署前请由执业律师复核。")}</p>
      </div></body></html>`;
  };

  // ───────────────────────── JSON 调用（解析失败自动换模式重试） ─────────────────────────

  async function callJSON(llmOpts, messages, maxTokens, label, validate) {
    let budget = maxTokens;
    let lastText = "";
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await WB.callLLM(Object.assign({}, llmOpts, {
        messages,
        maxTokens: budget,
        jsonMode: attempt === 0,
      }));
      lastText = res.content || "";
      const json = WB.parseJSON(lastText);
      if (json && (!validate || validate(json))) return json;
      const truncated = res.finishReason === "length";
      if (truncated) {
        const next = Math.min(8000, Math.max(budget + 2000, Math.round(budget * 1.5)));
        if (next > budget) budget = next;
      }
      lastErr = new Error(
        (label || "模型") + (truncated ? "返回内容达到长度上限，JSON 被截断" : "返回的 JSON 无法解析") +
        (lastText ? "：" + lastText.slice(0, 180).replace(/\s+/g, " ") : "（空内容）")
      );
    }
    throw lastErr || new Error((label || "模型") + "返回的 JSON 无法解析");
  }

  // ───────────────────────── 主流程 ─────────────────────────

  WB.runPipeline = async function ({
    contractText,
    contractType,
    stance,
    stanceLabel,
    settings,
    hiddenNames,
    masking = true,
    onProgress,
    signal,
    reviewEnabled = true,
  }) {
    const startAll = Date.now();
    const stanceName = stanceLabel ||
      (WB.stanceLabel ? WB.stanceLabel(contractType, stance) : "中立（双方）");
    const timings = {};
    // 审查开始时冻结规则：中途在规则页修改，不会让同一次审查前后读到两套规则。
    const rulesSnapshot = (WB.RULES || []).map((r) =>
      Object.assign({}, r, { keywords: (r.keywords || []).slice() })
    );
    const progress = (step, status, detail) => {
      if (onProgress) onProgress({ step, status, detail: detail || "", timings: Object.assign({}, timings) });
    };

    if (!contractText || contractText.trim().length < 50) {
      throw new Error("合同内容太短（至少 50 字）");
    }
    if (contractText.length > MAX_CLAUSE_TEXT) {
      throw new Error("合同超过 5 万字上限，请分拆后再审");
    }

    const providerMeta = WB.PROVIDERS[settings.provider] || {};
    const llmOpts = {
      baseUrl: settings.baseUrl,
      apiKey: settings.apiKey,
      model: settings.model,
      signal,
      timeoutMs: 120000,
      extraBody: providerMeta.extraBody || null,
    };

    // 脱敏
    const maskResult = masking
      ? WB.maskText(contractText, hiddenNames || [])
      : { text: contractText, map: {} };
    const sendText = maskResult.text;
    const maskMap = maskResult.map;

    const unmaskFinding = (f) => WB.unmaskDeep(f, maskMap);
    const unmaskList = (arr) => (arr || []).map((x) => WB.unmaskDeep(x, maskMap));

    // ① 抽取
    progress(1, "running");
    const t1 = Date.now();
    const exJson = await callJSON(
      llmOpts,
      WB.buildExtractMessages(contractType, sendText),
      3000,
      "第 1 步「抽取」",
      (j) => Array.isArray(j.clauses) && j.clauses.length > 0
    );
    let clauses = exJson.clauses
      .filter((c) => c && String(c.text || "").trim())
      .map((c, i) => ({
        // 统一重编号，避免模型返回重复/跳号导致覆盖率校验错乱
        index: i + 1,
        title: String(c.title || "第 " + (i + 1) + " 条").trim(),
        text: String(c.text).trim(),
      }));
    if (!clauses.length) {
      throw new Error("第 1 步「抽取」没有可用条款（模型返回了空文本）");
    }

    // 兜底：只抽到 1 条时，按「第X条」本地重新切分
    if (clauses.length < 2) {
      const fallback = WB.splitClauses(sendText);
      if (fallback.length >= 2) clauses = fallback;
    }
    timings.extract = Date.now() - t1;
    progress(1, "done", clauses.length + " 条条款");

    // ② 法条
    progress(2, "running");
    const t2 = Date.now();
    const matchedRules = WB.matchRules(contractType, clauses, rulesSnapshot);
    const regSnippets = WB.searchRegulations(matchedRules, clauses.length > 18 ? 4 : 8);
    timings.retrieve = Date.now() - t2;
    progress(2, "done", matchedRules.length + " 条候选规则 · " + regSnippets.length + " 段法规");

    // ③ 评估
    progress(3, "running");
    const t3 = Date.now();
    let evalJson = await evalOnce({ contractType, stanceLabel: stanceName, clauses, matchedRules, regSnippets, llmOpts });
    timings.eval = Date.now() - t3;
    progress(3, "done", (evalJson.findings || []).length + " 条风险");

    // ④ 复核
    progress(4, "running");
    const t4 = Date.now();
    let check = WB.localChecks({
      clauses,
      findings: evalJson.findings,
      lowRiskClauses: evalJson.lowRiskClauses,
      rules: rulesSnapshot,
    });

    let review = { passed: true, issues: [] };
    let reEvaluated = false;
    // 长合同：评估已花掉大部分 90 秒预算时跳过 LLM 复核，本地校验仍然执行。
    const reviewBudgetOk = (Date.now() - startAll) < 35000;
    if (reviewEnabled && reviewBudgetOk) {
      try {
        review = await callJSON(
          llmOpts,
          WB.buildReviewMessages({
            contractType, stanceLabel: stanceName,
            clauses, findings: check.findings, lowRiskClauses: check.lowRiskClauses,
          }),
          800,
          "第 4 步「复核」",
          (j) => typeof j.passed === "boolean"
        );
      } catch (e) {
        review = { passed: true, issues: [], skipped: String(e.message || e) };
      }
    } else if (reviewEnabled) {
      review = { passed: true, issues: [], skipped: "time_budget" };
    }

    const reviewErrors = (review.issues || []).filter((i) => i && i.severity === "error");
    if (reviewErrors.length && review.passed === false && !reEvaluated) {
      reEvaluated = true;
      evalJson = await evalOnce({
        contractType, stanceLabel: stanceName, clauses, matchedRules, regSnippets, llmOpts,
        issues: reviewErrors,
      });
      check = WB.localChecks({
        clauses,
        findings: evalJson.findings,
        lowRiskClauses: evalJson.lowRiskClauses,
        rules: rulesSnapshot,
      });
    }
    // 兜底：重评后仍未覆盖的条款，暂按低风险补入，保证每条都有归属
    if (check.missing && check.missing.length) {
      check.lowRiskClauses = check.lowRiskClauses.concat(
        check.missing.map((c) => ({
          clause_index: c.index,
          clause_text: c.text,
          reason: "未单独评估，暂按低风险列示，建议人工复核",
        }))
      );
      check.missing = [];
      check.issues = check.issues.filter((i) => i.type !== "coverage");
      // 补入后再跑一遍放行复核，让兜底条款也能命中确定性提示规则。
      check = WB.localChecks({
        clauses,
        findings: check.findings,
        lowRiskClauses: check.lowRiskClauses,
        rules: rulesSnapshot,
      });
    }

    timings.review = Date.now() - t4;
    progress(4, "done", review.skipped ? "本地校验通过（长合同跳过 LLM 复核）" : review.passed === false ? "已重评 1 轮" : "通过");

    // 给每条 finding 挂上本地检索到的法规原文，报告里可展开。
    const refsByRule = {};
    regSnippets.forEach((s) => {
      (s.ruleIds || []).forEach((id) => {
        (refsByRule[id] = refsByRule[id] || []).push({ topic: s.topic, text: s.text });
      });
    });
    check.findings.forEach((f) => {
      f.refs = (refsByRule[f.rule_id] || []).slice(0, 2);
    });

    const localIssues = check.issues.slice();

    // ⑤ 报告
    progress(5, "running");
    const t5 = Date.now();
    const findings = unmaskList(check.findings);
    const lows = unmaskList(check.lowRiskClauses);
    const reportClauses = WB.unmaskDeep(clauses, maskMap);
    const summary = WB.unmaskText(String(evalJson.summary || "").trim(), maskMap);
    const dateText = new Date().toLocaleDateString("zh-CN");
    const reportHtml = WB.renderReport({
      contractType,
      stanceLabel: stanceName,
      clauses: reportClauses,
      findings,
      lowRiskClauses: lows,
      summary,
      dateText,
    });
    timings.report = Date.now() - t5;
    timings.total = Date.now() - startAll;
    progress(5, "done", "报告生成");

    const groups = groupByClause(findings);
    const counts = {
      high: groups.filter((g) => g.level === "高").length,
      mid: groups.filter((g) => g.level === "中").length,
      low: lows.length + groups.filter((g) => g.level === "低").length,
    };

    return {
      ok: true,
      contractType,
      stance: stance || "neutral",
      stanceLabel: stanceName,
      dateText,
      clauses: reportClauses,
      matchedRules,
      regSnippets,
      findings,
      lowRiskClauses: lows,
      summary,
      reportHtml,
      counts,
      score: WB.computeScore(counts),
      advice: WB.signAdvice(counts.high),
      timings,
      review,
      reviewSkipped: review.skipped || null,
      localIssues,
      reEvaluated,
      masked: masking,
    };
  };

  async function evalOnce({ contractType, stanceLabel, clauses, matchedRules, regSnippets, llmOpts, issues }) {
    const json = await callJSON(
      llmOpts,
      WB.buildEvalMessages({ contractType, stanceLabel, clauses, matchedRules, regSnippets, issues }),
      6000,
      "第 3 步「评估」",
      (j) => Array.isArray(j.findings)
    );
    return {
      findings: json.findings || [],
      lowRiskClauses: Array.isArray(json.lowRiskClauses) ? json.lowRiskClauses : [],
      summary: String(json.summary || "").trim(),
    };
  }
})(globalThis);
