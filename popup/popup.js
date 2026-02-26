(() => {
  "use strict";

  const textarea = document.getElementById("tabsTextarea");
  const tabCountEl = document.getElementById("tabCount");
  const statusText = document.getElementById("statusText");
  const btnRefresh = document.getElementById("btnRefresh");
  const btnCopy = document.getElementById("btnCopy");
  const btnPaste = document.getElementById("btnPaste");
  const btnReopen = document.getElementById("btnReopen");

  let statusTimer = null;

  // ── Helpers ──────────────────────────────────────

  const showStatus = (msg, type = "", ms = 3500) => {
    if (statusTimer) clearTimeout(statusTimer);
    statusText.textContent = msg;
    statusText.className = `status-text visible ${type}`.trim();
    statusTimer = setTimeout(() => {
      statusText.className = "status-text";
    }, ms);
  };

  const flash = (btn) => {
    btn.classList.remove("flash");
    void btn.offsetWidth;
    btn.classList.add("flash");
    setTimeout(() => btn.classList.remove("flash"), 450);
  };

  const isUrl = (s) => {
    const t = s.trim();
    if (!t) return false;
    if (/^(https?|ftp|file|about|moz-extension|data|chrome):/.test(t))
      return true;
    if (/^[a-z0-9]([a-z0-9\-]*[a-z0-9])?(\.[a-z]{2,})+/i.test(t))
      return true;
    return false;
  };

  const addProto = (u) => {
    const t = u.trim();
    return /^[a-z][a-z0-9+\-.]*:/i.test(t) ? t : `https://${t}`;
  };

  const parseUrls = (text) =>
    text
      .split(/[\r\n\| \t]+/)
      .map((l) => l.trim())
      .filter((l) => l && isUrl(l))
      .map(addProto);

  const norm = (url) => {
    try {
      return url.toLowerCase().replace(/\/+$/, "");
    } catch {
      return url;
    }
  };

  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  // ── Load tabs ────────────────────────────────────

  const loadTabs = async () => {
    try {
      const tabs = await browser.tabs.query({});
      const urls = tabs
        .map((t) => t.url)
        .filter((u) => u && !/^(about:|chrome:|edge:|moz-extension:|chrome-extension:|devtools:|view-source:)/i.test(u));
      textarea.value = urls.join("\n");
      tabCountEl.textContent = urls.length;
    } catch (err) {
      console.error("tabs.query failed:", err);
      showStatus("Could not read tabs", "error");
    }
  };

  // ── Copy ─────────────────────────────────────────

  const doCopy = async () => {
    const text = textarea.value.trim();
    if (!text) {
      showStatus("Nothing to copy", "warn");
      return;
    }
    const count = text.split("\n").length;

    try {
      await navigator.clipboard.writeText(text);
      showStatus(`✓ Copied ${plural(count, "URL")}`, "success");
      flash(btnCopy);
    } catch {
      // fallback
      try {
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        if (document.execCommand("copy")) {
          showStatus(`✓ Copied ${plural(count, "URL")}`, "success");
          flash(btnCopy);
        } else {
          showStatus("Copy failed — try Ctrl+C", "error");
        }
      } catch {
        showStatus("Copy failed — try Ctrl+C", "error");
      }
    }
  };

  // ── Paste ────────────────────────────────────────

  const applyPaste = (text) => {
    const t = (text || "").trim();
    if (!t) {
      showStatus("Clipboard is empty", "warn");
      return;
    }
    textarea.value = t;
    const urls = parseUrls(t);
    tabCountEl.textContent = urls.length;
    showStatus(`✓ Pasted ${plural(urls.length, "URL")}`, "success");
    flash(btnPaste);
  };

  const doPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      applyPaste(text);
    } catch {
      try {
        textarea.focus();
        textarea.value = "";
        if (document.execCommand("paste") && textarea.value.trim()) {
          applyPaste(textarea.value);
        } else {
          showStatus("Paste blocked — use Ctrl+V", "warn");
          loadTabs();
        }
      } catch {
        showStatus("Paste blocked — use Ctrl+V", "warn");
        loadTabs();
      }
    }
  };

  // ── Reopen ───────────────────────────────────────

  const doReopen = async () => {
    const text = textarea.value.trim();
    if (!text) {
      showStatus("No URLs in the text area", "warn");
      return;
    }

    const desired = parseUrls(text);
    if (!desired.length) {
      showStatus("No valid URLs found", "warn");
      return;
    }

    btnReopen.disabled = true;
    btnReopen.classList.add("loading");

    try {
      const tabs = await browser.tabs.query({});
      const openSet = new Set(tabs.map((t) => norm(t.url || "")));
      const toOpen = desired.filter((u) => !openSet.has(norm(u)));

      if (!toOpen.length) {
        showStatus("All tabs are already open", "info");
        btnReopen.disabled = false;
        btnReopen.classList.remove("loading");
        return;
      }

      let opened = 0;
      let failed = 0;

      for (const url of toOpen) {
        try {
          await browser.tabs.create({ url, active: false });
          opened++;
        } catch {
          failed++;
        }
      }

      if (failed === 0) {
        showStatus(`✓ Opened ${plural(opened, "new tab")}`, "success");
      } else {
        showStatus(`Opened ${opened}, failed ${failed}`, "warn");
      }
      flash(btnReopen);
      //setTimeout(loadTabs, 1000);
    } catch (err) {
      console.error("tabs.query failed:", err);
      showStatus("Could not read current tabs", "error");
    } finally {
      btnReopen.disabled = false;
      btnReopen.classList.remove("loading");
    }
  };

  // ── Events ───────────────────────────────────────

  btnRefresh.addEventListener("click", () => {
    loadTabs();
    flash(btnRefresh);
    showStatus("✓ Refreshed", "info");
  });

  btnCopy.addEventListener("click", doCopy);
  btnPaste.addEventListener("click", doPaste);
  btnReopen.addEventListener("click", doReopen);

  textarea.addEventListener("input", () => {
    tabCountEl.textContent = parseUrls(textarea.value).length;
  });

  // ── Init ─────────────────────────────────────────
  loadTabs();
})();