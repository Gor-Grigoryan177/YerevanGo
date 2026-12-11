"use strict";
(() => {
  const core = window.YerevanPlanner;
  const places = window.YEREVANGO_PLACES;
  if (!core || !Array.isArray(places)) return;
  const language = ["en", "hy", "ru"].includes(document.documentElement.lang) ? document.documentElement.lang : "en";
  const languageIndex = ["en", "hy", "ru"].indexOf(language);
  const t = window.YEREVANGO_UI[language];
  const key = "yerevango.plan.v2";
  const params = new URLSearchParams(location.search);
  let storageAvailable = true;
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key) || "{}"); } catch (_) { storageAvailable = false; }
  if (!stored || typeof stored !== "object") stored = {};
  let plan = core.sanitizePlan(params.has("plan") ? params.get("plan").split(",") : stored.ids, places);
  let mode = core.effectiveMode(plan, places, params.get("mode") || stored.mode);
  const status = document.getElementById("planner-status");
  const filters = document.getElementById("destination-filters");
  const search = document.getElementById("place-search");
  const region = document.getElementById("region-filter");
  const category = document.getElementById("category-filter");
  const origin = document.getElementById("route-origin");
  const modeSelect = document.getElementById("route-mode");
  const list = document.getElementById("plan-stops");
  const cardElements = Array.from(document.querySelectorAll("[data-place]"));
  const byId = new Map(places.map(place => [place.id, place]));
  const format = (key, value) => t[key].replace("{count}", String(value));
  let announcementTimer;
  function announce(message) {
    if (!status) return;
    clearTimeout(announcementTimer);
    status.textContent = message;
    if (message) announcementTimer = setTimeout(() => { status.textContent = ""; }, 6500);
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function direction(id) {
    return core.routeUrl([id], places, mode, origin ? origin.value : "");
  }
  function externalLink(text, href) {
    const link = element("a", text);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  function carryPlan() {
    // Query parameters preserve state across language pages and file:// origins.
    document.querySelectorAll('a[href]').forEach(link => {
      const raw = link.getAttribute("href");
      if (!raw || raw.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) return;
      const url = new URL(raw, location.href);
      if (!url.pathname.endsWith(".html")) return;
      url.searchParams.set("plan", plan.join(","));
      url.searchParams.set("mode", mode);
      // Keep relative links portable rather than writing machine-specific paths.
      const beforeHash = raw.split("#")[0].split("?")[0];
      link.setAttribute("href", beforeHash + "?" + url.searchParams.toString() + url.hash);
    });
    document.querySelectorAll(".hero-search").forEach(form => {
      for (const [name, value] of [["plan", plan.join(",")], ["mode", mode]]) {
        let input = form.querySelector(`input[name="${name}"]`);
        if (!input) { input = element("input"); input.type = "hidden"; input.name = name; form.append(input); }
        input.value = value;
      }
    });
    try {
      const current = new URL(location.href);
      current.searchParams.set("plan", plan.join(","));
      current.searchParams.set("mode", mode);
      history.replaceState(null, "", current);
    } catch (_) { /* Some browsers restrict history changes for local files. */ }
  }
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({ids: plan, mode})); }
    catch (_) { storageAvailable = false; }
    carryPlan();
  }
  function updateDirections() {
    document.querySelectorAll("[data-destination]").forEach(link => {
      link.href = direction(link.dataset.destination);
    });
    const route = document.getElementById("open-route");
    if (!route) return;
    if (plan.length) {
      route.href = core.routeUrl(plan, places, mode, origin.value);
      route.target = "_blank";
      route.rel = "noopener noreferrer";
      route.removeAttribute("aria-disabled");
      route.tabIndex = 0;
    } else {
      route.removeAttribute("href");
      route.setAttribute("aria-disabled", "true");
      route.tabIndex = -1;
    }
  }
  function renderPlan() {
    mode = core.effectiveMode(plan, places, mode);
    document.querySelectorAll("[data-plan-count]").forEach(node => { node.textContent = String(plan.length); });
    document.querySelectorAll("[data-save]").forEach(button => {
      const saved = plan.includes(button.dataset.save);
      button.textContent = saved ? t.saved : t.save;
      button.setAttribute("aria-pressed", String(saved));
    });
    if (list) {
      list.replaceChildren();
      plan.forEach((id, index) => {
        const place = byId.get(id);
        const li = element("li");
        li.append(element("strong", place.name[languageIndex]));
        li.append(element("p", place.address[languageIndex], "small"));
        li.append(externalLink(t.directions + " ↗", direction(id)));
        const controls = element("div", undefined, "stop-controls");
        for (const [action, label, disabled] of [["up", t.up, index === 0], ["down", t.down, index === plan.length - 1], ["remove", t.remove, false]]) {
          const button = element("button", action === "up" ? "↑" : action === "down" ? "↓" : label, "text-button");
          button.type = "button";
          button.dataset.action = action;
          button.dataset.id = id;
          button.setAttribute("aria-label", label + ": " + place.name[languageIndex]);
          button.disabled = disabled;
          controls.append(button);
        }
        li.append(controls);
        list.append(li);
      });
      document.getElementById("plan-empty").hidden = plan.length > 0;
      document.getElementById("plan-total").textContent = plan.length ? format("total", plan.reduce((sum,id) => sum + byId.get(id).minutes, 0)) : "";
      modeSelect.value = mode;
      const regional = plan.some(id => byId.get(id).region !== "yerevan");
      document.getElementById("regional-warning").hidden = !regional;
      ["export-plan", "print-plan", "clear-plan"].forEach(id => { document.getElementById(id).disabled = plan.length === 0; });
      document.getElementById("storage-note").textContent = storageAvailable ? t.storage : t.storageFail;
    }
    updateDirections();
  }
  function changed(message) {
    mode = core.effectiveMode(plan, places, mode);
    persist();
    renderPlan();
    announce(message);
  }
  function applyFilters() {
    let count = 0;
    cardElements.forEach(card => {
      const visible = core.matches(byId.get(card.dataset.place), search.value, region.value, category.value);
      card.hidden = !visible;
      if (visible) count += 1;
    });
    document.getElementById("result-count").textContent = format("results", count);
    document.getElementById("no-results").hidden = count !== 0;
  }
  if (filters) {
    filters.hidden = false;
    search.value = (params.get("q") || "").slice(0, 120);
    filters.addEventListener("submit", event => { event.preventDefault(); applyFilters(); });
    filters.addEventListener("input", applyFilters);
    filters.addEventListener("change", applyFilters);
    filters.addEventListener("reset", () => {
      setTimeout(() => { search.value = ""; region.value = category.value = "all"; applyFilters(); search.focus(); }, 0);
    });
    applyFilters();
  }
  document.querySelectorAll("[data-save], [data-copy], [data-preset]").forEach(button => { button.hidden = false; });
  document.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.save) {
      const id = button.dataset.save;
      if (plan.includes(id)) { plan = plan.filter(item => item !== id); changed(t.removed); }
      else if (plan.length >= core.MAX_STOPS) announce(t.limit);
      else { plan.push(id); changed(t.added); }
    }
    if (button.dataset.copy) {
      const place = byId.get(button.dataset.copy);
      const address = place.name[languageIndex] + " — " + place.address[languageIndex];
      try {
        if (!navigator.clipboard) throw new Error("clipboard unavailable");
        await navigator.clipboard.writeText(address);
        document.getElementById("copy-fallback").hidden = true;
        announce(t.copied);
      } catch (_) {
        const fallback = document.getElementById("copy-fallback");
        fallback.hidden = false;
        const input = document.getElementById("copy-address");
        input.value = address;
        input.focus();
        input.select();
        announce(t.copyFallback);
      }
    }
    if (button.dataset.preset) {
      const ids = button.dataset.preset === "city" ? ["republic-square", "history-museum", "vernissage"] : ["garni", "geghard"];
      plan = core.sanitizePlan([...plan, ...ids], places);
      changed(t.combine);
      document.getElementById("my-plan").scrollIntoView({block: "start"});
    }
    if (button.dataset.action && button.dataset.id) {
      const id = button.dataset.id;
      if (button.dataset.action === "remove") plan = plan.filter(item => item !== id);
      else plan = core.move(plan, id, button.dataset.action === "up" ? -1 : 1);
      changed(button.dataset.action === "remove" ? t.removed : "");
      const focus = list.querySelector(`button[data-id="${id}"]:not(:disabled)`) || list.querySelector("button:not(:disabled)") || document.getElementById("place-search");
      if (focus) focus.focus();
    }
  });
  function planText() {
    const lines = [t.downloadTitle, "", t[mode], ""];
    if (origin.value.trim()) lines.push(t.origin + ": " + origin.value.trim(), "");
    plan.forEach((id, index) => {
      const place = byId.get(id);
      lines.push(`${index + 1}. ${place.name[languageIndex]}`, place.address[languageIndex], format("minutes", place.minutes), direction(id), place.source, "");
    });
    lines.push(t.route, core.routeUrl(plan, places, mode, origin.value), "", t.planningNote);
    return lines.join("\n");
  }
  if (list) {
    origin.addEventListener("input", () => { updateDirections(); renderPlan(); });
    modeSelect.addEventListener("change", () => { mode = modeSelect.value; changed(""); });
    document.getElementById("clear-plan").addEventListener("click", () => { plan = []; changed(t.cleared); });
    document.getElementById("export-plan").addEventListener("click", () => {
      if (!plan.length) { announce(t.emptyAction); return; }
      const blob = new Blob(["\ufeff", planText()], {type: "text/plain;charset=utf-8"});
      const url = URL.createObjectURL(blob);
      const link = element("a");
      link.href = url; link.download = "YerevanGo-plan-" + language + ".txt";
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce(t.downloaded);
    });
    document.getElementById("print-plan").addEventListener("click", () => {
      if (!plan.length) { announce(t.emptyAction); return; }
      const area = document.getElementById("print-plan-content");
      area.replaceChildren(element("h2", t.downloadTitle), element("pre", planText()));
      document.body.classList.add("printing-plan");
      window.print();
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-plan"));
  }
  // Save only destination identifiers and transport mode, never personal addresses.
  persist();
  renderPlan();
})();
