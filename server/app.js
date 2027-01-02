/* Shared client runtime for XTRA Server Settings & Module Pages */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CACHE_PREFIX = "xtra-cache:";
  const RES_TTL = 20000;
  const SCHEMA_TTL = 60000;

  const PRIMARY_NAV = [
    { group: "Overview", items: [{ label: "Server Overview", href: "/server" }] },
    {
      group: "Security",
      items: [
        { label: "Antinuke", href: "/server/antinuke" },
        { label: "Limit System", href: "/server/limit-system", badge: "Soon" },
        { label: "Emergency Mode", href: "/server/emergency" },
        { label: "Extra Owners", href: "/server/module?m=extraowners" },
        { label: "Logging", href: "/server/module?m=logging" },
        { label: "Verification", href: "/server/module?m=verification" },
        { label: "Lock Role", href: "/server/module?m=lockrole" },
        { label: "Word Blacklist", href: "/server/module?m=word_blacklist" },
        { label: "Vanity Guard", href: "/server/module?m=vanityguard" },
      ],
    },
    {
      group: "Moderation",
      items: [
        { label: "Admin Setup", href: "/server/admin-setup" },
        { label: "Moderation Setup", href: "/server/moderation-setup" },
        { label: "Automod", href: "/server/automod" },
        { label: "Jail System", href: "/server/module?m=jail" },
        { label: "Mod Tools", href: "/server/module?m=modtools" },
      ],
    },
    {
      group: "Server Management",
      items: [
        { label: "Welcomer", href: "/server/welcomer" },
        { label: "Giveaway", href: "/server/giveaway" },
        { label: "Custom Role", href: "/server/custom-role" },
        { label: "Autorole", href: "/server/autorole" },
        { label: "Auto React", href: "/server/auto-react" },
        { label: "Auto Responders", href: "/server/auto-responders" },
        { label: "Leveling", href: "/server/module?m=leveling" },
        { label: "Join to Create", href: "/server/module?m=j2c" },
        { label: "Sticky Messages", href: "/server/module?m=sticky" },
        { label: "Media Only", href: "/server/module?m=media" },
        { label: "Invite Tracker", href: "/server/module?m=invites" },
      ],
    },
  ];

  const ICONS = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sync: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    warn: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    discord: '<path fill="currentColor" stroke="none" d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z"/>',
  };

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = String(v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (v === true) node.setAttribute(k, "");
        else node.setAttribute(k, String(v));
      }
    }
    if (children != null) {
      const list = Array.isArray(children) ? children : [children];
      for (const c of list) {
        if (c == null || c === false) continue;
        node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function svgIcon(name, size) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size || 18));
    svg.setAttribute("height", String(size || 18));
    svg.setAttribute("viewBox", name === "discord" ? "0 0 127.14 96.36" : "0 0 24 24");
    svg.setAttribute("fill", name === "discord" ? "currentColor" : "none");
    svg.setAttribute("stroke", name === "discord" ? "none" : "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    // Static internal icon path only (never dynamic user content)
    svg.innerHTML = ICONS[name] || "";
    return svg;
  }

  function getGuildId() {
    const raw = new URLSearchParams(location.search).get("id") || "";
    return /^\d{15,22}$/.test(raw) ? raw : "";
  }

  function withId(href, gid) {
    const id = gid || getGuildId();
    if (!id) return href;
    return href + (href.includes("?") ? "&" : "?") + "id=" + encodeURIComponent(id);
  }

  function cacheGet(key, ttlMs) {
    try {
      const raw = sessionStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || Date.now() - parsed.at > ttlMs) return null;
      return parsed.data;
    } catch {
      return null;
    }
  }

  function cacheSet(key, data) {
    try {
      sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data }));
    } catch {
      // ignore storage quota errors
    }
  }

  function clearCache(gid) {
    try {
      const prefix = CACHE_PREFIX + (gid ? `res:${gid}` : "");
      const keys = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX) && (!gid || k.includes(gid))) keys.push(k);
      }
      keys.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // ignore
    }
  }

  let toastTimer = null;
  function toast(message, isError) {
    let t = document.getElementById("xtra-toast");
    if (!t) {
      t = el("div", { id: "xtra-toast", class: "toast", role: "status", "aria-live": "polite" });
      document.body.appendChild(t);
    }
    t.textContent = String(message);
    t.className = "toast show" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  async function api(method, path, body, opts) {
    opts = opts || {};
    const gid = opts.guildId || getGuildId();
    const params = new URLSearchParams();
    if (path !== "schema") params.set("id", gid);
    params.set("path", path);
    if (opts.sync) params.set("sync", "1");
    if (opts.include) params.set("include", opts.include);
    if (opts.limit != null) params.set("limit", String(opts.limit));
    if (opts.offset != null) params.set("offset", String(opts.offset));

    const res = await fetch("/api/guild?" + params.toString(), {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: method !== "GET" ? { "Content-Type": "application/json" } : undefined,
      body: method !== "GET" ? JSON.stringify(body || {}) : undefined,
    });

    if (res.status === 401) {
      location.replace("/login");
      throw new Error("Unauthorized");
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      const msg = (data && data.error) || `Request failed (${res.status})`;
      throw new Error(msg);
    }

    if (method !== "GET") {
      clearCache(gid);
    }
    return data;
  }

  async function getResources(gid, force) {
    const id = gid || getGuildId();
    if (!force) {
      const hit = cacheGet("res:" + id, RES_TTL);
      if (hit) return hit;
    }
    const data = await api("GET", "resources", null, { guildId: id, sync: force });
    cacheSet("res:" + id, data);
    return data;
  }

  async function getSchema(force) {
    if (!force) {
      const hit = cacheGet("schema", SCHEMA_TTL);
      if (hit) return hit;
    }
    const data = await api("GET", "schema", null, { guildId: "" });
    cacheSet("schema", data);
    return data;
  }

  function applyTheme(t) {
    const next = t === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("xtra-theme", next);
    } catch {
      // ignore
    }
    const btn = document.getElementById("xtra-theme-btn");
    if (btn) {
      btn.textContent = "";
      btn.appendChild(svgIcon(next === "light" ? "moon" : "sun", 19));
      btn.setAttribute("aria-label", next === "light" ? "Switch to dark theme" : "Switch to light theme");
    }
  }

  function mountShell(pageTitle, backHref) {
    const gid = getGuildId();
    if (!gid) {
      location.replace("/dashboard");
      return null;
    }

    let saved = "dark";
    try {
      saved = localStorage.getItem("xtra-theme") || "dark";
    } catch {
      saved = "dark";
    }

    const menuBtn = el("button", {
      type: "button",
      class: "icon-btn",
      id: "xtra-menu-btn",
      "aria-label": "Open navigation menu",
      "aria-expanded": "false",
    }, svgIcon("menu", 19));

    const brand = el("a", { href: withId("/server", gid), class: "brand" }, [
      el("span", { class: "brand-name", text: "XTRA" }),
      el("span", { class: "brand-page", text: pageTitle || "Server Settings" }),
    ]);

    const backBtn = el("a", {
      href: backHref === "/dashboard" ? "/dashboard" : withId(backHref || "/server", gid),
      class: "icon-btn",
      "aria-label": "Go back",
    }, svgIcon("back", 19));

    const themeBtn = el("button", {
      type: "button",
      class: "icon-btn",
      id: "xtra-theme-btn",
      "aria-label": "Toggle theme",
      onclick: () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"),
    }, svgIcon(saved === "light" ? "moon" : "sun", 19));

    const avatarBox = el("div", { class: "nav-avatar", id: "xtra-nav-avatar", "aria-label": "Account" }, svgIcon("discord", 19));

    const header = el("header", { class: "navbar" }, [
      el("div", { class: "nav-group" }, [menuBtn, brand]),
      el("div", { class: "nav-group" }, [backBtn, themeBtn, avatarBox]),
    ]);

    const backdrop = el("div", { class: "drawer-backdrop", hidden: true });
    const drawerInner = el("div", { class: "drawer-inner" }, [
      el("div", { class: "drawer-head" }, [
        el("img", { class: "drawer-logo", src: "/logo.png", alt: "XTRA" }),
        el("span", { class: "drawer-brand", text: "XTRA" }),
      ]),
      el("a", { class: "drawer-link", href: "/dashboard", text: "← All Servers" }),
    ]);

    const curPath = location.pathname + (new URLSearchParams(location.search).get("m") ? "?m=" + new URLSearchParams(location.search).get("m") : "");
    for (const sec of PRIMARY_NAV) {
      drawerInner.appendChild(el("div", { class: "drawer-section-label", text: sec.group }));
      for (const item of sec.items) {
        const active = curPath === item.href || (item.href === "/server" && location.pathname === "/server");
        const link = el("a", {
          class: "drawer-link" + (active ? " active" : ""),
          href: withId(item.href, gid),
        }, [
          el("span", { text: item.label }),
          item.badge ? el("span", { class: "badge amber", text: item.badge, style: "margin-left:auto" }) : null,
        ]);
        drawerInner.appendChild(link);
      }
    }

    const drawer = el("nav", { class: "drawer", hidden: true, "aria-label": "Server navigation" }, drawerInner);

    function setOpen(open) {
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.textContent = "";
      menuBtn.appendChild(svgIcon(open ? "close" : "menu", 19));
      if (open) {
        drawer.hidden = false;
        backdrop.hidden = false;
        requestAnimationFrame(() => {
          drawer.classList.add("open");
          backdrop.classList.add("open");
        });
      } else {
        drawer.classList.remove("open");
        backdrop.classList.remove("open");
        setTimeout(() => {
          if (!drawer.classList.contains("open")) {
            drawer.hidden = true;
            backdrop.hidden = true;
          }
        }, 180);
      }
    }

    menuBtn.addEventListener("click", () => setOpen(menuBtn.getAttribute("aria-expanded") !== "true"));
    backdrop.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") setOpen(false);
    });

    document.body.prepend(drawer);
    document.body.prepend(backdrop);
    document.body.prepend(header);
    applyTheme(saved);

    // Populate user avatar quietly in background without blocking main API call.
    fetch("/api/me", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.user && d.user.avatarUrl) {
          const img = el("img", { src: d.user.avatarUrl, alt: "", referrerpolicy: "no-referrer" });
          img.addEventListener("error", () => img.remove());
          avatarBox.textContent = "";
          avatarBox.appendChild(img);
        }
      })
      .catch(() => {});

    return gid;
  }

  function channelOptions(resources, types, currentVal, emptyLabel) {
    const allowedTypes = types ? new Set(types) : null;
    const select = el("select", { class: "select" });
    select.appendChild(el("option", { value: "", text: emptyLabel || "— None —" }));
    const channels = (resources && resources.channels) || [];
    for (const c of channels) {
      if (allowedTypes && !allowedTypes.has(c.type)) continue;
      const opt = el("option", { value: c.id, text: (c.type === "voice" ? "🔊 " : c.type === "category" ? "📁 " : "# ") + c.name });
      if (String(c.id) === String(currentVal || "")) opt.selected = true;
      select.appendChild(opt);
    }
    return select;
  }

  function roleOptions(resources, currentVal, emptyLabel, hideManaged) {
    const select = el("select", { class: "select" });
    select.appendChild(el("option", { value: "", text: emptyLabel || "— None —" }));
    const roles = (resources && resources.roles) || [];
    for (const r of roles) {
      if (hideManaged && r.managed) continue;
      const opt = el("option", { value: r.id, text: "@" + r.name });
      if (String(r.id) === String(currentVal || "")) opt.selected = true;
      select.appendChild(opt);
    }
    return select;
  }

  function noticeBox(msg, kind) {
    return el("div", { class: "notice" + (kind === "info" ? "" : "") }, [
      svgIcon("warn", 18),
      el("span", { class: "notice-text", text: msg }),
    ]);
  }

  function formatTime(isoOrTs) {
    try {
      const d = typeof isoOrTs === "number" ? new Date(isoOrTs * 1000) : new Date(isoOrTs);
      if (Number.isNaN(d.getTime())) return String(isoOrTs || "");
      return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    } catch {
      return "";
    }
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(String(text));
      toast((label || "Value") + " copied!");
    } catch {
      toast("Could not copy to clipboard", true);
    }
  }

  function scoreClass(pct) {
    if (pct <= 39) return "risk";
    if (pct <= 70) return "mod";
    if (pct <= 90) return "good";
    return "max";
  }

  function roleName(resources, id) {
    const r = ((resources && resources.roles) || []).find((x) => String(x.id) === String(id));
    return r ? "@" + r.name : String(id);
  }

  function channelName(resources, id) {
    const c = ((resources && resources.channels) || []).find((x) => String(x.id) === String(id));
    return c ? "#" + c.name : String(id);
  }

  window.XtraApp = {
    el,
    svgIcon,
    getGuildId,
    withId,
    api,
    getResources,
    getSchema,
    clearCache,
    toast,
    mountShell,
    channelOptions,
    roleOptions,
    noticeBox,
    formatTime,
    copyText,
    scoreClass,
    roleName,
    channelName,
  };
})();
