/* 合同工作台 · 本机账号与会话
 * 只做本机工作区锁：密码 / 恢复码均以 PBKDF2 哈希保存在独立 IndexedDB。
 * 这不是服务器鉴权，不能防御能访问本机开发者工具的人。
 */
(function (root) {
  const WB = (root.WB = root.WB || {});

  const DB_NAME = "contract-workbench-auth";
  const DB_VERSION = 1;
  const STORE_NAME = "account";
  const ACCOUNT_ID = "local";
  const SESSION_KEY = "contract-workbench-auth-session";
  const SESSION_TTL = 12 * 60 * 60 * 1000;
  const PASSWORD_ITERATIONS = 310000;
  const RECOVERY_ITERATIONS = 310000;
  const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const USERNAME_RE = /^[一-龥A-Za-z0-9_]{2,32}$/;

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!root.indexedDB) {
        reject(new Error("本机存储不可用"));
        return;
      }
      let req;
      try { req = root.indexedDB.open(DB_NAME, DB_VERSION); }
      catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("本机账号存储打开失败"));
      req.onblocked = () => reject(new Error("本机账号存储被其他标签页占用"));
    });
    // 失败不缓存，下次操作仍可重试。
    dbPromise = dbPromise.catch((err) => {
      dbPromise = null;
      throw err;
    });
    return dbPromise;
  }

  function withStore(mode, fn) {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      let result;
      try { result = fn(tx.objectStore(STORE_NAME)); }
      catch (e) { reject(e); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error("本机账号存储操作失败"));
      tx.onabort = () => reject(tx.error || new Error("本机账号存储操作已中止"));
    }));
  }

  function isRecord(record) {
    return Boolean(
      record && record.id === ACCOUNT_ID &&
      typeof record.username === "string" &&
      typeof record.salt === "string" && typeof record.hash === "string" &&
      Number.isFinite(Number(record.iterations)) &&
      typeof record.recoverySalt === "string" && typeof record.recoveryHash === "string" &&
      Number.isFinite(Number(record.recoveryIterations))
    );
  }

  function getAccount() {
    return openDB().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(ACCOUNT_ID);
      req.onsuccess = () => resolve(isRecord(req.result) ? req.result : null);
      req.onerror = () => reject(req.error || new Error("本机账号读取失败"));
    }));
  }

  function putAccount(record) {
    return withStore("readwrite", (store) => {
      store.put(record);
      return true;
    });
  }

  function deleteAccount() {
    return withStore("readwrite", (store) => {
      store.delete(ACCOUNT_ID);
      return true;
    });
  }

  function base64(bytes) {
    let text = "";
    bytes.forEach((byte) => { text += String.fromCharCode(byte); });
    return btoa(text);
  }

  function fromBase64(value) {
    const text = atob(String(value || ""));
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
    return out;
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    const cryptoApi = root.crypto || globalThis.crypto;
    if (!cryptoApi || !cryptoApi.getRandomValues) throw new Error("本机随机数不可用");
    cryptoApi.getRandomValues(bytes);
    return bytes;
  }

  function normalizeUsername(value) {
    return String(value == null ? "" : value).trim();
  }

  function normalizeRecoveryCode(value) {
    return String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function formatRecoveryCode(value) {
    const code = normalizeRecoveryCode(value);
    return code.match(/.{1,4}/g)?.join("-") || code;
  }

  function validateUsername(value) {
    const name = normalizeUsername(value);
    if (!name) return "请输入用户名";
    if (!USERNAME_RE.test(name)) return "用户名需为 2–32 个中文、英文、数字或下划线";
    return "";
  }

  function validatePassword(value) {
    const password = String(value == null ? "" : value);
    if (password.length < 8) return "密码至少 8 位";
    if (password.length > 128) return "密码不能超过 128 位";
    return "";
  }

  function validateRecoveryCode(value) {
    const code = normalizeRecoveryCode(value);
    if (code.length !== 16) return "恢复码应为 16 位";
    for (const char of code) {
      if (RECOVERY_ALPHABET.indexOf(char) < 0) return "恢复码格式不正确";
    }
    return "";
  }

  function safeEqual(a, b) {
    const left = String(a || "");
    const right = String(b || "");
    if (left.length !== right.length) return false;
    let diff = 0;
    for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
    return diff === 0;
  }

  async function derive(secret, salt, iterations) {
    const cryptoApi = root.crypto || globalThis.crypto;
    if (!cryptoApi || !cryptoApi.subtle) throw new Error("本机密码校验不可用");
    const key = await cryptoApi.subtle.importKey(
      "raw",
      new TextEncoder().encode(String(secret || "")),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const bits = await cryptoApi.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: fromBase64(salt),
        iterations: Number(iterations),
      },
      key,
      256
    );
    return base64(new Uint8Array(bits));
  }

  async function makeCredential(secret, iterations) {
    const salt = base64(randomBytes(16));
    const hash = await derive(secret, salt, iterations);
    return { salt: salt, hash: hash, iterations: iterations };
  }

  function generateRecoveryCode() {
    const bytes = randomBytes(16);
    let raw = "";
    for (let i = 0; i < 16; i++) raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
    return formatRecoveryCode(raw);
  }

  async function createAccount(username, password) {
    const name = normalizeUsername(username);
    const usernameError = validateUsername(name);
    if (usernameError) throw new Error(usernameError);
    const passwordError = validatePassword(password);
    if (passwordError) throw new Error(passwordError);
    const existing = await getAccount();
    if (existing) throw new Error("本机账号已存在，请直接登录");

    const passwordCred = await makeCredential(password, PASSWORD_ITERATIONS);
    const recoveryCode = generateRecoveryCode();
    const recoveryCred = await makeCredential(normalizeRecoveryCode(recoveryCode), RECOVERY_ITERATIONS);
    const now = Date.now();
    const record = {
      id: ACCOUNT_ID,
      username: name,
      salt: passwordCred.salt,
      hash: passwordCred.hash,
      iterations: passwordCred.iterations,
      recoverySalt: recoveryCred.salt,
      recoveryHash: recoveryCred.hash,
      recoveryIterations: recoveryCred.iterations,
      createdAt: now,
      updatedAt: now,
    };
    await putAccount(record);
    return { record: record, recoveryCode: recoveryCode };
  }

  async function verifyPassword(record, password) {
    if (!isRecord(record)) return false;
    const hash = await derive(password, record.salt, record.iterations);
    return safeEqual(hash, record.hash);
  }

  async function verifyRecoveryCode(record, code) {
    if (!isRecord(record)) return false;
    if (validateRecoveryCode(code)) return false;
    const hash = await derive(normalizeRecoveryCode(code), record.recoverySalt, record.recoveryIterations);
    return safeEqual(hash, record.recoveryHash);
  }

  async function resetPassword(record, newPassword) {
    if (!isRecord(record)) throw new Error("本机账号记录不存在");
    const passwordError = validatePassword(newPassword);
    if (passwordError) throw new Error(passwordError);
    const passwordCred = await makeCredential(newPassword, PASSWORD_ITERATIONS);
    const recoveryCode = generateRecoveryCode();
    const recoveryCred = await makeCredential(normalizeRecoveryCode(recoveryCode), RECOVERY_ITERATIONS);
    const updated = Object.assign({}, record, {
      salt: passwordCred.salt,
      hash: passwordCred.hash,
      iterations: passwordCred.iterations,
      recoverySalt: recoveryCred.salt,
      recoveryHash: recoveryCred.hash,
      recoveryIterations: recoveryCred.iterations,
      updatedAt: Date.now(),
    });
    await putAccount(updated);
    return { record: updated, recoveryCode: recoveryCode };
  }

  function createSession() {
    const session = {
      token: base64(randomBytes(32)),
      expiresAt: Date.now() + SESSION_TTL,
    };
    try { root.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); }
    catch (e) { /* sessionStorage 不可用时只影响本次登录态 */ }
    return session;
  }

  function readSession() {
    let session = null;
    try { session = JSON.parse(root.sessionStorage.getItem(SESSION_KEY) || "null"); }
    catch (e) { session = null; }
    if (!session || typeof session.token !== "string" || !session.token) return null;
    if (!Number.isFinite(Number(session.expiresAt)) || Number(session.expiresAt) <= Date.now()) {
      clearSession();
      return null;
    }
    return session;
  }

  function clearSession() {
    try { root.sessionStorage.removeItem(SESSION_KEY); }
    catch (e) { /* ignore */ }
  }

  WB.Auth = {
    ACCOUNT_ID,
    PASSWORD_ITERATIONS,
    RECOVERY_ITERATIONS,
    SESSION_KEY,
    normalizeUsername,
    normalizeRecoveryCode,
    formatRecoveryCode,
    validateUsername,
    validatePassword,
    validateRecoveryCode,
    generateRecoveryCode,
    isRecord,
    getAccount,
    createAccount,
    verifyPassword,
    verifyRecoveryCode,
    resetPassword,
    deleteAccount,
    createSession,
    readSession,
    clearSession,
  };
})(globalThis);
