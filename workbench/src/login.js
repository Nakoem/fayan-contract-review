/* 合同工作台 · 登录界面
 * 只负责本机工作区入口：首次创建 / 登录 / 恢复码 / 清空。
 * 认证通过后才调用 onAuthenticated，业务数据由 app.js 加载。
 */
(function (root) {
  const WB = (root.WB = root.WB || {});
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const BUSY_LABELS = {
    setup: ["创建工作区", "创建中…"],
    login: ["登 录", "登录中…"],
    new: ["清空并创建新工作区", "正在创建…"],
    recover: ["重设密码", "正在重设…"],
    reset: ["确认清空本机工作区", "正在清空…"],
  };

  const refs = {};
  let onAuthenticated = null;
  let account = null;
  let busy = false;
  let blocked = false;
  let activePanel = "";
  let pendingRecoveryCode = "";
  let copyTimer = null;

  function normalizeUsername(value) {
    return WB.Auth.normalizeUsername(value);
  }

  function showError(message) {
    if (!refs.error) return;
    refs.error.textContent = message || "";
    refs.error.classList.toggle("hidden", !message);
  }

  function readableError(err, fallback) {
    const message = String((err && err.message) || "");
    if (/indexeddb|unavailable|blocked|transaction|打开失败|被其他标签页占用/i.test(message)) {
      return "本机存储不可用，请关闭其他标签页后重试";
    }
    if (/[一-龥]/.test(message)) return message;
    return fallback;
  }

  function sync() {
    if (!refs.setupBtn) return;
    refs.setupBtn.disabled = blocked || busy ||
      !normalizeUsername(refs.setupUser.value) ||
      !refs.setupPass.value ||
      !refs.setupConfirm.value;
    refs.loginBtn.disabled = blocked || busy ||
      !normalizeUsername(refs.loginUser.value) ||
      !refs.loginPass.value;
    refs.newBtn.disabled = blocked || busy ||
      !normalizeUsername(refs.newUser.value) ||
      !refs.newPass.value ||
      !refs.newConfirm.value ||
      !refs.newAck.checked;
    refs.recoverBtn.disabled = blocked || busy ||
      !refs.recoverCode.value.trim() ||
      !refs.recoverPass.value ||
      !refs.recoverConfirm.value;
    refs.resetBtn.disabled = blocked || busy || refs.resetInput.value !== "RESET";
    refs.codeContinue.disabled = blocked || busy || !refs.codeConfirm.checked;
    refs.copyCode.disabled = blocked || busy;
    refs.downloadCode.disabled = blocked || busy;
  }

  function setBusy(value, panel) {
    busy = Boolean(value);
    if (busy && panel) activePanel = panel;
    refs.screen.setAttribute("aria-busy", busy ? "true" : "false");
    Object.keys(BUSY_LABELS).forEach((key) => {
      const labels = BUSY_LABELS[key];
      const btn = refs[key + "Btn"];
      if (btn) btn.textContent = busy && activePanel === key ? labels[1] : labels[0];
    });
    if (refs.codeContinue) {
      refs.codeContinue.textContent = busy && activePanel === "code" ? "正在进入…" : "进入工作台";
    }
    sync();
  }

  function showPanel(name) {
    activePanel = name;
    refs.screen.dataset.panel = name;
    [
      ["setup", refs.setupPanel],
      ["login", refs.loginPanel],
      ["new", refs.newPanel],
      ["code", refs.codePanel],
      ["recover", refs.recoverPanel],
      ["reset", refs.resetPanel],
    ].forEach(([key, panel]) => {
      if (panel) panel.classList.toggle("hidden", key !== name);
    });
    showError("");
    sync();
  }

  function applyAccount(record) {
    if (!record) return;
    if (refs.owner) refs.owner.textContent = record.username + " · 数据只存本机";
    if (refs.settingsUser) refs.settingsUser.textContent = record.username;
    if (refs.recoverUser) refs.recoverUser.textContent = record.username;
    if (refs.avatar) refs.avatar.textContent = Array.from(record.username || "")[0] || "本";
  }

  async function enterWorkbench(reissueSession) {
    if (busy || !account || !onAuthenticated) return;
    setBusy(true, activePanel || "login");
    showError("");
    try {
      if (reissueSession) WB.Auth.createSession();
      applyAccount(account);
      await onAuthenticated(account);
      pendingRecoveryCode = "";
      refs.code.textContent = "";
      refs.screen.classList.add("hidden");
      refs.app.classList.remove("hidden");
    } catch (err) {
      WB.Auth.clearSession();
      blocked = true;
      showError("工作区加载失败，请刷新页面重试");
      sync();
    } finally {
      setBusy(false);
    }
  }

  async function boot() {
    blocked = false;
    refs.screen.classList.remove("hidden");
    refs.app.classList.add("hidden");
    try {
      const record = await WB.Auth.getAccount();
      if (!record) {
        account = null;
        showPanel("setup");
        refs.setupUser.focus();
        return;
      }
      account = record;
      applyAccount(record);
      refs.loginUser.value = record.username;
      if (WB.Auth.readSession()) {
        showPanel("login");
        await enterWorkbench(false);
        return;
      }
      showPanel("login");
      refs.loginPass.focus();
    } catch (err) {
      blocked = true;
      showPanel("login");
      showError("本机存储不可用，无法读取本机账号；请刷新或检查浏览器存储权限");
      sync();
    }
  }

  async function submitSetup(event) {
    event.preventDefault();
    if (busy || blocked) return;
    const username = normalizeUsername(refs.setupUser.value);
    const password = refs.setupPass.value;
    const usernameError = WB.Auth.validateUsername(username);
    if (usernameError) { showError(usernameError); refs.setupUser.focus(); return; }
    const passwordError = WB.Auth.validatePassword(password);
    if (passwordError) { showError(passwordError); refs.setupPass.focus(); return; }
    if (password !== refs.setupConfirm.value) {
      showError("两次输入的密码不一致");
      refs.setupConfirm.focus();
      return;
    }

    setBusy(true, "setup");
    showError("");
    let created = null;
    try {
      created = await WB.Auth.createAccount(username, password);
    } catch (err) {
      if (/已存在/.test(String((err && err.message) || ""))) {
        await boot();
        return;
      }
      showError(readableError(err, "创建本机工作区失败，请重试"));
    } finally {
      setBusy(false);
    }
    if (!created) return;
    account = created.record;
    applyAccount(account);
    refs.setupPass.value = "";
    refs.setupConfirm.value = "";
    showRecoveryCode(created.recoveryCode);
  }

  function showRecoveryCode(code) {
    pendingRecoveryCode = code;
    refs.code.textContent = code;
    refs.codeConfirm.checked = false;
    showPanel("code");
    refs.codeConfirm.focus();
  }

  async function submitLogin(event) {
    event.preventDefault();
    if (busy || blocked || !account) return;
    const username = normalizeUsername(refs.loginUser.value);
    const password = refs.loginPass.value;
    if (!username || !password) return;

    setBusy(true, "login");
    showError("");
    let matched = null;
    try {
      const nameOk = username === account.username;
      const passwordOk = await WB.Auth.verifyPassword(account, password);
      matched = nameOk && passwordOk;
    } catch (err) {
      showError("本机密码校验失败，请重试");
    } finally {
      setBusy(false);
    }
    if (matched === null) return;
    if (!matched) {
      showError("用户名或密码错误");
      refs.loginPass.value = "";
      refs.loginPass.focus();
      sync();
      return;
    }
    await enterWorkbench(true);
  }

  async function submitRecover(event) {
    event.preventDefault();
    if (busy || blocked || !account) return;
    const code = refs.recoverCode.value;
    const password = refs.recoverPass.value;
    if (WB.Auth.validateRecoveryCode(code)) {
      showError("恢复码无效");
      refs.recoverCode.focus();
      return;
    }
    const passwordError = WB.Auth.validatePassword(password);
    if (passwordError) { showError(passwordError); refs.recoverPass.focus(); return; }
    if (password !== refs.recoverConfirm.value) {
      showError("两次输入的新密码不一致");
      refs.recoverConfirm.focus();
      return;
    }

    setBusy(true, "recover");
    showError("");
    let rotated = null;
    try {
      const ok = await WB.Auth.verifyRecoveryCode(account, code);
      if (!ok) {
        showError("恢复码无效");
        refs.recoverPass.value = "";
        refs.recoverConfirm.value = "";
        refs.recoverCode.focus();
      } else {
        rotated = await WB.Auth.resetPassword(account, password);
        WB.Auth.clearSession();
        account = rotated.record;
        applyAccount(account);
        refs.recoverCode.value = "";
        refs.recoverPass.value = "";
        refs.recoverConfirm.value = "";
      }
    } catch (err) {
      showError(readableError(err, "重设密码失败，请重试"));
    } finally {
      setBusy(false);
    }
    if (rotated) showRecoveryCode(rotated.recoveryCode);
  }

  async function copyRecoveryCode() {
    const code = pendingRecoveryCode || String(refs.code.textContent || "").trim();
    if (!code) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(code);
      copied = true;
    } catch (err) {
      copied = fallbackCopy(code);
    }
    if (copied) flashButton(refs.copyCode, "已复制");
    else showError("复制失败，请手动选择恢复码");
  }

  function fallbackCopy(text) {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function flashButton(button, text) {
    if (!button) return;
    if (copyTimer) clearTimeout(copyTimer);
    const original = "复制恢复码";
    button.textContent = text;
    copyTimer = setTimeout(() => { button.textContent = original; }, 1600);
  }

  function downloadRecoveryCode() {
    const code = pendingRecoveryCode || String(refs.code.textContent || "").trim();
    if (!code || !account) return;
    const lines = [
      "合同工作台 · 本机恢复码",
      "",
      "用户名：" + account.username,
      "恢复码：" + code,
      "生成时间：" + new Date().toLocaleString("zh-CN"),
      "",
      "用于忘记密码时重设密码；重设后这份恢复码会立即失效。",
      "请放在工作区之外，不要只保存在本浏览器里。",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "合同工作台恢复码-" + account.username + ".txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  async function continueAfterCode() {
    if (!refs.codeConfirm.checked || busy || !pendingRecoveryCode) return;
    await enterWorkbench(true);
  }

  function openRecover() {
    if (busy || blocked || !account) return;
    refs.recoverUser.textContent = account.username;
    refs.recoverCode.value = "";
    refs.recoverPass.value = "";
    refs.recoverConfirm.value = "";
    showPanel("recover");
    refs.recoverCode.focus();
  }

  function openNewWorkspace() {
    if (busy || blocked || !account) return;
    refs.newUser.value = "";
    refs.newPass.value = "";
    refs.newConfirm.value = "";
    refs.newAck.checked = false;
    refs.newCurrent.textContent = account.username;
    showPanel("new");
    refs.newUser.focus();
  }

  function openReset() {
    if (busy) return;
    refs.resetInput.value = "";
    showPanel("reset");
    refs.resetInput.focus();
    sync();
  }

  function clearAuthFields() {
    refs.setupUser.value = "";
    refs.setupPass.value = "";
    refs.setupConfirm.value = "";
    refs.loginUser.value = "";
    refs.loginPass.value = "";
    refs.newUser.value = "";
    refs.newPass.value = "";
    refs.newConfirm.value = "";
    refs.newAck.checked = false;
    refs.recoverCode.value = "";
    refs.recoverPass.value = "";
    refs.recoverConfirm.value = "";
  }

  async function clearLocalWorkspace() {
    if (WB.Attachments && WB.Attachments.clearAll) await WB.Attachments.clearAll();
    await WB.clearAllData();
    await WB.Auth.deleteAccount();
    WB.Auth.clearSession();
    account = null;
    pendingRecoveryCode = "";
    refs.code.textContent = "";
  }

  async function submitNewWorkspace(event) {
    event.preventDefault();
    if (busy || blocked || !account) return;
    const username = normalizeUsername(refs.newUser.value);
    const password = refs.newPass.value;
    const usernameError = WB.Auth.validateUsername(username);
    if (usernameError) { showError(usernameError); refs.newUser.focus(); return; }
    const passwordError = WB.Auth.validatePassword(password);
    if (passwordError) { showError(passwordError); refs.newPass.focus(); return; }
    if (password !== refs.newConfirm.value) {
      showError("两次输入的密码不一致");
      refs.newConfirm.focus();
      return;
    }
    if (!refs.newAck.checked) {
      showError("请先确认清空当前工作区");
      refs.newAck.focus();
      return;
    }
    const confirmed = await WB.confirm({
      title: "清空当前工作区并创建新账号？",
      message: "旧账号、合同、台账、文书、规则、审批记录、设置和 API Key 都将删除，无法恢复。",
      confirmText: "清空并继续",
      tone: "danger",
    });
    if (!confirmed) return;

    setBusy(true, "new");
    showError("");
    let created = null;
    let cleared = false;
    try {
      await clearLocalWorkspace();
      cleared = true;
      created = await WB.Auth.createAccount(username, password);
    } catch (err) {
      if (/已存在/.test(String((err && err.message) || ""))) {
        await boot();
        showError("本机账号已存在，请直接登录");
        return;
      }
      if (cleared) {
        refs.setupUser.value = username;
        refs.setupPass.value = "";
        refs.setupConfirm.value = "";
        showPanel("setup");
        showError("旧工作区已清空，但新账号创建失败，请重新创建");
        refs.setupUser.focus();
        return;
      }
      showError(readableError(err, "创建新工作区失败，请关闭其他标签页后重试"));
    } finally {
      setBusy(false);
    }
    if (!created) return;
    account = created.record;
    applyAccount(account);
    refs.newPass.value = "";
    refs.newConfirm.value = "";
    refs.newAck.checked = false;
    showRecoveryCode(created.recoveryCode);
  }

  async function resetWorkspace() {
    if (busy || !account || refs.resetInput.value !== "RESET") return;
    const confirmed = await WB.confirm({
      title: "确认清空本机工作区？",
      message: "本机账号、合同、台账、文书、规则、审批记录和设置都会被删除，且无法撤销。",
      confirmText: "确认清空",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusy(true, "reset");
    showError("");
    try {
      await clearLocalWorkspace();
      clearAuthFields();
      await boot();
      refs.setupUser.focus();
    } catch (err) {
      showError(readableError(err, "清空本机工作区失败，请关闭其他标签页后重试"));
    } finally {
      setBusy(false);
    }
  }

  function bind() {
    refs.setupForm.addEventListener("submit", submitSetup);
    refs.loginForm.addEventListener("submit", submitLogin);
    refs.newForm.addEventListener("submit", submitNewWorkspace);
    refs.recoverForm.addEventListener("submit", submitRecover);
    refs.forgotBtn.addEventListener("click", openRecover);
    refs.newLink.addEventListener("click", openNewWorkspace);
    refs.newCancel.addEventListener("click", () => {
      showPanel("login");
      refs.loginPass.focus();
    });
    refs.newAck.addEventListener("change", sync);
    refs.backLogin.addEventListener("click", () => {
      showPanel("login");
      refs.loginPass.focus();
    });
    refs.resetLink.addEventListener("click", openReset);
    refs.resetCancel.addEventListener("click", () => {
      showPanel("recover");
      refs.recoverCode.focus();
    });
    refs.resetBtn.addEventListener("click", resetWorkspace);
    refs.resetInput.addEventListener("input", () => {
      refs.resetInput.value = refs.resetInput.value.toUpperCase();
      sync();
    });
    refs.codeConfirm.addEventListener("change", sync);
    refs.copyCode.addEventListener("click", copyRecoveryCode);
    refs.downloadCode.addEventListener("click", downloadRecoveryCode);
    refs.codeContinue.addEventListener("click", continueAfterCode);

    [refs.setupUser, refs.setupPass, refs.setupConfirm,
      refs.loginUser, refs.loginPass,
      refs.newUser, refs.newPass, refs.newConfirm,
      refs.recoverCode, refs.recoverPass, refs.recoverConfirm].forEach((input) => {
      input.addEventListener("input", sync);
    });

    $$("[data-auth-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.authToggle);
        if (!input) return;
        const reveal = input.type === "password";
        input.type = reveal ? "text" : "password";
        button.textContent = reveal ? "隐藏" : "显示";
        button.setAttribute("aria-pressed", reveal ? "true" : "false");
        input.focus();
      });
    });
  }

  function cache() {
    refs.screen = $("#auth-screen");
    refs.app = $(".app");
    refs.error = $("#auth-error");
    refs.setupPanel = $("#auth-setup");
    refs.loginPanel = $("#auth-login");
    refs.newPanel = $("#auth-new");
    refs.codePanel = $("#auth-code");
    refs.recoverPanel = $("#auth-recover");
    refs.resetPanel = $("#auth-reset");
    refs.setupForm = $("#auth-setup-form");
    refs.loginForm = $("#auth-login-form");
    refs.newForm = $("#auth-new-form");
    refs.recoverForm = $("#auth-recover-form");
    refs.setupUser = $("#auth-setup-user");
    refs.setupPass = $("#auth-setup-pass");
    refs.setupConfirm = $("#auth-setup-confirm");
    refs.setupBtn = $("#btn-auth-setup");
    refs.loginUser = $("#auth-login-user");
    refs.loginPass = $("#auth-login-pass");
    refs.loginBtn = $("#btn-auth-login");
    refs.newUser = $("#auth-new-user");
    refs.newPass = $("#auth-new-pass");
    refs.newConfirm = $("#auth-new-confirm");
    refs.newAck = $("#auth-new-ack");
    refs.newBtn = $("#btn-auth-new");
    refs.newCurrent = $("#auth-new-current");
    refs.newLink = $("#auth-new-link");
    refs.newCancel = $("#auth-new-cancel");
    refs.code = $("#auth-recovery-code");
    refs.codeConfirm = $("#auth-code-confirm");
    refs.codeContinue = $("#btn-auth-code-continue");
    refs.copyCode = $("#btn-auth-copy-code");
    refs.downloadCode = $("#btn-auth-download-code");
    refs.recoverUser = $("#auth-recover-user");
    refs.recoverCode = $("#auth-recover-code");
    refs.recoverPass = $("#auth-recover-pass");
    refs.recoverConfirm = $("#auth-recover-confirm");
    refs.recoverBtn = $("#btn-auth-recover");
    refs.forgotBtn = $("#auth-forgot");
    refs.backLogin = $("#auth-back-login");
    refs.resetLink = $("#auth-reset-link");
    refs.resetInput = $("#auth-reset-input");
    refs.resetBtn = $("#btn-auth-reset-confirm");
    refs.resetCancel = $("#btn-auth-reset-cancel");
    refs.owner = $("#workspace-owner");
    refs.avatar = $("#workspace-avatar");
    refs.settingsUser = $("#set-auth-user");
  }

  WB.AuthUI = {
    mount(options) {
      cache();
      onAuthenticated = options && options.onAuthenticated;
      bind();
      return boot();
    },
    async logout() {
      const confirmed = await WB.confirm({
        title: "退出登录？",
        message: "退出后需要重新输入本机密码，当前未保存的输入会丢失。",
        confirmText: "退出登录",
        tone: "primary",
      });
      if (!confirmed) return;
      WB.Auth.clearSession();
      root.location.reload();
    },
    getUsername() {
      return account ? account.username : "";
    },
  };
})(globalThis);
