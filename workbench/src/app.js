/* 合同工作台 · UI 逻辑 */
(function (root) {
  const WB = (root.WB = root.WB || {});
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = WB.escapeHtml;

  const ICONS = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>',
    review: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><circle cx="11" cy="13" r="3"/><path d="M13.2 15.2 16 18"/>',
    ledger: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10M15 10v10"/>',
    document: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/>',
    template: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/><path d="M13 13h5M13 16h5"/>',
    compare: '<path d="M4 7h16M4 17h16"/><path d="m8 4-4 3 4 3M16 14l4 3-4 3"/>',
    clause: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    rules: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5"/><path d="m3 12 1.5 1.5L7 11"/><path d="m3 18 1.5 1.5L7 17"/>',
    settings: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="17" r="2"/>',
    export: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
    upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 8.5h16"/><circle cx="16" cy="13.5" r="1.2"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="m13.5 5.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
    assistant: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4H5.5A1.5 1.5 0 0 1 4 14.5z"/><path d="M8 9h8M8 12h5"/>',
    approval: '<path d="M12 3l7 3v6c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-4 3.2-6 7-6s6.2 2 7 6"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  };

  const STEPS = [
    { n: 1, label: "抽取" },
    { n: 2, label: "法条" },
    { n: 3, label: "评估" },
    { n: 4, label: "复核" },
    { n: 5, label: "报告" },
  ];

  const RUNNING_TITLES = {
    1: "正在读取合同条款……",
    2: "正在匹配法条……",
    3: "正在逐条评估风险……",
    4: "正在复核分析质量……",
    5: "正在生成报告……",
  };

  const TYPE_KEYWORDS = {
    房屋租赁合同: ["租赁", "出租", "承租", "押金", "房东", "房租", "房屋"],
    劳动合同: ["劳动合同", "用人单位", "劳动者", "试用期", "工资", "社保", "竞业限制"],
    买卖合同: ["买卖合同", "买方", "卖方", "交货", "验收", "货款", "定金"],
    服务合同: ["服务合同", "委托方", "服务方", "服务费", "交付物", "验收标准"],
    合作协议: ["合作协议", "合作方", "利润分配", "分成", "退出", "出资"],
    借款合同: ["借款", "出借", "借款人", "利息", "利率", "还款", "担保"],
  };

  const LEVEL_RANK = { 高: 3, 中: 2, 低: 1 };
  const LEVEL_MARK = { 高: "mark-square", 中: "mark-diamond", 低: "mark-ring" };
  const LEVEL_CLS = { 高: "high", 中: "mid", 低: "low" };

  const state = {
    settings: null,
    lastResult: null,
    lastContractText: "",
    running: false,
    parsingFile: false,
    abort: null,
    ocrPending: null,
    ocrBusy: false,
    ocrAbort: null,
    clauseFilter: "房屋租赁合同",
    lawQuery: "",
    lawCategory: "全部",
    reportTab: "list",
    hintTimer: null,
    recommendTimer: null,
    history: [],
    historyQuery: "",
    homeTab: "reviews",
    ledger: [],
    ledgerStatus: "全部",
    ledgerType: "全部类型",
    editingLedgerId: null,
    attachmentCounts: {},
    attachmentFilter: "all",
    reviewStatus: {},
    reviewStatusFilter: "all",
    reviewStatusToken: 0,
    partyQuery: "",
    partyOpen: "",
    lastReviewId: null,
    ruleFilter: "全部",
    ruleStatus: "全部状态",
    ruleQuery: "",
    docSource: "",
    docType: "demand",
    docFindings: [],
    docData: null,
    docSourceFilled: false,
    docBusy: false,
    savedDocs: [],
    docSaveTimer: null,
    docSwitchToken: 0,
    templateKey: "lease",
    templateValues: {},
    templateText: "",
    templateManual: false,
    compareOldSource: "manual",
    compareNewSource: "manual",
    compareOldResult: null,
    compareNewResult: null,
    compareOldTitle: "",
    compareNewTitle: "",
    compareResult: null,
    currentView: "review",
    assistantTemplate: "",
    assistantThread: [],
    assistantBusy: false,
    assistantWriteMode: false,
    assistantContextKeys: [],
    assistantContexts: [],
    assistantExcluded: {},
    assistantFulltext: false,
    assistantLastPrompt: "",
    assistantLastQuestion: "",
    assistantMaskMap: null,
    assistantAskToken: 0,
    pendingApprovals: [],
    approvalLog: [],
    approvalUndo: null,
    approvalBusy: false,
  };

  const ui = {};
  let beamMark = null;
  let beamResizeTimer = null;
  let sidebarClockTimer = null;

  document.addEventListener("DOMContentLoaded", boot);

  async function boot() {
    cacheUI();
    injectIcons();
    const screen = $("#auth-screen");
    const error = $("#auth-error");
    if (WB.AuthUI) {
      try {
        return await WB.AuthUI.mount({ onAuthenticated: initWorkbench });
      } catch (err) {
        if (screen) screen.classList.remove("hidden");
        if (error) {
          error.textContent = "登录模块初始化失败，请刷新页面重试";
          error.classList.remove("hidden");
        }
        return;
      }
    }
    // 登录模块缺失时失败关闭，绝不绕过入口锁直接加载业务数据。
    if (screen) screen.classList.remove("hidden");
    if (error) {
      error.textContent = "登录模块未加载，请重新构建后再打开";
      error.classList.remove("hidden");
    }
  }

  async function initWorkbench() {
    state.settings = await WB.loadSettings();
    const [history, ledger] = await Promise.all([WB.listReviews(), WB.listLedger()]);
    state.history = history;
    state.ledger = ledger;
    await refreshAttachmentCounts();
    await loadDocDrafts();
    try { state.approvalLog = await WB.listApprovalLog(); }
    catch (e) { state.approvalLog = []; }
    if (WB.RuleStore) {
      try { await WB.RuleStore.load(); } catch (e) { /* 保留内置默认规则 */ }
      WB.RuleStore.onRemoteChange = refreshRulesFromStorage;
    }
    populateTypes();
    populateProviders();
    populateLedgerOptions();
    populateRuleOptions();
    populateDocTypes();
    populateDocSources();
    renderTemplates();
    renderCompareSources();
    renderRuleMeta();
    renderSamples();
    renderClauseFilters();
    renderClauses();
    renderAssistantTemplates();
    updateApprovalBadge();
    bindEvents();
    startSidebarClock();
    updateModelStatus();

    const saved = await WB.loadCurrent();
    if (saved && saved.result && saved.contractText) {
      state.lastReviewId = saved.reviewId || null;
      ui.input.value = saved.contractText;
      updateCharCount();
      if (saved.contractType) setType(saved.contractType, false);
      showResult(saved.result, saved.contractText);
      toast("已恢复上次审查结果");
    } else {
      showEmpty();
    }
    root.__WB_READY__ = true;
  }

  function cacheUI() {
    ui.typeSelect = $("#contract-type");
    ui.reviewType = $("#review-type");
    ui.stanceSelect = $("#review-stance");
    ui.stanceHint = $("#stance-hint");
    ui.modelStatus = $("#model-status");
    ui.modelStatusText = $("#model-status-text");
    ui.input = $("#contract-input");
    ui.charCount = $("#char-count");
    ui.typeHint = $("#type-hint");
    ui.fileBtn = $("#btn-file");
    ui.fileInput = $("#file-input");
    ui.fileStatus = $("#file-status");
    ui.btnOcr = $("#btn-ocr");
    ui.btnOcrCancel = $("#btn-ocr-cancel");
    ui.sampleRow = $("#sample-row");
    ui.empty = $("#review-empty");
    ui.running = $("#review-running");
    ui.result = $("#review-result");
    ui.error = $("#review-error");
    ui.runningTitle = $("#running-title");
    ui.runningDetail = $("#running-detail");
    ui.pipeline = $("#pipeline");
    ui.pipelineResult = $("#pipeline-result");
    ui.resultStats = $("#result-stats");
    ui.reviewQuality = $("#review-quality");
    ui.contractView = $("#contract-view");
    ui.riskList = $("#risk-list");
    ui.riskReviewBar = $("#risk-review-bar");
    ui.riskStatusFilter = $("#risk-status-filter");
    ui.riskReviewSummary = $("#risk-review-summary");
    ui.riskCount = $("#risk-count");
    ui.reportView = $("#report-view");
    ui.clauseFilters = $("#clause-filters");
    ui.clauseList = $("#clause-list");
    ui.lawFilters = $("#law-filters");
    ui.lawSearch = $("#law-search");
    ui.lawList = $("#law-list");
    ui.ruleFilters = $("#rule-filters");
    ui.ruleList = $("#rule-list");
    ui.ruleSummary = $("#rule-summary");
    ui.ruleMeta = $("#rules-law-meta");
    ui.ruleSearch = $("#rule-search");
    ui.ruleStatusFilter = $("#rule-status-filter");
    ui.ruleType = $("#rule-type");
    ui.ruleLevel = $("#rule-level");
    ui.ruleName = $("#rule-name");
    ui.ruleKeywords = $("#rule-keywords");
    ui.ruleCondition = $("#rule-condition");
    ui.ruleBasis = $("#rule-basis");
    ui.ruleAdvice = $("#rule-advice");
    ui.ruleId = $("#rule-id");
    ui.ruleForm = $("#rule-form");
    ui.ruleFormTitle = $("#rule-form-title");
    ui.ruleFormNote = $("#rule-form-note");
    ui.ruleDrawer = $("#rule-drawer");
    ui.ruleBackdrop = $("#rule-backdrop");
    ui.ruleAdd = $("#btn-rule-add");
    ui.ruleReset = $("#btn-rule-reset");
    ui.rulePackExport = $("#btn-rule-pack-export");
    ui.rulePackImport = $("#btn-rule-pack-import");
    ui.rulePackInput = $("#rule-pack-input");
    ui.topbar = $("#topbar");
    ui.homeStats = $("#home-stats");
    ui.homeGreetingBlock = $("#home-greeting-block");
    ui.homeGreeting = $("#home-greeting");
    ui.homeSub = $("#home-sub");
    ui.sidebarSearch = $("#sidebar-search");
    ui.sidebarSearchClear = $("#sidebar-search-clear");
    ui.homeIcs = $("#btn-home-ics");
    ui.homeTabs = $$(".home-tab");
    ui.homeReviewTools = $("#home-review-tools");
    ui.homeContractTools = $("#home-contract-tools");
    ui.homeReviewsPane = $("#home-reviews-pane");
    ui.homeContractsPane = $("#home-contracts-pane");
    ui.homeContractsHead = $("#home-contracts-head");
    ui.homeContractsList = $("#home-contracts-list");
    ui.homeLedgerAll = $("#btn-home-ledger-all");
    ui.contractsSearch = $("#contracts-search");
    ui.historyList = $("#history-list");
    ui.historySearch = $("#history-search");
    ui.historyClear = $("#btn-history-clear");
    ui.homeReview = $("#btn-home-review");
    ui.homeLedger = $("#btn-home-ledger");
    ui.homeReminders = $("#home-reminder-list");
    ui.ledgerList = $("#ledger-list");
    ui.ledgerFilters = $("#ledger-filters");
    ui.ledgerSearch = $("#ledger-search");
    ui.ledgerTypeFilter = $("#ledger-type-filter");
    ui.ledgerSummary = $("#ledger-summary");
    ui.ledgerTableCount = $("#ledger-table-count");
    ui.ledgerDatesSub = $("#ledger-dates-sub");
    ui.ledgerDatesList = $("#ledger-dates-list");
    ui.ledgerAdd = $("#btn-ledger-add");
    ui.ledgerIcs = $("#btn-ledger-ics");
    ui.ledgerCsv = $("#btn-ledger-csv");
    ui.ledgerParties = $("#btn-ledger-parties");
    ui.partyDrawer = $("#party-drawer");
    ui.partyBackdrop = $("#party-backdrop");
    ui.partyList = $("#party-list");
    ui.partySearch = $("#party-search");
    ui.partySummary = $("#party-summary");
    ui.btnCloseParty = $("#btn-close-party");
    ui.ledgerDrawer = $("#ledger-drawer");
    ui.ledgerBackdrop = $("#ledger-backdrop");
    ui.ledgerForm = $("#ledger-form");
    ui.ledgerFormTitle = $("#ledger-form-title");
    ui.ledgerTitle = $("#ledger-title");
    ui.ledgerType = $("#ledger-type");
    ui.ledgerStatus = $("#ledger-status");
    ui.ledgerCounterparty = $("#ledger-counterparty");
    ui.ledgerAmount = $("#ledger-amount");
    ui.ledgerStart = $("#ledger-start");
    ui.ledgerEnd = $("#ledger-end");
    ui.ledgerRenewal = $("#ledger-renewal");
    ui.ledgerPayments = $("#ledger-payments");
    ui.btnAddPayment = $("#btn-add-payment");
    ui.ledgerAttachments = $("#ledger-attachments");
    ui.attachmentFilter = $("#attachment-filter");
    ui.attachmentSummary = $("#attachment-summary");
    ui.btnAddAttachment = $("#btn-add-attachment");
    ui.attachmentInput = $("#attachment-input");
    ui.ledgerNote = $("#ledger-note");
    ui.ledgerReviewId = $("#ledger-review-id");
    ui.docSource = $("#doc-source");
    ui.docType = $("#doc-type");
    ui.docSavedSelect = $("#doc-saved-select");
    ui.btnDocSavedOpen = $("#btn-doc-saved-open");
    ui.btnDocSavedDelete = $("#btn-doc-saved-delete");
    ui.docSender = $("#doc-sender");
    ui.docCounterparty = $("#doc-counterparty");
    ui.docAmount = $("#doc-amount");
    ui.docDueDate = $("#doc-due-date");
    ui.docDemandDate = $("#doc-demand-date");
    ui.docDueLabel = $("#doc-due-label");
    ui.docDemandLabel = $("#doc-demand-label");
    ui.docFacts = $("#doc-facts");
    ui.docFactsLabel = $("#doc-facts-label");
    ui.docClauseList = $("#doc-clause-list");
    ui.docFormNote = $("#doc-form-note");
    ui.docMeta = $("#doc-meta");
    ui.docEmpty = $("#doc-empty");
    ui.docDraft = $("#doc-draft");
    ui.docStatus = $("#doc-status");
    ui.btnDocGenerate = $("#btn-doc-generate");
    ui.btnDocCopy = $("#btn-doc-copy");
    ui.btnDocExport = $("#btn-doc-export");
    ui.templateList = $("#template-list");
    ui.templateFormWrap = $("#template-form-wrap");
    ui.templateFormTitle = $("#template-form-title");
    ui.templateFormDesc = $("#template-form-desc");
    ui.templateFields = $("#template-fields");
    ui.btnTemplateGenerate = $("#btn-template-generate");
    ui.templateMeta = $("#template-meta");
    ui.templateEmpty = $("#template-empty");
    ui.templateText = $("#template-text");
    ui.templateStatus = $("#template-status");
    ui.btnTemplateCopy = $("#btn-template-copy");
    ui.btnTemplateExport = $("#btn-template-export");
    ui.btnTemplateReview = $("#btn-template-review");
    ui.compareOldSource = $("#compare-old-source");
    ui.compareNewSource = $("#compare-new-source");
    ui.compareOldText = $("#compare-old-text");
    ui.compareNewText = $("#compare-new-text");
    ui.compareOldMeta = $("#compare-old-meta");
    ui.compareNewMeta = $("#compare-new-meta");
    ui.btnCompareOldFile = $("#btn-compare-old-file");
    ui.btnCompareNewFile = $("#btn-compare-new-file");
    ui.compareOldFile = $("#compare-old-file");
    ui.compareNewFile = $("#compare-new-file");
    ui.compareOnlyChanged = $("#compare-only-changed");
    ui.btnCompareRun = $("#btn-compare-run");
    ui.btnCompareExport = $("#btn-compare-export");
    ui.compareStatus = $("#compare-status");
    ui.compareEmpty = $("#compare-empty");
    ui.compareOutput = $("#compare-output");
    ui.assistantTemplates = $("#assistant-templates");
    ui.assistantQuestion = $("#assistant-question");
    ui.assistantAllowWrite = $("#assistant-allow-write");
    ui.assistantWriteChip = $("#assistant-write-chip");
    ui.assistantWriteTarget = $("#assistant-write-target");
    ui.btnAssistantExitWrite = $("#btn-assistant-exit-write");
    ui.assistantFulltext = $("#assistant-fulltext");
    ui.assistantFulltextNote = $("#assistant-fulltext-note");
    ui.btnAssistantAsk = $("#btn-assistant-ask");
    ui.btnAssistantClear = $("#btn-assistant-clear");
    ui.assistantContext = $("#assistant-context");
    ui.assistantThread = $("#assistant-thread");
    ui.assistantEmpty = $("#assistant-empty");
    ui.assistantNoKey = $("#assistant-nokey");
    ui.btnAssistantPrompt = $("#btn-assistant-prompt");
    ui.assistantPaste = $("#assistant-paste");
    ui.assistantPromptPreview = $("#assistant-prompt-preview");
    ui.assistantPasteInput = $("#assistant-paste-input");
    ui.btnAssistantUsePaste = $("#btn-assistant-use-paste");
    ui.assistantStatus = $("#assistant-status");
    ui.assistantContextPreview = $("#assistant-context-preview");
    ui.btnAssistantRegenerate = $("#btn-assistant-regenerate");
    ui.btnAssistantCopy = $("#btn-assistant-copy");
    ui.btnAssistantExport = $("#btn-assistant-export");
    ui.approvalBadge = $("#approval-badge");
    ui.approvalSummary = $("#approval-summary");
    ui.approvalPending = $("#approval-pending");
    ui.approvalHistoryCount = $("#approval-history-count");
    ui.approvalHistory = $("#approval-history");
    ui.btnApprovalReview = $("#btn-approval-review");
    ui.drawer = $("#settings-drawer");
    ui.backdrop = $("#settings-backdrop");
    ui.traceDrawer = $("#trace-drawer");
    ui.traceBackdrop = $("#trace-backdrop");
    ui.traceSub = $("#trace-sub");
    ui.traceBody = $("#trace-body");
    ui.toast = $("#toast");
    ui.errorTitle = $("#error-title");
    ui.errorDetail = $("#error-detail");
  }

  function iconSvg(name) {
    const paths = ICONS[name];
    if (!paths) return "";
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function injectIcons() {
    $$("[data-icon]").forEach((el) => {
      const svg = iconSvg(el.dataset.icon);
      if (!svg) return;
      el.innerHTML = svg;
      el.classList.add("icon");
    });
  }

  function startSidebarClock() {
    const timeEl = $("#sidebar-time");
    const dateEl = $("#sidebar-date");
    if (!timeEl || !dateEl) return;
    const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    const pad = (n) => String(n).padStart(2, "0");
    if (sidebarClockTimer) clearTimeout(sidebarClockTimer);
    const tick = () => {
      const now = new Date();
      timeEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      dateEl.textContent = `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日 ${weekdays[now.getDay()]}`;
      sidebarClockTimer = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
  }

  // ═════════════ 初始化数据 ═════════════

  function populateTypes() {
    const options = WB.CONTRACT_TYPES.map(
      (t) => `<option value="${esc(t)}">${esc(t)}</option>`
    ).join("");
    ui.typeSelect.innerHTML = options;
    if (ui.reviewType) ui.reviewType.innerHTML = options;
    setType(state.settings.contractType || WB.CONTRACT_TYPES[0], false);
  }

  function populateStances(type) {
    const t = type || state.settings.contractType;
    if (!ui.stanceSelect) return;
    const roles = Object.prototype.hasOwnProperty.call(WB.STANCES, t) ? WB.STANCES[t] : [];
    const options = [{ key: "neutral", label: "中立（双方）" }].concat(roles);
    const current = state.settings.stance || "neutral";
    const valid = options.some((r) => r.key === current);
    const value = valid ? current : "neutral";
    ui.stanceSelect.innerHTML = options
      .map((r) => `<option value="${esc(r.key)}">${esc(r.label)}</option>`)
      .join("");
    ui.stanceSelect.value = value;
    state.settings.stance = value;
    updateStanceHint(t);
  }

  function updateStanceHint(type) {
    if (!ui.stanceHint) return;
    const label = WB.stanceLabel(type || state.settings.contractType, state.settings.stance);
    ui.stanceHint.textContent =
      state.settings.stance === "neutral"
        ? "按双方公平性审查，不偏向任何一方"
        : `站在${label}一侧，优先看对我方不利的条款`;
  }

  function setType(type, persist) {
    if (!WB.CONTRACT_TYPES.includes(type)) return;
    ui.typeSelect.value = type;
    if (ui.reviewType) ui.reviewType.value = type;
    state.settings.contractType = type;
    populateStances(type);
    if (persist !== false) WB.saveSettings(state.settings).catch(() => {});
  }

  function populateLedgerOptions() {
    const types = WB.CONTRACT_TYPES.concat(["其他"]);
    ui.ledgerType.innerHTML = types
      .map((t) => `<option value="${esc(t)}">${esc(t)}</option>`)
      .join("");
    ui.ledgerStatus.innerHTML = WB.Ledger.STATUSES
      .map((s) => `<option value="${esc(s)}">${esc(s)}</option>`)
      .join("");
    if (ui.ledgerTypeFilter) {
      ui.ledgerTypeFilter.innerHTML = ["全部类型"]
        .concat(types)
        .map((t) => `<option value="${esc(t)}">${esc(t)}</option>`)
        .join("");
      ui.ledgerTypeFilter.value = state.ledgerType;
    }
  }

  function populateProviders() {
    const sel = $("#set-provider");
    sel.innerHTML = Object.keys(WB.PROVIDERS).map((k) => {
      const p = WB.PROVIDERS[k];
      return `<option value="${esc(k)}">${esc(p.label)}</option>`;
    }).join("");
  }

  function populateRuleOptions() {
    const types = ["通用"].concat(WB.CONTRACT_TYPES);
    ui.ruleType.innerHTML = types
      .map((t) => `<option value="${esc(t)}">${esc(t)}</option>`)
      .join("");
  }

  function renderSamples() {
    ui.sampleRow.innerHTML = (WB.SAMPLES || []).map(
      (s) => `<button class="sample-chip" type="button" data-sample="${esc(s.key)}">${esc(s.name)}</button>`
    ).join("");
  }

  function renderClauseFilters() {
    const types = WB.CONTRACT_TYPES.concat(["通用"]);
    ui.clauseFilters.innerHTML = types.map((t) => {
      const label = t === "通用" ? "通用" : t.replace("合同", "");
      const active = t === state.clauseFilter ? " active" : "";
      return `<button class="filter-chip${active}" type="button" data-type="${esc(t)}">${esc(label)}</button>`;
    }).join("");
  }

  function renderClauses() {
    const rules = (WB.RULES || [])
      .filter((r) => r.contractType === state.clauseFilter)
      .sort((a, b) => (LEVEL_RANK[b.level] - LEVEL_RANK[a.level]) || a.name.localeCompare(b.name, "zh"));

    if (!rules.length) {
      ui.clauseList.innerHTML = '<p class="clause-empty">这一类暂时没有内置条款。</p>';
      return;
    }

    ui.clauseList.innerHTML = rules.map((r) => {
      const cls = LEVEL_CLS[r.level];
      const mark = LEVEL_MARK[r.level];
      const off = r.enabled === false;
      return `<article class="clause-card ${cls}${off ? " is-off" : ""}">
        <div class="clause-card-head">
          <span class="risk-mark ${mark}"></span>
          <span class="clause-card-name">${esc(r.name)}</span>
          <span class="clause-card-level level-${cls}">${r.level}风险</span>
          ${off ? '<span class="clause-card-level level-off">已停用</span>' : ""}
          ${r.builtin ? "" : '<span class="clause-card-level level-custom">自定义</span>'}
          <span class="clause-card-type">${esc(r.basis)}</span>
        </div>
        <p class="clause-card-condition">${esc(r.condition)}</p>
        <div class="clause-card-basis">关键词：${esc((r.keywords || []).join(" / "))}</div>
        <div class="clause-card-advice"><b>替代写法</b>${esc(r.advice)}</div>
      </article>`;
    }).join("");
  }

  // ═════════════ 法条速查 ═════════════

  const LAW_CAT_CLS = { 法规: "statute", 判例: "case", 地方: "local", 税务: "tax", 新规: "web" };

  function lawHighlight(text, query) {
    const raw = String(text || "");
    const q = String(query || "").trim();
    if (!q) return esc(raw);
    const lower = raw.toLowerCase();
    const target = q.toLowerCase();
    let out = "";
    let from = 0;
    while (from < raw.length) {
      const pos = lower.indexOf(target, from);
      if (pos < 0) {
        out += esc(raw.slice(from));
        break;
      }
      out += esc(raw.slice(from, pos)) + "<mark>" + esc(raw.slice(pos, pos + q.length)) + "</mark>";
      from = pos + q.length;
    }
    return out;
  }

  function renderLawFilters() {
    if (!ui.lawFilters) return;
    const counts = WB.lawCategoryCounts ? WB.lawCategoryCounts() : { 全部: 0 };
    ui.lawFilters.innerHTML = WB.LAW_CATEGORIES.map((cat) => {
      const active = cat === state.lawCategory ? " active" : "";
      return `<button class="filter-chip${active}" type="button" data-law-cat="${esc(cat)}">${esc(cat)} ${counts[cat] || 0}</button>`;
    }).join("");
  }

  function lawCardHTML(result, index) {
    const doc = result.doc;
    const open = Boolean(state.lawQuery.trim()) && index === 0;
    return `<details class="law-card"${open ? " open" : ""}>
      <summary>
        <span class="law-cat ${LAW_CAT_CLS[doc.category] || ""}">${esc(doc.category)}</span>
        <span class="law-main"><b>${esc(doc.title)}</b><em>${esc(result.snippet)}</em></span>
        <span class="law-toggle">▸</span>
      </summary>
      <div class="law-body">${lawHighlight(doc.text, state.lawQuery)}</div>
    </details>`;
  }

  function renderLaw() {
    if (!ui.lawList) return;
    const results = WB.searchLaw(state.lawQuery, state.lawCategory);
    if (!results.length) {
      const empty = state.lawQuery.trim()
        ? `没有匹配「${esc(state.lawQuery)}」的法规或判例。<br>换一个关键词，或切回「全部」。`
        : "这个分类下暂时没有内容。";
      ui.lawList.innerHTML = `<p class="law-empty">${empty}</p>`;
      return;
    }
    ui.lawList.innerHTML = results.map(lawCardHTML).join("");
  }

  // ═════════════ 审查规则（V1.5） ═════════════

  function renderRuleFilters() {
    if (!ui.ruleFilters) return;
    const types = ["全部"].concat(WB.CONTRACT_TYPES, ["通用"]);
    ui.ruleFilters.innerHTML = types.map((t) => {
      const active = t === state.ruleFilter ? " active" : "";
      const label = t === "全部" ? "全部" : t === "通用" ? "通用" : t.replace("合同", "");
      return `<button class="filter-chip${active}" type="button" data-rule-type="${esc(t)}">${esc(label)}</button>`;
    }).join("");
  }

  function renderRuleMeta() {
    if (!ui.ruleMeta) return;
    const meta = WB.RULES_META;
    if (!meta || !meta.verifiedAt) {
      ui.ruleMeta.innerHTML = "";
      return;
    }
    const sources = (meta.sources || []).map((s) => {
      const version = s.version ? `<em>${esc(s.version)}</em>` : "";
      return `<li><span>${esc(s.name)}</span>${version}</li>`;
    }).join("");
    ui.ruleMeta.innerHTML = `<details>
      <summary>内置规则法条依据核对于 ${esc(meta.verifiedAt)} · ${(meta.sources || []).length} 部现行法规</summary>
      <p>${esc(meta.note || "")}</p>
      <ul>${sources}</ul>
    </details>`;
  }

  function renderRules() {
    if (!ui.ruleList) return;
    const all = WB.RULES || [];
    const q = state.ruleQuery.trim().toLowerCase();
    const rules = all.filter((r) => {
      if (state.ruleFilter !== "全部" && r.contractType !== state.ruleFilter) return false;
      if (state.ruleStatus === "已启用" && !r.enabled) return false;
      if (state.ruleStatus === "已停用" && r.enabled) return false;
      if (!q) return true;
      const hay = [r.name, r.contractType, r.condition, r.basis, r.advice]
        .concat(r.keywords || [])
        .join(" ")
        .toLowerCase();
      return hay.indexOf(q) >= 0;
    });

    const typeOrder = {};
    WB.CONTRACT_TYPES.concat(["通用"]).forEach((t, i) => { typeOrder[t] = i; });
    rules.sort((a, b) => {
      const ta = typeOrder[a.contractType] == null ? 9 : typeOrder[a.contractType];
      const tb = typeOrder[b.contractType] == null ? 9 : typeOrder[b.contractType];
      return ta - tb || (LEVEL_RANK[b.level] - LEVEL_RANK[a.level]) || a.name.localeCompare(b.name, "zh");
    });

    const enabled = all.filter((r) => r.enabled).length;
    const custom = all.filter((r) => !r.builtin).length;
    if (ui.ruleSummary) {
      ui.ruleSummary.textContent =
        `共 ${all.length} 条 · 已启用 ${enabled} · 已停用 ${all.length - enabled} · 内置 ${all.length - custom} · 自定义 ${custom}`;
    }
    if (!rules.length) {
      ui.ruleList.innerHTML = '<p class="clause-empty">没有匹配的规则。</p>';
      return;
    }
    ui.ruleList.innerHTML = rules.map((r) => {
      const cls = LEVEL_CLS[r.level];
      const mark = LEVEL_MARK[r.level];
      const off = r.enabled === false;
      const edited = r.builtin && WB.RuleStore && WB.RuleStore.hasOverride(r.id);
      return `<article class="rule-row level-${cls}${off ? " is-off" : ""}" data-rule-row="${esc(r.id)}">
        <div class="rule-row-main">
          <div class="rule-row-top">
            <span class="risk-mark ${mark}"></span>
            <h3>${esc(r.name)}</h3>
            <span class="clause-card-level level-${cls}">${r.level}风险</span>
            ${r.builtin ? "" : '<span class="rule-tag custom">自定义</span>'}
            ${off ? '<span class="rule-tag off">已停用</span>' : ""}
            ${edited ? '<span class="rule-tag edited">已修改</span>' : ""}
            <span class="rule-type">${esc(r.contractType)}</span>
          </div>
          <p class="rule-condition">${esc(r.condition)}</p>
          <p class="rule-keywords">关键词：<b>${esc((r.keywords || []).join(" / "))}</b></p>
          <p class="rule-basis">${esc(r.basis)}</p>
          <p class="rule-advice"><b>建议</b>${esc(r.advice)}</p>
        </div>
        <div class="rule-actions">
          <label class="rule-switch" title="${off ? "启用规则" : "停用规则"}">
            <input type="checkbox" data-toggle-rule="${esc(r.id)}" ${off ? "" : "checked"} aria-label="${esc((off ? "启用" : "停用") + "规则：" + r.name)}">
            <span class="rule-switch-track" aria-hidden="true"></span>
          </label>
          <button type="button" data-edit-rule="${esc(r.id)}">编辑</button>
          ${r.builtin ? "" : `<button type="button" data-delete-rule="${esc(r.id)}">删除</button>`}
        </div>
      </article>`;
    }).join("");
  }

  function openRuleForm(id) {
    if (!ui.ruleDrawer) return;
    const rule = id ? WB.RuleStore.find(id) : null;
    const defaultType = state.ruleFilter !== "全部"
      ? state.ruleFilter
      : (state.settings && state.settings.contractType) || WB.CONTRACT_TYPES[0];
    ui.ruleFormTitle.textContent = rule ? "编辑规则" : "新增规则";
    ui.ruleId.value = rule ? rule.id : "";
    ui.ruleName.value = rule ? rule.name : "";
    ui.ruleType.value = rule ? rule.contractType : defaultType;
    ui.ruleLevel.value = rule ? rule.level : "中";
    ui.ruleKeywords.value = rule ? (rule.keywords || []).join("、") : "";
    ui.ruleCondition.value = rule ? rule.condition : "";
    ui.ruleBasis.value = rule ? rule.basis : "";
    ui.ruleAdvice.value = rule ? rule.advice : "";
    ui.ruleFormNote.textContent = rule && rule.builtin
      ? "内置规则可以修改和停用，但保留在本机规则库中，不能删除。"
      : "自定义规则只保存在本机浏览器，可随时删除。";
    ui.ruleBackdrop.classList.remove("hidden");
    ui.ruleDrawer.classList.remove("hidden");
    ui.ruleName.focus();
  }

  function closeRuleForm() {
    if (!ui.ruleDrawer) return;
    ui.ruleBackdrop.classList.add("hidden");
    ui.ruleDrawer.classList.add("hidden");
  }

  function ruleErrorToast(res) {
    if (!res) return;
    if (res.reason === "conflict") {
      toast("规则已在其他标签页更新，已载入最新版本", "error");
      if (ui.ruleDrawer && !ui.ruleDrawer.classList.contains("hidden")) closeRuleForm();
      renderRuleFilters();
      renderRules();
      renderClauses();
      return;
    }
    if (res.reason === "limit") {
      toast(`自定义规则已达 ${res.limit || WB.RuleStore.maxCustom} 条上限`, "error");
      return;
    }
    if (res.reason === "invalid") {
      toast(res.message || "规则内容不完整", "error");
      return;
    }
    if (res.reason === "builtin") {
      toast("内置规则不能删除，可以停用");
      return;
    }
    if (res.reason === "missing") {
      toast("规则已不存在，正在刷新列表", "error");
      renderRules();
      refreshRulesFromStorage();
      return;
    }
    toast("规则未保存：浏览器存储不可用", "error");
    renderRules();
  }

  function refreshRulesFromStorage() {
    if (!WB.RuleStore || !WB.RuleStore.refresh) return;
    WB.RuleStore.refresh()
      .then((changed) => {
        if (!changed) return;
        if ($("#view-rules") && !$("#view-rules").classList.contains("hidden")) {
          renderRuleFilters();
          renderRules();
        }
        renderClauses();
        if (ui.ruleDrawer && !ui.ruleDrawer.classList.contains("hidden")) {
          closeRuleForm();
          toast("规则已在其他标签页更新，请重新编辑");
        }
      })
      .catch(() => {});
  }

  async function toggleRule(id, enabled) {
    const res = await WB.RuleStore.setEnabled(id, enabled);
    if (!res.ok) {
      ruleErrorToast(res);
      return;
    }
    renderRules();
    renderClauses();
  }

  async function saveRuleFromForm(e) {
    e.preventDefault();
    const raw = {
      contractType: ui.ruleType.value,
      name: ui.ruleName.value,
      keywords: ui.ruleKeywords.value,
      condition: ui.ruleCondition.value,
      level: ui.ruleLevel.value,
      basis: ui.ruleBasis.value,
      advice: ui.ruleAdvice.value,
    };
    const check = WB.RuleStore.validate(raw);
    if (!check.ok) {
      toast(check.message, "error");
      return;
    }
    const id = ui.ruleId.value;
    const res = id ? await WB.RuleStore.update(id, raw) : await WB.RuleStore.addCustom(raw);
    if (!res.ok) {
      ruleErrorToast(res);
      return;
    }
    closeRuleForm();
    renderRuleFilters();
    renderRules();
    renderClauses();
    toast(id ? "规则已更新" : "规则已新增");
  }

  async function deleteRule(id) {
    const rule = WB.RuleStore.find(id);
    if (!rule) return;
    if (rule.builtin) {
      toast("内置规则不能删除，可以停用");
      return;
    }
    const confirmed = await WB.confirm({
      title: "删除自定义规则？",
      message: `「${rule.name}」删除后无法恢复。`,
      confirmText: "删除",
      tone: "danger",
    });
    if (!confirmed) return;
    const res = await WB.RuleStore.removeCustom(id);
    if (!res.ok) {
      ruleErrorToast(res);
      return;
    }
    renderRuleFilters();
    renderRules();
    renderClauses();
    toast("规则已删除");
  }

  function exportRulePack() {
    if (!WB.RuleStore || !WB.RulePack) return;
    const pack = WB.RuleStore.exportPack("合同工作台规则包");
    downloadText(
      JSON.stringify(pack, null, 2),
      `规则包-${dateStamp()}.json`,
      "application/json"
    );
    toast(`规则包已导出：覆盖 ${Object.keys(pack.overrides).length} 条 · 自定义 ${pack.custom.length} 条`);
  }

  async function importRulePack(file) {
    if (!file) return;
    const input = ui.rulePackInput;
    if (file.size > 2 * 1024 * 1024) {
      toast("规则包超过 2MB，请确认文件是否正确", "error");
      if (input) input.value = "";
      return;
    }
    let pack;
    try {
      pack = WB.RulePack.parse(await file.text());
    } catch (err) {
      toast((err && err.message) || "规则包无法读取", "error");
      if (input) input.value = "";
      return;
    }
    const summary = `覆盖 ${Object.keys(pack.overrides).length} 条 · 自定义 ${pack.custom.length} 条`;
    const confirmed = await WB.confirm({
      title: "导入规则包并合并到本机规则？",
      message: `「${pack.name}」（${summary}）会合并到本机规则，同名内置规则会被覆盖。`,
      confirmText: "继续导入",
      tone: "primary",
    });
    if (!confirmed) {
      if (input) input.value = "";
      return;
    }
    let res;
    try {
      res = await WB.RuleStore.importPack(pack);
    } catch (err) {
      toast((err && err.message) || "规则包导入失败", "error");
      if (input) input.value = "";
      return;
    }
    if (!res.ok) {
      ruleErrorToast(res);
      if (input) input.value = "";
      return;
    }
    renderRuleFilters();
    renderRules();
    renderClauses();
    if (input) input.value = "";
    toast(
      `规则包已导入：覆盖 ${res.overrides} 条 · 自定义 ${res.custom} 条` +
      (res.skipped ? ` · ${res.skipped} 条超出上限未导入` : "")
    );
  }

  async function resetBuiltinRules() {
    const count = Object.keys(WB.RuleStore.state().overrides).length;
    if (!count) {
      toast("内置规则没有被修改过");
      return;
    }
    const confirmed = await WB.confirm({
      title: "恢复内置规则默认内容？",
      message: `将恢复 ${count} 条被修改或停用的内置规则，停用状态也会一并恢复。`,
      confirmText: "恢复默认",
      tone: "primary",
    });
    if (!confirmed) return;
    const res = await WB.RuleStore.resetBuiltin();
    if (!res.ok) {
      ruleErrorToast(res);
      return;
    }
    renderRuleFilters();
    renderRules();
    renderClauses();
    toast("内置规则已恢复默认");
  }

  // ═════════════ 事件 ═════════════

  function bindEvents() {
    $$(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!btn.dataset.view) return;
        switchView(btn.dataset.view);
      });
    });

    ui.typeSelect.addEventListener("change", () => setType(ui.typeSelect.value));
    if (ui.reviewType) ui.reviewType.addEventListener("change", () => setType(ui.reviewType.value));
    ui.stanceSelect.addEventListener("change", () => {
      state.settings.stance = ui.stanceSelect.value;
      updateStanceHint();
      WB.saveSettings(state.settings).catch(() => {});
    });

    ui.input.addEventListener("input", () => {
      updateCharCount();
      scheduleTypeRecommend();
    });

    ui.input.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        startReview();
      }
    });

    ui.sampleRow.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sample]");
      if (!btn) return;
      loadSample(btn.dataset.sample);
    });

    ui.fileBtn.addEventListener("click", () => ui.fileInput.click());
    ui.fileInput.addEventListener("change", () => {
      const file = ui.fileInput.files && ui.fileInput.files[0];
      if (file) handleFile(file);
    });
    if (ui.btnOcr) ui.btnOcr.addEventListener("click", startOcr);
    if (ui.btnOcrCancel) ui.btnOcrCancel.addEventListener("click", cancelOcr);
    ui.empty.addEventListener("dragover", (e) => {
      if (!e.dataTransfer) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      ui.input.classList.add("dragover");
    });
    ui.empty.addEventListener("dragleave", (e) => {
      if (!ui.empty.contains(e.relatedTarget)) ui.input.classList.remove("dragover");
    });
    ui.empty.addEventListener("drop", (e) => {
      e.preventDefault();
      ui.input.classList.remove("dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    $("#btn-start").addEventListener("click", startReview);
    $("#btn-clear").addEventListener("click", () => {
      ui.input.value = "";
      updateCharCount();
      ui.typeHint.textContent = "";
      resetFileStatus();
      ui.input.focus();
    });

    $("#btn-cancel").addEventListener("click", cancelReview);
    $("#btn-retry").addEventListener("click", startReview);
    $("#btn-back").addEventListener("click", showEmpty);

    $("#btn-export").addEventListener("click", exportDoc);
    if (ui.reviewQuality) {
      ui.reviewQuality.addEventListener("click", (e) => {
        if (e.target.closest("#btn-trace")) openTrace();
      });
    }
    if (ui.traceBackdrop) ui.traceBackdrop.addEventListener("click", closeTrace);
    const btnCloseTrace = $("#btn-close-trace");
    if (btnCloseTrace) btnCloseTrace.addEventListener("click", closeTrace);
    if (ui.traceBody) {
      ui.traceBody.addEventListener("click", (e) => {
        const btn = e.target.closest("#btn-trace-rules-more");
        if (!btn) return;
        const list = $("#trace-rules-list");
        if (!list) return;
        const open = list.classList.toggle("expanded");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        const label = btn.querySelector(".trace-more-label");
        if (label) label.textContent = open ? "收起规则" : `展开剩余 ${btn.dataset.count} 条规则`;
      });
    }
    $("#btn-print").addEventListener("click", () => {
      if (!state.lastResult) return;
      activateTab("report");
      window.print();
    });
    $("#btn-new").addEventListener("click", nextReview);

    $$(".panel-tab").forEach((btn) => {
      btn.addEventListener("click", () => activateTab(btn.dataset.tab));
    });

    ui.riskList.addEventListener("click", (e) => {
      if (e.target.closest("[data-risk-status]")) return;
      const btn = e.target.closest(".risk-item");
      if (!btn) return;
      jumpToRisk(btn.dataset.idx, btn);
    });
    ui.riskList.addEventListener("change", (e) => {
      const select = e.target.closest("[data-risk-status]");
      if (!select) return;
      setRiskReviewStatus(select.dataset.riskStatus, select.value);
    });
    ui.riskList.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("[data-risk-status]")) return;
      const btn = e.target.closest(".risk-item");
      if (!btn) return;
      e.preventDefault();
      jumpToRisk(btn.dataset.idx, btn);
    });
    if (ui.riskStatusFilter) {
      ui.riskStatusFilter.addEventListener("change", () => {
        state.reviewStatusFilter = ui.riskStatusFilter.value || "all";
        if (state.lastResult) renderRiskList(state.lastResult);
      });
    }

    ui.clauseFilters.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-type]");
      if (!btn) return;
      state.clauseFilter = btn.dataset.type;
      renderClauseFilters();
      renderClauses();
    });

    if (ui.lawFilters) {
      ui.lawFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-law-cat]");
        if (!btn) return;
        state.lawCategory = btn.dataset.lawCat;
        renderLawFilters();
        renderLaw();
      });
    }
    if (ui.lawSearch) {
      ui.lawSearch.addEventListener("input", () => {
        state.lawQuery = ui.lawSearch.value;
        renderLaw();
      });
    }

    if (ui.ruleFilters) {
      ui.ruleFilters.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-rule-type]");
        if (!btn) return;
        state.ruleFilter = btn.dataset.ruleType;
        renderRuleFilters();
        renderRules();
      });
    }
    if (ui.ruleStatusFilter) {
      ui.ruleStatusFilter.addEventListener("change", () => {
        state.ruleStatus = ui.ruleStatusFilter.value;
        renderRules();
      });
    }
    if (ui.ruleSearch) {
      ui.ruleSearch.addEventListener("input", () => {
        state.ruleQuery = ui.ruleSearch.value;
        renderRules();
      });
    }
    if (ui.ruleList) {
      ui.ruleList.addEventListener("change", (e) => {
        const toggle = e.target.closest("[data-toggle-rule]");
        if (toggle) toggleRule(toggle.dataset.toggleRule, toggle.checked);
      });
      ui.ruleList.addEventListener("click", (e) => {
        const del = e.target.closest("[data-delete-rule]");
        if (del) {
          deleteRule(del.dataset.deleteRule);
          return;
        }
        const edit = e.target.closest("[data-edit-rule]");
        if (edit) {
          openRuleForm(edit.dataset.editRule);
          return;
        }
        const row = e.target.closest("[data-rule-row]");
        if (row && !e.target.closest(".rule-switch")) openRuleForm(row.dataset.ruleRow);
      });
    }
    if (ui.ruleAdd) ui.ruleAdd.addEventListener("click", () => openRuleForm(null));
    if (ui.rulePackExport) ui.rulePackExport.addEventListener("click", exportRulePack);
    if (ui.rulePackImport) ui.rulePackImport.addEventListener("click", () => {
      if (ui.rulePackInput) ui.rulePackInput.click();
    });
    if (ui.rulePackInput) {
      ui.rulePackInput.addEventListener("change", () => {
        const file = ui.rulePackInput.files && ui.rulePackInput.files[0];
        if (file) importRulePack(file);
      });
    }
    if (ui.ruleReset) ui.ruleReset.addEventListener("click", resetBuiltinRules);
    if (ui.ruleBackdrop) ui.ruleBackdrop.addEventListener("click", closeRuleForm);
    if (ui.ruleForm) ui.ruleForm.addEventListener("submit", saveRuleFromForm);
    $("#btn-close-rule").addEventListener("click", closeRuleForm);
    $("#btn-cancel-rule").addEventListener("click", closeRuleForm);

    ui.homeReview.addEventListener("click", nextReview);
    ui.homeTabs.forEach((btn) => {
      btn.addEventListener("click", () => setHomeTab(btn.dataset.homeTab));
    });
    ui.historySearch.addEventListener("input", () => {
      applyHomeQuery(ui.historySearch.value);
    });
    if (ui.sidebarSearch) {
      ui.sidebarSearch.addEventListener("input", () => {
        setHomeTab("reviews");
        applyHomeQuery(ui.sidebarSearch.value);
        if ($("#view-home").classList.contains("hidden")) switchView("home");
      });
    }
    if (ui.contractsSearch) {
      ui.contractsSearch.addEventListener("input", () => {
        applyHomeQuery(ui.contractsSearch.value);
      });
    }
    if (ui.sidebarSearchClear) {
      ui.sidebarSearchClear.addEventListener("click", () => {
        applyHomeQuery("");
        if (ui.sidebarSearch) ui.sidebarSearch.focus();
      });
    }
    ui.historyList.addEventListener("click", (e) => {
      if (e.target.closest("[data-new-review]")) {
        nextReview();
        return;
      }
      const del = e.target.closest("[data-delete-review]");
      if (del) {
        deleteHistory(del.dataset.deleteReview);
        return;
      }
      const ledgerHit = e.target.closest("[data-search-ledger]");
      if (ledgerHit) {
        openLedgerForm(ledgerHit.dataset.searchLedger);
        return;
      }
      const item = e.target.closest("[data-open-review]");
      if (item) openHistory(item.dataset.openReview);
    });
    ui.historyClear.addEventListener("click", clearHistory);
    if (ui.homeContractsList) {
      ui.homeContractsList.addEventListener("click", (e) => {
        if (e.target.closest("[data-home-ledger-add]")) {
          switchView("ledger");
          openLedgerForm(null);
          return;
        }
        const row = e.target.closest("[data-home-ledger]");
        if (row) openLedgerForm(row.dataset.homeLedger);
      });
    }
    if (ui.homeLedgerAll) {
      ui.homeLedgerAll.addEventListener("click", () => switchView("ledger"));
    }

    ui.homeLedger.addEventListener("click", () => switchView("ledger"));
    if (ui.homeIcs) ui.homeIcs.addEventListener("click", () => exportLedgerIcs());
    ui.homeReminders.addEventListener("click", (e) => {
      const item = e.target.closest("[data-reminder-entry]");
      if (item) openLedgerForm(item.dataset.reminderEntry);
    });

    ui.ledgerAdd.addEventListener("click", () => openLedgerForm(null));
    ui.ledgerIcs.addEventListener("click", () => exportLedgerIcs());
    ui.ledgerCsv.addEventListener("click", exportLedgerCsv);
    if (ui.ledgerParties) ui.ledgerParties.addEventListener("click", () => openPartyDrawer(""));
    if (ui.partyBackdrop) ui.partyBackdrop.addEventListener("click", closePartyDrawer);
    if (ui.btnCloseParty) ui.btnCloseParty.addEventListener("click", closePartyDrawer);
    if (ui.partySearch) {
      ui.partySearch.addEventListener("input", () => {
        state.partyQuery = ui.partySearch.value;
        renderPartyList();
      });
    }
    if (ui.partyList) {
      ui.partyList.addEventListener("click", (e) => {
        const contract = e.target.closest("[data-party-contract]");
        if (contract) {
          const id = contract.dataset.partyContract;
          closePartyDrawer();
          openLedgerForm(id);
          return;
        }
        const toggle = e.target.closest("[data-party-toggle]");
        if (toggle) {
          const name = toggle.dataset.partyToggle;
          state.partyOpen = state.partyOpen === name ? "" : name;
          renderPartyList();
        }
      });
    }
    ui.ledgerSearch.addEventListener("input", () => {
      applyHomeQuery(ui.ledgerSearch.value);
    });
    if (ui.ledgerTypeFilter) {
      ui.ledgerTypeFilter.addEventListener("change", () => {
        state.ledgerType = ui.ledgerTypeFilter.value;
        renderLedger();
      });
    }
    if (ui.ledgerDatesList) {
      ui.ledgerDatesList.addEventListener("click", (e) => {
        const item = e.target.closest("[data-edit-ledger]");
        if (item) openLedgerForm(item.dataset.editLedger);
      });
    }
    ui.ledgerFilters.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-status]");
      if (!btn) return;
      state.ledgerStatus = btn.dataset.status;
      renderLedger();
    });
    ui.ledgerList.addEventListener("click", (e) => {
      if (e.target.closest("[data-ledger-add]")) {
        openLedgerForm(null);
        return;
      }
      const del = e.target.closest("[data-delete-ledger]");
      if (del) {
        deleteLedger(del.dataset.deleteLedger);
        return;
      }
      const ics = e.target.closest("[data-ics-ledger]");
      if (ics) {
        exportLedgerIcs(ics.dataset.icsLedger);
        return;
      }
      const edit = e.target.closest("[data-edit-ledger]");
      if (edit) {
        openLedgerForm(edit.dataset.editLedger);
        return;
      }
      const review = e.target.closest("[data-open-ledger-review]");
      if (review) {
        openHistory(review.dataset.openLedgerReview);
        return;
      }
      const party = e.target.closest("[data-open-party]");
      if (party) {
        openPartyDrawer(party.dataset.openParty);
        return;
      }
      const row = e.target.closest("[data-ledger-row]");
      if (row) openLedgerForm(row.dataset.ledgerRow);
    });
    ui.ledgerBackdrop.addEventListener("click", closeLedgerForm);
    $("#btn-close-ledger").addEventListener("click", closeLedgerForm);
    $("#btn-cancel-ledger").addEventListener("click", closeLedgerForm);
    ui.ledgerForm.addEventListener("submit", saveLedgerFromForm);
    if (ui.btnAddPayment) ui.btnAddPayment.addEventListener("click", () => addPaymentRow());
    if (ui.ledgerPayments) {
      ui.ledgerPayments.addEventListener("click", (e) => {
        const del = e.target.closest("[data-remove-payment]");
        if (!del) return;
        const row = del.closest(".payment-row");
        if (row) row.remove();
        renderPaymentEmpty();
      });
    }
    if (ui.btnAddAttachment) {
      ui.btnAddAttachment.addEventListener("click", () => {
        if (!state.editingLedgerId) {
          toast("先保存合同，再添加材料");
          return;
        }
        if (ui.attachmentInput) ui.attachmentInput.click();
      });
    }
    if (ui.attachmentInput) ui.attachmentInput.addEventListener("change", handleAttachmentFiles);
    if (ui.attachmentFilter) {
      ui.attachmentFilter.addEventListener("change", () => {
        state.attachmentFilter = ui.attachmentFilter.value || "all";
        if (state.editingLedgerId) renderAttachments(state.editingLedgerId);
      });
    }
    if (ui.ledgerAttachments) {
      ui.ledgerAttachments.addEventListener("click", (e) => {
        const dl = e.target.closest("[data-download-attachment]");
        if (dl) {
          downloadAttachment(dl.dataset.downloadAttachment);
          return;
        }
        const del = e.target.closest("[data-delete-attachment]");
        if (del) deleteAttachment(del.dataset.deleteAttachment);
      });
      ui.ledgerAttachments.addEventListener("change", (e) => {
        const category = e.target.closest("[data-attachment-category]");
        if (category) {
          updateAttachmentMeta(category.dataset.attachmentCategory, { category: category.value });
          return;
        }
        const note = e.target.closest("[data-attachment-note]");
        if (note) updateAttachmentMeta(note.dataset.attachmentNote, { note: note.value });
      });
    }
    $("#btn-add-ledger").addEventListener("click", addCurrentToLedger);

    if (ui.docSource) ui.docSource.addEventListener("change", onDocSourceChange);
    if (ui.docType) ui.docType.addEventListener("change", onDocTypeChange);
    if (ui.btnDocGenerate) ui.btnDocGenerate.addEventListener("click", generateDocument);
    if (ui.btnDocCopy) ui.btnDocCopy.addEventListener("click", () => copyText(ui.docDraft.value, "已复制文书草稿"));
    if (ui.btnDocExport) ui.btnDocExport.addEventListener("click", exportDocumentDocx);
    if (ui.docDraft) {
      ui.docDraft.addEventListener("input", scheduleDocSave);
      ui.docDraft.addEventListener("blur", () => {
        if (ui.docDraft.value.trim()) saveCurrentDocDraft({ silent: true }).catch(() => {});
      });
    }
    [ui.docSender, ui.docCounterparty, ui.docAmount, ui.docDueDate, ui.docDemandDate, ui.docFacts]
      .forEach((el) => { if (el) el.addEventListener("input", scheduleDocSave); });
    if (ui.docClauseList) ui.docClauseList.addEventListener("change", scheduleDocSave);
    if (ui.btnDocSavedOpen) ui.btnDocSavedOpen.addEventListener("click", openSelectedSavedDoc);
    if (ui.btnDocSavedDelete) ui.btnDocSavedDelete.addEventListener("click", deleteSelectedSavedDoc);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && state.docSaveTimer) {
        cancelDocSaveTimer();
        saveCurrentDocDraft({ silent: true }).catch(() => {});
      }
    });

    if (ui.templateList) ui.templateList.addEventListener("click", onTemplatePick);
    if (ui.btnTemplateGenerate) ui.btnTemplateGenerate.addEventListener("click", () => generateTemplateText({ force: true }));
    if (ui.btnTemplateCopy) ui.btnTemplateCopy.addEventListener("click", () => copyText(ui.templateText.value, "已复制合同正文"));
    if (ui.btnTemplateExport) ui.btnTemplateExport.addEventListener("click", exportTemplateDocx);
    if (ui.btnTemplateReview) ui.btnTemplateReview.addEventListener("click", sendTemplateToReview);
    if (ui.templateText) ui.templateText.addEventListener("input", onTemplateTextInput);

    if (ui.compareOldSource) ui.compareOldSource.addEventListener("change", () => onCompareSourceChange("old"));
    if (ui.compareNewSource) ui.compareNewSource.addEventListener("change", () => onCompareSourceChange("new"));
    if (ui.compareOldText) ui.compareOldText.addEventListener("input", () => onCompareTextInput("old"));
    if (ui.compareNewText) ui.compareNewText.addEventListener("input", () => onCompareTextInput("new"));
    if (ui.btnCompareOldFile) ui.btnCompareOldFile.addEventListener("click", () => ui.compareOldFile.click());
    if (ui.btnCompareNewFile) ui.btnCompareNewFile.addEventListener("click", () => ui.compareNewFile.click());
    if (ui.compareOldFile) ui.compareOldFile.addEventListener("change", () => handleCompareFile("old", ui.compareOldFile.files && ui.compareOldFile.files[0]));
    if (ui.compareNewFile) ui.compareNewFile.addEventListener("change", () => handleCompareFile("new", ui.compareNewFile.files && ui.compareNewFile.files[0]));
    if (ui.btnCompareRun) ui.btnCompareRun.addEventListener("click", runCompare);
    if (ui.btnCompareExport) ui.btnCompareExport.addEventListener("click", exportCompare);
    if (ui.compareOnlyChanged) ui.compareOnlyChanged.addEventListener("change", renderCompareResult);

    if (ui.assistantTemplates) {
      ui.assistantTemplates.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-assistant-template]");
        if (!btn) return;
        selectAssistantTemplate(btn.dataset.assistantTemplate);
      });
    }
    if (ui.btnAssistantAsk) ui.btnAssistantAsk.addEventListener("click", askAssistant);
    if (ui.assistantQuestion) {
      ui.assistantQuestion.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          askAssistant();
        }
      });
    }
    if (ui.btnAssistantClear) ui.btnAssistantClear.addEventListener("click", clearAssistantThread);
    if (ui.assistantAllowWrite) ui.assistantAllowWrite.addEventListener("change", toggleAllowAiWrite);
    if (ui.btnAssistantExitWrite) ui.btnAssistantExitWrite.addEventListener("click", () => setAssistantWriteMode(false));
    if (ui.assistantFulltext) ui.assistantFulltext.addEventListener("change", () => {
      state.assistantFulltext = ui.assistantFulltext.checked;
      updateAssistantFulltextNote();
    });
    if (ui.btnAssistantRegenerate) ui.btnAssistantRegenerate.addEventListener("click", regenerateAssistantAnswer);
    if (ui.btnAssistantCopy) ui.btnAssistantCopy.addEventListener("click", copyAssistantAnswer);
    if (ui.btnAssistantExport) ui.btnAssistantExport.addEventListener("click", exportAssistantAnswer);
    if (ui.btnAssistantPrompt) ui.btnAssistantPrompt.addEventListener("click", askAssistant);
    if (ui.btnAssistantUsePaste) ui.btnAssistantUsePaste.addEventListener("click", usePastedAssistantAnswer);
    if (ui.assistantContext) {
      ui.assistantContext.addEventListener("click", (e) => {
        const remove = e.target.closest("[data-context-remove]");
        if (remove) {
          state.assistantExcluded[remove.dataset.contextRemove] = true;
          state.assistantContextKeys = state.assistantContextKeys.filter((key) => key !== remove.dataset.contextRemove);
          state.assistantContexts = state.assistantContexts.filter((item) => item.key !== remove.dataset.contextRemove);
          renderAssistantContext(state.assistantContexts);
          return;
        }
        const view = e.target.closest("[data-context-view]");
        if (view) showAssistantContextPreview(view.dataset.contextView);
      });
      ui.assistantContext.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const view = e.target.closest("[data-context-view]");
        if (!view) return;
        e.preventDefault();
        showAssistantContextPreview(view.dataset.contextView);
      });
    }
    if (ui.assistantContextPreview) {
      ui.assistantContextPreview.addEventListener("click", (e) => {
        if (e.target.closest("[data-context-close]")) hideAssistantContextPreview();
      });
    }
    if (ui.approvalPending) {
      ui.approvalPending.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-approval-action]");
        if (!btn) return;
        const id = btn.dataset.approvalId;
        if (btn.dataset.approvalAction === "approve") approveProposal(id);
        else if (btn.dataset.approvalAction === "reject") rejectProposal(id);
        else if (btn.dataset.approvalAction === "copy") copyProposal(id);
        else if (btn.dataset.approvalAction === "open") switchView("approvals");
        else if (btn.dataset.approvalAction === "review") switchView("review");
      });
    }
    if (ui.assistantThread) {
      ui.assistantThread.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-approval-action]");
        if (!btn) return;
        if (btn.dataset.approvalAction === "open") switchView("approvals");
      });
    }
    if (ui.approvalHistory) {
      ui.approvalHistory.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-approval-undo]");
        if (!btn) return;
        undoApproval(btn.dataset.approvalUndo);
      });
    }
    if (ui.btnApprovalReview) ui.btnApprovalReview.addEventListener("click", () => switchView("review"));

    $("#btn-settings").addEventListener("click", openSettings);
    $("#btn-close-settings").addEventListener("click", closeSettings);
    ui.backdrop.addEventListener("click", closeSettings);
    $("#set-provider").addEventListener("change", onProviderChange);
    $("#btn-toggle-key").addEventListener("click", toggleKeyVisibility);
    $("#btn-save-settings").addEventListener("click", saveSettings);
    if (WB.AuthUI) {
      [$("#btn-logout"), $("#btn-sidebar-logout")].forEach((button) => {
        if (button) button.addEventListener("click", () => WB.AuthUI.logout());
      });
    }
    $("#btn-backup-export").addEventListener("click", exportBackup);
    $("#btn-backup-import").addEventListener("click", () => $("#backup-input").click());
    $("#backup-input").addEventListener("change", () => {
      const file = $("#backup-input").files && $("#backup-input").files[0];
      if (file) importBackup(file);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (document.querySelector("#wb-confirm[open]")) return;
      if (ui.ruleDrawer && !ui.ruleDrawer.classList.contains("hidden")) {
        closeRuleForm();
        return;
      }
      if (ui.partyDrawer && !ui.partyDrawer.classList.contains("hidden")) {
        closePartyDrawer();
        return;
      }
      if (!ui.ledgerDrawer.classList.contains("hidden")) {
        closeLedgerForm();
        return;
      }
      if (!ui.drawer.classList.contains("hidden")) closeSettings();
    });
    window.addEventListener("resize", scheduleBeamRedraw);
    window.addEventListener("focus", refreshRulesFromStorage);

    // 复制修改条款（报告内的按钮）
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".copy-btn");
      if (!btn) return;
      copyText(btn.dataset.copy || "");
    });

    window.addEventListener("beforeunload", (e) => {
      if (!state.running) return;
      e.preventDefault();
      e.returnValue = "";
    });
  }

  // ═════════════ 视图切换 ═════════════

  function switchView(view) {
    state.currentView = view;
    $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + view));
    if (ui.topbar) {
      ui.topbar.classList.toggle("home-mode", view === "home");
      ui.topbar.classList.toggle("compact-mode", view !== "home");
    }
    if (ui.homeGreetingBlock) ui.homeGreetingBlock.classList.toggle("hidden", view !== "home");
    if (ui.homeReview) ui.homeReview.classList.toggle("hidden", view !== "home");
    if (view === "clauses") renderClauses();
    if (view === "law") {
      renderLawFilters();
      renderLaw();
    }
    if (view === "rules") {
      renderRuleFilters();
      renderRules();
      refreshRulesFromStorage();
    }
    if (view === "home") renderHome();
    if (view === "ledger") renderLedger();
    if (view === "documents") renderDocuments();
    if (view === "templates") renderTemplates();
    if (view === "compare") renderCompareSources();
    if (view === "assistant") renderAssistant();
    if (view === "approvals") renderApprovals();
  }

  // ═════════════ 工作台 / 审查历史 ═════════════

  function reviewTitle(text, contractType) {
    const lines = String(text || "")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const hit = lines.find(
      (line) =>
        line.length >= 4 &&
        line.length <= 40 &&
        !/^(甲方|乙方|身份证|电话|地址|联系人|统一社会信用代码)/.test(line)
    );
    return (hit || contractType || "未命名合同").slice(0, 40);
  }

  function historyPreview(text) {
    // 先留足缓冲区再脱敏，避免证件/手机号刚好被 96 字截断而漏出半截。
    const raw = String(text || "").slice(0, 4096);
    try {
      return WB.maskText(raw, (state.settings && state.settings.hiddenNames) || []).text.slice(0, 96);
    } catch (e) {
      return "（预览已隐藏）";
    }
  }

  function maskedText(value) {
    try {
      return WB.maskText(String(value == null ? "" : value), (state.settings && state.settings.hiddenNames) || []).text;
    } catch (e) {
      return "（内容已隐藏）";
    }
  }

  function maskedHistoryTitle(item) {
    return maskedText((item && item.title) || "未命名合同") || "未命名合同";
  }

  function formatHistoryDate(ts, short) {
    const d = new Date(Number(ts) || Date.now());
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString(
      "zh-CN",
      short
        ? { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }
        : { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }
    );
  }

  function greetingFor(date) {
    const hour = date.getHours();
    if (hour < 6) return "夜深了";
    if (hour < 12) return "早上好";
    if (hour < 14) return "中午好";
    if (hour < 18) return "下午好";
    return "晚上好";
  }

  function renderHome() {
    const items = state.history || [];
    const total = items.length;
    const high = items.reduce(
      (sum, item) => sum + Number((item.result && item.result.counts && item.result.counts.high) || 0),
      0
    );
    const highContracts = items.filter(
      (item) => Number((item.result && item.result.counts && item.result.counts.high) || 0) > 0
    ).length;
    const last = items[0] ? formatHistoryDate(items[0].createdAt, true) : "尚无记录";
    const due = WB.Ledger.reminders(state.ledger || [], new Date());
    const overdue = due.filter((r) => r.days < 0).length;
    const scores = items
      .map((item) => Number(item.result && item.result.score))
      .filter((score) => Number.isFinite(score));
    const avgScore = scores.length
      ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : null;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayCount = items.filter((item) => Number(item.createdAt) >= todayStart).length;
    if (ui.homeGreeting) ui.homeGreeting.textContent = "每一份结论，都有据可循。";
    if (ui.homeSub) {
      ui.homeSub.textContent = todayCount
        ? `${greetingFor(now)}，今天有 ${todayCount} 项审查结果等待你的专业判断。`
        : `${greetingFor(now)}，今天还没有审查结果等待你的专业判断，先审一份合同吧。`;
    }

    ui.homeStats.innerHTML = `
      <div class="home-stat">
        <span>已审合同</span>
        <div class="home-stat-value"><b>${total}</b><em>份</em></div>
        <p>最近 ${esc(last)}</p>
      </div>
      <div class="home-stat high">
        <span>高风险合计</span>
        <div class="home-stat-value"><b>${high}</b><em>条</em></div>
        <p>涉及 ${highContracts} 份合同</p>
      </div>
      <div class="home-stat score">
        <span>平均风险分</span>
        <div class="home-stat-value"><b>${avgScore == null ? "—" : avgScore}</b><em>/100</em></div>
        <p>${scores.length ? `基于 ${scores.length} 份 · 越低越稳` : "完成一次审查后生成"}</p>
      </div>
      <div class="home-stat">
        <span>30 天内待办</span>
        <div class="home-stat-value"><b>${due.length}</b><em>项</em></div>
        <p>${overdue ? `${overdue} 项已逾期` : "到期与付款节点"}</p>
      </div>`;
    syncHomeSearch();
    renderReminders();
    renderHistory();
    renderHomeContracts();
    applyHomeTab();
  }

  function applyHomeTab() {
    if (!ui.homeReviewsPane || !ui.homeContractsPane) return;
    const tab = state.homeTab === "contracts" ? "contracts" : "reviews";
    ui.homeTabs.forEach((btn) => {
      const on = btn.dataset.homeTab === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    ui.homeReviewsPane.classList.toggle("hidden", tab !== "reviews");
    ui.homeContractsPane.classList.toggle("hidden", tab !== "contracts");
    ui.homeReviewTools.classList.toggle("hidden", tab !== "reviews");
    ui.homeContractTools.classList.toggle("hidden", tab !== "contracts");
  }

  function setHomeTab(tab) {
    state.homeTab = tab === "contracts" ? "contracts" : "reviews";
    applyHomeTab();
    if (state.homeTab === "contracts") renderHomeContracts();
  }

  function syncHomeSearch() {
    [ui.sidebarSearch, ui.historySearch, ui.contractsSearch, ui.ledgerSearch].forEach((el) => {
      if (el && el.value !== state.historyQuery) el.value = state.historyQuery;
    });
    if (ui.sidebarSearchClear) {
      ui.sidebarSearchClear.classList.toggle("hidden", !state.historyQuery);
    }
  }

  function applyHomeQuery(value) {
    state.historyQuery = String(value == null ? "" : value);
    syncHomeSearch();
    renderHistory();
    renderHomeContracts();
    renderLedger();
  }

  function formatLedgerAmount(value) {
    const raw = String(value == null ? "" : value).trim();
    if (!raw) return "";
    const n = Number(raw.replace(/,/g, ""));
    if (isFinite(n) && /^[0-9.,]+$/.test(raw)) return "¥" + n.toLocaleString("zh-CN");
    return raw;
  }

  function ledgerDisplayDate(value) {
    const s = WB.Ledger.formatDate(value);
    return s ? s.replace(/\//g, ".") : "";
  }

  function ledgerEntryTitle(entry) {
    const type = String((entry && entry.contractType) || "").replace(/合同$/, "");
    const title = maskedHistoryTitle(entry);
    return type && title.indexOf(type) !== 0 ? `${type} · ${title}` : title;
  }

  function ledgerSearchText(entry) {
    const nodes = WB.Ledger.payments(entry).map((p) => [p.date, p.amount, p.note].join(" "));
    return [
      entry.title,
      entry.contractType,
      entry.counterparty,
      entry.amount,
      entry.paymentAmount,
      entry.note,
      entry.status,
      entry.startDate,
      entry.endDate,
      entry.paymentDate,
      entry.renewalDate,
      nodes.join(" "),
    ]
      .join("\n")
      .toLowerCase();
  }

  function ledgerRisk(entry) {
    const review = entry && entry.reviewId
      ? (state.history || []).find((r) => r.id === entry.reviewId)
      : null;
    const c = review && review.result && review.result.counts;
    const [h, m, l] = [Number(c && c.high) || 0, Number(c && c.mid) || 0, Number(c && c.low) || 0];
    if (!c) return { level: "none", text: "未审查" };
    if (!h && !m && !l) return { level: "none", text: "未见明显风险" };
    return {
      level: h > 0 ? "high" : m > 0 ? "mid" : "low",
      text: [h ? `高 ${h}` : "", m ? `中 ${m}` : "", l ? `低 ${l}` : ""].filter(Boolean).join(" · "),
    };
  }

  function renderHomeContracts() {
    if (!ui.homeContractsList) return;
    const all = (state.ledger || []).slice().sort(ledgerSort);
    const q = state.historyQuery.trim().toLowerCase();
    const entries = q ? all.filter((entry) => ledgerSearchText(entry).indexOf(q) >= 0) : all;
    if (ui.homeLedgerAll) ui.homeLedgerAll.textContent = `查看全部 ${all.length} 份`;
    if (ui.homeContractsHead) ui.homeContractsHead.classList.toggle("hidden", !entries.length);
    if (!entries.length) {
      const empty = q
        ? `<p>没有匹配「${esc(state.historyQuery)}」的合同</p>`
        : '<p>台账还是空的</p><button class="btn btn-primary" type="button" data-home-ledger-add>新增第一份合同</button>';
      ui.homeContractsList.innerHTML = `<div class="history-empty">${empty}</div>`;
      return;
    }
    ui.homeContractsList.innerHTML = entries
      .map((entry) => {
        const status = entry.status || "履行中";
        const risk = ledgerRisk(entry);
        const party = entry.counterparty ? maskedText(entry.counterparty) : "—";
        const amount = formatLedgerAmount(entry.amount) || "—";
        const end = entry.endDate ? ledgerDisplayDate(entry.endDate) : "—";
        const meta = [
          entry.startDate ? `起 ${ledgerDisplayDate(entry.startDate)}` : "",
          attachmentCount(entry) ? `材料 ${attachmentCount(entry)}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return `<button class="home-contract-row ${risk.level}" type="button" data-home-ledger="${esc(entry.id)}">
          <span class="home-contract-name">
            <span class="home-contract-title-row">
              <b class="home-contract-title">${esc(ledgerEntryTitle(entry))}</b>
              <span class="ledger-status ${WB.Ledger.statusClass(status)}">${esc(status)}</span>
            </span>
            <span class="home-contract-meta">${esc(meta || "还没补充日期或材料")}</span>
          </span>
          <span class="home-contract-cell home-contract-party">${esc(party)}</span>
          <span class="home-contract-cell home-contract-amount">${esc(amount)}</span>
          <span class="home-contract-cell home-contract-end">${esc(end)}</span>
          <span class="home-contract-cell home-contract-risk"><span class="history-risk ${risk.level}">${esc(risk.text)}</span></span>
        </button>`;
      })
      .join("");
  }

  function renderReminders() {
    if (!(state.ledger || []).length) {
      ui.homeReminders.innerHTML = '<p class="reminder-empty">台账还是空的，新增合同后这里会出现到期、续签与付款提醒。</p>';
      return;
    }
    const items = WB.Ledger.reminders(state.ledger || [], new Date());
    if (!items.length) {
      ui.homeReminders.innerHTML = '<p class="reminder-empty">未来 30 天没有到期、续签或付款节点。</p>';
      return;
    }
    const visible = items.slice(0, 6);
    ui.homeReminders.innerHTML = visible
      .map((r) => {
        const cls = r.days < 0 ? "overdue" : r.days <= 7 ? "urgent" : "";
        const suffix = r.kind === "付款"
          ? [r.amount, r.note].filter(Boolean).map((x) => ` · ${esc(x)}`).join("")
          : r.kind === "续签"
            ? " · 续签"
            : "";
        const kind = r.kind === "付款" ? "pay" : "due";
        return `<button class="reminder-item ${cls}" type="button" data-reminder-entry="${esc(r.entry.id)}">
          <span class="reminder-icon ${kind}">${iconSvg(r.kind === "付款" ? "wallet" : "clock")}</span>
          <span class="reminder-main"><b>${esc(maskedHistoryTitle(r.entry))}</b><em>${esc(WB.Ledger.formatDate(r.date))}${suffix}</em></span>
          <span class="reminder-count">${esc(WB.Ledger.countdownShort(r.days))}</span>
        </button>`;
      })
      .join("") +
      (items.length > visible.length
        ? `<p class="reminder-more">还有 ${items.length - visible.length} 条，去台账查看</p>`
        : "");
  }

  function renderHistory() {
    const q = state.historyQuery.trim().toLowerCase();
    const items = (state.history || []).filter((item) => {
      if (!q) return true;
      return [item.title, item.contractType, item.contractText]
        .join("\n")
        .toLowerCase()
        .indexOf(q) >= 0;
    });
    const ledgerHits = q
      ? (state.ledger || []).filter((entry) => ledgerSearchText(entry).indexOf(q) >= 0).sort(ledgerSort)
      : [];


    if (!items.length && !ledgerHits.length) {
      const empty = q
        ? `<p>没有匹配「${esc(state.historyQuery)}」的审查记录或台账条目</p>`
        : "<p>还没有审查记录</p><button class=\"btn btn-primary\" type=\"button\" data-new-review>去审查第一份合同</button>";
      ui.historyList.innerHTML = `<div class="history-empty">${empty}</div>`;
      return;
    }

    let html = items
      .map((item) => {
        const c = (item.result && item.result.counts) || {};
        const [h, m, l] = [Number(c.high) || 0, Number(c.mid) || 0, Number(c.low) || 0];
        const level = h > 0 ? "high" : m > 0 ? "mid" : "low";
        const score = item.result && item.result.score;
        const meta = [formatHistoryDate(item.createdAt), score == null ? "" : `综合评分 ${score}`]
          .filter(Boolean)
          .join(" · ");
        const risk = h || m || l
          ? [h ? `高 ${h}` : "", m ? `中 ${m}` : "", l ? `低 ${l}` : ""].filter(Boolean).join(" · ")
          : "未见明显风险";
        return `<article class="history-item ${level}" data-open-review="${esc(item.id)}" title="${esc(historyPreview(item.contractText))}">
          <div class="history-item-main">
            <div class="history-item-top">
              <h4>${esc(maskedHistoryTitle(item))}</h4>
              <span class="history-type">${esc(item.contractType || "")}</span>
            </div>
            <p class="history-meta">${esc(meta)}</p>
          </div>
          <div class="history-side">
            <span class="history-risk ${level}">${esc(risk)}</span>
            <div class="history-actions">
              <button class="history-open" type="button" data-open-review="${esc(item.id)}">查看</button>
              <button class="history-delete" type="button" data-delete-review="${esc(item.id)}">删除</button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    if (ledgerHits.length) {
      html += `<div class="search-ledger-group">
        <p class="search-ledger-title">台账匹配 · ${ledgerHits.length}</p>
        ${ledgerHits
          .map((entry) => {
            const meta = maskedText(
              [
                entry.counterparty,
                entry.contractType,
                entry.endDate ? `到期 ${WB.Ledger.formatDate(entry.endDate, true)}` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            );
            return `<button class="search-ledger-row" type="button" data-search-ledger="${esc(entry.id)}">
              <span class="search-ledger-main">
                <b>${esc(maskedHistoryTitle(entry))}</b>
                <em>${esc(meta || "台账条目")}</em>
              </span>
              <span class="search-ledger-status">${esc(entry.status || "履行中")}</span>
            </button>`;
          })
          .join("")}
      </div>`;
    }

    ui.historyList.innerHTML = html;
  }

  function openHistory(id) {
    const item = (state.history || []).find((r) => r.id === id);
    if (!item || !item.result) {
      toast("这条审查记录已不存在", "error");
      state.history = (state.history || []).filter((r) => r.id !== id);
      WB.deleteReview(id).catch(() => {});
      renderHome();
      return;
    }
    state.lastReviewId = item.id;
    ui.input.value = item.contractText || "";
    updateCharCount();
    if (item.contractType) setType(item.contractType, false);
    showResult(item.result, item.contractText || "");
    WB.saveCurrent({
      contractText: item.contractText || "",
      contractType: item.contractType || ui.typeSelect.value,
      result: item.result,
      savedAt: item.createdAt,
      reviewId: item.id,
    }).catch(() => {});
    toast("已打开历史审查");
  }

  async function deleteHistory(id) {
    const item = (state.history || []).find((r) => r.id === id);
    if (!item) return;
    const confirmed = await WB.confirm({
      title: "删除这条审查记录？",
      message: `「${maskedHistoryTitle(item)}」删除后无法恢复。`,
      confirmText: "删除",
      tone: "danger",
    });
    if (!confirmed) return;
    const ok = await WB.deleteReview(id);
    if (!ok) {
      toast("删除失败，请重试", "error");
      return;
    }
    state.history = (state.history || []).filter((r) => r.id !== id);
    if (WB.clearReviewStatus) WB.clearReviewStatus(id).catch(() => {});
    renderHome();
    toast("已删除这条审查记录");
  }

  async function clearHistory() {
    if (!(state.history || []).length) {
      toast("还没有审查记录");
      return;
    }
    const confirmed = await WB.confirm({
      title: "清空全部审查历史？",
      message: `当前 ${(state.history || []).length} 条审查记录会全部删除，且无法撤销。`,
      confirmText: "清空历史",
      tone: "danger",
    });
    if (!confirmed) return;
    const ok = await WB.clearReviews();
    if (!ok) {
      toast("清空失败，请重试", "error");
      return;
    }
    state.history = [];
    state.historyQuery = "";
    if (WB.clearAllReviewStatus) WB.clearAllReviewStatus().catch(() => {});
    if (ui.historySearch) ui.historySearch.value = "";
    if (ui.sidebarSearch) ui.sidebarSearch.value = "";
    if (ui.contractsSearch) ui.contractsSearch.value = "";
    if (ui.ledgerSearch) ui.ledgerSearch.value = "";
    renderHome();
    toast("审查历史已清空");
  }

  // ═════════════ 合同台账 ═════════════

  function ledgerSort(a, b) {
    const ae = a.endDate || "9999-12-31";
    const be = b.endDate || "9999-12-31";
    return ae.localeCompare(be) || (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  }

  function ledgerFiltered() {
    const q = state.historyQuery.trim().toLowerCase();
    return (state.ledger || [])
      .filter((entry) => {
        if (state.ledgerStatus !== "全部" && (entry.status || "履行中") !== state.ledgerStatus) return false;
        if (state.ledgerType !== "全部类型" && (entry.contractType || "其他") !== state.ledgerType) return false;
        if (!q) return true;
        return ledgerSearchText(entry).indexOf(q) >= 0;
      })
      .sort(ledgerSort);
  }

  function renderLedgerFilters() {
    const options = ["全部"].concat(WB.Ledger.STATUSES);
    if (options.indexOf(state.ledgerStatus) < 0) state.ledgerStatus = "全部";
    ui.ledgerFilters.innerHTML = options
      .map((status) => {
        const count = status === "全部"
          ? (state.ledger || []).length
          : (state.ledger || []).filter((e) => (e.status || "履行中") === status).length;
        return `<button class="filter-chip${state.ledgerStatus === status ? " active" : ""}" type="button" data-status="${esc(status)}">${esc(status)} ${count}</button>`;
      })
      .join("");
  }

  function ledgerRowHTML(entry) {
    const status = entry.status || "履行中";
    const cls = WB.Ledger.statusClass(status);
    const linked = entry.reviewId && (state.history || []).some((r) => r.id === entry.reviewId);
    const range =
      entry.startDate || entry.endDate
        ? `${entry.startDate ? ledgerDisplayDate(entry.startDate) : "—"} – ${entry.endDate ? ledgerDisplayDate(entry.endDate) : "—"}`
        : "";
    const nextPay = WB.Ledger.nextPayment(entry, new Date());
    const payDays = nextPay ? WB.Ledger.daysUntil(nextPay.date, new Date()) : null;
    const payText = nextPay
      ? `${payDays != null && payDays < 0 ? "最近付款" : "下次付款"} ${ledgerDisplayDate(nextPay.date)}${nextPay.amount ? " · " + formatLedgerAmount(nextPay.amount) : ""}`
      : "";
    const files = attachmentCount(entry) ? `材料 ${attachmentCount(entry)}` : "";
    const meta = [range, payText, files, entry.note].filter(Boolean).join(" · ");
    return `<article class="ledger-row status-${cls}" data-ledger-row="${esc(entry.id)}">
      <div class="ledger-cell ledger-cell-name">
        <div class="ledger-name-main">
          <h3>${esc(ledgerEntryTitle(entry))}</h3>
          <p>${esc(meta || entry.contractType || "还没有补充日期")}</p>
        </div>
      </div>
      <div class="ledger-cell ledger-cell-party">${entry.counterparty ? `<button class="ledger-party-link" type="button" data-open-party="${esc(entry.counterparty)}" title="查看对方档案">${esc(entry.counterparty)}</button>` : "—"}</div>
      <div class="ledger-cell ledger-cell-amount">${esc(formatLedgerAmount(entry.amount) || "—")}</div>
      <div class="ledger-cell ledger-cell-end">${esc(entry.endDate ? ledgerDisplayDate(entry.endDate) : "—")}</div>
      <div class="ledger-cell ledger-cell-status"><span class="ledger-status ${cls}">${esc(status)}</span></div>
      <div class="ledger-cell ledger-cell-actions">
        <div class="ledger-actions">
          ${linked ? `<button type="button" data-open-ledger-review="${esc(entry.reviewId)}" title="查看审查" aria-label="查看审查">${iconSvg("review")}</button>` : ""}
          <button type="button" data-ics-ledger="${esc(entry.id)}" title="导出提醒" aria-label="导出提醒">${iconSvg("calendar")}</button>
          <button type="button" data-edit-ledger="${esc(entry.id)}" title="编辑合同" aria-label="编辑合同">${iconSvg("edit")}</button>
          <button type="button" data-delete-ledger="${esc(entry.id)}" title="删除合同" aria-label="删除合同">${iconSvg("trash")}</button>
        </div>
      </div>
    </article>`;
  }

  function renderLedgerDates(entries) {
    if (!ui.ledgerDatesList) return;
    const now = new Date();
    const events = [];
    (entries || []).forEach((entry) => {
      if (!entry) return;
      const status = entry.status || "履行中";
      const inactive = status === "已归档" || status === "已终止";
      [
        ["到期", entry.endDate],
        ["续签", entry.renewalDate],
      ].forEach(([kind, date]) => {
        const days = WB.Ledger.daysUntil(date, now);
        if (days == null || days < -30 || days > 365) return;
        events.push({ entry, kind, date, days, inactive, status });
      });
      WB.Ledger.payments(entry).forEach((p) => {
        const days = WB.Ledger.daysUntil(p.date, now);
        if (days == null || days < -30 || days > 365) return;
        events.push({
          entry,
          kind: "付款",
          date: p.date,
          days,
          inactive,
          status,
          amount: p.amount,
          note: p.note,
        });
      });
    });
    events.sort((a, b) => a.days - b.days || String(a.date).localeCompare(String(b.date)));
    const visible = events.slice(0, 8);
    if (!visible.length) {
      ui.ledgerDatesList.innerHTML = '<p class="reminder-empty">未来一年还没有到期、续签或付款节点。</p>';
      return;
    }
    ui.ledgerDatesList.innerHTML = visible
      .map((e) => {
        const tone = e.inactive
          ? "is-muted"
          : e.days < 0
            ? "is-overdue"
            : e.kind === "付款"
              ? "is-payment"
              : e.days <= 7
                ? "is-soon"
                : "is-normal";
        const label = e.kind === "付款"
          ? ["付款节点", e.amount, e.note].filter(Boolean).join(" · ")
          : e.kind === "续签"
            ? "续签节点"
            : "合同到期";
        const note = e.inactive
          ? `${e.status} · 无需提醒`
          : `${label} · ${WB.Ledger.countdown(e.kind, e.days)}`;
        return `<button class="ledger-date-item ${tone}" type="button" data-edit-ledger="${esc(e.entry.id)}">
          <b>${esc(ledgerDisplayDate(e.date))} · ${esc(maskedHistoryTitle(e.entry))}</b>
          <em>${esc(note)}</em>
        </button>`;
      })
      .join("");
  }

  function renderLedger() {
    if (!ui.ledgerList) return;
    syncHomeSearch();
    const all = state.ledger || [];
    renderLedgerFilters();
    const items = ledgerFiltered();
    const dueReminders = WB.Ledger.reminders(all, new Date());
    const highContracts = all.filter((entry) => ledgerRisk(entry).level === "high").length;
    const typeCount = new Set(all.map((entry) => entry.contractType || "其他")).size;
    if (ui.ledgerSummary) {
      ui.ledgerSummary.textContent = `${all.length} 份合同 · ${typeCount} 类 · 高风险 ${highContracts} 份 · 合同原文全部存在本机`;
    }
    if (ui.ledgerTableCount) ui.ledgerTableCount.textContent = `共 ${items.length} 份 · 按到期日排序`;
    if (ui.ledgerDatesSub) ui.ledgerDatesSub.textContent = `最近 30 天 ${dueReminders.length} 项`;
    renderLedgerDates(all);

    if (!items.length) {
      const filtered = state.historyQuery.trim() || state.ledgerStatus !== "全部" || state.ledgerType !== "全部类型";
      const empty = filtered
        ? "<p>没有匹配的合同</p>"
        : '<p>台账还是空的</p><p class="ledger-empty-sub">新增一份合同，或审查完成后在结果页点「加入台账」。</p><button class="btn btn-primary" type="button" data-ledger-add>新增第一份合同</button>';
      ui.ledgerList.innerHTML = `<div class="ledger-empty">${empty}</div>`;
      return;
    }
    ui.ledgerList.innerHTML = items.map(ledgerRowHTML).join("");
  }

  function paymentRowHTML(payment, index) {
    const p = payment || {};
    return `<div class="payment-row" data-payment-row data-payment-id="${esc(p.id || "")}">
      <input class="payment-date" type="date" value="${esc(p.date || "")}" aria-label="第 ${index + 1} 个付款日期">
      <input class="payment-amount" type="text" maxlength="40" autocomplete="off" placeholder="金额" value="${esc(p.amount || "")}" aria-label="第 ${index + 1} 个付款金额">
      <input class="payment-note" type="text" maxlength="60" autocomplete="off" placeholder="备注（选填）" value="${esc(p.note || "")}" aria-label="第 ${index + 1} 个付款备注">
      <button class="icon-btn" type="button" data-remove-payment aria-label="删除付款节点">×</button>
    </div>`;
  }

  function renderPaymentEmpty() {
    if (!ui.ledgerPayments) return;
    const hasRows = ui.ledgerPayments.querySelector(".payment-row");
    const empty = ui.ledgerPayments.querySelector(".payment-empty");
    if (hasRows && empty) empty.remove();
    if (!hasRows && !empty) {
      ui.ledgerPayments.insertAdjacentHTML("beforeend", '<p class="payment-empty">还没有付款节点</p>');
    }
  }

  function renderPaymentRows(list) {
    if (!ui.ledgerPayments) return;
    const payments = Array.isArray(list) ? list : [];
    ui.ledgerPayments.innerHTML = payments.length
      ? payments.map(paymentRowHTML).join("")
      : '<p class="payment-empty">还没有付款节点</p>';
  }

  function addPaymentRow(payment) {
    if (!ui.ledgerPayments) return;
    const empty = ui.ledgerPayments.querySelector(".payment-empty");
    if (empty) empty.remove();
    const count = ui.ledgerPayments.querySelectorAll(".payment-row").length;
    ui.ledgerPayments.insertAdjacentHTML("beforeend", paymentRowHTML(payment, count));
    const rows = ui.ledgerPayments.querySelectorAll(".payment-row");
    const last = rows[rows.length - 1];
    const dateInput = last && last.querySelector(".payment-date");
    if (dateInput) dateInput.focus();
  }

  function collectPayments() {
    if (!ui.ledgerPayments) return [];
    const rows = Array.from(ui.ledgerPayments.querySelectorAll(".payment-row"));
    const out = [];
    for (const row of rows) {
      const date = row.querySelector(".payment-date").value;
      const amount = row.querySelector(".payment-amount").value.trim();
      const note = row.querySelector(".payment-note").value.trim();
      if (!date) {
        if (amount || note) return null;
        continue;
      }
      if (!WB.Ledger.parseDate(date)) return null;
      out.push({
        id: row.dataset.paymentId || WB.Ledger.createPaymentId(),
        date: date,
        amount: amount,
        note: note,
      });
    }
    return out;
  }

  function openLedgerForm(id, prefill) {
    const item = id ? (state.ledger || []).find((e) => e.id === id) : null;
    if (id && !item) {
      toast("这条台账记录已不存在", "error");
      return;
    }
    const data = item || prefill || {};
    state.editingLedgerId = item ? item.id : null;
    state.attachmentFilter = "all";
    closeSettings();
    ui.ledgerForm.reset();
    ui.ledgerFormTitle.textContent = item ? "编辑合同" : "新增合同";
    ui.ledgerTitle.value = data.title || "";
    ui.ledgerType.value = WB.CONTRACT_TYPES.includes(data.contractType)
      ? data.contractType
      : data.contractType
        ? "其他"
        : WB.CONTRACT_TYPES.includes(ui.typeSelect.value)
          ? ui.typeSelect.value
          : WB.CONTRACT_TYPES[0];
    ui.ledgerStatus.value = WB.Ledger.STATUSES.includes(data.status) ? data.status : "履行中";
    ui.ledgerCounterparty.value = data.counterparty || "";
    ui.ledgerAmount.value = data.amount || "";
    ui.ledgerStart.value = data.startDate || "";
    ui.ledgerEnd.value = data.endDate || "";
    ui.ledgerRenewal.value = data.renewalDate || "";
    renderPaymentRows(WB.Ledger.payments(data));
    if (ui.attachmentFilter) ui.attachmentFilter.value = "all";
    renderAttachments(item ? item.id : "");
    ui.ledgerNote.value = data.note || "";
    ui.ledgerReviewId.value = data.reviewId || "";
    ui.ledgerBackdrop.classList.remove("hidden");
    ui.ledgerDrawer.classList.remove("hidden");
    setTimeout(() => ui.ledgerTitle.focus(), 30);
  }

  function closeLedgerForm() {
    ui.ledgerDrawer.classList.add("hidden");
    ui.ledgerBackdrop.classList.add("hidden");
    state.editingLedgerId = null;
  }

  async function saveLedgerFromForm(event) {
    event.preventDefault();
    const title = ui.ledgerTitle.value.trim();
    if (!title) {
      toast("先填合同名称", "error");
      ui.ledgerTitle.focus();
      return;
    }
    const startDate = ui.ledgerStart.value;
    const endDate = ui.ledgerEnd.value;
    const renewalDate = ui.ledgerRenewal.value;
    if (startDate && endDate && endDate < startDate) {
      toast("到期日不能早于起始日", "error");
      return;
    }
    const payments = collectPayments();
    if (!payments) {
      toast("付款节点需要填写有效日期，或清空该行的金额 / 备注", "error");
      return;
    }

    const existing = state.editingLedgerId
      ? (state.ledger || []).find((e) => e.id === state.editingLedgerId)
      : null;
    const now = Date.now();
    const firstPayment = payments[0] || null;
    const entry = Object.assign({}, existing || {}, {
      id: existing ? existing.id : WB.Ledger.createId(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      title,
      contractType: ui.ledgerType.value,
      counterparty: ui.ledgerCounterparty.value.trim(),
      amount: ui.ledgerAmount.value.trim(),
      startDate,
      endDate,
      renewalDate,
      // 保留旧字段，方便旧版本 / CSV / 文书读取。
      paymentDate: firstPayment ? firstPayment.date : "",
      paymentAmount: firstPayment ? firstPayment.amount : "",
      payments: payments,
      status: ui.ledgerStatus.value,
      note: ui.ledgerNote.value.trim(),
      reviewId: ui.ledgerReviewId.value || (existing && existing.reviewId) || "",
    });

    const saved = await WB.saveLedgerEntry(entry);
    if (!saved) {
      toast("台账保存失败，请重试", "error");
      return;
    }
    const index = (state.ledger || []).findIndex((e) => e.id === entry.id);
    if (index >= 0) state.ledger[index] = entry;
    else state.ledger.unshift(entry);
    closeLedgerForm();
    renderLedger();
    renderHome();
    toast(existing ? "台账已更新" : "已加入台账");
  }

  async function deleteLedger(id) {
    const item = (state.ledger || []).find((e) => e.id === id);
    if (!item) return;
    const confirmed = await WB.confirm({
      title: "从台账删除这份合同？",
      message: `「${maskedHistoryTitle(item)}」删除后无法恢复，已上传的材料也会一并清理。`,
      confirmText: "删除",
      tone: "danger",
    });
    if (!confirmed) return;
    const ok = await WB.deleteLedgerEntry(id);
    if (!ok) {
      toast("删除失败，请重试", "error");
      return;
    }
    state.ledger = (state.ledger || []).filter((e) => e.id !== id);
    renderLedger();
    renderHome();
    toast("已从台账删除");
    if (WB.Attachments) {
      try {
        await WB.Attachments.removeEntry(id);
        await refreshAttachmentCounts();
      } catch (e) { /* 附件清理失败不阻塞台账删除 */ }
    }
  }

  // ═════════════ 对方主体档案 ═════════════

  function partyAmount(value) {
    const raw = String(value == null ? "" : value).trim();
    if (!raw || /\/\s*(月|年|天|小时|次)/.test(raw)) return null;
    const m = /^[¥￥]?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(万|亿)?/.exec(raw);
    if (!m) return null;
    let n = Number(m[1].replace(/,/g, ""));
    if (!isFinite(n)) return null;
    if (m[2] === "万") n *= 10000;
    if (m[2] === "亿") n *= 100000000;
    return n;
  }

  function partyGroups() {
    const map = new Map();
    (state.ledger || []).forEach((entry) => {
      if (!entry || !entry.id) return;
      const name = String(entry.counterparty || "").trim();
      if (!name) return;
      let group = map.get(name);
      if (!group) {
        group = { name, entries: [] };
        map.set(name, group);
      }
      group.entries.push(entry);
    });
    return Array.from(map.values()).map((group) => {
      const entries = group.entries.slice().sort(
        (a, b) => String(b.endDate || "").localeCompare(String(a.endDate || "")) ||
          Number(b.updatedAt || 0) - Number(a.updatedAt || 0)
      );
      let total = 0;
      let totalKnown = 0;
      let reviewed = 0;
      const counts = { high: 0, mid: 0, low: 0 };
      const riskMap = new Map();
      entries.forEach((entry) => {
        const amount = partyAmount(entry.amount);
        if (amount != null) {
          total += amount;
          totalKnown++;
        }
        const review = entry.reviewId
          ? (state.history || []).find((r) => r.id === entry.reviewId)
          : null;
        if (review && review.result) reviewed++;
        const findings = review && review.result && Array.isArray(review.result.findings)
          ? review.result.findings
          : [];
        findings.forEach((f) => {
          if (!f || typeof f !== "object") return;
          const level = f.level || WB.deriveLevel(f);
          const cls = LEVEL_CLS[level] || "low";
          counts[cls]++;
          const name = String(f.rule_name || f.rule_id || "未命名风险").trim();
          const current = riskMap.get(name) || { name, count: 0, level: "低", sample: "" };
          current.count++;
          if ((LEVEL_RANK[level] || 0) > (LEVEL_RANK[current.level] || 0)) current.level = level;
          if (!current.sample && f.clause_text) current.sample = String(f.clause_text).trim().slice(0, 90);
          riskMap.set(name, current);
        });
      });
      const risks = Array.from(riskMap.values())
        .sort(
          (a, b) =>
            (LEVEL_RANK[b.level] || 0) - (LEVEL_RANK[a.level] || 0) ||
            b.count - a.count ||
            a.name.localeCompare(b.name, "zh")
        )
        .slice(0, 5);
      const future = entries
        .map((e) => WB.Ledger.daysUntil(e.endDate, new Date()))
        .filter((d) => d != null && d >= 0)
        .sort((a, b) => a - b);
      return {
        name: group.name,
        entries,
        total: totalKnown ? total : null,
        counts,
        risks,
        reviewed,
        nextDue: future.length ? future[0] : null,
        level: counts.high ? "high" : counts.mid ? "mid" : counts.low ? "low" : "none",
      };
    }).sort(
      (a, b) =>
        b.entries.length - a.entries.length ||
        a.name.localeCompare(b.name, "zh")
    );
  }

  function partyBadge(group) {
    if (group.level === "none") return group.reviewed ? "未见明显风险" : "未审查";
    const n = group.counts[group.level];
    const label = group.level === "high" ? "高" : group.level === "mid" ? "中" : "低";
    return `${label} ${n}`;
  }

  function partyCardHTML(group) {
    const open = state.partyOpen === group.name;
    const stats = [
      `${group.entries.length} 份合同`,
      group.total != null ? `合计 ${formatLedgerAmount(Math.round(group.total))}` : "",
      group.nextDue != null ? `${group.nextDue} 天后到期` : "",
    ].filter(Boolean).join(" · ");
    const contracts = group.entries.map((entry) => {
      const meta = [
        entry.status || "履行中",
        entry.endDate ? `到期 ${ledgerDisplayDate(entry.endDate)}` : "",
      ].filter(Boolean).join(" · ");
      return `<button class="party-contract" type="button" data-party-contract="${esc(entry.id)}">
        <b>${esc(ledgerEntryTitle(entry))}</b>
        <em>${esc(meta)}</em>
      </button>`;
    }).join("");
    const risks = group.risks.length
      ? `<div class="party-risk-list">${group.risks.map((risk) => `
        <div class="party-risk-item">
          <span class="party-risk-badge ${LEVEL_CLS[risk.level] || ""}">${esc(risk.level)}</span>
          <span class="party-risk-text">
            <b>${esc(risk.name)}${risk.count > 1 ? ` · ${risk.count} 次` : ""}</b>
            ${risk.sample ? `<em>${esc(risk.sample)}</em>` : ""}
          </span>
        </div>`).join("")}</div>`
      : '<p class="party-note">还没有关联的审查报告。审查完成后在结果页点「加入台账」，这里会汇总历史风险口径。</p>';
    return `<article class="party-card${open ? " open" : ""}">
      <button class="party-head" type="button" data-party-toggle="${esc(group.name)}" aria-expanded="${open}">
        <span class="party-avatar">${esc(Array.from(group.name)[0] || "?")}</span>
        <span class="party-main"><b>${esc(group.name)}</b><em>${esc(stats)}</em></span>
        <span class="party-risk-badge ${group.level}">${esc(partyBadge(group))}</span>
      </button>
      ${open ? `<div class="party-body">
        <div class="party-section"><h4>签过的合同</h4><div class="party-contracts">${contracts}</div></div>
        <div class="party-section"><h4>历史条款口径</h4>${risks}</div>
        <p class="party-note">口径来自本机审查报告，仅供谈判参考，不构成法律意见。</p>
      </div>` : ""}
    </article>`;
  }

  function renderPartyList() {
    if (!ui.partyList) return;
    const groups = partyGroups();
    if (ui.partySummary) {
      ui.partySummary.textContent = groups.length
        ? `${groups.length} 个对方主体 · 按合同份数排序`
        : "台账里还没有填写对方主体";
    }
    if (!groups.length) {
      ui.partyList.innerHTML = '<p class="party-empty">台账里还没有填写对方主体的合同。<br>在合同台账里补上「对方」，这里会自动汇总。</p>';
      return;
    }
    const q = state.partyQuery.trim().toLowerCase();
    const filtered = q
      ? groups.filter((group) =>
          group.name.toLowerCase().indexOf(q) >= 0 ||
          group.entries.some((entry) =>
            [entry.title, entry.contractType, entry.note].join(" ").toLowerCase().indexOf(q) >= 0
          )
        )
      : groups;
    if (!filtered.length) {
      ui.partyList.innerHTML = `<p class="party-empty">没有匹配「${esc(state.partyQuery)}」的对方主体。</p>`;
      return;
    }
    ui.partyList.innerHTML = filtered.map(partyCardHTML).join("");
  }

  function openPartyDrawer(name) {
    if (!ui.partyDrawer) return;
    state.partyQuery = "";
    state.partyOpen = String(name || "");
    if (ui.partySearch) ui.partySearch.value = "";
    renderPartyList();
    ui.partyBackdrop.classList.remove("hidden");
    ui.partyDrawer.classList.remove("hidden");
  }

  function closePartyDrawer() {
    if (!ui.partyDrawer) return;
    ui.partyDrawer.classList.add("hidden");
    ui.partyBackdrop.classList.add("hidden");
  }

  // ═════════════ 附件管理 ═════════════

  function attachmentCount(entry) {
    if (!entry || !entry.id) return 0;
    return Number(state.attachmentCounts[entry.id]) || 0;
  }

  async function refreshAttachmentCounts() {
    if (!WB.Attachments) return;
    try {
      const metas = await WB.Attachments.listAll();
      const counts = {};
      (metas || []).forEach((meta) => {
        counts[meta.entryId] = (counts[meta.entryId] || 0) + 1;
      });
      state.attachmentCounts = counts;
    } catch (e) {
      state.attachmentCounts = {};
    }
  }

  function attachmentCategoryOptions(selected) {
    return WB.Attachments.CATEGORIES
      .map((item) => `<option value="${item.key}"${item.key === selected ? " selected" : ""}>${item.label}</option>`)
      .join("");
  }

  function attachmentRowHTML(item) {
    const ext = WB.Attachments.extension(item.name) || "file";
    const date = new Date(Number(item.createdAt) || Date.now());
    const day = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
    return `<div class="attachment-row" data-attachment-row="${esc(item.id)}">
      <span class="attachment-icon">${esc(ext)}</span>
      <span class="attachment-main">
        <b title="${esc(item.name)}">${esc(item.name)}</b>
        <em>${esc(WB.Attachments.formatSize(item.size))} · ${esc(day)}</em>
        <span class="attachment-meta">
          <select class="attachment-category" data-attachment-category="${esc(item.id)}" aria-label="材料分类">
            ${attachmentCategoryOptions(item.category)}
          </select>
          <input class="attachment-note" data-attachment-note="${esc(item.id)}" type="text" maxlength="200" value="${esc(item.note || "")}" placeholder="版本 / 说明（可选）" aria-label="材料版本或说明">
        </span>
      </span>
      <span class="attachment-actions">
        <button type="button" data-download-attachment="${esc(item.id)}" title="下载材料" aria-label="下载材料">${iconSvg("export")}</button>
        <button type="button" data-delete-attachment="${esc(item.id)}" title="删除材料" aria-label="删除材料">${iconSvg("trash")}</button>
      </span>
    </div>`;
  }

  function populateAttachmentFilter() {
    if (!ui.attachmentFilter || ui.attachmentFilter.options.length) return;
    ui.attachmentFilter.innerHTML = '<option value="all">全部材料</option>' +
      WB.Attachments.CATEGORIES.map((item) => `<option value="${item.key}">${item.label}</option>`).join("");
    ui.attachmentFilter.value = state.attachmentFilter || "all";
  }

  async function renderAttachments(entryId) {
    if (!ui.ledgerAttachments) return;
    const canEdit = !!entryId;
    if (ui.btnAddAttachment) ui.btnAddAttachment.disabled = !canEdit;
    if (!canEdit) {
      ui.ledgerAttachments.innerHTML = '<p class="attachment-empty">保存合同后可以添加材料。</p>';
      if (ui.attachmentSummary) ui.attachmentSummary.textContent = "";
      return;
    }
    populateAttachmentFilter();
    let items = [];
    try {
      items = await WB.Attachments.list(entryId);
    } catch (e) {
      ui.ledgerAttachments.innerHTML = '<p class="attachment-empty">当前浏览器无法使用材料存储。</p>';
      return;
    }
    if (state.editingLedgerId !== entryId) return;
    const filter = state.attachmentFilter || "all";
    const visible = filter === "all" ? items : items.filter((item) => item.category === filter);
    if (ui.attachmentSummary) {
      const label = filter === "all" ? "" : WB.Attachments.categoryLabel(filter);
      ui.attachmentSummary.textContent = items.length
        ? `${items.length} 份材料${label ? ` · ${label} · 显示 ${visible.length} 份` : ""}`
        : "还没有材料";
    }
    ui.ledgerAttachments.innerHTML = visible.length
      ? visible.map(attachmentRowHTML).join("")
      : `<p class="attachment-empty">${items.length ? "这个分类下还没有材料。" : "还没有材料。可添加合同原件、补充协议、履约证据、付款凭证等。"}</p>`;
  }

  async function handleAttachmentFiles() {
    const entryId = state.editingLedgerId;
    const files = Array.from((ui.attachmentInput && ui.attachmentInput.files) || []);
    if (ui.attachmentInput) ui.attachmentInput.value = "";
    if (!entryId || !files.length) return;
    let used = 0;
    try {
      const items = await WB.Attachments.list(entryId);
      used = items.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
    } catch (e) {
      toast("当前浏览器无法使用材料存储", "error");
      return;
    }
    let added = 0;
    let error = "";
    for (const file of files) {
      const reason = WB.Attachments.checkFile(file, used);
      if (reason) {
        error = error || `${file.name}：${reason}`;
        continue;
      }
      try {
        await WB.Attachments.add(entryId, file);
        used += file.size;
        added++;
      } catch (e) {
        error = error || `${file.name}：保存失败，可能超出浏览器存储空间`;
        break;
      }
    }
    await renderAttachments(entryId);
    await refreshAttachmentCounts();
    renderLedger();
    renderHome();
    if (error) toast(error, "error");
    else if (added) toast(`已添加 ${added} 份材料`);
  }

  async function downloadAttachment(id) {
    const entryId = state.editingLedgerId;
    if (!entryId) return;
    try {
      const items = await WB.Attachments.list(entryId);
      const meta = items.find((item) => item.id === id);
      const blob = await WB.Attachments.getBlob(id);
      if (!blob) {
        toast("材料文件不存在，可能已被清理", "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (meta && meta.name) || "材料";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      toast("材料下载失败", "error");
    }
  }

  async function updateAttachmentMeta(id, patch) {
    const entryId = state.editingLedgerId;
    if (!entryId || !id) return;
    try {
      await WB.Attachments.update(id, patch);
      await renderAttachments(entryId);
    } catch (e) {
      toast("材料信息保存失败，请重试", "error");
      await renderAttachments(entryId);
    }
  }

  async function deleteAttachment(id) {
    const entryId = state.editingLedgerId;
    if (!entryId) return;
    const confirmed = await WB.confirm({
      title: "删除这个材料？",
      message: "删除后无法恢复。",
      confirmText: "删除",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await WB.Attachments.remove(id);
    } catch (e) {
      toast("材料删除失败，请重试", "error");
      return;
    }
    await renderAttachments(entryId);
    await refreshAttachmentCounts();
    renderLedger();
    renderHome();
    toast("材料已删除");
  }

  function exportLedgerCsv() {
    const entries = state.ledger || [];
    if (!entries.length) {
      toast("台账还是空的");
      return;
    }
    const csv = WB.Ledger.buildCSV(entries.slice().sort(ledgerSort));
    downloadText("﻿" + csv, `合同台账-${dateStamp()}.csv`, "text/csv;charset=utf-8");
    toast("台账已导出 CSV");
  }

  function exportLedgerIcs(id) {
    const entries = id
      ? (state.ledger || []).filter((e) => e.id === id)
      : (state.ledger || []).filter((e) => e.status !== "已归档" && e.status !== "已终止");
    if (!entries.length) {
      toast(id ? "台账还是空的" : "没有需要提醒的合同");
      return;
    }
    const ics = WB.Ledger.buildICS(entries);
    if (!ics) {
      toast("还没有可导出的到期或付款日期", "error");
      return;
    }
    const name = id
      ? `${safeFilename(entries[0].title)}-提醒.ics`
      : `合同提醒-${dateStamp()}.ics`;
    downloadText(ics, name, "text/calendar;charset=utf-8");
    toast("提醒已导出，可导入手机日历");
  }

  function addCurrentToLedger() {
    if (!state.lastResult) {
      toast("先完成一次审查", "error");
      return;
    }
    const existing = state.lastReviewId
      ? (state.ledger || []).find((e) => e.reviewId === state.lastReviewId)
      : null;
    if (existing) {
      openLedgerForm(existing.id);
      toast("这份合同已在台账里");
      return;
    }
    const contractType = state.lastResult.contractType || ui.typeSelect.value;
    const stance = state.lastResult.stance || (state.settings && state.settings.stance) || "neutral";
    let draft = {};
    try {
      draft = WB.Ledger.extractDraft(state.lastContractText, { contractType, stance });
    } catch (e) {
      // 自动识别失败也要能正常打开台账表单，让用户手动填。
      draft = {};
    }
    openLedgerForm(null, Object.assign({}, draft, {
      title: reviewTitle(state.lastContractText, contractType),
      contractType,
      status: "待签",
      reviewId: state.lastReviewId || "",
    }));
    const filled = ["counterparty", "amount", "startDate", "endDate", "renewalDate", "note"]
      .filter((key) => draft[key]);
    if (Array.isArray(draft.payments) && draft.payments.length) filled.push("payments");
    if (filled.length) toast("已自动带入合同信息，请核对");
  }

  // ═════════════ 文书起草（V2） ═════════════

  function populateDocTypes() {
    if (!ui.docType) return;
    const current = state.docType || "demand";
    ui.docType.innerHTML = WB.DOC_TYPES.map(
      (t) => `<option value="${esc(t.key)}">${esc(t.label)}</option>`
    ).join("");
    const valid = WB.DOC_TYPES.some((t) => t.key === current);
    ui.docType.value = valid ? current : WB.DOC_TYPES[0].key;
    state.docType = ui.docType.value;
    updateDocLabels();
  }

  function updateDocLabels() {
    if (!ui.docType) return;
    const meta = WB.docTypeMeta(ui.docType.value || state.docType);
    state.docType = meta.key;
    if (ui.docDueLabel) ui.docDueLabel.textContent = meta.dueLabel;
    if (ui.docDemandLabel) ui.docDemandLabel.textContent = meta.demandLabel;
    if (ui.docFactsLabel) ui.docFactsLabel.textContent = meta.factsLabel;
    if (ui.docFacts) ui.docFacts.placeholder = meta.placeholder;
  }

  function defaultDocDate(type) {
    const d = new Date();
    if (type === "renewal") d.setDate(d.getDate() + 7);
    else if (type !== "terminate") d.setDate(d.getDate() + 15);
    const n = (v) => String(v).padStart(2, "0");
    return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`;
  }

  function docSourceData(value) {
    if (!value) return null;
    if (value === "current" && state.lastResult) {
      const contractType = state.lastResult.contractType || ui.typeSelect.value;
      const stance = state.lastResult.stance || "neutral";
      return {
        kind: "current",
        title: reviewTitle(state.lastContractText, contractType),
        contractText: state.lastContractText || "",
        contractType,
        stance,
        stanceLabel: state.lastResult.stanceLabel || WB.stanceLabel(contractType, stance),
        result: state.lastResult,
        ledger: null,
      };
    }
    if (value.indexOf("history:") === 0) {
      const id = value.slice(8);
      const item = (state.history || []).find((r) => r.id === id);
      if (!item) return null;
      const contractType = item.contractType || (item.result && item.result.contractType) || "";
      const stance = item.stance || (item.result && item.result.stance) || "neutral";
      return {
        kind: "history",
        title: item.title || reviewTitle(item.contractText, contractType),
        contractText: item.contractText || "",
        contractType,
        stance,
        stanceLabel: WB.stanceLabel(contractType, stance),
        result: item.result || null,
        ledger: null,
      };
    }
    if (value.indexOf("ledger:") === 0) {
      const id = value.slice(7);
      const entry = (state.ledger || []).find((e) => e.id === id);
      if (!entry) return null;
      const review = entry.reviewId
        ? (state.history || []).find((r) => r.id === entry.reviewId)
        : null;
      const contractType = (review && review.contractType) || entry.contractType || "";
      const stance = (review && (review.stance || (review.result && review.result.stance))) || "neutral";
      return {
        kind: "ledger",
        title: entry.title || "未命名合同",
        contractText: review ? review.contractText || "" : "",
        contractType,
        stance,
        stanceLabel: WB.stanceLabel(contractType, stance),
        result: review ? review.result : null,
        ledger: entry,
      };
    }
    return null;
  }

  async function loadDocDrafts() {
    if (!WB.listDocDrafts) return [];
    try { state.savedDocs = await WB.listDocDrafts(); }
    catch (e) { state.savedDocs = []; }
    return state.savedDocs;
  }

  function docSourceIdentity() {
    if (state.docSource === "current") {
      return "review:" + (state.lastReviewId || "current");
    }
    return state.docSource;
  }

  function docSourceValue(identity) {
    const key = String(identity || "");
    if (key === "review:" + (state.lastReviewId || "current")) return "current";
    if (key.indexOf("review:") === 0) {
      const historyKey = "history:" + key.slice(7);
      const exists = Array.from(ui.docSource.options).some((opt) => opt.value === historyKey);
      if (exists) return historyKey;
    }
    return key;
  }

  function docFormValues() {
    return {
      sender: ui.docSender ? ui.docSender.value.trim() : "",
      counterparty: ui.docCounterparty ? ui.docCounterparty.value.trim() : "",
      amount: ui.docAmount ? ui.docAmount.value.trim() : "",
      dueDate: ui.docDueDate ? ui.docDueDate.value : "",
      demandDate: ui.docDemandDate ? ui.docDemandDate.value : "",
      facts: ui.docFacts ? ui.docFacts.value.trim() : "",
    };
  }

  function selectedDocIndexes() {
    if (!ui.docClauseList) return [];
    return $$("#doc-clause-list input:checked")
      .map((el) => Number(el.dataset.docFinding))
      .filter((n) => Number.isInteger(n));
  }

  function currentDocRecord(content) {
    const identity = docSourceIdentity();
    const id = WB.docDraftId(identity, state.docType);
    const old = (state.savedDocs || []).find((item) => item.id === id);
    const now = Date.now();
    const data = state.docData || {};
    return {
      id: id,
      contractKey: identity,
      contractTitle: data.title || (old && old.contractTitle) || "",
      contractType: data.contractType || (old && old.contractType) || "",
      docType: state.docType,
      content: String(content || ""),
      form: docFormValues(),
      selected: selectedDocIndexes(),
      createdAt: old ? Number(old.createdAt) || now : now,
      updatedAt: now,
    };
  }

  function cancelDocSaveTimer() {
    if (state.docSaveTimer) {
      clearTimeout(state.docSaveTimer);
      state.docSaveTimer = null;
    }
  }

  async function saveCurrentDocDraft(opts) {
    const content = ui.docDraft ? ui.docDraft.value.trim() : "";
    if (!state.docSource || !content) return null;
    const record = currentDocRecord(content);
    let saved = null;
    try { saved = await WB.saveDocDraft(record); }
    catch (e) { saved = null; }
    if (!saved) {
      if (!opts || !opts.silent) setDocStatus("自动保存失败：本机存储不可用，请先导出文书。", "error");
      return null;
    }
    state.savedDocs = await WB.listDocDrafts();
    renderSavedDocOptions(saved.id);
    if (!opts || !opts.silent) setDocStatus("已自动保存到本机。");
    return saved;
  }

  function scheduleDocSave() {
    cancelDocSaveTimer();
    if (!ui.docDraft || !ui.docDraft.value.trim()) return;
    state.docSaveTimer = setTimeout(() => {
      state.docSaveTimer = null;
      saveCurrentDocDraft({ silent: true }).catch(() => {});
    }, 700);
  }

  function docDraftLabel(record) {
    const meta = WB.docTypeMeta(record.docType);
    const date = new Date(Number(record.updatedAt) || Date.now());
    return `${record.contractTitle || "未命名合同"} · ${meta.label} · ${date.toLocaleString("zh-CN")}`;
  }

  function renderSavedDocOptions(selectedId) {
    if (!ui.docSavedSelect) return;
    const list = state.savedDocs || [];
    const keep = selectedId != null ? selectedId : ui.docSavedSelect.value;
    ui.docSavedSelect.innerHTML =
      `<option value="">${list.length ? `选择已保存草稿（${list.length}）` : "还没有已保存草稿"}</option>` +
      list.map((record) => `<option value="${esc(record.id)}">${esc(docDraftLabel(record))}</option>`).join("");
    if (keep && list.some((record) => record.id === keep)) ui.docSavedSelect.value = keep;
  }

  function applySavedDoc(record) {
    if (!record) return false;
    const meta = WB.docTypeMeta(record.docType);
    state.docType = meta.key;
    ui.docType.value = meta.key;
    updateDocLabels();

    const selectValue = docSourceValue(record.contractKey);
    const sourceExists = Boolean(selectValue) && Array.from(ui.docSource.options).some((opt) => opt.value === selectValue);
    if (sourceExists) {
      ui.docSource.value = selectValue;
      state.docSource = selectValue;
      state.docSourceFilled = true;
      state.docData = docSourceData(record.contractKey);
      state.docFindings = state.docData && state.docData.result && Array.isArray(state.docData.result.findings)
        ? state.docData.result.findings.slice()
        : [];
      renderDocClauses();
    } else {
      // 原合同可能已删除；保留来源标识，草稿仍可继续编辑和保存。
      state.docSource = record.contractKey;
      state.docData = null;
      state.docFindings = [];
      if (ui.docSource) ui.docSource.value = "";
      if (ui.docClauseList) ui.docClauseList.innerHTML = "";
    }

    const form = record.form || {};
    ui.docSender.value = form.sender || "";
    ui.docCounterparty.value = form.counterparty || "";
    ui.docAmount.value = form.amount || "";
    ui.docDueDate.value = form.dueDate || "";
    ui.docDemandDate.value = form.demandDate || "";
    ui.docFacts.value = form.facts || "";
    setDocDraft(record.content || "");
    const selected = Array.isArray(record.selected) ? record.selected.map(Number) : [];
    $$("#doc-clause-list input").forEach((el) => {
      el.checked = selected.indexOf(Number(el.dataset.docFinding)) >= 0;
    });
    const data = state.docData;
    ui.docMeta.textContent = data
      ? `合同：${data.title}${data.contractType && data.contractType !== data.title ? " · " + data.contractType : ""} · ${data.stanceLabel || "中立（双方）"}`
      : `合同：${record.contractTitle || "未命名合同"}（原合同已不在本机）`;
    ui.btnDocGenerate.disabled = !data;
    ui.docSavedSelect.value = record.id;
    setDocStatus("已打开保存的草稿。");
    return true;
  }

  function restoreSavedDoc() {
    if (!state.docSource || !ui.docDraft || ui.docDraft.value.trim()) return false;
    const id = WB.docDraftId(docSourceIdentity(), state.docType);
    const record = (state.savedDocs || []).find((item) => item.id === id);
    return record ? applySavedDoc(record) : false;
  }

  async function openSelectedSavedDoc() {
    const id = ui.docSavedSelect ? ui.docSavedSelect.value : "";
    if (!id) {
      toast("先在「已保存草稿」里选一份");
      return;
    }
    const record = (state.savedDocs || []).find((item) => item.id === id);
    if (!record) {
      toast("这份草稿已不存在", "error");
      return;
    }
    cancelDocSaveTimer();
    if (state.docSource && ui.docDraft && ui.docDraft.value.trim()) {
      try { await saveCurrentDocDraft({ silent: true }); } catch (e) { /* 当前草稿保存失败不阻止打开 */ }
    }
    applySavedDoc(record);
    toast("已打开保存的草稿");
  }

  async function deleteSelectedSavedDoc() {
    const id = ui.docSavedSelect ? ui.docSavedSelect.value : "";
    if (!id) {
      toast("先在「已保存草稿」里选一份");
      return;
    }
    const record = (state.savedDocs || []).find((item) => item.id === id);
    if (!record) return;
    const confirmed = await WB.confirm({
      title: "删除保存的草稿？",
      message: `「${docDraftLabel(record)}」删除后无法恢复，当前正文仍会保留。`,
      confirmText: "删除",
      tone: "danger",
    });
    if (!confirmed) return;
    try { await WB.deleteDocDraft(id); }
    catch (e) {
      toast("删除失败：本机存储不可用", "error");
      return;
    }
    state.savedDocs = (state.savedDocs || []).filter((item) => item.id !== id);
    renderSavedDocOptions("");
    setDocStatus("已删除保存的草稿，当前正文仍保留。");
    toast("草稿已删除");
  }

  function populateDocSources() {
    if (!ui.docSource) return;
    const groups = [];
    const values = [];
    if (state.lastResult) {
      const type = state.lastResult.contractType || ui.typeSelect.value;
      const label = `当前审查 · ${maskedText(reviewTitle(state.lastContractText, type))}`;
      groups.push(`<option value="current">${esc(label)}</option>`);
      values.push("current");
    }
    if ((state.history || []).length) {
      const opts = state.history.slice(0, 30).map((item) => {
        const value = `history:${item.id}`;
        values.push(value);
        return `<option value="${esc(value)}">${esc(maskedHistoryTitle(item))}</option>`;
      }).join("");
      groups.push(`<optgroup label="审查历史">${opts}</optgroup>`);
    }
    if ((state.ledger || []).length) {
      const opts = state.ledger.slice(0, 30).map((entry) => {
        const value = `ledger:${entry.id}`;
        values.push(value);
        return `<option value="${esc(value)}">${esc(ledgerEntryTitle(entry))}</option>`;
      }).join("");
      groups.push(`<optgroup label="合同台账">${opts}</optgroup>`);
    }
    ui.docSource.innerHTML = groups.length
      ? groups.join("")
      : '<option value="">还没有可用的合同</option>';
    let next = state.docSource;
    if (next && values.indexOf(next) < 0 && ui.docDraft && ui.docDraft.value.trim()) {
      // 正在查看一份原合同已不在本机的草稿：保留在选项里，避免切页后清空正文。
      const draft = (state.savedDocs || []).find((item) => item.id === WB.docDraftId(next, state.docType));
      const label = `原合同已不在本机 · ${(draft && draft.contractTitle) || "已保存草稿"}`;
      ui.docSource.innerHTML += `<option value="${esc(next)}">${esc(label)}</option>`;
      values.push(next);
    }
    if (values.indexOf(next) < 0) next = values[0] || "";
    const changed = next !== state.docSource;
    state.docSource = next;
    ui.docSource.value = next;
    if (!next) {
      state.docSourceFilled = false;
      clearDocForm();
      return;
    }
    if (changed || !state.docSourceFilled) {
      if (changed) setDocDraft("");
      fillDocForm();
      state.docSourceFilled = true;
      restoreSavedDoc();
    }
    renderSavedDocOptions();
  }

  function docExtractedFacts(data) {
    if (!data) return {};
    try {
      return data.contractText
        ? WB.Ledger.extractDraft(data.contractText, {
            contractType: data.contractType,
            stance: data.stance,
          })
        : {};
    } catch (e) {
      return {};
    }
  }

  function docAutoDue(data, type) {
    if (!data) return "";
    const facts = docExtractedFacts(data);
    const ledger = data.ledger || {};
    const nextPay = WB.Ledger.nextPayment(ledger, new Date());
    if (type === "terminate" || type === "renewal") {
      return ledger.endDate || facts.endDate || (nextPay && nextPay.date) || facts.paymentDate || "";
    }
    return (nextPay && nextPay.date) || facts.paymentDate || ledger.endDate || facts.endDate || "";
  }

  function docAutoFacts(data, type) {
    if (!data) return "";
    const facts = docExtractedFacts(data);
    if (type === "demand") return "截至本函发出之日，对方仍未支付到期款项。";
    const issues = (data.result && Array.isArray(data.result.findings) ? data.result.findings : [])
      .filter((f) => (f.level || WB.deriveLevel(f)) === "高")
      .map((f) => f.risk_reason || f.rule_name || "")
      .filter(Boolean)
      .slice(0, 4);
    return issues.join("\n") || (data.result && data.result.summary) || facts.note || "";
  }

  function fillDocForm() {
    if (!ui.docCounterparty) return;
    const data = docSourceData(state.docSource);
    state.docData = data;
    if (!data) {
      clearDocForm();
      return;
    }
    const facts = docExtractedFacts(data);
    const ledger = data.ledger || {};
    ui.docSender.value = ledger.sender || facts.sender || "";
    ui.docCounterparty.value = ledger.counterparty || facts.counterparty || "";
    ui.docAmount.value = ledger.amount || facts.amount || "";
    ui.docDueDate.value = docAutoDue(data, state.docType);
    ui.docDemandDate.value = defaultDocDate(state.docType);
    ui.docFacts.value = docAutoFacts(data, state.docType);
    state.docFindings = data.result && Array.isArray(data.result.findings)
      ? data.result.findings.slice()
      : [];
    renderDocClauses();
    updateDocLabels();
    const typeText = data.contractType && data.contractType !== data.title
      ? ` · ${data.contractType}`
      : "";
    ui.docMeta.textContent = `合同：${data.title}${typeText} · ${data.stanceLabel || "中立（双方）"}`;
    ui.btnDocGenerate.disabled = false;
    setDocStatus("");
  }

  function clearDocForm() {
    cancelDocSaveTimer();
    state.docData = null;
    state.docFindings = [];
    if (ui.docSender) ui.docSender.value = "";
    if (ui.docCounterparty) ui.docCounterparty.value = "";
    if (ui.docAmount) ui.docAmount.value = "";
    if (ui.docDueDate) ui.docDueDate.value = "";
    if (ui.docDemandDate) ui.docDemandDate.value = defaultDocDate(state.docType);
    if (ui.docFacts) ui.docFacts.value = "";
    if (ui.docClauseList) ui.docClauseList.innerHTML = "";
    if (ui.docMeta) ui.docMeta.textContent = "还没有可用的合同";
    if (ui.btnDocGenerate) ui.btnDocGenerate.disabled = true;
    setDocDraft("");
    setDocStatus("");
  }

  function renderDocClauses() {
    if (!ui.docClauseList) return;
    const findings = (state.docFindings || [])
      .map((f, index) => ({ f, index, level: (f && (f.level || WB.deriveLevel(f))) || "低" }))
      .filter(({ level }) => level === "高" || level === "中");
    if (!findings.length) {
      ui.docClauseList.innerHTML = "";
      return;
    }
    const sorted = findings.sort(
      (a, b) =>
        (LEVEL_RANK[b.level] || 0) - (LEVEL_RANK[a.level] || 0) ||
        (Number(a.f.clause_index) || 0) - (Number(b.f.clause_index) || 0)
    );
    const hasHigh = sorted.some(({ level }) => level === "高");
    ui.docClauseList.innerHTML = sorted.slice(0, 12).map(({ f, index, level }) => {
      const checked = (hasHigh ? level === "高" : true) ? " checked" : "";
      const clause = Number(f.clause_index) > 0 ? `第 ${f.clause_index} 条` : "缺失条款";
      const name = f.rule_name || f.rule_id || "风险条款";
      const levelCls = level === "高" ? "high" : level === "中" ? "" : "low";
      return `<label class="doc-clause-row"><input type="checkbox" data-doc-finding="${index}"${checked}><span class="doc-clause-level ${levelCls}">${esc(level)}</span><span>${esc(clause)} · ${esc(name)}</span></label>`;
    }).join("");
  }

  function selectedDocFindings() {
    if (!ui.docClauseList) return [];
    return $$("#doc-clause-list input:checked")
      .map((el) => state.docFindings[Number(el.dataset.docFinding)])
      .filter(Boolean);
  }

  function setDocDraft(text) {
    if (!ui.docDraft) return;
    const value = String(text || "");
    ui.docDraft.value = value;
    ui.docDraft.classList.toggle("hidden", !value);
    if (ui.docEmpty) ui.docEmpty.classList.toggle("hidden", Boolean(value));
    if (ui.btnDocCopy) ui.btnDocCopy.disabled = !value;
    if (ui.btnDocExport) ui.btnDocExport.disabled = !value;
  }

  function setDocStatus(message, kind) {
    if (!ui.docStatus) return;
    ui.docStatus.textContent = message || "";
    ui.docStatus.className = "docs-status" + (kind ? " " + kind : "");
  }

  async function onDocSourceChange() {
    const next = ui.docSource.value;
    if (next === state.docSource) return;
    const token = ++state.docSwitchToken;
    cancelDocSaveTimer();
    if (ui.docDraft.value.trim()) await saveCurrentDocDraft({ silent: true });
    if (token !== state.docSwitchToken) return;
    state.docSource = next;
    state.docSourceFilled = Boolean(state.docSource);
    setDocDraft("");
    fillDocForm();
    const restored = restoreSavedDoc();
    renderSavedDocOptions();
    if (state.docSource) {
      setDocStatus(restored ? "已恢复这份合同保存的草稿。" : "已带入合同事实，请核对。");
    }
  }

  async function onDocTypeChange() {
    const next = ui.docType.value;
    if (next === state.docType) return;
    const token = ++state.docSwitchToken;
    cancelDocSaveTimer();
    if (ui.docDraft.value.trim()) await saveCurrentDocDraft({ silent: true });
    if (token !== state.docSwitchToken) return;
    state.docType = next;
    updateDocLabels();
    if (state.docData) {
      ui.docDueDate.value = docAutoDue(state.docData, state.docType);
      ui.docFacts.value = docAutoFacts(state.docData, state.docType);
    }
    if (ui.docDemandDate) ui.docDemandDate.value = defaultDocDate(state.docType);
    renderDocClauses();
    setDocDraft("");
    const restored = restoreSavedDoc();
    renderSavedDocOptions();
    setDocStatus(restored ? "已恢复这个文书类型保存的草稿。" : "已切换文书类型，请重新生成。");
  }

  function renderDocuments() {
    if (!ui.docSource) return;
    populateDocTypes();
    populateDocSources();
    renderSavedDocOptions();
    if (state.docSource && ui.docDraft && !ui.docDraft.value.trim()) restoreSavedDoc();
  }

  function docMetaText() {
    const data = state.docData || {};
    const meta = WB.docTypeMeta(state.docType);
    return `关联合同：${data.title || "未命名合同"} · 文书类型：${meta.label} · 生成日期：${new Date().toLocaleDateString("zh-CN")}`;
  }

  async function generateDocument() {
    if (state.docBusy) return;
    const data = state.docData || docSourceData(state.docSource);
    if (!data) {
      toast("先选择一份合同", "error");
      return;
    }
    const providerKey = state.settings.provider;
    const apiKey = (state.settings.apiKeys || {})[providerKey] || "";
    if (!apiKey) {
      openSettings();
      toast("先配置 API Key", "error");
      return;
    }
    if (ui.docDraft.value.trim()) {
      const confirmed = await WB.confirm({
        title: "重新生成会覆盖当前草稿",
        message: "当前正文会被新的生成结果替换，继续？",
        confirmText: "继续生成",
        tone: "primary",
      });
      if (!confirmed) return;
    }
    const meta = WB.docTypeMeta(state.docType);
    const messages = WB.buildDocMessages({
      docType: meta.key,
      contractTitle: data.title,
      contractType: data.contractType,
      stanceLabel: data.stanceLabel,
      sender: ui.docSender.value.trim(),
      counterparty: ui.docCounterparty.value.trim(),
      amount: ui.docAmount.value.trim(),
      dueDate: ui.docDueDate.value,
      demandDate: ui.docDemandDate.value,
      facts: ui.docFacts.value.trim(),
      findings: selectedDocFindings(),
    });
    state.docBusy = true;
    ui.btnDocGenerate.disabled = true;
    ui.btnDocGenerate.textContent = "起草中…";
    setDocStatus("正在起草，通常需要 10–30 秒。", "busy");
    const providerMeta = WB.PROVIDERS[providerKey] || {};
    try {
      const res = await WB.callLLM({
        baseUrl: state.settings.baseUrl || providerMeta.baseUrl,
        apiKey,
        model: state.settings.model || providerMeta.model,
        messages,
        maxTokens: 2600,
        jsonMode: false,
        timeoutMs: 120000,
        extraBody: providerMeta.extraBody || null,
      });
      const text = WB.cleanDocText(res.content);
      if (!text) throw new Error("模型没有返回可用的文书内容");
      setDocDraft(text);
      let savedDraft = null;
      try { savedDraft = await saveCurrentDocDraft({ silent: true }); } catch (e) { savedDraft = null; }
      renderSavedDocOptions();
      setDocStatus(
        savedDraft
          ? "草稿已生成并自动保存，请逐字核对事实、金额和日期后再发出。"
          : "草稿已生成，但本机存储不可用，未能自动保存，请先导出文书。",
        savedDraft ? "" : "error"
      );
      toast("文书草稿已生成");
    } catch (err) {
      const message = (err && err.message) || "生成失败，请重试";
      setDocStatus(message, "error");
      toast(message, "error");
    } finally {
      state.docBusy = false;
      if (ui.btnDocGenerate) {
        ui.btnDocGenerate.disabled = false;
        ui.btnDocGenerate.textContent = "生成草稿";
      }
    }
  }

  function exportDocumentDocx() {
    const text = ui.docDraft.value.trim();
    if (!text) {
      toast("先写或生成一份草稿", "error");
      return;
    }
    const data = state.docData || {};
    const meta = WB.docTypeMeta(state.docType);
    const blob = WB.buildDocDocx({ text, meta: docMetaText() });
    downloadBlob(blob, `${safeFilename(`${data.title || "合同"}-${meta.label}`)}-${dateStamp()}.docx`);
    toast("文书已导出（.docx）");
  }

  // ═════════════ 合同范本（V2）════════════

  function renderTemplates() {
    if (!ui.templateList) return;
    let meta = WB.templateMeta(state.templateKey);
    if (!meta || !meta.available) {
      meta = (WB.TEMPLATES || []).find((item) => item.available) || null;
      state.templateKey = meta ? meta.key : "";
    }
    renderTemplateList();
    if (!meta) {
      ui.templateFormWrap.classList.add("hidden");
      return;
    }
    renderTemplateFields();
    ui.templateMeta.textContent = templateMetaText(meta);
    if (!state.templateText) {
      if (state.templateManual) {
        ui.templateText.value = "";
        ui.templateText.classList.add("hidden");
        ui.templateEmpty.classList.remove("hidden");
        updateTemplateActions();
        setTemplateStatus("正文为空，可点「生成 / 更新正文」重新生成。");
      } else {
        generateTemplateText({ silent: true });
      }
    } else {
      ui.templateText.value = state.templateText;
      updateTemplateActions();
    }
  }

  function renderTemplateList() {
    if (!ui.templateList) return;
    ui.templateList.innerHTML = (WB.TEMPLATES || []).map((item) => {
      const active = item.key === state.templateKey && item.available;
      const badge = item.available ? (active ? "当前" : "可用") : "后续";
      return `<button class="template-card${active ? " active" : ""}${item.available ? "" : " disabled"}"
        type="button" data-template="${esc(item.key)}" aria-pressed="${active ? "true" : "false"}"
        ${item.available ? "" : "disabled"}>
        <span class="template-card-top">
          <span class="template-card-icon" aria-hidden="true">${iconSvg(item.icon || "document")}</span>
          <span class="template-card-name">${esc(item.label)}</span>
          <span class="template-card-badge">${badge}</span>
        </span>
        <span class="template-card-desc">${esc(item.desc || "")}</span>
      </button>`;
    }).join("");
  }

  function renderTemplateFields() {
    const meta = WB.templateMeta(state.templateKey);
    if (!meta || !meta.available) {
      ui.templateFormWrap.classList.add("hidden");
      return;
    }
    ui.templateFormWrap.classList.remove("hidden");
    ui.templateFormTitle.textContent = meta.label;
    ui.templateFormDesc.textContent = meta.desc || "";
    const values = state.templateValues || {};
    ui.templateFields.innerHTML = (meta.fields || []).map((field) => {
      const value = String(values[field.key] || "");
      const max = Number(field.maxlength) > 0 ? Number(field.maxlength) : (field.type === "textarea" ? 800 : 120);
      const control = field.type === "textarea"
        ? `<textarea data-template-field="${esc(field.key)}" rows="3" maxlength="${max}" placeholder="${esc(field.placeholder || "")}">${esc(value)}</textarea>`
        : `<input data-template-field="${esc(field.key)}" type="text" maxlength="${max}" autocomplete="off" placeholder="${esc(field.placeholder || "")}" value="${esc(value)}">`;
      return `<label class="field${field.wide ? " field-wide" : ""}">
        <span class="field-label">${esc(field.label)}${field.optional ? ' <span class="field-optional">选填</span>' : ""}</span>
        ${control}
      </label>`;
    }).join("");
    $$("[data-template-field]", ui.templateFields).forEach((el) => {
      el.addEventListener("input", () => onTemplateFieldInput(el));
    });
  }

  function onTemplateFieldInput(el) {
    if (!el) return;
    state.templateValues[el.dataset.templateField] = el.value;
    if (state.templateManual) {
      setTemplateStatus("表单已修改；正文有你手动改过的内容，点「生成 / 更新正文」才会应用。");
      return;
    }
    const meta = WB.templateMeta(state.templateKey);
    setTemplateText(WB.buildTemplateText(state.templateKey, state.templateValues), false);
    ui.templateMeta.textContent = templateMetaText(meta);
    setTemplateStatus("正文已随表单更新，可直接在右侧修改。");
  }

  function onTemplateTextInput() {
    state.templateText = ui.templateText.value;
    state.templateManual = true;
    ui.templateEmpty.classList.add("hidden");
    updateTemplateActions();
    setTemplateStatus(
      state.templateText.trim()
        ? "正文已手动修改；表单改动不会自动覆盖，点「生成 / 更新正文」可重建。"
        : "正文为空，可点「生成 / 更新正文」重新生成。"
    );
  }

  function templateTouched() {
    if (state.templateManual) return true;
    return Object.keys(state.templateValues || {}).some(
      (key) => String(state.templateValues[key] || "").trim()
    );
  }

  async function onTemplatePick(e) {
    const btn = e.target.closest("[data-template]");
    if (!btn || btn.disabled) return;
    const key = btn.dataset.template;
    if (!key || key === state.templateKey) return;
    if (templateTouched()) {
      const confirmed = await WB.confirm({
        title: "切换范本会清空当前内容",
        message: "当前填写的内容和正文都会被清空，继续？",
        confirmText: "切换范本",
        tone: "primary",
      });
      if (!confirmed) return;
    }
    state.templateKey = key;
    state.templateValues = {};
    state.templateText = "";
    state.templateManual = false;
    renderTemplateList();
    renderTemplateFields();
    await generateTemplateText({ silent: true });
  }

  async function generateTemplateText(opts) {
    const meta = WB.templateMeta(state.templateKey);
    if (!meta || !meta.available) return;
    const force = !!(opts && opts.force);
    if (state.templateManual && force) {
      const confirmed = await WB.confirm({
        title: "重新生成会覆盖手写正文",
        message: "你手动修改过的正文会被重新生成的结果替换，继续？",
        confirmText: "继续生成",
        tone: "primary",
      });
      if (!confirmed) return;
    }
    if (state.templateManual && !force) return;
    const text = WB.buildTemplateText(state.templateKey, state.templateValues);
    if (!text) {
      setTemplateStatus("这个范本还没有开放。", "error");
      return;
    }
    setTemplateText(text, false);
    ui.templateMeta.textContent = templateMetaText(meta);
    if (opts && opts.silent) {
      setTemplateStatus("填写左侧信息，正文会自动更新；也可以直接改右侧正文。");
    } else {
      setTemplateStatus("正文已生成，可直接修改，或复制 / 导出 / 送去审查。");
      toast("合同正文已生成");
    }
  }

  function setTemplateText(text, manual) {
    state.templateText = String(text || "");
    state.templateManual = !!manual;
    if (!ui.templateText) return;
    ui.templateText.value = state.templateText;
    const has = !!state.templateText.trim();
    ui.templateEmpty.classList.toggle("hidden", has);
    ui.templateText.classList.toggle("hidden", !has);
    updateTemplateActions();
  }

  function updateTemplateActions() {
    const has = !!(state.templateText || "").trim();
    [ui.btnTemplateCopy, ui.btnTemplateExport, ui.btnTemplateReview].forEach((btn) => {
      if (btn) btn.disabled = !has;
    });
  }

  function templateMetaText(meta) {
    const m = meta || WB.templateMeta(state.templateKey) || {};
    return `合同范本：${m.label || "合同"} · 生成日期：${new Date().toLocaleDateString("zh-CN")}`;
  }

  function setTemplateStatus(text, kind) {
    if (!ui.templateStatus) return;
    ui.templateStatus.textContent = text || "";
    ui.templateStatus.classList.toggle("error", kind === "error");
    ui.templateStatus.classList.toggle("busy", kind === "busy");
  }

  function exportTemplateDocx() {
    const text = ui.templateText.value.trim();
    if (!text) {
      toast("先生成一份合同正文", "error");
      return;
    }
    const meta = WB.templateMeta(state.templateKey);
    if (!meta || !meta.available) {
      toast("这个范本还没有开放", "error");
      return;
    }
    const blob = WB.buildTemplateDocx({ text, meta: templateMetaText(meta) });
    downloadBlob(blob, `${safeFilename(`合同范本-${meta.label}`)}-${dateStamp()}.docx`);
    toast("合同范本已导出（.docx）");
  }

  function sendTemplateToReview() {
    const text = ui.templateText.value.trim();
    if (!text) {
      toast("先生成一份合同正文", "error");
      return;
    }
    if (state.running) {
      toast("正在审查，等这次完成再送新合同", "error");
      return;
    }
    const meta = WB.templateMeta(state.templateKey);
    if (!meta || !meta.available) {
      toast("这个范本还没有开放", "error");
      return;
    }
    nextReview();
    ui.input.value = text;
    updateCharCount();
    setType(meta.contractType, false);
    ui.typeHint.textContent = "";
    ui.input.focus();
    toast("已带入合同审查，确认视角后点「开始审查」");
  }

  // ═════════════ 合同版本对比（V3）════════════

  function compareSourceOptions() {
    const options = [{ value: "manual", label: "手动粘贴 / 上传" }];
    if (state.lastResult) {
      const title = reviewTitle(state.lastContractText, state.lastResult.contractType || state.settings.contractType);
      options.push({ value: "current", label: "当前审查 · " + maskedText(title) });
    }
    (state.history || []).slice(0, 30).forEach((item) => {
      options.push({
        value: "history:" + item.id,
        label: "历史 · " + maskedHistoryTitle(item) + " · " + formatHistoryDate(item.createdAt, true),
      });
    });
    return options;
  }

  function fillCompareSourceSelect(el, value) {
    if (!el) return "manual";
    const options = compareSourceOptions();
    el.innerHTML = options
      .map((option) => `<option value="${esc(option.value)}">${esc(option.label)}</option>`)
      .join("");
    el.value = options.some((option) => option.value === value) ? value : "manual";
    return el.value;
  }

  function renderCompareSources() {
    if (!ui.compareOldSource) return;
    const oldValue = fillCompareSourceSelect(ui.compareOldSource, state.compareOldSource);
    const newValue = fillCompareSourceSelect(ui.compareNewSource, state.compareNewSource);
    let dropped = false;
    // 选中的历史记录已被删除或已滑出最近 30 条时，不再沿用旧的风险结果。
    if (oldValue !== state.compareOldSource) {
      state.compareOldSource = oldValue;
      state.compareOldResult = null;
      state.compareOldTitle = "";
      dropped = true;
    }
    if (newValue !== state.compareNewSource) {
      state.compareNewSource = newValue;
      state.compareNewResult = null;
      state.compareNewTitle = "";
      dropped = true;
    }
    if (dropped) invalidateCompare();
    if (!ui.compareOldText.value.trim() && !state.compareOldResult) {
      setCompareMeta("old", "手动粘贴或上传旧版合同；也可从历史审查带入");
    }
    if (!ui.compareNewText.value.trim() && !state.compareNewResult) {
      setCompareMeta("new", "手动粘贴或上传新版合同；也可从历史审查带入");
    }
  }

  async function onCompareSourceChange(side) {
    const isOld = side === "old";
    const select = isOld ? ui.compareOldSource : ui.compareNewSource;
    const textarea = isOld ? ui.compareOldText : ui.compareNewText;
    const previous = isOld ? state.compareOldSource : state.compareNewSource;
    const value = select.value;
    if (value === previous) return;
    if (value === "manual") {
      if (isOld) {
        state.compareOldSource = "manual";
        state.compareOldResult = null;
        state.compareOldTitle = "";
      } else {
        state.compareNewSource = "manual";
        state.compareNewResult = null;
        state.compareNewTitle = "";
      }
      invalidateCompare();
      setCompareMeta(side, "手动粘贴 / 上传 · 风险对比不可用");
      return;
    }

    let payload = null;
    if (value === "current" && state.lastResult) {
      payload = {
        text: state.lastContractText || "",
        result: state.lastResult,
        title: reviewTitle(state.lastContractText, state.lastResult.contractType || state.settings.contractType),
      };
    } else if (value.indexOf("history:") === 0) {
      const id = value.slice("history:".length);
      const item = (state.history || []).find((record) => record.id === id);
      if (item && item.result) {
        payload = {
          text: item.contractText || "",
          result: item.result,
          title: item.title || reviewTitle(item.contractText, item.contractType),
        };
      }
    }

    if (!payload) {
      select.value = previous;
      toast("这条审查记录已不存在", "error");
      return;
    }
    if (textarea.value.trim() && textarea.value !== payload.text) {
      const confirmed = await WB.confirm({
        title: "带入这份记录会覆盖当前文本",
        message: "当前输入框里的内容会被这份记录的合同文本替换，继续？",
        confirmText: "带入记录",
        tone: "primary",
      });
      if (!confirmed) {
        select.value = previous;
        return;
      }
    }
    textarea.value = payload.text;
    if (isOld) {
      state.compareOldSource = value;
      state.compareOldResult = payload.result;
      state.compareOldTitle = payload.title;
    } else {
      state.compareNewSource = value;
      state.compareNewResult = payload.result;
      state.compareNewTitle = payload.title;
    }
    invalidateCompare();
    setCompareMeta(side, `已带入审查结果：${maskedText(payload.title || "未命名合同")}；修改文本后风险对比失效`);
  }

  function onCompareTextInput(side) {
    const isOld = side === "old";
    const textarea = isOld ? ui.compareOldText : ui.compareNewText;
    const select = isOld ? ui.compareOldSource : ui.compareNewSource;
    if (select.value !== "manual") select.value = "manual";
    if (isOld) {
      state.compareOldSource = "manual";
      state.compareOldResult = null;
      state.compareOldTitle = "";
    } else {
      state.compareNewSource = "manual";
      state.compareNewResult = null;
      state.compareNewTitle = "";
    }
    invalidateCompare();
    setCompareMeta(side, textarea.value.trim() ? "手动文本 · 风险对比不可用" : "手动粘贴 / 上传 · 风险对比不可用");
  }

  async function handleCompareFile(side, file) {
    if (!file) return;
    if (state.parsingFile) {
      toast("正在解析文件，稍等一下", "error");
      return;
    }
    const isOld = side === "old";
    const input = isOld ? ui.compareOldFile : ui.compareNewFile;
    const textarea = isOld ? ui.compareOldText : ui.compareNewText;
    const select = isOld ? ui.compareOldSource : ui.compareNewSource;
    state.parsingFile = true;
    setCompareMeta(side, `正在解析 ${file.name}……`, "busy");
    try {
      const parsed = await parseWithTimeout(file);
      textarea.value = parsed.text;
      select.value = "manual";
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      const pages = parsed.meta && parsed.meta.pages ? ` · ${parsed.meta.pages} 页` : "";
      const warning = parsed.warnings && parsed.warnings.length ? ` · ${parsed.warnings[0]}` : "";
      const kind = parsed.warnings && parsed.warnings.length ? "warn" : "ok";
      setCompareMeta(
        side,
        `已从 ${parsed.fileName} 提取 ${parsed.text.length.toLocaleString("zh-CN")} 字${pages}${warning}；风险对比不可用`,
        kind
      );
      if (parsed.warnings && parsed.warnings.length) toast(parsed.warnings[0]);
    } catch (err) {
      setCompareMeta(side, (err && err.message) || "文件解析失败", "error");
      toast((err && err.message) || "文件解析失败", "error");
    } finally {
      state.parsingFile = false;
      if (input) input.value = "";
    }
  }

  function invalidateCompare() {
    if (!state.compareResult) return;
    state.compareResult = null;
    if (ui.compareOutput) {
      ui.compareOutput.classList.add("hidden");
      ui.compareOutput.innerHTML = "";
    }
    if (ui.compareEmpty) ui.compareEmpty.classList.remove("hidden");
    if (ui.btnCompareExport) ui.btnCompareExport.disabled = true;
    setCompareStatus("文本或来源已变更，请重新对比。");
  }

  function runCompare() {
    const oldText = ui.compareOldText.value.trim();
    const newText = ui.compareNewText.value.trim();
    if (!oldText || !newText) {
      toast("旧版和新版都需要有文本", "error");
      return;
    }
    if (oldText.length > 50000 || newText.length > 50000) {
      toast("单版文本不能超过 5 万字", "error");
      return;
    }
    let result;
    try {
      result = WB.compareContracts(oldText, newText, {
        oldResult: state.compareOldResult,
        newResult: state.compareNewResult,
        oldLabel: state.compareOldTitle || "旧版",
        newLabel: state.compareNewTitle || "新版",
      });
    } catch (err) {
      toast((err && err.message) || "对比失败", "error");
      return;
    }
    if (!result) {
      toast("两份文本都没有内容", "error");
      return;
    }
    state.compareResult = result;
    if (ui.compareEmpty) ui.compareEmpty.classList.add("hidden");
    if (ui.compareOutput) ui.compareOutput.classList.remove("hidden");
    if (ui.btnCompareExport) ui.btnCompareExport.disabled = false;
    renderCompareResult();
    const riskHint = result.risk ? "，含风险变化" : "；两边都从审查带入后可看风险变化";
    setCompareStatus(
      `已比较：修改 ${result.summary.modified} · 新增 ${result.summary.added} · 删除 ${result.summary.removed}${riskHint}`
    );
  }

  function renderCompareResult() {
    if (!state.compareResult || !ui.compareOutput) return;
    ui.compareOutput.innerHTML = WB.renderCompareBody(state.compareResult, {
      onlyChanged: !!(ui.compareOnlyChanged && ui.compareOnlyChanged.checked),
    });
  }

  function exportCompare() {
    if (!state.compareResult) {
      toast("先完成一次对比", "error");
      return;
    }
    const meta = `旧版：${state.compareOldTitle || state.compareResult.oldTitle} · 新版：${state.compareNewTitle || state.compareResult.newTitle} · 对比日期：${new Date().toLocaleDateString("zh-CN")}`;
    const blob = WB.buildCompareDocx(state.compareResult, meta);
    downloadBlob(blob, `合同版本对比-${dateStamp()}.docx`);
    toast("对比报告已导出（.docx）");
  }

  function setCompareMeta(side, text, kind) {
    const el = side === "old" ? ui.compareOldMeta : ui.compareNewMeta;
    if (!el) return;
    el.textContent = text || "";
    el.className = "compare-meta" + (kind ? " " + kind : "");
  }

  function setCompareStatus(text, kind) {
    if (!ui.compareStatus) return;
    ui.compareStatus.textContent = text || "";
    ui.compareStatus.className = "docs-status" + (kind ? " " + kind : "");
  }

  function hideStates() {
    clearBeam();
    [ui.empty, ui.running, ui.result, ui.error].forEach((el) => el.classList.add("hidden"));
  }

  function showEmpty() {
    hideStates();
    ui.empty.classList.remove("hidden");
    switchView("review");
    updateCharCount();
  }

  function showRunning() {
    hideStates();
    ui.running.classList.remove("hidden");
    switchView("review");
  }

  function showError(err) {
    hideStates();
    ui.error.classList.remove("hidden");
    switchView("review");
    ui.errorTitle.textContent = err && err.code === "auth" ? "API Key 有问题" : "审查中断";
    ui.errorDetail.textContent = (err && err.message) || "未知错误，请重试。";
  }

  // ═════════════ 审查流程 ═════════════

  async function startReview() {
    if (state.running) return;
    if (state.parsingFile) { toast("正在解析文件，稍等一下"); return; }

    const text = ui.input.value.trim();
    if (text.length < 50) { toast("合同内容太短（至少 50 字）", "error"); return; }
    if (text.length > 50000) { toast("合同超过 5 万字上限，请分拆后再审", "error"); return; }

    const providerKey = state.settings.provider;
    const apiKey = (state.settings.apiKeys || {})[providerKey] || "";
    if (!apiKey) {
      openSettings();
      toast("先配置 API Key", "error");
      return;
    }

    state.running = true;
    state.abort = new AbortController();
    const statuses = {};
    showRunning();
    renderPipeline(ui.pipeline, statuses);
    ui.runningTitle.textContent = "正在准备审查……";
    ui.runningDetail.textContent = "整个过程通常需要 30–90 秒";

    const settings = {
      provider: providerKey,
      baseUrl: state.settings.baseUrl || WB.PROVIDERS[providerKey].baseUrl,
      model: state.settings.model || WB.PROVIDERS[providerKey].model,
      apiKey,
    };

    const onProgress = (e) => {
      statuses[e.step] = e.status;
      renderPipeline(ui.pipeline, statuses);
      if (e.status === "running") {
        ui.runningTitle.textContent = RUNNING_TITLES[e.step] || "正在审查……";
      }
      if (e.status === "done" && e.detail) {
        ui.runningDetail.textContent = `第 ${e.step} 步完成 · ${e.detail}`;
      }
      if (e.status === "error") {
        ui.runningDetail.textContent = e.detail || "该步骤失败";
      }
    };

    try {
      const contractType = ui.typeSelect.value;
      const stance = state.settings.stance || "neutral";
      const stanceLabel = WB.stanceLabel(contractType, stance);
      const result = await WB.runPipeline({
        contractText: text,
        contractType,
        stance,
        stanceLabel,
        settings,
        hiddenNames: state.settings.hiddenNames || [],
        masking: state.settings.masking !== false,
        signal: state.abort.signal,
        onProgress,
      });

      state.running = false;
      state.lastContractText = text;
      state.lastResult = result;
      const savedAt = Date.now();
      const record = {
        id: "rv_" + savedAt,
        createdAt: savedAt,
        contractType,
        stance,
        title: reviewTitle(text, contractType),
        contractText: text,
        result,
      };
      state.lastReviewId = record.id;
      showResult(result, text);

      await WB.saveCurrent({
        contractText: text,
        contractType,
        stance,
        result,
        savedAt,
        reviewId: record.id,
      });
      const savedReview = await WB.saveReview(record);
      if (savedReview) {
        state.history = [savedReview].concat(
          (state.history || []).filter((r) => r.id !== savedReview.id)
        );
        renderHome();
        renderLedger();
        toast("审查完成");
      } else {
        toast("审查完成，但历史记录保存失败", "error");
      }
    } catch (err) {
      state.running = false;
      if (err && err.code === "aborted") {
        showEmpty();
        toast("已取消审查");
        return;
      }
      showError(err);
    }
  }

  function cancelReview() {
    if (state.abort) state.abort.abort();
  }

  function nextReview() {
    state.lastResult = null;
    state.lastContractText = "";
    state.lastReviewId = null;
    ui.input.value = "";
    ui.typeHint.textContent = "";
    updateCharCount();
    resetFileStatus();
    WB.clearCurrent().catch(() => {});
    showEmpty();
    ui.input.focus();
  }

  function renderPipeline(container, statuses) {
    if (!container) return;
    container.innerHTML = STEPS.map((s) => {
      const st = statuses[s.n] || "pending";
      const dot = st === "done" ? "✓" : st === "error" ? "!" : String(s.n);
      return `<div class="pipeline-step step-${st}">
        <span class="step-dot">${dot}</span>
        <span class="step-label">${s.label}</span>
      </div>`;
    }).join("");
  }

  // ═════════════ 结果渲染 ═════════════

  function showResult(result, contractText) {
    clearOcrPending();
    state.lastResult = result;
    state.lastContractText = contractText;
    state.reviewStatus = {};
    state.reviewStatusFilter = "all";
    if (ui.riskStatusFilter) ui.riskStatusFilter.value = "all";
    state.docSource = "current";
    state.docSourceFilled = false;
    if (ui.docDraft) setDocDraft("");
    hideStates();
    ui.result.classList.remove("hidden");
    switchView("review");

    const resultType = result.contractType && WB.CONTRACT_TYPES.includes(result.contractType)
      ? result.contractType
      : state.settings.contractType;
    ui.typeSelect.value = resultType;
    if (ui.reviewType) ui.reviewType.value = resultType;
    state.settings.contractType = resultType;
    state.settings.stance = result.stance || "neutral";
    populateStances(resultType);

    const c = result.counts || { high: 0, mid: 0, low: 0 };
    ui.resultStats.innerHTML = `
      <span class="result-stat high">高风险 <b>${c.high}</b></span>
      <span class="result-stat mid">中风险 <b>${c.mid}</b></span>
      <span class="result-stat low">低风险 <b>${c.low}</b></span>
      <span class="result-stat score">综合评分 <b>${result.score == null ? "—" : result.score}</b><span>/100</span></span>
      <span class="result-stat">审查视角 <b>${esc(result.stanceLabel || WB.stanceLabel(resultType, result.stance))}</b></span>`;

    ui.contractView.innerHTML = WB.highlightContract(contractText, result.findings || []);
    ui.reportView.innerHTML = result.reportHtml || "";
    ui.riskCount.textContent = `${(result.findings || []).length} 条风险`;
    renderQualityCard(result);
    renderRiskList(result);
    renderPipeline(ui.pipelineResult, { 1: "done", 2: "done", 3: "done", 4: "done", 5: "done" });
    activateTab("list");
    state.reviewStatusToken += 1;
    loadReviewStatusForCurrent(result, state.reviewStatusToken);
  }

  async function loadReviewStatusForCurrent(result, token) {
    if (!WB.getReviewStatus) return;
    try {
      const map = await WB.getReviewStatus(state.lastReviewId || "current");
      if (state.lastResult !== result || state.reviewStatusToken !== token) return;
      state.reviewStatus = map || {};
      renderRiskList(result);
      renderQualityCard(result);
    } catch (e) {
      if (state.lastResult !== result || state.reviewStatusToken !== token) return;
      // 状态读取失败时保留全待复核，不阻塞结果展示。
      state.reviewStatus = {};
    }
  }

  function renderQualityCard(result) {
    if (!ui.reviewQuality) return;
    if (!WB.Quality) {
      ui.reviewQuality.classList.add("hidden");
      return;
    }
    const q = WB.Quality.summary(result);
    const reviewCounts = WB.Review.counts(result.findings || [], state.reviewStatus);
    const facts = [
      ["规则命中", q.facts.rules],
      ["法规片段", q.facts.regs],
      ["校验提示", q.facts.checks],
      ["人工复核", `${reviewCounts.done}/${reviewCounts.total}`],
      ["总耗时", q.facts.time],
    ];
    ui.reviewQuality.innerHTML = `
      <span class="quality-status ${q.tone}"><i></i>${esc(q.status)}</span>
      <span class="quality-note">${esc(q.note)}</span>
      <span class="quality-facts">${facts.map(([label, value]) => `<span>${esc(label)} <b>${esc(String(value))}</b></span>`).join("")}</span>
      <button id="btn-trace" class="quality-trace-btn" type="button">审查轨迹 <span aria-hidden="true">→</span></button>`;
    ui.reviewQuality.classList.remove("hidden");
  }

  function traceStepHtml(step, maxMs) {
    const pct = step.ms == null || !maxMs ? 0 : Math.max(3, Math.round((step.ms / maxMs) * 100));
    return `<li class="trace-step">
      <span class="trace-dot${step.ms == null ? " muted" : ""}" aria-hidden="true"></span>
      <span class="trace-step-main">
        <b>${esc(step.label)}</b>
        <em>${esc(step.detail)}</em>
        <span class="trace-bar-wrap" aria-hidden="true"><span class="trace-bar" style="width:${pct}%"></span></span>
      </span>
      <span class="trace-time">${esc(step.ms == null ? "—" : WB.Quality.duration(step.ms))}</span>
    </li>`;
  }

  function renderTrace(result) {
    const q = WB.Quality.summary(result);
    const maxMs = Math.max.apply(null, q.steps.map((step) => (step.ms == null ? 0 : step.ms)).concat([1]));
    const summary = [
      ["总耗时", q.facts.time],
      ["条款", (result.clauses || []).length],
      ["规则命中", q.facts.rules],
      ["风险", (result.findings || []).length],
    ];
    const summaryHtml = `<div class="trace-summary">${summary
      .map(([label, value]) => `<div><span>${esc(label)}</span><b>${esc(String(value))}</b></div>`)
      .join("")}</div>`;

    const stepsHtml = q.steps.map((step) => traceStepHtml(step, maxMs)).join("");
    const noTrace = q.hasTrace
      ? ""
      : '<p class="trace-more">本次结果来自旧版本，没有记录分步耗时；其余信息仍可核对。</p>';

    const reviewCounts = WB.Review.counts(result.findings || [], state.reviewStatus);
    const visibleIssues = q.issues.slice(0, 8);
    const issuesHtml = visibleIssues.length
      ? `<div class="trace-issues">${visibleIssues
          .map((item) => {
            const severity = item.severity === "error" ? "异常" : item.severity === "warning" ? "提醒" : "";
            return `<div class="trace-issue${item.severity === "error" ? " error" : ""}">
              <div class="trace-issue-head"><span>${esc(item.source)}</span><em>${esc(item.type)}</em>${severity ? `<em>${esc(severity)}</em>` : ""}</div>
              <p>${esc(item.text || "未提供说明")}</p>
              ${item.suggestion ? `<span class="trace-issue-fix">建议：${esc(item.suggestion)}</span>` : ""}
            </div>`;
          })
          .join("")}${q.issues.length > visibleIssues.length ? `<p class="trace-more">还有 ${q.issues.length - visibleIssues.length} 项未展开。</p>` : ""}</div>`
      : '<p class="trace-ok">模型复核与本地校验均无异常。</p>';

    const rulesHtml = q.rules.length
      ? `<div id="trace-rules-list" class="trace-rules">${q.rules
          .map((rule, index) => `<span class="trace-rule ${LEVEL_CLS[rule.level] || ""}${index >= 12 ? " extra" : ""}" title="${esc(rule.basis)}">${esc(rule.name)}</span>`)
          .join("")}</div>`
      : '<p class="trace-ok">本次没有命中规则。</p>';
    const rulesToggleHtml = q.rules.length > 12
      ? `<button id="btn-trace-rules-more" class="trace-more-btn" type="button" aria-expanded="false" aria-controls="trace-rules-list" data-count="${q.rules.length - 12}"><span class="trace-more-label">展开剩余 ${q.rules.length - 12} 条规则</span><span class="trace-more-chevron" aria-hidden="true"></span></button>`
      : "";

    return `${summaryHtml}${noTrace}
      <div class="trace-section">
        <h3 class="trace-section-title">执行阶段</h3>
        <ol class="trace-steps">${stepsHtml}</ol>
      </div>
      <div class="trace-section">
        <h3 class="trace-section-title">质量复核</h3>
        <p class="trace-quality-line"><span class="quality-status ${q.tone}"><i></i>${esc(q.status)}</span><span>${esc(q.note)}</span></p>
        <p class="trace-review-line">人工复核：已处理 ${reviewCounts.done}/${reviewCounts.total} · 已确认 ${reviewCounts.confirmed} · 已修改 ${reviewCounts.revised} · 忽略 ${reviewCounts.ignored} · 待复核 ${reviewCounts.pending}</p>
        ${issuesHtml}
      </div>
      <div class="trace-section">
        <div class="trace-section-head">
          <h3 class="trace-section-title">规则命中</h3>
          ${rulesToggleHtml}
        </div>
        ${rulesHtml}
      </div>`;
  }

  function openTrace() {
    const result = state.lastResult;
    if (!result || !ui.traceDrawer || !WB.Quality) return;
    const q = WB.Quality.summary(result);
    if (ui.traceSub) {
      ui.traceSub.textContent = [result.contractType, result.stanceLabel, q.status, result.dateText]
        .filter(Boolean)
        .join(" · ");
    }
    if (ui.traceBody) ui.traceBody.innerHTML = renderTrace(result);
    ui.traceDrawer.classList.remove("hidden");
    if (ui.traceBackdrop) ui.traceBackdrop.classList.remove("hidden");
  }

  function closeTrace() {
    if (ui.traceDrawer) ui.traceDrawer.classList.add("hidden");
    if (ui.traceBackdrop) ui.traceBackdrop.classList.add("hidden");
  }

  function riskStatusOptions(selected) {
    return WB.Review.STATUSES
      .map((item) => `<option value="${item.key}"${item.key === selected ? " selected" : ""}>${item.label}</option>`)
      .join("");
  }

  function renderRiskList(result) {
    const findings = (result.findings || []).map((f, i) => {
      const key = WB.Review.findingKey(f);
      return Object.assign({}, f, {
        level: f.level || WB.deriveLevel(f),
        _idx: i,
        _key: key,
        _status: WB.Review.normalizeStatus(state.reviewStatus[key]),
      });
    });
    const counts = WB.Review.counts(findings, state.reviewStatus);
    if (ui.riskReviewSummary) ui.riskReviewSummary.textContent = WB.Review.summaryText(counts);
    if (!findings.length) {
      ui.riskList.innerHTML = '<p class="empty-line">未发现明显风险。仍建议逐条核对合同原文与材料。</p>';
      return;
    }
    const filtered = state.reviewStatusFilter === "all"
      ? findings
      : findings.filter((f) => f._status === state.reviewStatusFilter);
    if (!filtered.length) {
      ui.riskList.innerHTML = '<p class="empty-line">当前筛选状态下没有风险条目。</p>';
      return;
    }

    let html = "";
    ["高", "中", "低"].forEach((level) => {
      const list = filtered
        .filter((f) => f.level === level)
        .sort((a, b) => Math.max(b.fairness, b.clarity, b.exposure) - Math.max(a.fairness, a.clarity, a.exposure));
      if (!list.length) return;
      html += `<div class="risk-group-title"><span class="risk-mark ${LEVEL_MARK[level]}"></span>${level}风险 · ${list.length}</div>`;
      list.forEach((f) => {
        html += `<div class="risk-item ${LEVEL_CLS[level]}" role="button" tabindex="0" data-idx="${f._idx}">
          <div class="risk-item-head">
            <span class="risk-mark ${LEVEL_MARK[level]}"></span>
            <span class="risk-item-name">${esc(f.rule_name || f.rule_id)}</span>
            <select class="risk-status-select ${f._status}" data-risk-status="${esc(f._key)}" aria-label="人工复核状态">
              ${riskStatusOptions(f._status)}
            </select>
          </div>
          <p class="risk-item-text">${esc((f.clause_text || "").slice(0, 90))}</p>
          <div class="risk-item-basis">${esc(f.basis || "")}</div>
        </div>`;
      });
    });

    ui.riskList.innerHTML = html || '<p class="empty-line">未发现明显风险。</p>';
  }

  async function setRiskReviewStatus(key, status) {
    if (!state.lastResult || !key) return;
    const result = state.lastResult;
    state.reviewStatusToken += 1;
    const previous = state.reviewStatus[key] || "pending";
    state.reviewStatus = Object.assign({}, state.reviewStatus, { [key]: status });
    renderRiskList(result);
    renderQualityCard(result);
    try {
      const saved = await WB.setReviewStatus(state.lastReviewId || "current", key, status);
      if (state.lastResult !== result) return;
      state.reviewStatus = saved || {};
      renderRiskList(result);
      renderQualityCard(result);
    } catch (e) {
      if (state.lastResult !== result) return;
      state.reviewStatus = Object.assign({}, state.reviewStatus, { [key]: previous });
      renderRiskList(result);
      renderQualityCard(result);
      toast("复核状态保存失败", "error");
    }
  }

  function clearBeam() {
    beamMark = null;
    clearTimeout(beamResizeTimer);
    if (!ui.contractView) return;
    ui.contractView.querySelectorAll(".hl-beam-rect").forEach((el) => el.remove());
    ui.contractView.querySelectorAll("mark.hl-beam-source").forEach((el) => {
      el.classList.remove("hl-beam-source");
    });
    ui.contractView.querySelectorAll("mark.hl-flash").forEach((el) => {
      el.classList.remove("hl-flash");
    });
  }

  function redrawBeam() {
    if (!beamMark || !ui.contractView || !ui.contractView.contains(beamMark)) return;
    const mark = beamMark;
    clearBeam();
    mark.classList.add("hl-beam-source");
    showBeam(mark);
  }

  function scheduleBeamRedraw() {
    if (!beamMark) return;
    clearTimeout(beamResizeTimer);
    beamResizeTimer = setTimeout(redrawBeam, 120);
  }

  // 高风险条款：在原文每一行外画一圈旋转光束，参考问数精灵登录按钮的 BorderBeam。
  function showBeam(mark) {
    beamMark = mark;
    const view = ui.contractView;
    const viewRect = view.getBoundingClientRect();
    const rects = Array.from(mark.getClientRects()).filter((r) => r.width > 2 && r.height > 2);
    if (!rects.length) return;

    rects.forEach((r) => {
      const beam = document.createElement("div");
      beam.className = "hl-beam-rect";
      beam.setAttribute("aria-hidden", "true");
      beam.style.left = `${r.left - viewRect.left + view.scrollLeft - 4}px`;
      beam.style.top = `${r.top - viewRect.top + view.scrollTop - 4}px`;
      beam.style.width = `${r.width + 8}px`;
      beam.style.height = `${r.height + 8}px`;
      view.appendChild(beam);
    });
  }

  function jumpToRisk(idx, sourceBtn) {
    $$(".risk-item.is-active").forEach((el) => el.classList.remove("is-active"));
    clearBeam();

    let mark = ui.contractView.querySelector(`mark[data-risk-index="${idx}"]`);
    // 同一条款可能对应多个风险点，高亮只保留一个；回退到相同原文的标记
    if (!mark && state.lastResult && state.lastResult.findings) {
      const target = state.lastResult.findings[Number(idx)];
      if (target) {
        const alt = state.lastResult.findings.findIndex((f) => f.clause_text === target.clause_text);
        if (alt >= 0) mark = ui.contractView.querySelector(`mark[data-risk-index="${alt}"]`);
      }
    }
    if (!mark) {
      toast("正文中未定位到该条款，可对照右侧原文核对", "error");
      return;
    }

    if (sourceBtn) sourceBtn.classList.add("is-active");
    mark.scrollIntoView({ behavior: "smooth", block: "center" });

    const finding = state.lastResult && state.lastResult.findings
      ? state.lastResult.findings[Number(idx)]
      : null;
    const level = finding ? (finding.level || WB.deriveLevel(finding)) : "";
    if (level === "高") {
      mark.classList.add("hl-beam-source");
      showBeam(mark);
      return;
    }

    mark.classList.add("hl-flash");
    setTimeout(() => mark.classList.remove("hl-flash"), 1200);
  }

  function activateTab(tab) {
    state.reportTab = tab;
    $$(".panel-tab").forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    ui.riskList.classList.toggle("hidden", tab !== "list");
    if (ui.riskReviewBar) ui.riskReviewBar.classList.toggle("hidden", tab !== "list");
    ui.reportView.classList.toggle("hidden", tab !== "report");
  }

  // ═════════════ 文件解析 ═════════════

  function setFileStatus(text, kind) {
    ui.fileStatus.textContent = text;
    ui.fileStatus.className = "file-status" + (kind ? " " + kind : "");
  }

  function clearOcrPending() {
    state.ocrPending = null;
    if (ui.btnOcr) {
      ui.btnOcr.classList.add("hidden");
      ui.btnOcr.disabled = false;
    }
    if (ui.btnOcrCancel) {
      ui.btnOcrCancel.classList.add("hidden");
      ui.btnOcrCancel.disabled = false;
    }
  }

  function resetFileStatus() {
    if (state.ocrAbort) state.ocrAbort.abort();
    clearOcrPending();
    setFileStatus("支持文字层 PDF / DOCX / TXT / 照片；文件只在本机解析", "");
    if (ui.fileInput) ui.fileInput.value = "";
  }

  function showOcrPrompt(file, parsed) {
    const pages = Math.max(1, Number(parsed.meta && parsed.meta.pages) || 1);
    const limit = (WB.PARSE_LIMITS && WB.PARSE_LIMITS.maxOcrPages) || 30;
    if (pages > limit) {
      clearOcrPending();
      setFileStatus(`扫描件有 ${pages} 页，OCR 最多支持 ${limit} 页，请拆分后再上传`, "error");
      return;
    }
    state.ocrPending = { file: file, pages: pages, kind: parsed.ocrKind };
    const provider = WB.PROVIDERS[state.settings.provider];
    const label = provider ? provider.label : state.settings.provider;
    const model = state.settings.model || "当前模型";
    const what = parsed.ocrKind === "image" ? "一张图片" : `扫描版 PDF（${pages} 页）`;
    setFileStatus(
      `检测到${what}。OCR 会把图片发给 ${label} · ${model}，识别后请核对文字`,
      "warn"
    );
    if (ui.btnOcr) {
      ui.btnOcr.classList.remove("hidden");
      ui.btnOcr.disabled = false;
    }
    if (ui.btnOcrCancel) ui.btnOcrCancel.classList.add("hidden");
  }

  function cancelOcr() {
    if (state.ocrAbort) state.ocrAbort.abort();
    if (ui.btnOcrCancel) ui.btnOcrCancel.disabled = true;
    setFileStatus("正在取消 OCR……", "warn");
  }

  async function startOcr() {
    const pending = state.ocrPending;
    if (!pending || state.ocrBusy) return;
    if (state.parsingFile) {
      toast("还在解析文件，稍等一下", "error");
      return;
    }
    const providerKey = state.settings.provider;
    const apiKey = (state.settings.apiKeys || {})[providerKey] || "";
    if (!apiKey) {
      openSettings();
      toast("先配置 API Key", "error");
      return;
    }
    state.ocrBusy = true;
    state.ocrAbort = new AbortController();
    if (ui.btnOcr) ui.btnOcr.disabled = true;
    if (ui.btnOcrCancel) {
      ui.btnOcrCancel.classList.remove("hidden");
      ui.btnOcrCancel.disabled = false;
    }
    setFileStatus("正在准备 OCR……", "");
    try {
      const result = await WB.ocrFile(pending.file, state.settings, {
        signal: state.ocrAbort.signal,
        onProgress: (p) => {
          const verb = p.phase === "render" ? "渲染" : "识别";
          setFileStatus(`正在${verb}第 ${p.page}/${p.total} 页……`, "");
        },
      });
      ui.input.value = result.text;
      ui.input.dispatchEvent(new Event("input", { bubbles: true }));
      updateCharCount();
      showEmpty();
      setFileStatus(
        `已识别 ${result.pages} 页 · ${result.text.length.toLocaleString("zh-CN")} 字；请核对文字后再审查`,
        "ok"
      );
      toast("OCR 完成，请核对识别出的文字");
      clearOcrPending();
      ui.input.focus();
    } catch (err) {
      if (err && err.code === "aborted") {
        setFileStatus("已取消 OCR，可以换个文件或重试", "warn");
      } else {
        const message = (err && err.message) || "OCR 失败";
        setFileStatus(message, "error");
        toast(message, "error");
      }
      if (ui.btnOcr) ui.btnOcr.disabled = false;
      if (ui.btnOcrCancel) ui.btnOcrCancel.classList.add("hidden");
    } finally {
      state.ocrBusy = false;
      state.ocrAbort = null;
    }
  }

  function parseWithTimeout(file) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("文件解析超时（60 秒），请检查文件是否损坏或拆分后再试")),
        60000
      );
      WB.parseFile(file).then(
        (result) => { clearTimeout(timer); resolve(result); },
        (err) => { clearTimeout(timer); reject(err); }
      );
    });
  }

  async function handleFile(file) {
    if (state.ocrBusy) {
      toast("正在 OCR，稍等一下", "error");
      return;
    }
    if (state.parsingFile || !file) return;
    clearOcrPending();
    state.parsingFile = true;
    showEmpty();
    setFileStatus(`正在解析 ${file.name}……`, "");
    try {
      const parsed = await parseWithTimeout(file);
      if (parsed.needsOcr) {
        showOcrPrompt(file, parsed);
        return;
      }
      clearOcrPending();
      ui.input.value = parsed.text;
      ui.input.dispatchEvent(new Event("input", { bubbles: true }));
      updateCharCount();
      showEmpty();

      const pages = parsed.meta && parsed.meta.pages ? ` · ${parsed.meta.pages} 页` : "";
      const warning = parsed.warnings && parsed.warnings.length ? ` · ${parsed.warnings[0]}` : "";
      const tooLong = parsed.text.length > WB.PARSE_LIMITS.maxTextChars;
      const kind = tooLong ? "error" : parsed.warnings && parsed.warnings.length ? "warn" : "ok";
      setFileStatus(
        `已从 ${parsed.fileName} 提取 ${parsed.text.length.toLocaleString("zh-CN")} 字${pages}${warning}`,
        kind
      );
      if (parsed.warnings && parsed.warnings.length) toast(parsed.warnings[0]);
      ui.input.focus();
    } catch (err) {
      clearOcrPending();
      const message = (err && err.message) || "文件解析失败";
      setFileStatus(message, "error");
      toast(message, "error");
    } finally {
      state.parsingFile = false;
      ui.fileInput.value = "";
    }
  }

  // ═════════════ 输入辅助 ═════════════

  function updateCharCount() {
    const n = ui.input.value.length;
    ui.charCount.textContent = n.toLocaleString("zh-CN") + " 字";
    ui.charCount.style.color = n > 50000 ? "var(--high)" : n > 30000 ? "var(--mid)" : "";
  }

  function scheduleTypeRecommend() {
    clearTimeout(state.recommendTimer);
    state.recommendTimer = setTimeout(recommendType, 350);
  }

  function recommendType() {
    const text = ui.input.value;
    if (text.length < 60) return;
    let best = null;
    let bestScore = 0;

    Object.keys(TYPE_KEYWORDS).forEach((type) => {
      let score = 0;
      TYPE_KEYWORDS[type].forEach((word) => {
        let from = 0;
        while (true) {
          const at = text.indexOf(word, from);
          if (at < 0 || score >= 30) break;
          score += 1;
          from = at + word.length;
        }
      });
      if (score > bestScore) { bestScore = score; best = type; }
    });

    const current = ui.typeSelect.value;
    if (best && bestScore >= 3 && best !== current) {
      ui.typeSelect.value = best;
      if (ui.reviewType) ui.reviewType.value = best;
      state.settings.contractType = best;
      populateStances(best);
      showTypeHint(`检测到像「${best}」，已切换`);
    } else if (best && best !== current && bestScore >= 2) {
      showTypeHint(`看起来更像「${best}」？可在上方切换`);
    }
  }

  function showTypeHint(text) {
    ui.typeHint.textContent = text;
    clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(() => { ui.typeHint.textContent = ""; }, 5000);
  }

  function loadSample(key) {
    const sample = (WB.SAMPLES || []).find((s) => s.key === key);
    if (!sample) return;
    ui.input.value = sample.text;
    updateCharCount();
    setType(sample.name);
    showTypeHint(`已载入示例：${sample.name}`);
    resetFileStatus();
    ui.input.focus();
  }

  // ═════════════ AI 助手（V3.4） ═════════════

  function renderAssistantTemplates() {
    if (!ui.assistantTemplates) return;
    const list = WB.Assistant ? WB.Assistant.TEMPLATES : [];
    ui.assistantTemplates.innerHTML = list.map((item) => {
      const active = state.assistantTemplate === item.key ? " active" : "";
      return `<button class="assistant-template${active}" data-assistant-template="${esc(item.key)}" type="button">` +
        `<b>${esc(item.label)}</b><span>${esc(item.desc)}</span>` +
        (item.write ? '<em>需审批</em>' : "") +
        `</button>`;
    }).join("");
  }

  function selectAssistantTemplate(key) {
    const tpl = WB.Assistant ? WB.Assistant.templateByKey(key) : null;
    if (!tpl) return;
    state.assistantTemplate = tpl.key;
    (tpl.modules || []).forEach((key) => { delete state.assistantExcluded[key]; });
    if (ui.assistantQuestion) ui.assistantQuestion.value = tpl.question;
    setAssistantWriteMode(Boolean(tpl.write));
    renderAssistantTemplates();
    setAssistantStatus(tpl.write ? "修改提案模式：生成后会先进入审批中心，不会直接写入。" : "");
    if (ui.assistantQuestion) ui.assistantQuestion.focus();
  }

  function setAssistantWriteMode(on) {
    state.assistantWriteMode = Boolean(on);
    updateAssistantModeUI();
  }

  function assistantWriteTarget() {
    const currentText = ui.docDraft ? ui.docDraft.value.trim() : "";
    if (currentText && state.docSource) {
      const record = currentDocRecord(currentText);
      const data = state.docData || {};
      const label = `${data.title || record.contractTitle || "未命名合同"} · ${WB.docTypeMeta(record.docType).label}`;
      return { record: record, label: label };
    }
    const latest = (state.savedDocs || [])[0];
    if (latest) {
      return {
        record: latest,
        label: `${latest.contractTitle || "未命名合同"} · ${WB.docTypeMeta(latest.docType).label}`,
      };
    }
    return null;
  }

  function updateAssistantModeUI() {
    if (!ui.assistantAllowWrite) return;
    const allow = state.settings && state.settings.allowAiWrite === true;
    ui.assistantAllowWrite.checked = allow;
    const write = state.assistantWriteMode;
    if (ui.assistantWriteChip) ui.assistantWriteChip.classList.toggle("hidden", !write);
    if (ui.btnAssistantAsk) {
      ui.btnAssistantAsk.textContent = write ? "生成修改提案" : "生成回答";
      let disabled = false;
      if (write && !allow) disabled = true;
      if (write && !assistantWriteTarget()) disabled = true;
      ui.btnAssistantAsk.disabled = disabled || state.assistantBusy;
    }
    if (!write) {
      updateAssistantActions();
      return;
    }
    const target = assistantWriteTarget();
    if (ui.assistantWriteTarget) {
      ui.assistantWriteTarget.textContent = !allow
        ? "先打开右侧「允许 AI 修改」"
        : target
          ? "目标：" + target.label
          : "当前没有可修改的文书草稿";
    }
    updateAssistantActions();
  }

  function toggleAllowAiWrite() {
    const allow = Boolean(ui.assistantAllowWrite && ui.assistantAllowWrite.checked);
    state.settings.allowAiWrite = allow;
    WB.saveSettings(state.settings).catch(() => {});
    if (!allow && state.assistantWriteMode) {
      state.assistantWriteMode = false;
      setAssistantStatus("已关闭写入模式；AI 仍然可以回答和写草稿，但不能生成修改提案。");
    } else if (allow) {
      setAssistantStatus("已允许生成修改提案；每次写入仍需在审批中心逐次授权。");
    } else {
      setAssistantStatus("已关闭 AI 修改；助手恢复只读。");
    }
    updateAssistantModeUI();
    toast(allow ? "已允许 AI 生成修改提案（仍需逐次审批）" : "已关闭 AI 修改");
  }

  function updateAssistantFulltextNote() {
    if (!ui.assistantFulltextNote) return;
    if (!state.lastResult || !state.lastContractText) {
      ui.assistantFulltextNote.textContent = "先审查一份合同，才能带入全文。";
      return;
    }
    ui.assistantFulltextNote.textContent = state.assistantFulltext
      ? `本次将发送 ${state.lastContractText.length} 字（发送前按设置脱敏）`
      : "默认只发审查摘要；勾选后才发送合同全文。";
  }

  function assistantAvailability() {
    return {
      review: Boolean(state.lastResult),
      ledger: (state.ledger || []).length > 0,
      docs: (state.savedDocs || []).length > 0 || Boolean(ui.docDraft && ui.docDraft.value.trim()),
      rules: Array.isArray(WB.RULES) && WB.RULES.length > 0,
      law: typeof WB.searchLaw === "function",
      compare: Boolean(state.compareResult),
      history: (state.history || []).length > 0,
    };
  }

  function contextText(key, label, text, extra) {
    return Object.assign({ key: key, label: label, text: String(text || ""), chars: String(text || "").length }, extra || {});
  }

  function collectReviewContext() {
    const result = state.lastResult;
    if (!result) return null;
    const counts = result.counts || {};
    const findings = (result.findings || []).slice().sort((a, b) => {
      const la = a.level || WB.deriveLevel(a);
      const lb = b.level || WB.deriveLevel(b);
      return (LEVEL_RANK[lb] || 0) - (LEVEL_RANK[la] || 0) || (Number(a.clause_index) || 0) - (Number(b.clause_index) || 0);
    });
    const lines = [
      "合同类型：" + (result.contractType || ui.typeSelect.value || "未标注"),
      "审查视角：" + (result.stanceLabel || "中立（双方）"),
      "综合评分：" + (result.score != null ? result.score : "—") + "/100",
      "风险数量：高 " + (counts.high || 0) + " · 中 " + (counts.mid || 0) + " · 低 " + (counts.low || 0),
      "整体摘要：" + (result.summary || "（审查结果没有摘要）"),
    ];
    if (WB.Review && state.lastReviewId) {
      try {
        const rc = WB.Review.counts(findings, state.reviewStatus || {});
        lines.push("人工复核：已处理 " + rc.done + "/" + rc.total + " · 待复核 " + rc.pending);
      } catch (e) { /* 复核状态缺失不影响上下文 */ }
    }
    lines.push("", "主要风险（最多 5 条）：");
    if (!findings.length) {
      lines.push("本次审查没有发现中高风险条款。");
    } else {
      findings.slice(0, 5).forEach((f, i) => {
        const level = f.level || WB.deriveLevel(f);
        const clause = Number(f.clause_index) > 0 ? "第 " + f.clause_index + " 条" : "缺失条款";
        lines.push(`${i + 1}. [${level}] ${clause} · ${f.rule_name || f.rule_id || "风险"}`);
        if (f.risk_reason) lines.push("   风险：" + String(f.risk_reason).slice(0, 280));
        if (f.basis) lines.push("   依据：" + String(f.basis).slice(0, 160));
        if (f.suggestion) lines.push("   建议：" + String(f.suggestion).slice(0, 220));
      });
    }
    if (state.assistantFulltext && state.lastContractText) {
      lines.push("", "【合同全文】", state.lastContractText);
    }
    return contextText(
      "review",
      state.assistantFulltext ? "当前审查（含全文）" : "当前审查",
      lines.join("\n"),
      state.assistantFulltext ? { limit: 54000 } : null
    );
  }

  function collectLedgerContext() {
    const entries = state.ledger || [];
    if (!entries.length) return null;
    const lines = [`共 ${entries.length} 份合同，以下列出最近 ${Math.min(20, entries.length)} 份：`];
    entries.slice(0, 20).forEach((entry) => {
      let next = null;
      try { next = WB.Ledger.nextPayment(entry, new Date()); } catch (e) { next = null; }
      const parts = [
        entry.title || "未命名合同",
        "对方 " + (entry.counterparty || "未填"),
        "金额 " + formatLedgerAmount(entry.amount),
        "到期 " + (entry.endDate || "未填"),
        "状态 " + (entry.status || "未填"),
      ];
      if (next && next.date) parts.push("下次付款 " + next.date + (next.amount ? " " + next.amount : ""));
      lines.push("- " + parts.join("｜"));
    });
    return contextText("ledger", "合同台账", lines.join("\n"));
  }

  function collectDocsContext() {
    const saved = state.savedDocs || [];
    const current = ui.docDraft ? ui.docDraft.value.trim() : "";
    if (!saved.length && !current) return null;
    const lines = [];
    if (saved.length) {
      lines.push(`已保存草稿 ${saved.length} 份：`);
      saved.slice(0, 10).forEach((item) => {
        lines.push(`- ${item.contractTitle || "未命名合同"} · ${WB.docTypeMeta(item.docType).label} · ${String(item.content || "").length} 字`);
      });
    }
    if (current) {
      lines.push("", "【当前草稿正文】");
      lines.push(current.slice(0, 3000));
      if (current.length > 3000) lines.push("……（当前草稿超过 3000 字，以上为前 3000 字）");
    }
    return contextText("docs", "文书草稿", lines.join("\n"));
  }

  function collectRulesContext(question) {
    const rules = Array.isArray(WB.RULES) ? WB.RULES.filter((r) => r.enabled !== false) : [];
    if (!rules.length) return null;
    const q = String(question || "");
    const hit = rules.filter((r) => {
      if (!q) return false;
      if (r.name && q.indexOf(r.name) >= 0) return true;
      if (r.basis && q.indexOf(r.basis) >= 0) return true;
      return (r.keywords || []).some((k) => k && q.indexOf(k) >= 0);
    });
    const list = (hit.length ? hit : rules).slice(0, 20);
    const lines = [`已启用规则 ${rules.length} 条，以下 ${list.length} 条与本次问题相关或常用：`];
    list.forEach((r) => {
      lines.push(`- ${r.name}（${r.level || "中"}风险，依据 ${r.basis || "未填"}）`);
      if (r.condition) lines.push("  判定：" + String(r.condition).slice(0, 160));
    });
    return contextText("rules", "审查规则", lines.join("\n"));
  }

  function collectLawContext(question) {
    if (typeof WB.searchLaw !== "function") return null;
    let hits = [];
    try { hits = WB.searchLaw(question || "", "全部").slice(0, 5); }
    catch (e) { hits = []; }
    if (!hits.length) return contextText("law", "法条速查", "本地法条库没有命中与本次问题直接相关的卡片。");
    const lines = ["本地法条 / 判例 / 政策卡片命中："];
    hits.forEach((hit) => {
      const doc = hit.doc || {};
      lines.push(`- ${doc.title || "未命名"}（${doc.category || "法条"}）`);
      lines.push("  " + String(doc.text || "").replace(/\s+/g, " ").slice(0, 260));
    });
    return contextText("law", "法条速查", lines.join("\n"));
  }

  function collectCompareContext() {
    const result = state.compareResult;
    if (!result) return null;
    const summary = result.summary || {};
    const lines = [
      `旧版：${result.oldTitle || "未命名"}｜新版：${result.newTitle || "未命名"}`,
      `差异：未变 ${summary.same || 0} · 修改 ${summary.modified || 0} · 新增 ${summary.added || 0} · 删除 ${summary.removed || 0}`,
    ];
    const changed = (result.rows || []).filter((row) => row.type !== "same").slice(0, 8);
    if (changed.length) {
      lines.push("", "变化条款：");
      changed.forEach((row) => {
        const label = row.type === "modified" ? "修改" : row.type === "added" ? "新增" : "删除";
        const title = row.newTitle || row.oldTitle || "未命名条款";
        lines.push(`- [${label}] ${title}`);
        if (row.newText) lines.push("  新版：" + String(row.newText).replace(/\s+/g, " ").slice(0, 200));
        if (row.oldText) lines.push("  旧版：" + String(row.oldText).replace(/\s+/g, " ").slice(0, 200));
      });
    }
    return contextText("compare", "版本对比", lines.join("\n"));
  }

  function collectHistoryContext() {
    const history = (state.history || []).slice(0, 5);
    if (!history.length) return null;
    const lines = ["最近审查记录："];
    history.forEach((item) => {
      const result = item.result || {};
      const counts = result.counts || {};
      lines.push(`- ${item.title || "未命名合同"} · ${item.contractType || "未标注"} · ${formatHistoryDate(item.createdAt, true)} · 评分 ${result.score != null ? result.score : "—"}`);
      lines.push(`  高风险 ${counts.high || 0} · 中风险 ${counts.mid || 0}`);
    });
    return contextText("history", "审查历史", lines.join("\n"));
  }

  function collectIndexContext() {
    let lawCount = 0;
    try { lawCount = typeof WB.lawDocs === "function" ? WB.lawDocs().length : 0; } catch (e) { lawCount = 0; }
    const lines = [
      "工作台当前资料：",
      `- 审查历史 ${(state.history || []).length} 条`,
      `- 合同台账 ${(state.ledger || []).length} 份`,
      `- 文书草稿 ${(state.savedDocs || []).length} 份`,
      `- 审查规则 ${Array.isArray(WB.RULES) ? WB.RULES.length : 0} 条`,
      `- 本地法条 / 判例 / 政策卡 ${lawCount} 张`,
    ];
    return contextText("index", "工作台索引", lines.join("\n"));
  }

  function collectAssistantContexts(keys, question) {
    const collectors = {
      review: collectReviewContext,
      ledger: collectLedgerContext,
      docs: collectDocsContext,
      rules: () => collectRulesContext(question),
      law: () => collectLawContext(question),
      compare: collectCompareContext,
      history: collectHistoryContext,
    };
    const list = [];
    (keys || []).forEach((key) => {
      if (!collectors[key]) return;
      try {
        const item = collectors[key]();
        if (item && item.text) list.push(item);
      } catch (e) { /* 单个模块读取失败不影响其他模块 */ }
    });
    if (!list.length) list.push(collectIndexContext());
    state.assistantContextKeys = list.map((item) => item.key);
    state.assistantContexts = list;
    renderAssistantContext(list);
    return list;
  }

  function hideAssistantContextPreview() {
    if (!ui.assistantContextPreview) return;
    ui.assistantContextPreview.classList.add("hidden");
    ui.assistantContextPreview.innerHTML = "";
  }

  function showAssistantContextPreview(key) {
    if (!ui.assistantContextPreview) return;
    const item = (state.assistantContexts || []).find((entry) => entry.key === key);
    if (!item) return;
    const text = String(item.text || "");
    const preview = text.slice(0, 8000);
    ui.assistantContextPreview.innerHTML =
      `<div class="assistant-context-preview-head">` +
        `<div><b>${esc(item.label)}</b><span>${item.chars} 字 · 只在本机展示，发送前按设置脱敏</span></div>` +
        `<button class="approval-link-btn" data-context-close type="button">收起</button>` +
      `</div>` +
      `<pre>${esc(preview)}${text.length > preview.length ? "\n……（预览已截断）" : ""}</pre>`;
    ui.assistantContextPreview.classList.remove("hidden");
  }

  function renderAssistantContext(list) {
    hideAssistantContextPreview();
    if (!ui.assistantContext) return;
    const items = Array.isArray(list) ? list : [];
    if (!items.length) {
      ui.assistantContext.innerHTML = '<span class="assistant-context-empty">还没有读取资料</span>';
      return;
    }
    ui.assistantContext.innerHTML = items.map((item) =>
      `<span class="assistant-chip" data-context-view="${esc(item.key)}" role="button" tabindex="0" title="查看读取内容">` +
      `${esc(item.label)}<i>${item.chars} 字</i>` +
      `<button class="assistant-chip-x" data-context-remove="${esc(item.key)}" type="button" aria-label="移除${esc(item.label)}">×</button></span>`
    ).join("");
  }

  function renderAssistantThread() {
    if (!ui.assistantThread) return;
    const thread = state.assistantThread || [];
    const has = thread.length > 0;
    if (ui.assistantEmpty) ui.assistantEmpty.classList.toggle("hidden", has);
    ui.assistantThread.innerHTML = thread.map((turn) => {
      if (turn.role === "user") {
        return `<div class="assistant-turn assistant-user"><div class="assistant-bubble">${esc(turn.text).replace(/\n/g, "<br>")}</div></div>`;
      }
      let extra = "";
      if (turn.proposalId) {
        const proposalLabels = {
          approved: "已批准并执行",
          copied: "已另存为副本",
          rejected: "已拒绝执行",
          failed: "提案已失效",
          undone: "已撤销本次修改",
        };
        if (turn.proposalStatus) {
          extra = `<div class="assistant-proposal done">` +
            `<div><b>${esc(proposalLabels[turn.proposalStatus] || "提案已处理")}</b><span>审批结果已记录在审批中心。</span></div>` +
            `<button class="btn btn-ghost btn-mini" data-approval-action="open" type="button">查看记录</button>` +
            `</div>`;
        } else {
          extra = `<div class="assistant-proposal">` +
            `<div><b>修改提案已生成</b><span>还没有写入，需要你在审批中心逐次授权。</span></div>` +
            `<button class="btn btn-ghost btn-mini" data-approval-action="open" type="button">查看并审批</button>` +
            `</div>`;
        }
      }
      return `<div class="assistant-turn assistant-ai"><div class="assistant-answer">${WB.Assistant.renderMarkdown(turn.text)}${extra}</div></div>`;
    }).join("");
    updateAssistantActions();
    ui.assistantThread.scrollTop = ui.assistantThread.scrollHeight;
  }

  function assistantLastAnswer() {
    for (let i = (state.assistantThread || []).length - 1; i >= 0; i--) {
      const turn = state.assistantThread[i];
      if (turn.role === "assistant") return turn.text;
    }
    return "";
  }

  function updateAssistantActions() {
    const text = assistantLastAnswer();
    if (ui.btnAssistantCopy) ui.btnAssistantCopy.disabled = !text;
    if (ui.btnAssistantExport) ui.btnAssistantExport.disabled = !text;
    if (ui.btnAssistantRegenerate) {
      ui.btnAssistantRegenerate.disabled = !state.assistantLastQuestion || state.assistantWriteMode || state.assistantBusy;
    }
  }

  function regenerateAssistantAnswer() {
    if (state.assistantBusy) return;
    const question = state.assistantLastQuestion;
    if (!question) {
      toast("还没有可重新生成的问题", "error");
      return;
    }
    if (state.assistantWriteMode) {
      toast("修改提案请重新选择模板并生成", "error");
      return;
    }
    if (ui.assistantQuestion) ui.assistantQuestion.value = question;
    askAssistant();
  }

  function renderAssistant() {
    if (!ui.assistantQuestion) return;
    renderAssistantTemplates();
    updateAssistantModeUI();
    if (ui.assistantFulltext) ui.assistantFulltext.checked = state.assistantFulltext;
    updateAssistantFulltextNote();
    renderAssistantContext(state.assistantContexts);
    renderAssistantThread();
    const hasKey = Boolean((state.settings.apiKeys || {})[state.settings.provider]);
    if (ui.assistantNoKey) ui.assistantNoKey.classList.toggle("hidden", hasKey);
  }

  function setAssistantStatus(message, kind) {
    if (!ui.assistantStatus) return;
    ui.assistantStatus.textContent = message || "";
    ui.assistantStatus.className = "docs-status" + (kind ? " " + kind : "");
  }

  function appendAssistantTurn(role, text, extra) {
    state.assistantThread.push(Object.assign({ role: role, text: String(text || ""), at: Date.now() }, extra || {}));
    if (state.assistantThread.length > 40) {
      state.assistantThread.splice(0, state.assistantThread.length - 40);
    }
    renderAssistantThread();
  }

  function clearAssistantThread() {
    state.assistantAskToken += 1;
    state.assistantBusy = false;
    state.assistantThread = [];
    state.assistantContexts = [];
    state.assistantContextKeys = [];
    state.assistantExcluded = {};
    state.assistantLastPrompt = "";
    state.assistantLastQuestion = "";
    state.assistantMaskMap = null;
    if (ui.assistantPaste) ui.assistantPaste.classList.add("hidden");
    if (ui.assistantPasteInput) ui.assistantPasteInput.value = "";
    setAssistantStatus("");
    renderAssistantContext([]);
    renderAssistantThread();
    renderAssistant();
  }

  function copyAssistantAnswer() {
    const text = assistantLastAnswer();
    if (!text) return;
    copyText(text, "已复制回答");
  }

  function exportAssistantAnswer() {
    const text = assistantLastAnswer();
    if (!text || !WB.Assistant) return;
    const data = state.lastResult || {};
    const meta = `合同：${reviewTitle(state.lastContractText, data.contractType || "")} · 生成日期：${new Date().toLocaleDateString("zh-CN")} · AI 辅助草稿`;
    const blob = WB.Assistant.buildAnswerDocx({ title: "AI 助手回答", text: text, meta: meta });
    downloadBlob(blob, `AI助手回答-${dateStamp()}.docx`);
    toast("回答已导出（.docx）");
  }

  function usePastedAssistantAnswer() {
    const raw = ui.assistantPasteInput ? ui.assistantPasteInput.value : "";
    let text = WB.Assistant.cleanAnswer(raw);
    if (text && state.assistantMaskMap && Object.keys(state.assistantMaskMap).length) {
      text = WB.unmaskText(text, state.assistantMaskMap);
    }
    if (!text) {
      toast("先把外部 AI 的回答粘贴进来", "error");
      return;
    }
    appendAssistantTurn("assistant", text);
    if (ui.assistantPaste) ui.assistantPaste.classList.add("hidden");
    if (ui.assistantPasteInput) ui.assistantPasteInput.value = "";
    setAssistantStatus("已使用粘贴的回答；它没有经过工作台模型，请自行核对。");
  }

  function buildAssistantMessages(question, templateKey) {
    const template = templateKey ? WB.Assistant.templateByKey(templateKey) : null;
    const available = assistantAvailability();
    let keys = WB.Assistant.route(
      question,
      state.currentView,
      available,
      template ? template.modules : []
    );
    keys = keys.filter((key) => !state.assistantExcluded[key]);
    const contexts = collectAssistantContexts(keys, question);
    const messages = WB.Assistant.buildMessages({
      question: question,
      template: templateKey,
      contexts: contexts,
      history: state.assistantThread,
    });
    return { messages: messages, contexts: contexts };
  }

  function maskAssistantMessages(messages) {
    if (state.settings.masking === false) return { messages: messages, map: {} };
    const map = {};
    const out = messages.map((m) => {
      if (!m || m.role === "system") return m;
      const masked = WB.maskText(String(m.content || ""), state.settings.hiddenNames || []);
      Object.assign(map, masked.map);
      return Object.assign({}, m, { content: masked.text });
    });
    return { messages: out, map: map };
  }

  async function askAssistant() {
    if (state.assistantBusy) return;
    const question = ui.assistantQuestion ? ui.assistantQuestion.value.trim() : "";
    if (!question) {
      toast("先写一个问题", "error");
      return;
    }

    if (WB.Assistant.isDestructive(question)) {
      appendAssistantTurn("user", question);
      appendAssistantTurn("assistant", WB.Assistant.denyMessage());
      if (ui.assistantQuestion) ui.assistantQuestion.value = "";
      return;
    }

    if (state.assistantWriteMode) {
      await generateWriteProposal(question);
      return;
    }

    if (WB.Assistant.isWriteIntent(question)) {
      appendAssistantTurn("user", question);
      appendAssistantTurn("assistant", WB.Assistant.writeHint());
      return;
    }

    const providerKey = state.settings.provider;
    const apiKey = (state.settings.apiKeys || {})[providerKey] || "";
    state.assistantLastQuestion = question;
    const built = buildAssistantMessages(question, state.assistantTemplate);
    const masked = maskAssistantMessages(built.messages);
    state.assistantMaskMap = masked.map;
    appendAssistantTurn("user", question);
    if (ui.assistantQuestion) ui.assistantQuestion.value = "";
    state.assistantAskToken += 1;
    const token = state.assistantAskToken;
    setAssistantStatus("正在读取资料并生成回答……", "busy");

    if (!apiKey) {
      const prompt = WB.Assistant.buildPromptText(masked.messages);
      state.assistantLastPrompt = prompt;
      if (ui.assistantNoKey) ui.assistantNoKey.classList.remove("hidden");
      if (ui.assistantPaste) ui.assistantPaste.classList.remove("hidden");
      if (ui.assistantPromptPreview) ui.assistantPromptPreview.textContent = prompt.slice(0, 6000);
      if (ui.assistantPasteInput) ui.assistantPasteInput.value = "";
      setAssistantStatus("未配置 API Key：提示词已在本地拼好，复制到外部 AI 后把回答粘回来。");
      copyText(prompt, "提示词已复制，去外部 AI 粘贴");
      if (ui.assistantPaste) ui.assistantPaste.scrollIntoView({ block: "nearest" });
      return;
    }

    state.assistantBusy = true;
    updateAssistantModeUI();
    if (ui.btnAssistantAsk) ui.btnAssistantAsk.textContent = "生成中…";
    try {
      const providerMeta = WB.PROVIDERS[providerKey] || {};
      const res = await WB.callLLM({
        baseUrl: state.settings.baseUrl || providerMeta.baseUrl,
        apiKey: apiKey,
        model: state.settings.model || providerMeta.model,
        messages: masked.messages,
        maxTokens: 2600,
        jsonMode: false,
        timeoutMs: 120000,
        extraBody: providerMeta.extraBody || null,
      });
      if (token !== state.assistantAskToken) return;
      let answer = WB.Assistant.cleanAnswer(res.content);
      if (Object.keys(masked.map).length) answer = WB.unmaskText(answer, masked.map);
      if (!answer) throw new Error("模型没有返回可用内容");
      appendAssistantTurn("assistant", answer);
      setAssistantStatus("");
      toast("回答已生成");
    } catch (err) {
      if (token !== state.assistantAskToken) return;
      const message = (err && err.message) || "生成失败，请重试";
      setAssistantStatus(message, "error");
      toast(message, "error");
    } finally {
      if (token === state.assistantAskToken) {
        state.assistantBusy = false;
        updateAssistantModeUI();
      }
    }
  }

  async function generateWriteProposal(instruction) {
    if (!state.settings.allowAiWrite) {
      toast("先打开「允许 AI 修改」", "error");
      appendAssistantTurn("assistant", WB.Assistant.writeHint());
      return;
    }
    const target = assistantWriteTarget();
    if (!target) {
      toast("先保存一份文书草稿", "error");
      appendAssistantTurn("assistant", "当前没有可修改的文书草稿。请先到「文书」页生成并保存一份草稿，再回来生成修改提案。");
      return;
    }
    if (!String(target.record.content || "").trim()) {
      toast("这份草稿还是空的，先写正文再让 AI 修改", "error");
      return;
    }
    if (ui.docDraft && state.docSource) {
      try {
        if (target.record.id === WB.docDraftId(docSourceIdentity(), target.record.docType)) {
          await saveCurrentDocDraft({ silent: true });
        }
      } catch (e) { /* 保存失败时审批阶段会再做一次内容一致性校验 */ }
    }
    const providerKey = state.settings.provider;
    const apiKey = (state.settings.apiKeys || {})[providerKey] || "";
    if (!apiKey) {
      openSettings();
      toast("修改提案需要先配置 API Key", "error");
      return;
    }
    if (state.assistantBusy) return;
    appendAssistantTurn("user", instruction);
    state.assistantBusy = true;
    state.assistantAskToken += 1;
    const token = state.assistantAskToken;
    if (ui.btnAssistantAsk) {
      ui.btnAssistantAsk.disabled = true;
      ui.btnAssistantAsk.textContent = "生成提案中…";
    }
    setAssistantStatus("正在生成修改提案（不会直接写入）……", "busy");

    try {
      const messages = WB.Assistant.buildWriteMessages({
        instruction: instruction,
        before: target.record.content,
        targetLabel: target.label,
      });
      const masked = maskAssistantMessages(messages);
      const providerMeta = WB.PROVIDERS[providerKey] || {};
      const res = await WB.callLLM({
        baseUrl: state.settings.baseUrl || providerMeta.baseUrl,
        apiKey: apiKey,
        model: state.settings.model || providerMeta.model,
        messages: masked.messages,
        maxTokens: 4000,
        jsonMode: true,
        timeoutMs: 120000,
        extraBody: providerMeta.extraBody || null,
      });
      if (token !== state.assistantAskToken) return;
      const parsed = WB.Assistant.parseWriteResponse(res.content);
      if (!parsed.ok) throw new Error(parsed.error);
      let after = parsed.content;
      let summary = parsed.summary || "修改当前文书草稿";
      if (Object.keys(masked.map).length) {
        after = WB.unmaskText(after, masked.map);
        summary = WB.unmaskText(summary, masked.map);
      }
      if (/【(?:主体|证件|手机|账号|邮箱)\d+_[a-z0-9]{4}】/.test(after)) {
        throw new Error("修改提案里还有未还原的脱敏占位符，已拒绝写入，请重试");
      }
      const checked = WB.Assistant.validateProposal({
        target: "docDraft",
        targetId: target.record.id,
        targetLabel: target.label,
        before: target.record.content,
        after: after,
        summary: summary,
      });
      if (!checked.ok) throw new Error(checked.error);
      const proposal = Object.assign(checked.proposal, {
        id: approvalId("ap"),
        instruction: String(instruction).slice(0, 1000),
        createdAt: Date.now(),
      });
      state.pendingApprovals.unshift(proposal);
      appendAssistantTurn("assistant", "修改提案已生成：" + proposal.summary, { proposalId: proposal.id });
      if (ui.assistantQuestion) ui.assistantQuestion.value = "";
      updateApprovalBadge();
      renderApprovals();
      setAssistantStatus("提案已进入审批中心；批准前不会写入任何内容。");
      toast("修改提案已生成，等待审批");
    } catch (err) {
      if (token !== state.assistantAskToken) return;
      const message = (err && err.message) || "修改提案生成失败";
      setAssistantStatus(message, "error");
      toast(message, "error");
    } finally {
      if (token === state.assistantAskToken) {
        state.assistantBusy = false;
        updateAssistantModeUI();
      }
    }
  }

  // ───────────── 审批中心 ─────────────

  const APPROVAL_STATUS_LABELS = {
    approved: "已批准",
    copied: "已另存",
    rejected: "已拒绝",
    undone: "已撤销",
    failed: "失败",
  };

  function approvalId(prefix) {
    return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  }

  function updateApprovalBadge() {
    if (!ui.approvalBadge) return;
    const count = state.pendingApprovals.length;
    ui.approvalBadge.textContent = count > 9 ? "9+" : String(count);
    ui.approvalBadge.classList.toggle("hidden", count === 0);
    ui.approvalBadge.title = count ? `${count} 项等待审批` : "";
  }

  function approvalStatusLabel(status) {
    return APPROVAL_STATUS_LABELS[status] || status || "未知";
  }

  function approvalCardHTML(proposal) {
    const diff = WB.Assistant.diffLines(proposal.before, proposal.after);
    const allChanged = diff.lines.filter((line) => line.type !== "same");
    const changed = allChanged.slice(0, 120);
    const hidden = allChanged.length - changed.length;
    const diffHtml = changed.map((line) => {
      const mark = line.type === "add" ? "+" : "−";
      const cls = line.type === "add" ? "add" : "del";
      return `<div class="approval-diff-line ${cls}"><span>${mark}</span><code>${esc(String(line.text).slice(0, 300))}</code></div>`;
    }).join("");
    return `<article class="approval-card" data-approval-card="${esc(proposal.id)}">
      <div class="approval-card-head">
        <div class="approval-card-title">
          <span class="approval-risk">${esc(proposal.risk || "中")}风险</span>
          <h3>修改文书草稿</h3>
        </div>
        <span class="approval-time">${esc(formatHistoryDate(proposal.createdAt, false))}</span>
      </div>
      <div class="approval-params">
        <div><span>目标</span><b>${esc(proposal.targetLabel)}</b></div>
        <div><span>要求</span><b>${esc(proposal.instruction || "—")}</b></div>
        <div><span>摘要</span><b>${esc(proposal.summary)}</b></div>
        <div><span>授权</span><b>仅本次 · 执行前留快照</b></div>
      </div>
      <div class="approval-diff">
        <div class="approval-diff-head"><span>修改前 → 修改后</span><i>新增 ${diff.added} 行 · 删除 ${diff.removed} 行${diff.truncated ? " · 已截断" : ""}</i></div>
        ${diffHtml || '<p class="approval-diff-empty">没有可展示的行级差异。</p>'}
        ${hidden > 0 ? `<p class="approval-diff-more">还有 ${hidden} 行差异未显示，批准前请确认完整修改。</p>` : ""}
      </div>
      <div class="approval-card-foot">
        <span>案件范围校验 → 人工授权 → 执行前放行</span>
        <div class="approval-card-actions">
          <button class="btn btn-ghost btn-mini approval-reject" data-approval-action="reject" data-approval-id="${esc(proposal.id)}" type="button">拒绝执行</button>
          <button class="btn btn-ghost btn-mini" data-approval-action="copy" data-approval-id="${esc(proposal.id)}" type="button">另存副本</button>
          <button class="btn btn-primary btn-mini" data-approval-action="approve" data-approval-id="${esc(proposal.id)}" type="button">批准并执行</button>
        </div>
      </div>
      <div class="approval-review-link">
        <span>执行授权不等于专业复核，结论仍需人工判断。</span>
        <button class="approval-link-btn" data-approval-action="review" type="button">前往专业复核 →</button>
      </div>
    </article>`;
  }

  function historyLogHTML(log) {
    const canUndo = state.approvalUndo && state.approvalUndo.proposalId === log.proposalId && log.status === "approved";
    return `<div class="approval-log-row">
      <span class="approval-status ${esc(log.status)}">${esc(approvalStatusLabel(log.status))}</span>
      <div class="approval-log-main">
        <b>${esc(log.targetLabel)}</b>
        <p>${esc(log.summary || log.actionLabel || "—")}</p>
      </div>
      <time>${esc(formatHistoryDate(log.at, false))}</time>
      ${canUndo ? `<button class="approval-undo" data-approval-undo="${esc(log.proposalId)}" type="button">撤销本次修改</button>` : ""}
    </div>`;
  }

  function renderApprovals() {
    if (!ui.approvalPending) return;
    const pending = state.pendingApprovals || [];
    const log = state.approvalLog || [];
    if (ui.approvalSummary) {
      ui.approvalSummary.innerHTML =
        `<span><b>${pending.length}</b> 项待审批</span>` +
        `<span>已处理 <b>${log.length}</b> 条</span>` +
        `<span class="approval-summary-note">授权只回答「能不能执行」，不回答「结论对不对」</span>`;
    }
    ui.approvalPending.innerHTML = pending.length
      ? pending.map(approvalCardHTML).join("")
      : `<div class="approval-empty"><p>没有等待审批的写入提案。</p><p class="docs-empty-sub">在 AI 助手点「润色当前文书草稿」，生成的提案会出现在这里。</p></div>`;
    if (ui.approvalHistoryCount) ui.approvalHistoryCount.textContent = log.length + " 条";
    if (ui.approvalHistory) {
      ui.approvalHistory.innerHTML = log.length
        ? log.slice(0, 20).map(historyLogHTML).join("")
        : '<p class="approval-history-empty">还没有审批记录。</p>';
    }
    updateApprovalBadge();
  }

  async function appendApprovalLogEntry(entry) {
    try {
      state.approvalLog = await WB.appendApprovalLog(entry);
    } catch (e) {
      toast("审批日志保存失败", "error");
    }
    return state.approvalLog;
  }

  function markProposalTurn(proposalId, status) {
    const turn = (state.assistantThread || []).find((item) => item.proposalId === proposalId);
    if (turn) turn.proposalStatus = status;
  }

  async function approveProposal(id) {
    if (state.approvalBusy) return;
    const proposal = (state.pendingApprovals || []).find((item) => item.id === id);
    if (!proposal) return;
    state.approvalBusy = true;
    try {
      const drafts = await WB.listDocDrafts();
      const record = drafts.find((item) => item.id === proposal.targetId);
      if (!record) {
        state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
        await appendApprovalLogEntry({
          id: approvalId("log"), proposalId: id, action: proposal.kind,
          actionLabel: "修改文书草稿", targetLabel: proposal.targetLabel,
          summary: "目标草稿已不存在，提案未执行", status: "failed", at: Date.now(),
        });
        markProposalTurn(id, "failed");
        renderApprovals();
        renderAssistant();
        toast("目标草稿已不存在，提案作废", "error");
        return;
      }
      if (String(record.content || "").trim() !== String(proposal.before || "").trim()) {
        state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
        await appendApprovalLogEntry({
          id: approvalId("log"), proposalId: id, action: proposal.kind,
          actionLabel: "修改文书草稿", targetLabel: proposal.targetLabel,
          summary: "草稿在提案生成后已变化，提案失效", status: "failed", at: Date.now(),
        });
        markProposalTurn(id, "failed");
        renderApprovals();
        renderAssistant();
        toast("草稿已变化，提案失效；请重新生成", "error");
        return;
      }
      state.approvalUndo = {
        proposalId: id,
        record: JSON.parse(JSON.stringify(record)),
        after: proposal.after,
      };
      const updated = Object.assign({}, record, { content: proposal.after, updatedAt: Date.now() });
      await WB.saveDocDraft(updated);
      state.savedDocs = await WB.listDocDrafts();
      state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
      await appendApprovalLogEntry({
        id: approvalId("log"), proposalId: id, action: proposal.kind,
        actionLabel: "修改文书草稿", targetLabel: proposal.targetLabel,
        summary: proposal.summary, status: "approved", at: Date.now(),
      });
      markProposalTurn(id, "approved");
      syncDocDraftAfterApproval(updated, "AI 修改已批准并应用；可在审批中心撤销本次修改。");
      renderSavedDocOptions();
      renderApprovals();
      renderAssistant();
      toast("已批准并执行，可撤销");
    } catch (err) {
      toast("执行失败：" + ((err && err.message) || err), "error");
    } finally {
      state.approvalBusy = false;
    }
  }

  async function copyProposal(id) {
    if (state.approvalBusy) return;
    const proposal = (state.pendingApprovals || []).find((item) => item.id === id);
    if (!proposal) return;
    state.approvalBusy = true;
    try {
      const drafts = await WB.listDocDrafts();
      const record = drafts.find((item) => item.id === proposal.targetId);
      let failure = "";
      if (!record) failure = "目标草稿已不存在，副本未创建";
      else if (String(record.content || "").trim() !== String(proposal.before || "").trim()) {
        failure = "草稿在提案生成后已变化，提案失效";
      }
      if (failure) {
        state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
        await appendApprovalLogEntry({
          id: approvalId("log"), proposalId: id, action: proposal.kind,
          actionLabel: "另存文书草稿副本", targetLabel: proposal.targetLabel,
          summary: failure, status: "failed", at: Date.now(),
        });
        markProposalTurn(id, "failed");
        renderApprovals();
        renderAssistant();
        toast(failure, "error");
        return;
      }
      const copyKey = "copy:" + Date.now() + ":" + Math.random().toString(36).slice(2, 8);
      const copy = Object.assign({}, record, {
        id: WB.docDraftId(copyKey, record.docType),
        contractKey: copyKey,
        contractTitle: ((record.contractTitle || "未命名合同") + "（AI 副本）").slice(0, 200),
        content: proposal.after,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await WB.saveDocDraft(copy);
      state.savedDocs = await WB.listDocDrafts();
      state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
      await appendApprovalLogEntry({
        id: approvalId("log"), proposalId: id, action: proposal.kind,
        actionLabel: "另存文书草稿副本", targetLabel: proposal.targetLabel,
        summary: "原草稿未改动；副本：" + proposal.summary, status: "copied", at: Date.now(),
      });
      markProposalTurn(id, "copied");
      renderSavedDocOptions();
      renderApprovals();
      renderAssistant();
      toast("已另存为副本，原草稿未改动");
    } catch (err) {
      toast("另存副本失败：" + ((err && err.message) || err), "error");
    } finally {
      state.approvalBusy = false;
    }
  }

  async function rejectProposal(id) {
    if (state.approvalBusy) return;
    const proposal = (state.pendingApprovals || []).find((item) => item.id === id);
    if (!proposal) return;
    state.approvalBusy = true;
    try {
      state.pendingApprovals = state.pendingApprovals.filter((item) => item.id !== id);
      await appendApprovalLogEntry({
        id: approvalId("log"), proposalId: id, action: proposal.kind,
        actionLabel: "修改文书草稿", targetLabel: proposal.targetLabel,
        summary: proposal.summary, status: "rejected", at: Date.now(),
      });
      markProposalTurn(id, "rejected");
      renderApprovals();
      renderAssistant();
      toast("已拒绝执行，未写入任何内容");
    } finally {
      state.approvalBusy = false;
    }
  }

  async function undoApproval(proposalId) {
    const snapshot = state.approvalUndo;
    if (!snapshot || snapshot.proposalId !== proposalId) {
      toast("这次修改已无法撤销（刷新后快照失效）", "error");
      return;
    }
    if (state.approvalBusy) return;
    state.approvalBusy = true;
    try {
      const drafts = await WB.listDocDrafts();
      const current = drafts.find((item) => item.id === snapshot.record.id);
      if (!current) {
        toast("目标草稿已不存在，无法撤销", "error");
        return;
      }
      if (String(current.content || "").trim() !== String(snapshot.after || "").trim()) {
        toast("草稿在批准后又被修改，撤销会覆盖这些修改，已停止。请先导出或手动恢复。", "error");
        return;
      }
      const record = Object.assign({}, current, {
        content: snapshot.record.content,
        updatedAt: Date.now(),
      });
      await WB.saveDocDraft(record);
      state.savedDocs = await WB.listDocDrafts();
      const log = (state.approvalLog || []).find((item) => item.proposalId === proposalId && item.status === "approved");
      await appendApprovalLogEntry({
        id: approvalId("log"), proposalId: proposalId, action: "docDraft",
        actionLabel: "撤销文书草稿修改", targetLabel: log ? log.targetLabel : "文书草稿",
        summary: "撤销本次 AI 修改", status: "undone", at: Date.now(),
      });
      markProposalTurn(proposalId, "undone");
      state.approvalUndo = null;
      syncDocDraftAfterApproval(record, "已撤销本次 AI 修改，正文恢复为修改前。");
      renderSavedDocOptions();
      renderApprovals();
      renderAssistant();
      toast("已撤销本次修改");
    } catch (err) {
      toast("撤销失败：" + ((err && err.message) || err), "error");
    } finally {
      state.approvalBusy = false;
    }
  }

  function syncDocDraftAfterApproval(record, message) {
    if (!state.docSource || !record) return;
    let currentId = "";
    try { currentId = WB.docDraftId(docSourceIdentity(), record.docType); }
    catch (e) { currentId = ""; }
    if (currentId !== record.id) return;
    state.docType = record.docType;
    if (ui.docType) {
      ui.docType.value = record.docType;
      updateDocLabels();
    }
    setDocDraft(record.content || "");
    setDocStatus(message || "草稿已更新。");
  }

  // ═════════════ 设置 ═════════════

  function openSettings() {
    closeLedgerForm();
    populateProviderOptions();
    fillSettingsForm();
    ui.drawer.classList.remove("hidden");
    ui.backdrop.classList.remove("hidden");
    setTimeout(() => $("#set-provider").focus(), 30);
  }

  function closeSettings() {
    ui.drawer.classList.add("hidden");
    ui.backdrop.classList.add("hidden");
  }

  function populateProviderOptions() {
    // 已由 init 填过；这里只确保存在
    if (!$("#set-provider").options.length) populateProviders();
  }

  function fillSettingsForm() {
    const s = state.settings;
    $("#set-provider").value = s.provider;
    $("#set-apikey").value = (s.apiKeys || {})[s.provider] || "";
    $("#set-model").value = s.model;
    $("#set-masking").checked = s.masking !== false;
    $("#set-names").value = (s.hiddenNames || []).join("\n");
    updateProviderNote();
  }

  function updateProviderNote() {
    const key = $("#set-provider").value;
    const p = WB.PROVIDERS[key];
    $("#set-provider-note").textContent = p ? p.note : "";
  }

  function onProviderChange() {
    const key = $("#set-provider").value;
    const p = WB.PROVIDERS[key];
    if (!p) return;
    $("#set-provider-note").textContent = p.note;
    $("#set-model").value = p.model;
    $("#set-apikey").value = (state.settings.apiKeys || {})[key] || "";
    updateProviderNote();
  }

  function toggleKeyVisibility() {
    const input = $("#set-apikey");
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    $("#btn-toggle-key").textContent = isPassword ? "隐藏" : "显示";
  }

  async function saveSettings() {
    const provider = $("#set-provider").value;
    const p = WB.PROVIDERS[provider];
    const apiKey = $("#set-apikey").value.trim();
    const model = $("#set-model").value.trim() || p.model;
    const masking = $("#set-masking").checked;
    const names = $("#set-names").value
      .split(/[\n,，、;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const apiKeys = Object.assign({}, state.settings.apiKeys);
    apiKeys[provider] = apiKey;

    state.settings = {
      provider,
      baseUrl: p.baseUrl,
      model,
      apiKeys,
      masking,
      hiddenNames: names,
      contractType: state.settings.contractType || WB.CONTRACT_TYPES[0],
      stance: state.settings.stance || "neutral",
      allowAiWrite: state.settings.allowAiWrite === true,
    };

    await WB.saveSettings(state.settings);
    updateModelStatus();
    if (state.currentView === "assistant") renderAssistant();
    closeSettings();
    toast("设置已保存");
  }

  async function exportBackup() {
    const [reviews, ledger, documents, current, reviewStatus, approvalLog] = await Promise.all([
      WB.listReviews(),
      WB.listLedger(),
      WB.listDocDrafts(),
      WB.loadCurrent(),
      WB.loadReviewStatusStore ? WB.loadReviewStatusStore() : null,
      WB.listApprovalLog ? WB.listApprovalLog() : [],
    ]);
    const ruleState = WB.RuleStore ? WB.RuleStore.state() : null;
    const rules = ruleState
      ? { overrides: ruleState.overrides, custom: ruleState.custom, updatedAt: WB.RuleStore.revision() }
      : null;
    const truncated = reviews.length > 500 || ledger.length > 500;
    const backup = WB.buildBackup({
      settings: state.settings,
      reviews: reviews,
      ledger: ledger,
      documents: documents,
      reviewStatus: reviewStatus,
      approvalLog: approvalLog,
      rules: rules,
      current: current,
    });
    downloadText(
      JSON.stringify(backup, null, 2),
      `合同工作台备份-${dateStamp()}.json`,
      "application/json"
    );
    toast(
      truncated
        ? "备份已导出（只含最近 500 条审查 / 台账，不含 API Key）"
        : "备份已导出（不包含 API Key）"
    );
  }

  async function importBackup(file) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast("备份文件超过 50MB，请拆分后再导入", "error");
      return;
    }
    let data;
    try {
      data = WB.parseBackup(await file.text());
    } catch (err) {
      toast((err && err.message) || "备份文件无法读取", "error");
      $("#backup-input").value = "";
      return;
    }
    const hasDrafts = Array.isArray(data.documents);
    const hasReviewStatus = !!(data.reviewStatus && data.reviewStatus.reviews);
    const hasApprovalLog = Array.isArray(data.approvalLog);
    const summary = `审查历史 ${data.reviews.length} 条 · 合同台账 ${data.ledger.length} 条` +
      (hasDrafts ? ` · 文书草稿 ${data.documents.length} 条` : " · 旧备份不含文书草稿") +
      (hasReviewStatus ? " · 人工复核状态" : "") +
      (hasApprovalLog ? " · 审批日志" : " · 旧备份不含审批日志");
    const ok = await WB.confirm({
      title: "导入备份并覆盖本机数据？",
      message:
        `导入会覆盖本机的审查历史、合同台账、规则${hasDrafts ? "、文书草稿" : ""}${hasReviewStatus ? "和人工复核状态" : ""}${hasApprovalLog ? "和审批日志" : ""}（${summary}），` +
        `设置会恢复，API Key 保留。备份不包含材料文件，现有台账的材料会按新台账清理。`,
      confirmText: "覆盖并导入",
      tone: "danger",
    });
    if (!ok) {
      $("#backup-input").value = "";
      return;
    }
    try {
      await WB.replaceReviews(data.reviews);
      await WB.replaceLedger(data.ledger);
      if (Array.isArray(data.documents)) await WB.replaceDocDrafts(data.documents);
      if (hasReviewStatus && WB.replaceReviewStatus) await WB.replaceReviewStatus(data.reviewStatus);
      if (hasApprovalLog && WB.replaceApprovalLog) {
        await WB.replaceApprovalLog(data.approvalLog);
        state.pendingApprovals = [];
      }
      if (WB.Attachments) {
        try { await WB.Attachments.prune(data.ledger.map((entry) => entry.id)); } catch (e) { /* 附件清理失败不阻塞导入 */ }
      }
      if (data.rules) {
        await WB.saveRuleState(data.rules, null);
        WB.RuleStore.applyState(data.rules);
      }
      const nextSettings = await WB.saveSettings(
        Object.assign({}, state.settings, data.settings, { apiKeys: state.settings.apiKeys })
      );
      state.settings = nextSettings;
      if (data.current) await WB.saveCurrent(data.current);
      else await WB.clearCurrent();
      closeSettings();
      toast(`备份已导入：${summary}，即将刷新`);
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      toast("导入失败：" + ((err && err.message) || err), "error");
    } finally {
      const input = $("#backup-input");
      if (input) input.value = "";
    }
  }

  function updateModelStatus() {
    const s = state.settings;
    const p = WB.PROVIDERS[s.provider] || WB.PROVIDERS.dashscope;
    const hasKey = Boolean((s.apiKeys || {})[s.provider]);
    ui.modelStatus.classList.remove("ok", "warn");
    if (!hasKey) {
      ui.modelStatusText.textContent = "未配置模型";
      ui.modelStatus.title = "未配置模型";
      return;
    }
    ui.modelStatusText.textContent = s.model;
    ui.modelStatus.title = `${p.label} · ${s.model}`;
    ui.modelStatus.classList.add("ok");
  }

  // ═════════════ 导出 / 复制 ═════════════

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadText(text, filename, type) {
    downloadBlob(new Blob([text], { type }), filename);
  }

  function safeFilename(name) {
    return String(name || "合同").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 60) || "合同";
  }

  function exportDoc() {
    if (!state.lastResult) return;
    const blob = WB.buildDocx(state.lastResult);
    const stance = state.lastResult.stanceLabel || "中立（双方）";
    const type = state.lastResult.contractType || "合同";
    const party = WB.stancePartyName
      ? WB.stancePartyName(state.lastContractText || "", type, state.lastResult.stance || "")
      : "";
    const stem = safeFilename(`${party || stance}-${type}-审查报告`);
    downloadBlob(blob, `${stem}-${dateStamp()}.docx`);
    toast("报告已导出（.docx）");
  }

  function dateStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  }

  async function copyText(text, doneMessage) {
    if (!text) return;
    const done = doneMessage || "已复制修改条款";
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); toast(done); }
      catch (e2) { toast("复制失败，请手动选择", "error"); }
      ta.remove();
    }
  }

  // ═════════════ Toast ═════════════

  let toastTimer = null;
  function toast(message, kind) {
    ui.toast.textContent = message;
    ui.toast.className = "toast" + (kind === "error" ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.add("hidden"), 2800);
  }
})(globalThis);
