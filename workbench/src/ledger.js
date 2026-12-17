/* 合同工作台 · 台账纯函数（日期 / 提醒 / ICS / CSV）
 * 不碰 DOM 与存储，方便在 CDP 里单独验收。
 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const STATUSES = ["待签", "履行中", "已归档", "已终止"];
  const REMIND_DAYS = 30;
  const STATUS_CLS = {
    待签: "pending",
    履行中: "active",
    已归档: "archived",
    已终止: "ended",
  };

  const pad = (n) => String(n).padStart(2, "0");

  function parseDate(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const date = new Date(y, mo, d, 12, 0, 0, 0);
    if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) return null;
    return date;
  }

  function startOfDay(now) {
    const d = now ? new Date(now.getTime()) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** 返回距今天的天数：负数=已过期，0=今天。日期非法返回 null。 */
  function daysUntil(value, now) {
    const date = parseDate(value);
    if (!date) return null;
    date.setHours(0, 0, 0, 0);
    return Math.round((date.getTime() - startOfDay(now).getTime()) / 86400000);
  }

  function formatDate(value, short) {
    const d = parseDate(value);
    if (!d) return "";
    const y = d.getFullYear();
    const m = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    return short ? `${m}/${day}` : `${y}/${m}/${day}`;
  }

  function countdown(kind, days) {
    if (days == null) return "";
    const verb = kind === "付款" ? "付款" : kind === "续签" ? "续签" : "到期";
    if (days < 0) return `已逾期 ${-days} 天`;
    if (days === 0) return `今天${verb}`;
    if (days === 1) return `明天${verb}`;
    return `${days} 天后${verb}`;
  }

  function countdownShort(days) {
    if (days == null) return "";
    if (days < 0) return `已逾期 ${-days} 天`;
    if (days === 0) return "今天";
    if (days === 1) return "明天";
    return `${days} 天后`;
  }

  function statusClass(status) {
    return STATUS_CLS[status] || STATUS_CLS["履行中"];
  }

  /** 统一付款节点：新数据用 payments 数组，旧数据回退到单个 paymentDate。 */
  function payments(entry) {
    const list = Array.isArray(entry && entry.payments) ? entry.payments : [];
    const clean = list
      .filter((p) => p && parseDate(p.date))
      .map((p, i) => ({
        id: String(p.id || "pay_" + i),
        date: p.date,
        amount: String(p.amount || ""),
        note: String(p.note || ""),
      }));
    if (clean.length) return clean;
    if (entry && parseDate(entry.paymentDate)) {
      return [{
        id: "legacy",
        date: entry.paymentDate,
        amount: String(entry.paymentAmount || ""),
        note: "",
      }];
    }
    return [];
  }

  function nextPayment(entry, now) {
    const list = payments(entry).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (!list.length) return null;
    const today = todayIso(now);
    return list.find((p) => p.date >= today) || list[list.length - 1];
  }

  function createPaymentId() {
    return "pay_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  /** 汇总未来 N 天内（含已逾期）的到期、续签与付款节点。 */
  function reminders(entries, now, withinDays) {
    const limit = withinDays == null ? REMIND_DAYS : withinDays;
    const out = [];
    (entries || []).forEach((entry) => {
      if (!entry || entry.status === "已归档" || entry.status === "已终止") return;
      const due = daysUntil(entry.endDate, now);
      if (due != null && due <= limit) {
        out.push({ entry, kind: "到期", date: entry.endDate, days: due, amount: "" });
      }
      const renew = daysUntil(entry.renewalDate, now);
      if (renew != null && renew <= limit) {
        out.push({ entry, kind: "续签", date: entry.renewalDate, days: renew, amount: "" });
      }
      payments(entry).forEach((p) => {
        const pay = daysUntil(p.date, now);
        if (pay != null && pay <= limit) {
          out.push({
            entry,
            kind: "付款",
            date: p.date,
            days: pay,
            amount: p.amount || "",
            paymentId: p.id,
            note: p.note || "",
          });
        }
      });
    });
    return out.sort(
      (a, b) =>
        a.days - b.days ||
        String(a.date).localeCompare(String(b.date)) ||
        a.kind.localeCompare(b.kind, "zh")
    );
  }

  function createId() {
    return "ct_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  function icsEscape(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function icsDate(value) {
    const d = parseDate(value);
    if (!d) return "";
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }

  function icsNextDay(value) {
    const d = parseDate(value);
    if (!d) return "";
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }

  function utcStamp(now) {
    const d = now || new Date();
    return (
      `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
      `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
    );
  }

  function entryDescription(entry, kind, date, amount, note) {
    const parts = [`节点：${kind} ${formatDate(date)}`, `类型：${entry.contractType || "未分类"}`];
    if (entry.counterparty) parts.push(`对方：${entry.counterparty}`);
    if (entry.amount) parts.push(`合同金额：${entry.amount}`);
    if (kind === "付款" && amount) parts.push(`本次付款：${amount}`);
    if (entry.note) parts.push(`备注：${entry.note}`);
    if (note) parts.push(`节点备注：${note}`);
    return parts.join("\n");
  }

  function eventFor(entry, kind, date, alarmDays, amount, note, uidExtra) {
    if (!parseDate(date)) return "";
    const suffix = kind === "付款" ? "pay" : kind === "续签" ? "renew" : "due";
    const uidSeed = String(entry.id || "contract").replace(/[^A-Za-z0-9_-]/g, "");
    const uidTail = String(uidExtra || "").replace(/[^A-Za-z0-9_-]/g, "");
    const summary =
      kind === "付款"
        ? `付款节点：${entry.title || "未命名合同"}${amount ? " · " + amount : ""}`
        : kind === "续签"
          ? `续签提醒：${entry.title || "未命名合同"}`
          : `合同到期：${entry.title || "未命名合同"}`;
    const lines = [
      "BEGIN:VEVENT",
      `UID:${uidSeed}-${suffix}${uidTail ? "-" + uidTail : ""}@contract-workbench.local`,
      `DTSTAMP:${utcStamp()}`,
      `DTSTART;VALUE=DATE:${icsDate(date)}`,
      `DTEND;VALUE=DATE:${icsNextDay(date)}`,
      `SUMMARY:${icsEscape(summary)}`,
      `DESCRIPTION:${icsEscape(entryDescription(entry, kind, date, amount, note))}`,
    ];
    if (alarmDays != null) {
      lines.push(
        "BEGIN:VALARM",
        `TRIGGER:-P${alarmDays}D`,
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsEscape(summary)}`,
        "END:VALARM"
      );
    }
    lines.push("END:VEVENT");
    return lines.join("\r\n");
  }

  /** 接受单条或数组；没有可导出的日期时返回空字符串。 */
  function buildICS(input) {
    const entries = Array.isArray(input) ? input : [input];
    const events = [];
    entries.forEach((entry) => {
      if (!entry) return;
      if (entry.endDate) {
        const ev = eventFor(entry, "到期", entry.endDate, 7);
        if (ev) events.push(ev);
      }
      if (entry.renewalDate) {
        const ev = eventFor(entry, "续签", entry.renewalDate, 7);
        if (ev) events.push(ev);
      }
      payments(entry).forEach((p) => {
        const ev = eventFor(entry, "付款", p.date, 1, p.amount, p.note, p.id);
        if (ev) events.push(ev);
      });
    });
    if (!events.length) return "";
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Contract Workbench//CN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      ...events,
      "END:VCALENDAR",
      "",
    ].join("\r\n");
  }

  const CSV_HEADERS = [
    "合同名称",
    "合同类型",
    "对方",
    "合同金额",
    "开始日期",
    "到期日期",
    "状态",
    "下次付款日",
    "付款金额",
    "备注",
    "续签日期",
    "付款节点",
  ];

  function csvCell(value) {
    let s = String(value == null ? "" : value);
    // 防 Excel 公式注入：= + - @ 开头（允许前导空白）的单元格按文本处理。
    if (/^\s*[=+\-@]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildCSV(entries) {
    const rows = [CSV_HEADERS.join(",")];
    (entries || []).forEach((entry) => {
      if (!entry) return;
      const nodeText = payments(entry)
        .map((p) => [p.date, p.amount, p.note].filter(Boolean).join(" "))
        .join("; ");
      const next = nextPayment(entry, new Date());
      rows.push(
        [
          entry.title,
          entry.contractType,
          entry.counterparty,
          entry.amount,
          entry.startDate,
          entry.endDate,
          entry.status,
          next ? next.date : "",
          next ? next.amount : "",
          entry.note,
          entry.renewalDate,
          nodeText,
        ]
          .map(csvCell)
          .join(",")
      );
    });
    return rows.join("\r\n") + "\r\n";
  }

  // ── 加入台账时的合同信息自动识别 ──
  // 全部在本地做，不额外调用模型；识别不到的字段留空，保存前可改。
  const PARTY_ROLE_MAP = {
    "出租方": "landlord",
    "出租人": "landlord",
    "房东": "landlord",
    "承租方": "tenant",
    "承租人": "tenant",
    "租客": "tenant",
    "租户": "tenant",
    "用人单位": "employer",
    "用工方": "employer",
    "用工单位": "employer",
    "聘用方": "employer",
    "劳动者": "employee",
    "员工": "employee",
    "职工": "employee",
    "受聘人": "employee",
    "卖方": "seller",
    "出卖人": "seller",
    "供货方": "seller",
    "供货商": "seller",
    "供方": "seller",
    "供应方": "seller",
    "供应商": "seller",
    "买方": "buyer",
    "买受人": "buyer",
    "采购方": "buyer",
    "采购人": "buyer",
    "需方": "buyer",
    "需求方": "buyer",
    "订购方": "buyer",
    "客户": "buyer",
    "委托方": "client",
    "委托人": "client",
    "委托单位": "client",
    "发包方": "client",
    "服务方": "provider",
    "受托方": "provider",
    "服务商": "provider",
    "服务提供方": "provider",
    "承包方": "provider",
    "承接方": "provider",
    "出借方": "lender",
    "出借人": "lender",
    "贷款方": "lender",
    "贷款人": "lender",
    "借款方": "borrower",
    "借款人": "borrower",
    "合作方A": "partyA",
    "合作方B": "partyB",
    "A方": "partyA",
    "B方": "partyB",
  };

  const PARTY_DEFAULT_ROLE = {
    "房屋租赁合同": { a: "landlord", b: "tenant" },
    "劳动合同": { a: "employer", b: "employee" },
    "买卖合同": { a: "seller", b: "buyer" },
    "服务合同": { a: "client", b: "provider" },
    "合作协议": { a: "partyA", b: "partyB" },
    "借款合同": { a: "lender", b: "borrower" },
  };

  const OPPOSITE_ROLE = {
    tenant: "landlord",
    landlord: "tenant",
    employee: "employer",
    employer: "employee",
    buyer: "seller",
    seller: "buyer",
    client: "provider",
    provider: "client",
    partyA: "partyB",
    partyB: "partyA",
    borrower: "lender",
    lender: "borrower",
  };

  const DATE_SRC = "\\d{4}\\s*[年./-]\\s*\\d{1,2}\\s*[月./-]\\s*\\d{1,2}\\s*日?";

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
  }

  function cleanPartyName(value) {
    let s = String(value || "").split(/\r?\n/)[0].trim();
    s = s.replace(/[（(](?:盖章|签字|签章)[）)]/g, "");
    s = s.replace(/[（(]以下简称[^）)]*[）)]/g, "");
    s = s.replace(/\s+(?:身份证号|身份证|电话|地址|法定代表人|统一社会信用代码|联系人|住所|住址)\s*[:：]?.*$/, "");
    s = s.replace(/\s+/g, " ").trim();
    if (!s) return "";
    if (/^(甲方|乙方)[:：]?$/.test(s)) return "";
    if (/(甲方|乙方)\s*[（(]?\s*(?:盖章|签字|签章)/.test(s)) return "";
    if (/^(身份证|电话|地址|法定代表人|统一社会信用代码)/.test(s)) return "";
    return s.slice(0, 80);
  }

  function extractParties(text) {
    const head = String(text || "").slice(0, 5000);
    const out = { a: "", b: "", roleA: "", roleB: "", byRole: {} };
    const labelRe = /(甲方|乙方)\s*(?:[（(]([^）)]{1,20})[）)])?\s*[:：]\s*([^\n]{0,120})/g;
    let m;
    while ((m = labelRe.exec(head))) {
      const side = m[1] === "甲方" ? "a" : "b";
      const roleLabel = String(m[2] || "").replace(/\s+/g, "");
      const role = own(PARTY_ROLE_MAP, roleLabel) || "";
      const name = cleanPartyName(m[3]);
      if (!name) continue;
      if (!out[side]) out[side] = name;
      if (role) {
        if (side === "a" && !out.roleA) out.roleA = role;
        if (side === "b" && !out.roleB) out.roleB = role;
        if (!out.byRole[role]) out.byRole[role] = name;
      }
    }

    const roleRe = new RegExp(`(${Object.keys(PARTY_ROLE_MAP).join("|")})\\s*(?:[（(]([^）)]{1,20})[）)])?\\s*[:：]\\s*([^\\n]{0,120})`, "g");
    while ((m = roleRe.exec(head))) {
      const role = own(PARTY_ROLE_MAP, m[1]);
      const name = cleanPartyName(m[3]);
      if (!role || !name) continue;
      if (!out.byRole[role]) out.byRole[role] = name;
      const paren = String(m[2] || "").replace(/\s+/g, "");
      if (paren === "甲方" && !out.a) out.a = name;
      if (paren === "乙方" && !out.b) out.b = name;
      if (paren === "甲方" && !out.roleA) out.roleA = role;
      if (paren === "乙方" && !out.roleB) out.roleB = role;
    }
    return out;
  }

  function pickCounterparty(parties, stance, contractType) {
    const base = own(PARTY_DEFAULT_ROLE, contractType) || {};
    const roleA = parties.roleA || base.a || "";
    const roleB = parties.roleB || base.b || "";
    const nameA = parties.a || (roleA ? parties.byRole[roleA] : "") || "";
    const nameB = parties.b || (roleB ? parties.byRole[roleB] : "") || "";
    const target = own(OPPOSITE_ROLE, stance);
    if (target) {
      if (parties.byRole[target]) return parties.byRole[target];
      if (roleA === target && nameA) return nameA;
      if (roleB === target && nameB) return nameB;
    }
    const both = [];
    if (nameA) both.push(`甲方 ${nameA}`);
    if (nameB) both.push(`乙方 ${nameB}`);
    return both.join(" / ").slice(0, 80);
  }

  function pickSender(parties, stance, contractType) {
    if (!stance || stance === "neutral") return "";
    const base = own(PARTY_DEFAULT_ROLE, contractType) || {};
    const roleA = parties.roleA || base.a || "";
    const roleB = parties.roleB || base.b || "";
    const nameA = parties.a || (roleA ? parties.byRole[roleA] : "") || "";
    const nameB = parties.b || (roleB ? parties.byRole[roleB] : "") || "";
    if (parties.byRole[stance]) return parties.byRole[stance];
    if (roleA === stance && nameA) return nameA;
    if (roleB === stance && nameB) return nameB;
    return "";
  }

  function normalizeDateToken(token) {
    const m = /^(\d{4})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?$/.exec(String(token || "").trim());
    if (!m) return "";
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const date = new Date(y, mo - 1, d, 12, 0, 0, 0);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return "";
    return `${y}-${pad(mo)}-${pad(d)}`;
  }

  function parseCount(token) {
    const s = String(token || "").trim();
    if (/^\d+$/.test(s)) return Number(s);
    return chineseNumber(s);
  }

  function durationFromMatch(m) {
    const n1 = parseCount(m[1]);
    const months = m[2] === "年" ? n1 * 12 + (m[3] ? parseCount(m[3]) : 0) : n1;
    return months > 0 && months <= 1200 ? months : 0;
  }

  /** 从“租赁期限为3年”“借款期限为24个月，自X起”“合同期限：自X起，为期18个月”等表述提取总月数。 */
  function extractDurationMonths(text) {
    const src = String(text || "");
    const labelRe = /(?:租赁期限|租赁期|租期|合同期限|合同期|合作期限|合作期|借款期限|服务期限|服务期|履行期限|聘用期限|项目期限|有效期|工期)/g;
    const directRe = /^\s*(?:为|是|共|计|[:：])?\s*([0-9]+|[零〇一二三四五六七八九十两]+)\s*(年|个月|月)(?:\s*零?\s*([0-9]+|[零〇一二三四五六七八九十两]+)\s*(个月|月))?/;
    const sentenceRe = /(?:期限|为期|总计|共计|合计|共)\s*(?:为|是)?\s*([0-9]+|[零〇一二三四五六七八九十两]+)\s*(年|个月|月)(?:\s*零?\s*([0-9]+|[零〇一二三四五六七八九十两]+)\s*(个月|月))?/;
    let lm;
    while ((lm = labelRe.exec(src))) {
      const tail = src.slice(lm.index + lm[0].length);
      const direct = directRe.exec(tail);
      if (direct) {
        const months = durationFromMatch(direct);
        if (months) return months;
      }
      // 只在“期限：自X起，为期N年”“合同期限 2027年X月X日，为期N年”这类句型里兜底，
      // 避免把正文里的“为期”误当成合同期限。
      if (!/^\s*(?:[:：是为自]|\d{4}\s*[年./-])/.test(tail)) continue;
      const stop = tail.search(/[。；;\n]/);
      if (stop >= 0 && stop > 80) continue;
      const sentence = stop >= 0 ? tail.slice(0, stop) : tail.slice(0, 80);
      const inSentence = sentenceRe.exec(sentence);
      if (inSentence) {
        const months = durationFromMatch(inSentence);
        if (months) return months;
      }
    }
    return 0;
  }

  function extractTerm(text) {
    const src = String(text || "");
    const durationMonths = extractDurationMonths(src);
    const rangeRe = new RegExp(`(${DATE_SRC})\\s*(?:起|开始)?[，,\\s]*(?:至|到|—|–|~|～|-)\\s*(${DATE_SRC})`, "g");
    let best = null;
    let m;
    while ((m = rangeRe.exec(src))) {
      const start = normalizeDateToken(m[1]);
      const end = normalizeDateToken(m[2]);
      if (!start || !end || end < start) continue;
      const context = src.slice(Math.max(0, m.index - 40), m.index);
      let score = 0;
      if (/(合同期限|租赁期|租期|服务期|合作期限|借款期限|履行期限|有效期|合同期)/.test(context)) score += 3;
      if (/(试用期|保修期|质保期|保密期|付款期|通知期)/.test(context)) score -= 3;
      if (score < 0) continue;
      if (!best || score > best.score) best = { start, end, score };
    }
    if (best) return { start: best.start, end: best.end, source: "range", durationMonths };

    // 没有“X 至 Y”时，先尝试识别单点起始日，如“项目自2026年12月1日启动”。
    let start = "";
    const startRe = new RegExp(`(?:自|从)\\s*(${DATE_SRC})\\s*(?:起|开始|启动|生效|执行)`, "g");
    while ((m = startRe.exec(src))) {
      const d = normalizeDateToken(m[1]);
      if (d && (!start || d < start)) start = d;
    }
    if (!start) {
      // 兼容“合同期限 2027年1月1日，为期3年”这类不带“自…起”的写法。
      const labelStartRe = new RegExp(
        `(?:租赁期限|租赁期|租期|合同期限|合同期|合作期限|合作期|借款期限|服务期限|服务期|履行期限|聘用期限|项目期限)\\s*(?:[:：]|为|是)?\\s*(?:自|从)?\\s*(${DATE_SRC})`
      );
      const labelMatch = labelStartRe.exec(src);
      if (labelMatch) start = normalizeDateToken(labelMatch[1]);
    }

    const endRe = new RegExp(`(?:有效期至|截止(?:日期)?|终止日期|到期日)[^。\\n]{0,8}?(${DATE_SRC})`);
    const endMatch = endRe.exec(src);
    if (endMatch) {
      const end = normalizeDateToken(endMatch[1]);
      if (end) return { start, end, source: "end", durationMonths };
    }

    // 兼容常见的单点履行节点：到期日取交付/验收/上线等最晚履行节点。
    const dateRe = new RegExp(DATE_SRC, "g");
    const negCtx = /(签订|签署|签约|签字|付款|支付|预付|首付|质保|保修|试用|通知|租金|利息|还款|放款|到账|汇款)/;
    const posCtx = /(交付|交货|到货|验收|终验|初验|上线|竣工|完成|结束|履行完毕|服务期限|合同期限|有效期)/;
    let milestone = "";
    while ((m = dateRe.exec(src))) {
      const d = normalizeDateToken(m[0]);
      if (!d || d === start) continue;
      const rawBefore = src.slice(Math.max(0, m.index - 30), m.index);
      const beforeCut = Math.max(
        rawBefore.lastIndexOf("。"), rawBefore.lastIndexOf("；"),
        rawBefore.lastIndexOf(";"), rawBefore.lastIndexOf("\n")
      );
      const before = rawBefore.slice(beforeCut + 1);
      const rawAfter = src.slice(m.index + m[0].length, m.index + m[0].length + 30);
      const stop = rawAfter.search(/[。；;\n]/);
      const after = stop >= 0 ? rawAfter.slice(0, stop) : rawAfter;
      const around = before + after;
      if (negCtx.test(around) || !posCtx.test(around)) continue;
      if (!milestone || d > milestone) milestone = d;
    }
    if (start || milestone) return { start, end: milestone, source: "milestone", durationMonths };
    return { start: "", end: "", source: "", durationMonths };
  }

  function extractSignDate(text) {
    const src = String(text || "");
    const re = new RegExp(`(?:签订|签署|签约|签字)日期\\s*[:：]?\\s*(${DATE_SRC})`);
    const m = re.exec(src);
    if (m) return normalizeDateToken(m[1]);
    // 签署页常见的单独“日期：YYYY年M月D日”行
    const lineRe = new RegExp(`(?:^|\\n)\\s*日期\\s*[:：]\\s*(${DATE_SRC})\\s*(?=\\n|$)`);
    const lineMatch = lineRe.exec(src);
    return lineMatch ? normalizeDateToken(lineMatch[1]) : "";
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function isoFromDate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function nextMonthlyDay(day, now) {
    const today = now ? new Date(now) : new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const todayStart = new Date(y, m, today.getDate(), 0, 0, 0, 0);
    let target = new Date(y, m, Math.min(day, daysInMonth(y, m)), 12, 0, 0, 0);
    if (target < todayStart) {
      const ny = m === 11 ? y + 1 : y;
      const nm = (m + 1) % 12;
      target = new Date(ny, nm, Math.min(day, daysInMonth(ny, nm)), 12, 0, 0, 0);
    }
    return isoFromDate(target);
  }

  function lastWorkday(year, monthIndex) {
    const d = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    return d;
  }

  function nextLastWorkday(now) {
    const today = now ? new Date(now) : new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
    let d = lastWorkday(today.getFullYear(), today.getMonth());
    if (d < todayStart) d = lastWorkday(today.getFullYear(), today.getMonth() + 1);
    return isoFromDate(d);
  }

  function todayIso(now) {
    const d = now ? new Date(now) : new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function extractPayment(text, now) {
    const src = String(text || "");
    const dayMatch = /每月\s*(\d{1,2})\s*(?:日|号)/.exec(src);
    if (dayMatch) {
      const day = Number(dayMatch[1]);
      if (day >= 1 && day <= 31) return { date: nextMonthlyDay(day, now), schedule: "" };
    }
    if (/每月\s*最后(?:一个)?工作日/.test(src)) {
      return { date: nextLastWorkday(now), schedule: "每月最后一个工作日" };
    }
    const today = todayIso(now);
    const re = new RegExp(`(?:于|在)\\s*(${DATE_SRC})\\s*(?:前|之前)?\\s*(?:支付|付款|缴纳|转账|汇入)`, "g");
    let m;
    let best = "";
    while ((m = re.exec(src))) {
      const d = normalizeDateToken(m[1]);
      if (d && d >= today && (!best || d < best)) best = d;
    }
    return { date: best, schedule: "" };
  }

  function moneyValue(numberText, unit) {
    const n = Number(String(numberText || "").replace(/,/g, ""));
    if (!isFinite(n) || n <= 0) return null;
    return unit === "万元" ? Math.round(n * 10000) : n;
  }

  // 排除“物业服务费按建筑面积每月每平方米18元”“服务费按18元/平方米计收”这类单价。
  const PER_UNIT_RE = /每(?:平方米|平米|平方|人|天|日|小时|台|件|次|度|吨)|单价|平方|平米|建筑面积/;
  const PER_UNIT_AFTER_RE = /^\s*[/／]\s*(?:平方米|平米|平方|月|日|天|人|小时|台|件|次)/;

  /** 找出某条金额正则的全部有效匹配，剔除单价写法。 */
  function moneyMatches(text, re) {
    const src = String(text || "");
    const g = new RegExp(re.source, "g");
    const out = [];
    let m;
    while ((m = g.exec(src))) {
      const span = m[0];
      const after = src.slice(m.index + span.length, m.index + span.length + 12);
      if (PER_UNIT_RE.test(span) || PER_UNIT_AFTER_RE.test(after)) continue;
      const value = moneyValue(m[1], m[2]);
      if (value == null) continue;
      // 单说“服务费”可能是物业/运维等分项费用；有“合同总价/服务费总额”等明确总额时优先用后者。
      const weak = /^服务费(?!总额|总计|合计|总价)/.test(span);
      out.push({ value, weak, index: m.index });
    }
    return out;
  }

  function filteredMoney(text, list) {
    for (let i = 0; i < list.length; i++) {
      const matches = moneyMatches(text, list[i]);
      if (matches.length) return matches[0].value;
    }
    return null;
  }

  function extractTotal(text) {
    const all = [...moneyMatches(text, TOTAL_RE), ...moneyMatches(text, TOTAL_UNIT_RE)];
    const strong = all.filter((x) => !x.weak);
    const pool = strong.length ? strong : all;
    if (!pool.length) return null;
    pool.sort((a, b) => a.index - b.index);
    return pool[0].value;
  }

  function moneyText(value) {
    return value == null ? "" : String(Math.round(value * 100) / 100);
  }

  function moneyDisplay(value) {
    return value == null ? "" : Number(value).toLocaleString("zh-CN");
  }

  const CN_DIGITS = {
    "零": 0,
    "〇": 0,
    "一": 1,
    "二": 2,
    "两": 2,
    "三": 3,
    "四": 4,
    "五": 5,
    "六": 6,
    "七": 7,
    "八": 8,
    "九": 9,
    "壹": 1,
    "贰": 2,
    "叁": 3,
    "肆": 4,
    "伍": 5,
    "陆": 6,
    "柒": 7,
    "捌": 8,
    "玖": 9,
  };
  const CN_UNITS = { "十": 10, "拾": 10, "百": 100, "佰": 100, "千": 1000, "仟": 1000 };
  const CN_NUM = "零〇一二三四五六七八九壹贰叁肆伍陆柒捌玖两十拾百佰千仟万萬亿億";

  function chineseNumber(text) {
    let total = 0;
    let section = 0;
    let num = 0;
    String(text || "").split("").forEach((ch) => {
      const digit = own(CN_DIGITS, ch);
      if (digit != null) {
        num = digit;
        return;
      }
      const unit = own(CN_UNITS, ch);
      if (unit) {
        if (!num) num = 1;
        section += num * unit;
        num = 0;
        return;
      }
      if (ch === "万" || ch === "萬") {
        section = (section + num) * 10000;
        total += section;
        section = 0;
        num = 0;
        return;
      }
      if (ch === "亿" || ch === "億") {
        total = (total + section + num) * 100000000;
        section = 0;
        num = 0;
      }
    });
    return total + section + num;
  }

  const TOTAL_LABEL = "合同总价款|合同总价|合同总金额|合同金额|项目总费用|项目总金额|项目费用|项目款|服务费总额|服务费总计|服务费合计|服务费总价|服务费|费用总额|总费用|总价款|总价|总金额|价款总额|价款|合同价款|合同额|租金总额|工资总额|年薪|货款总额|货款|采购总价|采购总额|成交价|成交金额|报酬总额|总报酬|借款金额|借款本金|借款总额|本金总额|本金|借款";
  const TOTAL_RE = new RegExp(`(?:${TOTAL_LABEL})[^。\\n%；;]{0,24}?(?:人民币|RMB|¥|￥)\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(万元|元)?`);
  const TOTAL_UNIT_RE = new RegExp(`(?:${TOTAL_LABEL})[^。\\n%；;]{0,24}?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(万元|元)`);
  const MONTHLY_LABEL = "月租金|月工资|月薪|每月租金|每月工资|基本工资|固定工资|月服务费|每月费用|租金(?!总额|总价|合计|总计)|工资(?!总额|总价|合计|总计)";
  const MONTHLY_RE = new RegExp(`(?:${MONTHLY_LABEL})[^。\\n%；;]{0,20}?(?:人民币|¥|￥)\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(万元|元)?`);
  const MONTHLY_UNIT_RE = new RegExp(`(?:${MONTHLY_LABEL})[^。\\n%；;]{0,20}?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(万元|元)`);
  const FIRST_TOTAL_RE = /(?:共计|合计)[^。\n%；;]{0,12}?(?:人民币|¥|￥)?\s*(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/;
  const FIRST_LABEL_RE = /(?:首次|首期|第一期|定金|预付款)[^。\n%；;]{0,30}?(?:人民币|¥|￥)\s*(\d[\d,]*(?:\.\d+)?)\s*(万元|元)?/;
  const FIRST_UNIT_RE = /(?:首次|首期|第一期|定金|预付款)[^。\n%；;]{0,30}?(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/;

  const TOTAL_CN_RE = new RegExp(`(?:${TOTAL_LABEL})[^。\\n%；;]{0,24}?(?:人民币|RMB|¥|￥)?\\s*([${CN_NUM}]+)\\s*(?:元|圆)`);
  const MONTHLY_CN_RE = new RegExp(`(?:${MONTHLY_LABEL})[^。\\n%；;]{0,20}?(?:人民币|¥|￥)?\\s*([${CN_NUM}]+)\\s*(?:元|圆)`);
  const FIRST_CN_RE = /(?:共计|合计)[^。\n%；;]{0,12}?(?:人民币|¥|￥)?\s*([零〇一二三四五六七八九壹贰叁肆伍陆柒捌玖两十拾百佰千仟万萬亿億]+)\s*(?:元|圆)/;

  function percentMoney(text) {
    const m = /(?:支付|付款)[^。\n%]{0,16}?(\d+(?:\.\d+)?)%[（(]\s*(\d[\d,]*(?:\.\d+)?)\s*(万元|元)[）)]/.exec(String(text || ""));
    return m ? moneyValue(m[2], m[3]) : null;
  }

  function moneyFromCn(text, re) {
    const m = re.exec(String(text || ""));
    if (!m) return null;
    const n = chineseNumber(m[1]);
    return n > 0 ? n : null;
  }

  function firstCnMoney(text, list) {
    for (let i = 0; i < list.length; i++) {
      const value = moneyFromCn(text, list[i]);
      if (value != null) return value;
    }
    return null;
  }

  function extractMoney(text) {
    let total = extractTotal(text);
    if (total == null) total = firstCnMoney(text, [TOTAL_CN_RE]);
    let monthly = filteredMoney(text, [MONTHLY_RE, MONTHLY_UNIT_RE]);
    if (monthly == null) monthly = firstCnMoney(text, [MONTHLY_CN_RE]);
    let first = filteredMoney(text, [FIRST_TOTAL_RE, FIRST_LABEL_RE, FIRST_UNIT_RE]);
    if (first == null) first = firstCnMoney(text, [FIRST_CN_RE]);
    return {
      total,
      monthly,
      first,
      percent: percentMoney(text),
    };
  }

  function extractNote(text, info) {
    const src = String(text || "");
    const parts = [];
    if (info.startFromSign) parts.push("开始日期按签订日期带入");
    if (info.endDerived) parts.push("到期日期按期限推算");
    const depositMatch =
      /((?:合作|履约|租赁|装修)?(?:押金|保证金))[^。\n，,；;]{0,12}?(?:人民币|¥|￥)\s*(\d[\d,]*(?:\.\d+)?)\s*(万元|元)?/.exec(src) ||
      /((?:合作|履约|租赁|装修)?(?:押金|保证金))[^。\n，,；;]{0,12}?(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/.exec(src);
    if (depositMatch) {
      const deposit = moneyValue(depositMatch[2], depositMatch[3] || "元");
      if (deposit != null) parts.push(`${depositMatch[1]} ${moneyDisplay(deposit)} 元`);
    }
    const rate = /(?:年利率|年化利率)(?:为|是)?\s*([\d.]+)\s*%/.exec(src);
    if (rate) parts.push(`年利率 ${rate[1]}%`);
    const probation = /试用期(?:为|是)?\s*(\d+)\s*(个月|月|年)/.exec(src);
    if (probation) parts.push(`试用期 ${probation[1]}${probation[2]}`);
    const term = /(?:租赁期限|租赁期|租期|合同期限|合同期|合作期限|合作期|借款期限|服务期限|服务期|履行期限|聘用期限|项目期限|有效期)(?:为|是|共|计|[:：])?\s*(\d{1,3}|[零〇一二三四五六七八九十两]+)\s*(年|个月|月)/.exec(src);
    if (term) {
      const count = parseCount(term[1]);
      if (count) parts.push(`期限 ${count}${term[2]}`);
    }
    if (!term) {
      const span = /(?:为期|期限为|共计?|总计)\s*(?:为|是)?\s*([0-9]+|[零〇一二三四五六七八九十两]+)\s*(个月|年)/.exec(src);
      const count = span ? parseCount(span[1]) : 0;
      if (count) parts.push(`期限 ${count}${span[2]}`);
    }
    const freeRent =
      /(\d+)\s*(日|天|个月|月)\s*(?:装修)?免租期/.exec(src) ||
      /(?:装修)?免租期(?:为|是)?\s*(\d+)\s*(日|天|个月|月)/.exec(src);
    if (freeRent) parts.push(`装修免租期 ${freeRent[1]}${freeRent[2]}`);
    const noncompete = /竞业(?:限制|禁止)(?:期限|期间)(?:为|是)?[^。\n]{0,20}?(\d+)\s*(个月|月|年)/.exec(src);
    if (noncompete) parts.push(`竞业限制 ${noncompete[1]}${noncompete[2]}`);
    const autoRenew = /自动(?:续期|续约|展期)(?:为|是)?\s*(\d+)\s*(年|个月|月)/.exec(src);
    if (autoRenew) {
      const renewTimes = /自动(?:续期|续约|展期)(?:次数)?(?:不超过|最多|上限为?)?\s*(\d+)\s*次/.exec(src);
      parts.push(`自动续期 ${autoRenew[1]}${autoRenew[2]}${renewTimes ? `，最多${renewTimes[1]}次` : ""}`);
    }
    const guarantee = /保证期间(?:为|是)?[^。\n]{0,30}?(\d+)\s*(个月|月|年)/.exec(src);
    if (guarantee) parts.push(`保证期间 ${guarantee[1]}${guarantee[2]}`);
    const prepay = /提前(?:还款|偿还|还贷)[^。\n]{0,40}?(\d+(?:\.\d+)?)\s*%/.exec(src);
    if (prepay) parts.push(`提前还款补偿 ${prepay[1]}%`);
    const opsAfter = /((?:首年|第一年)?\s*(?:运维期|质保期|保修期|质量保证期|售后服务期))\s*自([^，。；;\n]{1,30}?)起(?:计算|算)?\s*[，,]?\s*期限(?:为|是)?\s*(\d+)\s*(个月|月|年)/.exec(src);
    const opsBefore = opsAfter
      ? null
      : /((?:首年|第一年)?\s*(?:运维期|质保期|保修期|质量保证期|售后服务期))\s*(?:为|是)?\s*(\d+)\s*(个月|月|年)\s*[，,]?\s*自([^，。；;\n]{1,30}?)起(?:计算|算)?/.exec(src);
    if (opsAfter) {
      parts.push(`${opsAfter[1].replace(/\s+/g, "")}自${opsAfter[2]}起计算，期限${opsAfter[3]}${opsAfter[4]}`);
    } else if (opsBefore) {
      parts.push(`${opsBefore[1].replace(/\s+/g, "")}${opsBefore[2]}${opsBefore[3]}，自${opsBefore[4]}起计算`);
    }
    if (info.schedule) parts.push(info.schedule);
    if (/含税/.test(src)) parts.push("含税");
    const split = /甲方[^。\n]{0,12}?享有\s*(\d+)%[^。\n]{0,20}?乙方[^。\n]{0,12}?享有\s*(\d+)%/.exec(src);
    if (split) parts.push(`分成 ${split[1]}%/${split[2]}%`);
    return parts.join("；").slice(0, 300);
  }

  /** 按“起始日 + 期限，起始日计入”推算到期日：2026-12-01 起 3 年 → 2029-11-30。 */
  function endFromDuration(iso, months) {
    const p = String(iso).split("-").map(Number);
    const total = p[0] * 12 + (p[1] - 1) + months;
    const y = Math.floor(total / 12);
    const m = total % 12;
    const last = new Date(y, m + 1, 0).getDate();
    if (p[2] > last) return `${y}-${pad(m + 1)}-${pad(last)}`; // 到期月无对应日 → 取月末
    const dt = new Date(y, m, p[2], 12, 0, 0, 0);
    dt.setDate(dt.getDate() - 1);
    return isoFromDate(dt);
  }

  function extractDraft(text, options) {
    const src = String(text || "");
    const opts = options || {};
    const contractType = opts.contractType || "";
    const stance = opts.stance || "neutral";
    const parties = extractParties(src);
    const money = extractMoney(src);
    const term = extractTerm(src);
    const payment = extractPayment(src, opts.now);
    const signDate = extractSignDate(src);
    let startDate = term.start;
    let startFromSign = false;
    if (!startDate && signDate) {
      startDate = signDate;
      startFromSign = true;
    }
    let endDate = term.end;
    let endDerived = false;
    // 合同只写了“期限 3 年 / 24 个月”而没有截止日时，按起始日推算到期日。
    if (!endDate && startDate && term.durationMonths) {
      endDate = endFromDuration(startDate, term.durationMonths);
      endDerived = true;
    }
    const amount = money.total != null
      ? String(money.total)
      : money.monthly != null
        ? `${moneyDisplay(money.monthly)}/月`
        : "";
    const paymentAmount = money.monthly != null
      ? String(money.monthly)
      : money.first != null
        ? String(money.first)
        : money.percent != null
          ? String(money.percent)
          : "";
    // 合同已经到期时，不再提示一个到期日之后的付款节点。
    const paymentDate = payment.date && endDate && payment.date > endDate ? "" : payment.date;
    return {
      counterparty: pickCounterparty(parties, stance, contractType),
      sender: pickSender(parties, stance, contractType),
      amount,
      startDate,
      endDate,
      renewalDate: "",
      paymentDate,
      paymentAmount,
      payments: paymentDate
        ? [{ id: "auto", date: paymentDate, amount: paymentAmount, note: "" }]
        : [],
      note: extractNote(src, { startFromSign, endDerived, schedule: payment.schedule }),
    };
  }

  WB.Ledger = {
    STATUSES,
    REMIND_DAYS,
    parseDate,
    daysUntil,
    formatDate,
    countdown,
    countdownShort,
    statusClass,
    reminders,
    payments,
    nextPayment,
    createId,
    createPaymentId,
    buildICS,
    buildCSV,
    extractDraft,
  };
})(globalThis);
