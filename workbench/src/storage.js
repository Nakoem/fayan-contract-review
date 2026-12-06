/* 合同工作台 · 本地存储
 * 优先 IndexedDB（file:// 下实测可用），失败时回退 localStorage。
 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const DB_NAME = "contract-workbench";
  const DB_VERSION = 3;
  const LS_KEY = "contract-workbench:";

  let dbPromise = null;

  WB.defaultSettings = function () {
    const p = WB.PROVIDERS.dashscope;
    return {
      provider: "dashscope",
      baseUrl: p.baseUrl,
      model: p.model,
      apiKeys: { deepseek: "", dashscope: "" },
      masking: true,
      hiddenNames: [],
      contractType: "房屋租赁合同",
      stance: "neutral",
      allowAiWrite: false,
    };
  };

  function mergeSettings(saved) {
    const base = WB.defaultSettings();
    if (!saved || typeof saved !== "object") return base;
    const provider = WB.PROVIDERS[saved.provider] ? saved.provider : base.provider;
    const p = WB.PROVIDERS[provider];
    return {
      provider,
      baseUrl: p.baseUrl,
      model: saved.model || p.model,
      apiKeys: Object.assign({}, base.apiKeys, saved.apiKeys || {}),
      masking: saved.masking !== false,
      hiddenNames: Array.isArray(saved.hiddenNames) ? saved.hiddenNames : [],
      contractType: saved.contractType || base.contractType,
      stance: typeof saved.stance === "string" ? saved.stance : base.stance,
      allowAiWrite: saved.allowAiWrite === true,
    };
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!root.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      let req;
      try { req = root.indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { reject(e); return; }

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings");
        if (!db.objectStoreNames.contains("current")) db.createObjectStore("current");
        if (!db.objectStoreNames.contains("reviews")) {
          const store = db.createObjectStore("reviews", { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
        if (!db.objectStoreNames.contains("ledger")) {
          const store = db.createObjectStore("ledger", { keyPath: "id" });
          store.createIndex("endDate", "endDate");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
      req.onblocked = () => reject(new Error("IndexedDB blocked"));
    });
    return dbPromise;
  }

  function idbGet(store, key) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
    );
  }

  function idbPut(store, key, value) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB tx aborted"));
      })
    );
  }

  function idbPutInline(store, value) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB tx aborted"));
      })
    );
  }

  function idbGetAll(store) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      })
    );
  }

  function idbDelete(store, key) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB tx aborted"));
      })
    );
  }

  function idbClear(store) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB tx aborted"));
      })
    );
  }

  // 多 store 共用一个事务：任何一个清空失败，整笔回滚，避免“只清了一半”。
  function idbClearStores(stores) {
    return openDB().then(
      (db) => new Promise((resolve, reject) => {
        const tx = db.transaction(stores, "readwrite");
        stores.forEach((store) => tx.objectStore(store).clear());
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error("IndexedDB clear failed"));
        tx.onabort = () => reject(tx.error || new Error("IndexedDB clear aborted"));
      })
    );
  }

  // 只有浏览器完全没有 IndexedDB 时，删除 / 清空才走 LS 兜底；
  // 被旧标签页阻塞或事务失败时旧库还在，报成功会“刷新后复活”。
  async function canFallbackToLs() {
    try {
      await openDB();
      return false;
    } catch (e) {
      return /unavailable/i.test(String((e && e.message) || e));
    }
  }

  function lsGet(key) {
    try {
      const raw = root.localStorage.getItem(LS_KEY + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function lsPut(key, value) {
    try { root.localStorage.setItem(LS_KEY + key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  function lsDelete(key) {
    try { root.localStorage.removeItem(LS_KEY + key); return true; }
    catch (e) { return false; }
  }

  WB.loadSettings = async function () {
    try {
      const saved = await idbGet("settings", "app");
      return mergeSettings(saved);
    } catch (e) {
      return mergeSettings(lsGet("settings"));
    }
  };

  WB.saveSettings = async function (settings) {
    const clean = mergeSettings(settings);
    try { await idbPut("settings", "app", clean); }
    catch (e) { lsPut("settings", clean); }
    return clean;
  };

  WB.loadCurrent = async function () {
    try { return (await idbGet("current", "latest")) || null; }
    catch (e) { return lsGet("current"); }
  };

  WB.saveCurrent = async function (payload) {
    try { await idbPut("current", "latest", payload); }
    catch (e) { lsPut("current", payload); }
    return true;
  };

  WB.clearCurrent = async function () {
    try { await idbPut("current", "latest", null); }
    catch (e) { lsPut("current", null); }
  };

  // 审查规则：与设置共用 settings store，键名区分，避免升级数据库版本。
  WB.loadRuleState = async function () {
    try {
      return await idbGet("settings", "rules");
    } catch (e) {
      return lsGet("rules");
    }
  };

  // 比较并写入：IndexedDB 事务内读旧 revision，避免两个标签页同时保存时静默覆盖。
  WB.saveRuleState = async function (ruleState, expectedRevision) {
    const fallback = () => {
      const current = lsGet("rules");
      const currentRev = current && Number(current.updatedAt) || 0;
      if (expectedRevision != null && current && currentRev !== expectedRevision) {
        return { ok: false, conflict: true };
      }
      return lsPut("rules", ruleState) ? { ok: true } : { ok: false };
    };
    let db;
    try { db = await openDB(); }
    catch (e) { return fallback(); }
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("settings", "readwrite");
        const store = tx.objectStore("settings");
        const get = store.get("rules");
        let conflict = false;
        get.onsuccess = () => {
          const current = get.result;
          const currentRev = current && Number(current.updatedAt) || 0;
          if (expectedRevision != null && current && currentRev !== expectedRevision) {
            conflict = true;
            return;
          }
          store.put(ruleState, "rules");
        };
        tx.oncomplete = () => resolve(conflict ? { ok: false, conflict: true } : { ok: true });
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB tx aborted"));
      });
    } catch (e) {
      return { ok: false };
    }
  };

  // ───────────────────────── 文书草稿（V3.1） ─────────────────────────

  const DOC_DRAFTS_KEY = "document-drafts";
  const MAX_DOC_DRAFTS = 50;

  function cleanDocDraft(item) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id) return null;
    const form = item.form && typeof item.form === "object" ? item.form : {};
    const text = (value, max) => String(value == null ? "" : value).slice(0, max);
    return {
      id: text(item.id, 160),
      contractKey: text(item.contractKey, 200),
      contractTitle: text(item.contractTitle, 200),
      contractType: text(item.contractType, 40),
      docType: text(item.docType, 40),
      content: text(item.content, 30000),
      form: {
        sender: text(form.sender, 200),
        counterparty: text(form.counterparty, 200),
        amount: text(form.amount, 100),
        dueDate: text(form.dueDate, 20),
        demandDate: text(form.demandDate, 20),
        facts: text(form.facts, 10000),
      },
      selected: Array.isArray(item.selected)
        ? item.selected.slice(0, 200).map(Number).filter((n) => Number.isInteger(n) && n >= 0)
        : [],
      createdAt: Number(item.createdAt) || Number(item.updatedAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || 0,
    };
  }

  function cleanDocDrafts(list) {
    return (Array.isArray(list) ? list : [])
      .map(cleanDocDraft)
      .filter(Boolean)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_DOC_DRAFTS);
  }

  WB.docDraftId = function (source, type) {
    const clean = String(source || "manual").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80);
    const kind = String(type || "doc").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40);
    return "doc_" + clean + "_" + kind;
  };

  function mergeDocDrafts(idbList, lsList) {
    const merged = new Map();
    const put = (item) => {
      const prev = merged.get(item.id);
      if (!prev || (Number(item.updatedAt) || 0) >= (Number(prev.updatedAt) || 0)) {
        merged.set(item.id, item);
      }
    };
    cleanDocDrafts(lsList).forEach(put);
    cleanDocDrafts(idbList).forEach(put);
    return Array.from(merged.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_DOC_DRAFTS);
  }

  WB.listDocDrafts = async function () {
    let idbList = null;
    try { idbList = await idbGet("settings", DOC_DRAFTS_KEY); }
    catch (e) { idbList = null; }
    // IndexedDB 与降级期写入的 localStorage 合并，避免存储短暂不可用后丢草稿。
    return mergeDocDrafts(idbList, lsGet(DOC_DRAFTS_KEY));
  };

  async function writeDocDrafts(list) {
    const clean = cleanDocDrafts(list);
    try {
      await idbPut("settings", DOC_DRAFTS_KEY, clean);
    } catch (e) {
      // IndexedDB 不可用时回退 localStorage；两处都失败必须让调用方知道没存上。
      if (!lsPut(DOC_DRAFTS_KEY, clean)) throw new Error("本机存储不可用，草稿没有保存");
      return clean;
    }
    // 成功写入后同步降级副本，删除 / 覆盖时不会从旧 localStorage 复活。
    lsPut(DOC_DRAFTS_KEY, clean);
    return clean;
  }

  WB.saveDocDraft = async function (record) {
    if (!record || !record.id) return null;
    const list = await WB.listDocDrafts();
    const id = String(record.id);
    const index = list.findIndex((item) => item.id === id);
    if (index >= 0) list.splice(index, 1);
    list.unshift(record);
    const saved = await writeDocDrafts(list);
    return saved.find((item) => item.id === id) || null;
  };

  WB.deleteDocDraft = async function (id) {
    const list = (await WB.listDocDrafts()).filter((item) => item.id !== id);
    await writeDocDrafts(list);
    return true;
  };

  WB.replaceDocDrafts = async function (list) {
    await writeDocDrafts(list);
    return true;
  };

  WB.clearDocDrafts = async function () {
    await writeDocDrafts([]);
    return true;
  };

  // ───────────────────────── 人工复核状态（V3.3） ─────────────────────────

  const REVIEW_STATUS_KEY = "review-status";
  const REVIEW_STATUS_MAX_REVIEWS = 200;
  const REVIEW_STATUS_MAX_ENTRIES = 300;
  const REVIEW_STATUS_VALID = { confirmed: 1, revised: 1, ignored: 1 };

  function cleanReviewStatusMap(raw) {
    const out = {};
    Object.keys(raw && typeof raw === "object" ? raw : {}).slice(0, REVIEW_STATUS_MAX_ENTRIES).forEach((key) => {
      const item = raw[key];
      const status = typeof item === "string" ? item : item && item.status;
      if (!REVIEW_STATUS_VALID[status]) return;
      out[String(key).slice(0, 240)] = {
        status: status,
        updatedAt: Number(item && item.updatedAt) || Date.now(),
      };
    });
    return out;
  }

  function cleanReviewStatusStore(raw) {
    const source = raw && raw.reviews && typeof raw.reviews === "object" ? raw.reviews : {};
    const reviews = {};
    Object.keys(source).slice(0, REVIEW_STATUS_MAX_REVIEWS).forEach((reviewId) => {
      const map = cleanReviewStatusMap(source[reviewId]);
      if (Object.keys(map).length) reviews[String(reviewId).slice(0, 160)] = map;
    });
    return {
      version: 1,
      reviews: reviews,
      updatedAt: Number(raw && raw.updatedAt) || 0,
    };
  }

  async function readReviewStatusStore() {
    let idbValue = null;
    try { idbValue = await idbGet("settings", REVIEW_STATUS_KEY); }
    catch (e) { idbValue = null; }
    const idbStore = cleanReviewStatusStore(idbValue);
    const lsStore = cleanReviewStatusStore(lsGet(REVIEW_STATUS_KEY));
    return idbStore.updatedAt >= lsStore.updatedAt ? idbStore : lsStore;
  }

  async function writeReviewStatusStore(store) {
    const clean = cleanReviewStatusStore(store);
    clean.updatedAt = Date.now();
    try {
      await idbPut("settings", REVIEW_STATUS_KEY, clean);
    } catch (e) {
      if (!lsPut(REVIEW_STATUS_KEY, clean)) throw new Error("本机存储不可用，复核状态没有保存");
      return clean;
    }
    lsPut(REVIEW_STATUS_KEY, clean);
    return clean;
  }

  function simpleReviewStatus(store, reviewId) {
    const map = (store.reviews && store.reviews[String(reviewId || "current")]) || {};
    const out = {};
    Object.keys(map).forEach((key) => { out[key] = map[key].status; });
    return out;
  }

  WB.cleanReviewStatusStore = cleanReviewStatusStore;
  WB.loadReviewStatusStore = readReviewStatusStore;

  WB.getReviewStatus = async function (reviewId) {
    const store = await readReviewStatusStore();
    return simpleReviewStatus(store, reviewId);
  };

  WB.setReviewStatus = async function (reviewId, key, status) {
    const id = String(reviewId || "current").slice(0, 160);
    const mapKey = String(key || "").slice(0, 240);
    if (!mapKey) return {};
    const store = await readReviewStatusStore();
    const map = Object.assign({}, store.reviews[id] || {});
    if (status === "confirmed" || status === "revised" || status === "ignored") {
      map[mapKey] = { status: status, updatedAt: Date.now() };
    } else {
      delete map[mapKey];
    }
    if (Object.keys(map).length) store.reviews[id] = map;
    else delete store.reviews[id];
    const saved = await writeReviewStatusStore(store);
    return simpleReviewStatus(saved, id);
  };

  WB.clearReviewStatus = async function (reviewId) {
    const id = String(reviewId || "current").slice(0, 160);
    const store = await readReviewStatusStore();
    delete store.reviews[id];
    await writeReviewStatusStore(store);
    return true;
  };

  WB.clearAllReviewStatus = async function () {
    await writeReviewStatusStore({ version: 1, reviews: {}, updatedAt: 0 });
    return true;
  };

  WB.replaceReviewStatus = async function (store) {
    await writeReviewStatusStore(store);
    return true;
  };

  // ───────────────────────── 审批日志（V3.4） ─────────────────────────

  const APPROVAL_LOG_KEY = "approval-log";
  const MAX_APPROVAL_LOG = 50;
  const APPROVAL_STATUS = { approved: 1, copied: 1, rejected: 1, undone: 1, failed: 1 };

  function cleanApprovalLogItem(item) {
    if (!item || typeof item !== "object") return null;
    const status = String(item.status || "");
    if (!APPROVAL_STATUS[status]) return null;
    const atNum = Number(item.at);
    const at = Number.isFinite(atNum) ? atNum : Date.now();
    return {
      id: String(item.id || "ap_" + at).slice(0, 120),
      proposalId: String(item.proposalId || "").slice(0, 120),
      action: String(item.action || "docDraft").slice(0, 40),
      actionLabel: String(item.actionLabel || "修改文书草稿").slice(0, 80),
      targetLabel: String(item.targetLabel || "文书草稿").slice(0, 200),
      summary: String(item.summary || "").slice(0, 200),
      status: status,
      at: at,
    };
  }

  function cleanApprovalLog(list) {
    const merged = new Map();
    (Array.isArray(list) ? list : []).forEach((item) => {
      const clean = cleanApprovalLogItem(item);
      if (!clean) return;
      const prev = merged.get(clean.id);
      if (!prev || clean.at >= prev.at) merged.set(clean.id, clean);
    });
    return Array.from(merged.values())
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX_APPROVAL_LOG);
  }

  async function readApprovalLog() {
    let idbList = null;
    try { idbList = await idbGet("settings", APPROVAL_LOG_KEY); }
    catch (e) { idbList = null; }
    return cleanApprovalLog((idbList || []).concat(lsGet(APPROVAL_LOG_KEY) || []));
  }

  async function writeApprovalLog(list) {
    const clean = cleanApprovalLog(list);
    try {
      await idbPut("settings", APPROVAL_LOG_KEY, clean);
    } catch (e) {
      if (!lsPut(APPROVAL_LOG_KEY, clean)) throw new Error("本机存储不可用，审批日志没有保存");
      return clean;
    }
    lsPut(APPROVAL_LOG_KEY, clean);
    return clean;
  }

  WB.cleanApprovalLog = cleanApprovalLog;
  WB.listApprovalLog = readApprovalLog;

  WB.appendApprovalLog = async function (entry) {
    const clean = cleanApprovalLogItem(entry);
    if (!clean) return readApprovalLog();
    const list = await readApprovalLog();
    const rest = list.filter((item) => item.id !== clean.id);
    rest.unshift(clean);
    return writeApprovalLog(rest);
  };

  WB.replaceApprovalLog = async function (list) {
    await writeApprovalLog(list);
    return true;
  };

  WB.clearApprovalLog = async function () {
    await writeApprovalLog([]);
    return true;
  };

  // ───────────────────────── 通用记录（审查历史 / 台账） ─────────────────────────

  async function saveRecord(store, lsKey, record) {
    if (!record || !record.id) return null;
    try {
      await idbPutInline(store, record);
      return record;
    } catch (e) {
      const list = (lsGet(lsKey) || []).filter((r) => r && r.id !== record.id);
      list.unshift(record);
      return lsPut(lsKey, list) ? record : null;
    }
  }

  async function listRecords(store, lsKey) {
    let idbList = [];
    try { idbList = await idbGetAll(store); }
    catch (e) { idbList = []; }
    // localStorage 里可能是旧版本或降级期间写入的记录；同 id 取更新时间较新的。
    const merged = new Map();
    const put = (r) => {
      if (!r || !r.id) return;
      const prev = merged.get(r.id);
      const rTime = Number(r.updatedAt || r.createdAt) || 0;
      const pTime = prev ? Number(prev.updatedAt || prev.createdAt) || 0 : -1;
      if (!prev || rTime >= pTime) merged.set(r.id, r);
    };
    (lsGet(lsKey) || []).forEach(put);
    (idbList || []).forEach(put);
    return Array.from(merged.values())
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  }

  async function deleteRecord(store, lsKey, id) {
    if (!id) return false;
    const rest = (lsGet(lsKey) || []).filter((r) => r && r.id !== id);
    try {
      await idbDelete(store, id);
      lsPut(lsKey, rest);
      return true;
    } catch (e) {
      if (!(await canFallbackToLs())) return false;
      return lsPut(lsKey, rest);
    }
  }

  async function clearRecords(store, lsKey) {
    try {
      await idbClear(store);
      lsDelete(lsKey);
      return true;
    } catch (e) {
      if (!(await canFallbackToLs())) return false;
      return lsDelete(lsKey);
    }
  }

  async function replaceRecords(store, lsKey, list) {
    await clearRecords(store, lsKey);
    for (const record of list || []) {
      await saveRecord(store, lsKey, record);
    }
    return true;
  }

  // ───────────────────────── 审查历史 ─────────────────────────

  WB.saveReview = (review) => saveRecord("reviews", "reviews", review);
  WB.listReviews = () => listRecords("reviews", "reviews");
  WB.deleteReview = (id) => deleteRecord("reviews", "reviews", id);
  WB.clearReviews = () => clearRecords("reviews", "reviews");
  WB.replaceReviews = (list) => replaceRecords("reviews", "reviews", list);

  // ───────────────────────── 合同台账 ─────────────────────────

  WB.saveLedgerEntry = (entry) => saveRecord("ledger", "ledger", entry);
  WB.listLedger = () => listRecords("ledger", "ledger");
  WB.deleteLedgerEntry = (id) => deleteRecord("ledger", "ledger", id);
  WB.replaceLedger = (list) => replaceRecords("ledger", "ledger", list);

  // 清空本机业务数据（设置 / 当前审查 / 审查历史 / 台账 / 文书草稿 / 规则 / 审批日志）。
  // 只用于“恢复码也丢了”的保底重置；账号库由 auth.js 单独删除。
  WB.clearAllData = async function () {
    try {
      await idbClearStores(["settings", "current", "reviews", "ledger"]);
    } catch (e) {
      if (!(await canFallbackToLs())) {
        throw new Error("本机数据清空失败，请关闭其他标签页后重试");
      }
    }
    try {
      const keys = [];
      for (let i = 0; i < root.localStorage.length; i++) {
        const key = root.localStorage.key(i);
        if (key && key.indexOf(LS_KEY) === 0) keys.push(key);
      }
      keys.forEach((key) => root.localStorage.removeItem(key));
    } catch (e) {
      throw new Error("本机缓存清空失败，请检查浏览器存储权限");
    }
    return true;
  };
})(globalThis);
