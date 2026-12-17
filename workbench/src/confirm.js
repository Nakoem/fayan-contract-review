/* 合同工作台 · 自定义确认弹窗
 * 原生 <dialog> + 工作台玻璃拟态样式，替换浏览器原生 confirm。
 *
 * 用法：
 *   const ok = await WB.confirm({
 *     title: "删除这份审查记录？",
 *     message: "「房屋租赁合同」删除后无法恢复。",
 *     confirmText: "删除",
 *     cancelText: "取消",
 *     tone: "danger" | "primary"
 *   });
 * 返回 Promise<boolean>；默认聚焦「取消」，Esc / 点遮罩 / 点取消都返回 false。
 */
(function (root) {
  const WB = (root.WB = root.WB || {});
  const ICONS = {
    danger:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/>' +
      '<path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    primary:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
  };

  let dialog = null;
  let titleEl = null;
  let messageEl = null;
  let iconEl = null;
  let cancelBtn = null;
  let okBtn = null;
  let pending = null;
  let chain = Promise.resolve();

  function canUseDialog() {
    return typeof document !== "undefined" &&
      typeof document.createElement("dialog").showModal === "function";
  }

  function ensureDialog() {
    if (dialog) return;

    dialog = document.createElement("dialog");
    dialog.id = "wb-confirm";
    dialog.className = "confirm-dialog";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "wb-confirm-title");
    dialog.innerHTML =
      '<div class="confirm-card">' +
        '<div class="confirm-main">' +
          '<span class="confirm-icon" data-confirm-icon aria-hidden="true"></span>' +
          '<div class="confirm-copy">' +
            '<h2 id="wb-confirm-title" class="confirm-title"></h2>' +
            '<p id="wb-confirm-message" class="confirm-message"></p>' +
          '</div>' +
        '</div>' +
        '<div class="confirm-actions">' +
          '<button type="button" class="btn btn-ghost confirm-cancel" data-confirm-cancel></button>' +
          '<button type="button" class="btn confirm-ok" data-confirm-ok></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);

    titleEl = dialog.querySelector(".confirm-title");
    messageEl = dialog.querySelector(".confirm-message");
    iconEl = dialog.querySelector("[data-confirm-icon]");
    cancelBtn = dialog.querySelector("[data-confirm-cancel]");
    okBtn = dialog.querySelector("[data-confirm-ok]");

    cancelBtn.addEventListener("click", () => settle(false));
    okBtn.addEventListener("click", () => settle(true));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) settle(false);
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      settle(false);
    });
    // 防止 Esc 同时触发页面上的抽屉/弹层关闭快捷键
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") event.stopPropagation();
    });
    // 兜底：若 dialog 被外部关闭，也要让等待中的 Promise 结束。
    // close 事件是异步派发的：如果上一次关闭的事件晚到、此时 dialog 又已重新打开，
    // 不能把新一轮确认误结算掉。
    dialog.addEventListener("close", () => {
      if (dialog.open || !pending) return;
      const current = pending;
      pending = null;
      current.resolve(false);
    });
  }

  function settle(accepted) {
    if (!pending) return;
    const current = pending;
    pending = null;
    if (dialog && dialog.open) dialog.close(accepted ? "confirm" : "cancel");
    current.resolve(!!accepted);
  }

  function openDialog(options) {
    if (!canUseDialog()) {
      const text = [options.title, options.message].filter(Boolean).join("\n");
      return Promise.resolve(typeof root.confirm === "function" ? !!root.confirm(text) : false);
    }
    ensureDialog();

    const tone = options.tone === "primary" ? "primary" : "danger";
    const message = options.message || "";
    titleEl.textContent = options.title || "请确认";
    messageEl.textContent = message;
    if (message) dialog.setAttribute("aria-describedby", "wb-confirm-message");
    else dialog.removeAttribute("aria-describedby");
    cancelBtn.textContent = options.cancelText || "取消";
    okBtn.textContent = options.confirmText || "确认";
    okBtn.className = "btn confirm-ok " + (tone === "danger" ? "confirm-danger" : "btn-primary");
    iconEl.className = "confirm-icon confirm-icon-" + tone;
    iconEl.innerHTML = ICONS[tone];
    dialog.dataset.tone = tone;

    return new Promise((resolve) => {
      pending = { resolve };
      try {
        dialog.showModal();
      } catch (err) {
        pending = null;
        resolve(false);
        return;
      }
      cancelBtn.focus();
    });
  }

  WB.confirm = function confirmDialog(options) {
    const opts = typeof options === "string" ? { message: options } : (options || {});
    const task = chain.then(() => openDialog(opts));
    chain = task.catch(() => false);
    return task;
  };
})(globalThis);
