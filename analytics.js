(() => {
    "use strict";
    const tagUrl = document.currentScript.dataset.googleTag;
    const consentKey = "tgoAnalyticsConsent";
    const idleMs = 60000;
    const sections = new Map([
        ["incomeExpensesPage", "income_expenses"],
        ["allowancePage", "bank_allocation"],
        ["payAllocationPage", "pay_allocation"],
        ["investmentPage", "investment_goals"],
        ["reportPage", "generate_report"],
        ["howToUsePage", "how_to_use"]
    ]);

    // Read only the external campaign convention, never forward the landing URL.
    function referralSource() {
        const query = new URLSearchParams(location.search);
        const source = query.get("utm_source");
        if (["utm_source", "utm_medium", "utm_campaign"].some(key => query.getAll(key).length !== 1)
            || query.get("utm_medium") !== "Link" || query.get("utm_campaign") !== "TGO-Budget"
            || !/^[A-Z0-9]{5,10}$/.test(source) || !/[A-Z]/.test(source)) return null;
        return source;
    }

    let frame = null;
    let tracker = null;
    let pending = [];
    let section = null;
    let started = null;
    let lastActivity = 0;
    let idleTimer;

    function send(name, seconds) {
        if (!frame || !section) return;
        const params = { section_name: section };
        if (seconds !== undefined) params.active_seconds = seconds;
        if (tracker) {
            try { tracker.send(name, params); } catch { disable(); }
        } else if (pending.length < 100) {
            pending.push([name, params]);
        }
    }

    // Flush each visible, focused interval once, even if blur, hidden and pagehide coincide.
    function pause() {
        clearTimeout(idleTimer);
        if (started === null) return;
        const end = Math.min(performance.now(), lastActivity + idleMs);
        const seconds = Math.round(end - started) / 1000;
        started = null;
        if (seconds > 0) send("section_time", seconds);
    }

    function resume() {
        if (!frame || document.hidden || !document.hasFocus()) return;
        if (!section) {
            openSection(document.querySelector(".page-tab.active")?.dataset.page);
            return;
        }
        const now = performance.now();
        if (now - lastActivity >= idleMs) pause();
        if (started === null) started = now;
        lastActivity = now;
        clearTimeout(idleTimer);
        idleTimer = setTimeout(pause, idleMs);
    }

    function openSection(page) {
        const next = sections.get(page);
        if (!frame || !next || next === section) return;
        pause();
        section = null;
        if (document.hidden) return;
        section = next;
        send("section_open");
        resume();
    }

    // Keep app data out of the tracking interface. Only successful action handlers call these.
    window.budgetAnalytics = Object.freeze({
        openSection,
        allowanceCalculated: () => send("allowance_calculated"),
        investmentCalculated: () => send("investment_calculated"),
        reportGenerated: () => send("report_generated"),
        reportExported: () => send("report_exported")
    });

    function enable() {
        if (frame) return;
        const child = document.createElement("iframe");
        child.hidden = true;
        child.title = "Google Analytics";
        child.referrerPolicy = "no-referrer";
        child.setAttribute("credentialless", "");
        child.src = "analytics.html";
        child.addEventListener("load", () => {
            if (frame !== child) return;
            try {
                tracker = child.contentWindow.startAnalytics(tagUrl, referralSource());
                for (const event of pending) tracker.send(...event);
            } catch {
                // A blocked frame or a local file preview must not affect the budget.
                disable();
            }
            pending = [];
        }, { once: true });
        frame = child;
        document.body.append(child);
        openSection(document.querySelector(".page-tab.active")?.dataset.page);
    }

    function disable() {
        clearTimeout(idleTimer);
        started = null;
        section = null;
        pending = [];
        try { tracker?.stop(); } catch { /* Cookies may be blocked. */ }
        tracker = null;
        frame?.remove();
        frame = null;
    }

    const settings = document.getElementById("analyticsSettings");
    const panel = document.getElementById("analyticsChoice");
    const accept = document.getElementById("analyticsAccept");
    const decline = document.getElementById("analyticsDecline");

    function showPanel(show) {
        settings.setAttribute("aria-expanded", String(show));
        panel.hidden = !show;
    }

    function applyChoice(value) {
        const choice = value === "accepted" || value === "declined" ? value : null;
        if (choice === "accepted") enable();
        else disable();
        document.getElementById("analyticsStatus").textContent = choice === "accepted"
            ? "Analytics is on. Select Decline to turn it off."
            : "Analytics is off. You can change your choice in Analytics settings.";
        showPanel(!choice);
    }

    function saveChoice(value) {
        try { localStorage.setItem(consentKey, value); } catch { /* Use this page only. */ }
        applyChoice(value);
        settings.focus({ preventScroll: true });
    }

    function restoreChoice() {
        try { applyChoice(localStorage.getItem(consentKey)); } catch { applyChoice(null); }
    }

    settings.addEventListener("click", () => {
        showPanel(panel.hidden);
        if (!panel.hidden) accept.focus({ preventScroll: true });
    });
    accept.addEventListener("click", () => saveChoice("accepted"));
    decline.addEventListener("click", () => saveChoice("declined"));
    window.addEventListener("storage", event => {
        if (event.key === consentKey || event.key === null) restoreChoice();
    });
    window.addEventListener("blur", pause);
    window.addEventListener("focus", resume);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            restoreChoice();
            resume();
        }
    });
    document.addEventListener("visibilitychange", () => document.hidden ? pause() : resume());
    // Use only the fact that there was activity. Never read event targets or keys.
    for (const type of ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchstart"]) {
        document.addEventListener(type, resume, { capture: true, passive: true });
    }
    document.getElementById("analyticsControls").hidden = false;
    restoreChoice();
})();
