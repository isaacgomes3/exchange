"use strict";

(() => {
  if (window.__ticklaySurebetLoaded) return;
  window.__ticklaySurebetLoaded = true;

  const STORAGE_KEY = "tls_enabled";
  const MAX_LEGS = 3;

  /**
   * @typedef {object} BoardOpp
   * @property {string} key
   * @property {string} eventName
   * @property {string} eventHref
   * @property {number[]} backOdds
   * @property {string[]} runners
   * @property {number} implied
   * @property {number} marginPct
   */

  /** @type {{ enabled: boolean, legs: Leg[], totalStake: number, collapsed: boolean, scan: BoardOpp[] }} */
  const state = {
    enabled: true,
    legs: [],
    totalStake: 100,
    collapsed: false,
    scan: [],
  };

  /**
   * @typedef {object} Leg
   * @property {string} id
   * @property {"back"|"lay"} side
   * @property {number} odd
   * @property {string} runner
   * @property {string} eventName
   * @property {string} eventHref
   * @property {string|null} liquidity
   */

  function parseDecimal(raw) {
    if (!raw) return null;
    const n = parseFloat(String(raw).replace(/\s/g, "").replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }

  function parseOddFromButton(btn) {
    const roll = btn.querySelector(".roll");
    if (roll) {
      const v = parseDecimal(roll.textContent);
      if (v && v >= 1.01) return v;
    }
    const label = btn.getAttribute("aria-label") || "";
    const m = /a\s+([\d,]+)/i.exec(label);
    if (m) {
      const v = parseDecimal(m[1]);
      if (v && v >= 1.01) return v;
    }
    const text = (btn.textContent || "").trim();
    const m2 = /^([\d,]+)/.exec(text);
    if (m2) {
      const v = parseDecimal(m2[1]);
      if (v && v >= 1.01) return v;
    }
    return null;
  }

  function parseLiquidity(btn) {
    const small = btn.querySelector("small");
    return small ? small.textContent.replace(/\u00a0/g, " ").trim() : null;
  }

  function parseRunner(btn) {
    const label = btn.getAttribute("aria-label") || "";
    let m = /(?:A favor de|Contra)\s+(.+?)\s+a\s/i.exec(label);
    if (m) return m[1].trim();
    const outcome = btn.closest(".outcome-quotes, .feature-quotes");
    if (outcome) {
      const name = outcome.querySelector(".outcome-name");
      if (name) return (name.getAttribute("title") || name.textContent || "").trim();
    }
    return "Seleção";
  }

  function parseSide(btn) {
    if (btn.classList.contains("lay")) return "lay";
    if (btn.classList.contains("back")) return "back";
    const label = (btn.getAttribute("aria-label") || "").toLowerCase();
    if (label.startsWith("contra")) return "lay";
    return "back";
  }

  function rowEventMeta(row) {
    const link = row.querySelector('a[href*="/evento/"]');
    const eventHref = link?.getAttribute("href") || "";
    const eventName =
      link?.getAttribute("aria-label")?.replace(/^Ver mercados de\s+/i, "") ||
      (link?.textContent || "").trim() ||
      "Evento";
    return { eventName, eventHref };
  }

  function runnersFromRow(row) {
    return [...row.querySelectorAll(".outcome-name")].map((el) =>
      (el.getAttribute("title") || el.textContent || "").trim(),
    );
  }

  /** Varredura read-only: MATCH_ODDS back visíveis (1/X/2) na grade. */
  function scanVisibleBoardArbs() {
    /** @type {BoardOpp[]} */
    const found = [];
    const rows = document.querySelectorAll("article.match-row");

    for (const row of rows) {
      const backs = [...row.querySelectorAll(".match-odds button.board-price.back")];
      if (backs.length < 2) continue;
      const backOdds = backs.map((b) => parseOddFromButton(b)).filter((o) => o && o >= 1.01);
      if (backOdds.length < 2) continue;

      const implied = backOdds.reduce((s, o) => s + 1 / o, 0);
      if (implied >= 1 - 1e-6) continue;

      const { eventName, eventHref } = rowEventMeta(row);
      const runners = runnersFromRow(row);
      found.push({
        key: eventHref || eventName,
        eventName,
        eventHref,
        backOdds,
        runners,
        implied,
        marginPct: (1 / implied - 1) * 100,
      });
    }

    document.querySelectorAll("article.match-row.tls-arb-hit").forEach((el) => {
      el.classList.remove("tls-arb-hit");
    });
    for (const opp of found) {
      if (!opp.eventHref) continue;
      const row = document.querySelector(`article.match-row a[href="${opp.eventHref}"]`)?.closest(
        "article.match-row",
      );
      row?.classList.add("tls-arb-hit");
    }

    state.scan = found.sort((a, b) => b.marginPct - a.marginPct).slice(0, 12);
  }

  let scanScheduled = false;
  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      if (state.enabled) {
        scanVisibleBoardArbs();
        if (root && !state.collapsed) render();
      }
    });
  }

  function findEventContext(btn) {
    const row =
      btn.closest("article.match-row") ||
      btn.closest("article.event-feature") ||
      btn.closest("article.event-board") ||
      btn.closest(".event-board");
    let href = "";
    let eventName = "";
    if (row) {
      const link = row.querySelector('a[href*="/evento/"]');
      if (link) {
        href = link.getAttribute("href") || "";
        eventName =
          link.getAttribute("aria-label")?.replace(/^Ver mercados de\s+/i, "") ||
          (link.textContent || "").trim();
      }
    }
    if (!eventName) eventName = document.title || "Evento";
    return { eventName, eventHref: href };
  }

  function legId(leg) {
    return `${leg.eventHref}|${leg.runner}|${leg.side}`;
  }

  function impliedSum(legs) {
    return legs.reduce((sum, leg) => {
      if (leg.side === "back") return sum + 1 / leg.odd;
      return sum + (leg.odd - 1) / leg.odd;
    }, 0);
  }

  function computeStakes(legs, totalStake) {
    if (!legs.length || totalStake <= 0) return legs.map(() => 0);
    const inv = legs.map((l) => (l.side === "back" ? 1 / l.odd : (l.odd - 1) / l.odd));
    const denom = inv.reduce((a, b) => a + b, 0);
    if (denom <= 0) return legs.map(() => 0);
    return inv.map((w) => (totalStake * w) / denom);
  }

  function profitPercent(legs) {
    if (legs.length < 2) return null;
    const s = impliedSum(legs);
    if (s <= 0) return null;
    if (s >= 1) return null;
    return (1 / s - 1) * 100;
  }

  function formatMoney(n) {
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatInputStake(n) {
    return n.toFixed(2).replace(".", ",");
  }

  function readTicklaySlip() {
    try {
      const raw = localStorage.getItem("ticklay.slip");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function slipContains(leg) {
    const slip = readTicklaySlip();
    return slip.some((item) => {
      const name = item?.runner?.name || "";
      const side = item?.side;
      const odds = Number(item?.odds);
      return (
        side === leg.side &&
        name.trim() === leg.runner.trim() &&
        (Math.abs(odds - leg.odd) < 0.05 || !Number.isFinite(odds))
      );
    });
  }

  function setNativeInputValue(input, value) {
    const proto = window.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc?.set) desc.set.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function fillSlipStakes(planned) {
    /** @type {{ ok: string[], missing: string[] }} */
    const result = { ok: [], missing: [] };
    const cards = document.querySelectorAll("article.slip-card");

    for (const p of planned) {
      if (!slipContains(p.leg)) {
        result.missing.push(`${p.leg.runner} (${p.leg.side})`);
        continue;
      }
      let matched = null;
      for (const card of cards) {
        const runner = card.querySelector(".slip-runner")?.textContent?.trim();
        const side = card.classList.contains("lay") ? "lay" : "back";
        if (runner === p.leg.runner && side === p.leg.side) {
          matched = card;
          break;
        }
      }
      if (!matched) {
        result.missing.push(`${p.leg.runner} (${p.leg.side})`);
        continue;
      }
      const input =
        matched.querySelector(".slip-input.slip-stake input") ||
        matched.querySelector(".slip-stake input[type='number']");
      if (!input) {
        result.missing.push(`${p.leg.runner} (input)`);
        continue;
      }
      setNativeInputValue(input, formatInputStake(p.stake));
      result.ok.push(p.leg.runner);
    }
    return result;
  }

  let root = null;

  function ensurePanel() {
    if (root) return root;
    root = document.createElement("div");
    root.id = "tls-root";
    root.setAttribute("aria-label", "Painel surebet Ticklay");
    document.documentElement.appendChild(root);
    return root;
  }

  function render() {
    const el = ensurePanel();
    if (!state.enabled) {
      el.classList.add("tls-hidden");
      return;
    }
    el.classList.remove("tls-hidden");
    if (state.collapsed) {
      el.innerHTML = `
        <div class="tls-head">
          <h2>Surebet Ticklay</h2>
          <button type="button" class="tls-icon" data-action="expand" title="Expandir">▸</button>
        </div>`;
      el.querySelector('[data-action="expand"]').addEventListener("click", () => {
        state.collapsed = false;
        render();
      });
      return;
    }

    const stakes = computeStakes(state.legs, state.totalStake);
    const implied = state.legs.length ? impliedSum(state.legs) : 0;
    const pct = profitPercent(state.legs);
    const hasLay = state.legs.some((l) => l.side === "lay");

    const scanHtml =
      state.scan.length > 0
        ? `<div class="tls-scan-title">Oportunidades na grade (back 1/X/2)</div>${state.scan
            .map(
              (o) => `<div class="tls-opp" data-opp-key="${escapeHtml(o.key)}" title="Margem ${o.marginPct.toFixed(2)}%">
            <strong>+${o.marginPct.toFixed(2)}%</strong> · ${escapeHtml(o.eventName)}<br/>
            <span class="tls-muted">Back: ${o.backOdds.map((x) => x.toFixed(2)).join(" / ")} · soma impl. ${(o.implied * 100).toFixed(2)}%</span>
          </div>`,
            )
            .join("")}`
        : `<div class="tls-muted">Varredura: nenhuma arb back 1/X/2 na grade visível (soma 1/o &lt; 100%). Role a lista ou mude o filtro.</div>`;

    let statusHtml = scanHtml;
    if (state.legs.length < 2) {
      statusHtml += `<div class="tls-muted" style="margin-top:8px">Clique em até ${MAX_LEGS} cotações back/lay para montar stakes no boletim.</div>`;
    } else if (implied >= 1) {
      statusHtml = `<div class="tls-warn">Soma das probabilidades implícitas ≥ 100% (${(implied * 100).toFixed(2)}%) — não há arbitragem com estas odds.</div>`;
    } else if (pct != null) {
      statusHtml = `<div class="tls-ok">Margem estimada: <strong>${pct.toFixed(2)}%</strong> (soma implícita ${(implied * 100).toFixed(2)}%)</div>`;
    }
    if (hasLay) {
      statusHtml += `<div class="tls-warn">Pernas LAY: responsabilidade ≈ stake × (odd − 1). Confira o boletim antes de enviar.</div>`;
    }

    const legsHtml =
      state.legs.length === 0
        ? `<div class="tls-empty">Nenhuma perna selecionada.</div>`
        : state.legs
            .map((leg, i) => {
              const stake = stakes[i] || 0;
              const liability = leg.side === "lay" ? stake * (leg.odd - 1) : null;
              return `
        <div class="tls-leg" data-leg-id="${leg.id}">
          <div class="tls-leg-top">
            <div>
              <span class="tls-side ${leg.side}">${leg.side === "back" ? "A favor" : "Contra"}</span>
              <strong>${escapeHtml(leg.runner)}</strong>
              <div class="tls-leg-meta">${escapeHtml(leg.eventName)} · odd ${leg.odd.toFixed(2)}${leg.liquidity ? ` · ${escapeHtml(leg.liquidity)}` : ""}</div>
            </div>
            <button type="button" class="tls-icon" data-remove="${leg.id}" title="Remover">✕</button>
          </div>
          <div class="tls-leg-stake">
            Stake sugerido: <strong>R$ ${formatMoney(stake)}</strong>
            ${liability != null ? ` · Resp. ~R$ ${formatMoney(liability)}` : ""}
          </div>
        </div>`;
            })
            .join("");

    el.innerHTML = `
      <div class="tls-head">
        <h2>Surebet Ticklay</h2>
        <div>
          <button type="button" class="tls-icon" data-action="collapse" title="Recolher">▾</button>
        </div>
      </div>
      <div class="tls-body">
        ${statusHtml}
        ${legsHtml}
        <div class="tls-row">
          <label for="tls-total">Total a distribuir (R$)</label>
          <input id="tls-total" type="number" min="1" step="1" value="${state.totalStake}" />
        </div>
        <div class="tls-actions">
          <button type="button" class="tls-btn-primary" data-action="send">Enviar ao boletim</button>
          <button type="button" class="tls-btn-secondary" data-action="clear">Limpar</button>
        </div>
        <p class="tls-muted" style="margin-top:8px">Não envia apostas. Preenche apenas o campo de stake no boletim aberto.</p>
      </div>`;

    el.querySelector('[data-action="collapse"]')?.addEventListener("click", () => {
      state.collapsed = true;
      render();
    });

    el.querySelector("#tls-total")?.addEventListener("change", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v) && v > 0) {
        state.totalStake = v;
        render();
      }
    });

    el.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-remove");
        state.legs = state.legs.filter((l) => l.id !== id);
        render();
      });
    });

    el.querySelector('[data-action="clear"]')?.addEventListener("click", () => {
      state.legs = [];
      render();
    });

    el.querySelectorAll("[data-opp-key]").forEach((node) => {
      node.addEventListener("click", () => {
        const key = node.getAttribute("data-opp-key");
        const opp = state.scan.find((o) => o.key === key);
        if (!opp?.eventHref) return;
        const link = document.querySelector(`a[href="${opp.eventHref}"]`);
        link?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    el.querySelector('[data-action="send"]')?.addEventListener("click", () => {
      if (!state.legs.length) return;
      const planned = state.legs.map((leg, i) => ({ leg, stake: stakes[i] || 0 }));
      const slipOpen = document.querySelector("aside.slip[data-open='true'], aside.slip");
      if (slipOpen?.getAttribute("data-open") === "false") {
        slipOpen.querySelector(".slip-pill")?.click();
      }
      const res = fillSlipStakes(planned);
      let msg = "";
      if (res.ok.length) msg += `Preenchido: ${res.ok.join(", ")}. `;
      if (res.missing.length) {
        msg += `Clique primeiro na mesma cotação para adicionar ao boletim: ${res.missing.join("; ")}.`;
      }
      flashPanelNote(msg || "Nada a preencher.");
    });
  }

  function flashPanelNote(text) {
    const note = document.createElement("div");
    note.className = "tls-warn";
    note.textContent = text;
    const body = root?.querySelector(".tls-body");
    if (body) {
      body.prepend(note);
      setTimeout(() => note.remove(), 6000);
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function onPriceClick(e) {
    if (!state.enabled) return;
    const btn = e.target.closest("button.board-price");
    if (!btn) return;

    const odd = parseOddFromButton(btn);
    if (!odd) return;

    const { eventName, eventHref } = findEventContext(btn);
    /** @type {Leg} */
    const leg = {
      id: "",
      side: parseSide(btn),
      odd,
      runner: parseRunner(btn),
      eventName,
      eventHref,
      liquidity: parseLiquidity(btn),
    };
    leg.id = legId(leg);

    const idx = state.legs.findIndex((l) => l.id === leg.id);
    if (idx >= 0) {
      state.legs[idx] = leg;
    } else if (state.legs.length < MAX_LEGS) {
      state.legs.push(leg);
    } else {
      state.legs[MAX_LEGS - 1] = leg;
    }
    render();
  }

  document.addEventListener("click", onPriceClick, true);

  const boardObserver = new MutationObserver(() => scheduleScan());
  const observeBoard = () => {
    const board = document.querySelector(".event-board, .exchange-book, main");
    if (board) boardObserver.observe(board, { childList: true, subtree: true });
    else boardObserver.observe(document.body, { childList: true, subtree: true });
  };
  observeBoard();
  setInterval(() => {
    if (state.enabled) scheduleScan();
  }, 4000);

  chrome.storage.local.get({ [STORAGE_KEY]: true }, (data) => {
    state.enabled = data[STORAGE_KEY] !== false;
    scanVisibleBoardArbs();
    render();
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "TLS_SET_ENABLED") {
      state.enabled = !!msg.enabled;
      render();
    }
  });
})();