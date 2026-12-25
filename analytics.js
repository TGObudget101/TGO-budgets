(() => {
    "use strict";
    const tagUrl = document.currentScript.dataset.googleTag;
    const idleMs = 60000;
    const sections = new Map([
        ["incomeExpensesPage", { title: "Income & Expenses", path: "/income-expenses" }],
        ["allowancePage", { title: "Bank Allocation", path: "/bank-allocation" }],
        ["payAllocationPage", { title: "Pay Allocation", path: "/pay-allocation" }],
        ["investmentPage", { title: "Investment Goals", path: "/investment-goals" }],
        ["reportPage", { title: "Generate Report", path: "/generate-report" }],
        ["howToUsePage", { title: "How to Use", path: "/how-to-use" }]
    ]);

    // Read only the external campaign convention, never forward the landing URL.
    function referralSource(query) {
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

    function send(name, activeMs) {
        if (!frame || !section) return;
        // Snapshot the virtual page here, including while the tag is loading.
        const params = { section_name: section.path.slice(1).replaceAll("-", "_") };
        if (name === "page_view") {
            params.page_title = section.title;
            params.page_location = "https://tgobudget101.github.io" + section.path;
        }
        if (activeMs !== undefined) {
            // The tag's empty frame never has focus. Use the app's one active
            // interval for GA4 engagement and the existing custom seconds metric.
            params.engagement_time_msec = activeMs;
            params.active_seconds = activeMs / 1000;
        }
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
        const activeMs = Math.round(end - started);
        started = null;
        if (activeMs > 0) send("section_time", activeMs);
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
        send("page_view");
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

    function initializeAnalytics() {
        const child = document.createElement("iframe");
        child.hidden = true;
        child.title = "Google Analytics";
        child.referrerPolicy = "no-referrer";
        child.src = "analytics.html";
        child.addEventListener("load", () => {
            if (frame !== child) return;
            try {
                const query = new URLSearchParams(location.search);
                tracker = child.contentWindow.startAnalytics(
                    tagUrl, referralSource(query), query.get("ga_debug") === "1"
                );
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
        tracker = null;
        frame?.remove();
        frame = null;
    }

    window.addEventListener("blur", pause);
    window.addEventListener("focus", resume);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", event => {
        if (event.persisted) resume();
    });
    document.addEventListener("visibilitychange", () => document.hidden ? pause() : resume());
    // Use only the fact that there was activity. Never read event targets or keys.
    for (const type of ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchstart"]) {
        document.addEventListener(type, resume, { capture: true, passive: true });
    }
    initializeAnalytics();
})();
