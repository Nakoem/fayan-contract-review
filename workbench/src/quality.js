/* 审查质量摘要 / 审查轨迹：纯逻辑，可在 Node 中直接测试 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const STEPS = [
    { key: "extract", label: "抽取条款" },
    { key: "retrieve", label: "匹配规则与法规" },
    { key: "eval", label: "风险评估" },
    { key: "review", label: "质量复核" },
    { key: "report", label: "生成报告" },
  ];

  const TYPE_LABEL = {
    scoring: "评分",
    basis: "法条",
    coverage: "覆盖",
    consistency: "一致性",
    review: "复核",
  };

  function duration(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n < 0) return "—";
    if (n < 1000) return Math.round(n) + "ms";
    return (n / 1000).toFixed(1) + "s";
  }

  function reviewDetail(result, review, skipped) {
    if (result && result.reEvaluated) return "发现异常，已自动重评 1 轮";
    if (review && review.passed === false) return "复核未通过，建议人工复核";
    if (skipped) {
      return skipped === "time_budget"
        ? "长合同，已跳过 LLM 复核"
        : "LLM 复核跳过，本地校验已完成";
    }
    return "复核通过";
  }

  function summary(result) {
    const r = result || {};
    const timings = r.timings && typeof r.timings === "object" ? r.timings : {};
    const clauses = Array.isArray(r.clauses) ? r.clauses : [];
    const findings = Array.isArray(r.findings) ? r.findings : [];
    const rules = Array.isArray(r.matchedRules) ? r.matchedRules : [];
    const regs = Array.isArray(r.regSnippets) ? r.regSnippets : [];
    const local = Array.isArray(r.localIssues) ? r.localIssues : [];
    const review = r.review && typeof r.review === "object" ? r.review : {};
    const reviewIssues = Array.isArray(review.issues) ? review.issues : [];
    const skipped = r.reviewSkipped || review.skipped || "";
    const counts = r.counts && typeof r.counts === "object"
      ? {
          high: Number(r.counts.high) || 0,
          mid: Number(r.counts.mid) || 0,
          low: Number(r.counts.low) || 0,
        }
      : { high: 0, mid: 0, low: 0 };

    let tone = "low";
    let status = "复核通过";
    if (review.passed === false && !r.reEvaluated) {
      tone = "high";
      status = "复核未通过";
    } else if (r.reEvaluated) {
      tone = "mid";
      status = "已重评 1 轮";
    } else if (local.length) {
      tone = "mid";
      status = "本地校验 " + local.length + " 项提示";
    } else if (skipped) {
      tone = "low";
      status = "本地校验通过";
    }

    const note = [
      skipped
        ? "LLM 复核已跳过"
        : reviewIssues.length
          ? "模型复核 " + reviewIssues.length + " 条意见"
          : "模型复核无异常",
      local.length ? "本地校验 " + local.length + " 项提示" : "本地校验通过",
    ].join(" · ");

    const details = {
      extract: clauses.length + " 条",
      retrieve: rules.length + " 条规则 · " + regs.length + " 段法规",
      eval: findings.length + " 条风险",
      review: reviewDetail(r, review, skipped),
      report: r.reportHtml ? "报告已生成" : "报告缺失",
    };

    const steps = STEPS.map((step) => {
      const raw = Number(timings[step.key]);
      const ms = Number.isFinite(raw) && raw >= 0 ? raw : null;
      return {
        key: step.key,
        label: step.label,
        detail: details[step.key],
        ms,
      };
    });

    const issues = [];
    reviewIssues.forEach((item) => {
      if (!item || typeof item !== "object") return;
      issues.push({
        source: "模型复核",
        type: TYPE_LABEL[item.type] || "复核",
        severity: item.severity || "",
        text: String(item.description || "").trim(),
        suggestion: String(item.suggestion || "").trim(),
      });
    });
    local.forEach((item) => {
      if (!item || typeof item !== "object") return;
      issues.push({
        source: "本地校验",
        type: TYPE_LABEL[item.type] || "校验",
        severity: item.severity || "",
        text: String(item.description || "").trim(),
        suggestion: String(item.suggestion || "").trim(),
      });
    });

    return {
      tone,
      status,
      note,
      counts,
      steps,
      hasTrace: steps.some((step) => step.ms != null),
      facts: {
        rules: rules.length,
        regs: regs.length,
        checks: local.length,
        time: duration(timings.total),
      },
      issues,
      rules: rules.map((rule) => ({
        id: String((rule && rule.id) || ""),
        name: String((rule && rule.name) || (rule && rule.id) || "未命名规则"),
        level: String((rule && rule.level) || ""),
        basis: String((rule && rule.basis) || ""),
      })),
      reviewIssues: reviewIssues.length,
      localIssues: local.length,
      duration: duration(timings.total),
      totalMs: Number.isFinite(Number(timings.total)) ? Number(timings.total) : null,
      score: r.score == null ? null : Number(r.score),
      reEvaluated: !!r.reEvaluated,
      skipped: skipped || "",
    };
  }

  WB.Quality = { summary, duration };
})(globalThis);
