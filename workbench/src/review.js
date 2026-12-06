/* 人工复核状态：纯逻辑，可在 Node 中直接测试 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const STATUSES = [
    { key: "pending", label: "待复核" },
    { key: "confirmed", label: "已确认" },
    { key: "revised", label: "已修改" },
    { key: "ignored", label: "忽略" },
  ];
  const BY_KEY = {};
  STATUSES.forEach((item) => { BY_KEY[item.key] = item; });

  function normalizeStatus(value) {
    return BY_KEY[value] ? value : "pending";
  }

  function statusLabel(value) {
    return BY_KEY[normalizeStatus(value)].label;
  }

  function findingKey(finding) {
    const f = finding || {};
    const rule = String(f.rule_id || "");
    const index = Number(f.clause_index) || 0;
    const text = String(f.clause_text || "").replace(/\s+/g, " ").trim().slice(0, 120);
    return (rule + "|" + index + "|" + text).slice(0, 240);
  }

  function counts(findings, statusMap) {
    const out = { pending: 0, confirmed: 0, revised: 0, ignored: 0, total: 0, done: 0 };
    (Array.isArray(findings) ? findings : []).forEach((finding) => {
      const status = normalizeStatus(statusMap && statusMap[findingKey(finding)]);
      out.total += 1;
      out[status] += 1;
      if (status !== "pending") out.done += 1;
    });
    return out;
  }

  function summaryText(value) {
    const c = value || counts([], {});
    return `已处理 ${c.done}/${c.total} · 待复核 ${c.pending}`;
  }

  WB.Review = { STATUSES, normalizeStatus, statusLabel, findingKey, counts, summaryText };
})(globalThis);
