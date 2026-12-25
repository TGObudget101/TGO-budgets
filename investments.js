// Each event is a fraction of a year, so different payment schedules can
// coincide without treating a month as a fixed number of weeks.
function investmentSchedule(deposit, depositsPerYear, withdrawal, withdrawalsPerYear, annualReturn) {
    const events = new Map();
    function schedule(amount, count, kind) {
        if (!amount) return;
        for (let i = 1; i <= count; i++) {
            const time = i / count;
            if (!events.has(time)) events.set(time, { time, deposit: 0, withdrawal: 0 });
            events.get(time)[kind] = amount;
        }
    }
    schedule(deposit, depositsPerYear, "deposit");
    schedule(withdrawal, withdrawalsPerYear, "withdrawal");
    if (!events.size) events.set(1, { time: 1, deposit: 0, withdrawal: 0 });

    const ordered = [...events.values()].sort((a, b) => a.time - b.time);
    let previous = 0;
    for (const event of ordered) {
        event.factor = Math.pow(1 + annualReturn, event.time - previous);
        previous = event.time;
    }
    return ordered;
}

function calculateInvestmentGoal({ start, deposit, depositsPerYear, withdrawal, withdrawalsPerYear, annualReturn, years }) {
    const events = investmentSchedule(deposit, depositsPerYear, withdrawal, withdrawalsPerYear, annualReturn);
    const annual = [];
    let balance = start;
    let firstEmpty = null;
    let payments = 0;
    let withdrawn = 0;
    let minimum = 0;

    // Work backwards from the last payment. At each withdrawal, require at
    // least one cent to remain, even when a larger deposit is due later.
    if (withdrawal) {
        for (let year = years; year > 0; year--) {
            for (let i = events.length - 1; i >= 0; i--) {
                const event = events[i];
                if (event.withdrawal) minimum = Math.max(minimum, 0.01);
                minimum = Math.max(0, (minimum + event.withdrawal - event.deposit) / event.factor);
            }
        }
    }

    const yearlyDeposits = deposit * depositsPerYear;
    for (let year = 1; year <= years; year++) {
        const opening = balance;
        let paid = 0;
        for (const event of events) {
            balance = balance * event.factor + event.deposit;
            if (event.withdrawal) {
                payments++;
                const payment = Math.min(balance, event.withdrawal);
                balance -= payment;
                paid += payment;
                if (balance < 0.005 && firstEmpty === null) firstEmpty = payments;
            }
        }
        withdrawn += paid;
        annual.push({
            year, contributions: yearlyDeposits, withdrawn: paid, balance,
            growth: balance - opening - yearlyDeposits + paid
        });
    }
    const contributions = yearlyDeposits * years;
    return {
        annual, firstEmpty, balance, contributions, withdrawn,
        growth: balance - start - contributions + withdrawn,
        unpaid: withdrawal * payments - withdrawn,
        // Remove sub-cent floating point noise before rounding up to a cent.
        minimum: Math.ceil(minimum * 100 - 1e-7) / 100
    };
}

function withdrawalTiming(payment, perYear) {
    const years = Math.floor(payment / perYear);
    const parts = [];
    if (years) parts.push(years + (years === 1 ? " year" : " years"));
    const weekly = perYear % 26 === 0;
    const periods = (payment % perYear) * (weekly ? 52 : 12) / perYear;
    if (periods) {
        const unit = weekly ? "week" : "month";
        parts.push(periods + " " + unit + (periods === 1 ? "" : "s"));
    }
    return parts.join(" and ");
}

const investmentForm = document.getElementById("investmentForm");
const investmentResults = document.getElementById("investmentResults");
const investmentError = document.getElementById("investmentError");
const investmentFields = investmentForm.elements;

for (const select of investmentForm.querySelectorAll("select")) {
    select.add(new Option("Semi-Weekly (twice a week)", "semiWeekly"));
    for (const option of frequencyInput.options) select.add(new Option(option.text, option.value));
    const initial = select.id === "depositFrequency" ? "weekly" : "monthly";
    select.querySelector('[value="' + initial + '"]').defaultSelected = true;
}

for (const input of investmentForm.querySelectorAll('[inputmode="decimal"]')) {
    input.addEventListener("input", event => {
        if (!input.value.includes("-")) formatAmountInput(event);
    });
}

function clearInvestmentResults() {
    investmentResults.hidden = true;
    investmentError.hidden = true;
    document.getElementById("investmentDetails").open = false;
}

investmentForm.addEventListener("input", clearInvestmentResults);
investmentForm.addEventListener("reset", clearInvestmentResults);

function investmentMoney(value) {
    return formatCurrency(Math.abs(value) < 0.005 ? 0 : value);
}

function drawInvestmentChart(balances, emptyYear) {
    const plot = document.getElementById("investmentPlot");
    const years = balances.length - 1;
    const max = Math.max(...balances, 1);
    const graph = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    graph.setAttribute("viewBox", "0 0 1000 240");
    graph.setAttribute("preserveAspectRatio", "none");
    graph.setAttribute("aria-hidden", "true");
    const samples = balances.map((value, year) => [year, value]);
    if (emptyYear && !Number.isInteger(emptyYear)) {
        samples.splice(Math.ceil(emptyYear), 0, [emptyYear, 0]);
    }
    const points = samples.map(([year, value]) =>
        (1000 * year / years) + "," + (240 - value / max * 238)
    ).join(" ");
    const area = document.createElementNS(graph.namespaceURI, "polygon");
    area.setAttribute("points", "0,240 " + points + " 1000,240");
    const line = document.createElementNS(graph.namespaceURI, "polyline");
    line.setAttribute("points", points);
    line.setAttribute("vector-effect", "non-scaling-stroke");
    graph.append(area, line);
    plot.replaceChildren(graph);
    if (emptyYear) {
        const marker = document.createElement("span");
        marker.className = "depletion-marker";
        marker.style.left = 100 * emptyYear / years + "%";
        marker.title = "First withdrawal to use up the balance";
        plot.append(marker);
    }

    // Use HTML labels so the text stays legible when the graph resizes.
    for (let i = 0; i <= 4; i++) {
        const mark = document.createElement("span");
        mark.className = "balance-mark";
        mark.style.bottom = i * 25 + "%";
        mark.textContent = (max * i / 4).toLocaleString("en-CA", {
            style: "currency", currency: "CAD", notation: "compact", maximumSignificantDigits: 3
        });
        plot.append(mark);
    }
    const ticks = Math.min(years, 4);
    for (let i = 0; i <= ticks; i++) {
        const year = Math.round(years * i / ticks);
        const mark = document.createElement("span");
        mark.className = "year-mark";
        mark.style.left = 100 * year / years + "%";
        mark.textContent = year === 0 ? "Start" : year;
        plot.append(mark);
    }
}

function showInvestmentResults(plan, result) {
    const heading = document.getElementById("investmentHeading");
    heading.textContent = "Balance after " + plan.years + (plan.years === 1 ? " year" : " years");
    const amount = document.createElement("strong");
    amount.textContent = investmentMoney(result.balance);
    heading.append(amount);

    const status = document.getElementById("withdrawalStatus");
    status.hidden = !plan.withdrawal;
    status.replaceChildren();
    if (plan.withdrawal) {
        status.classList.toggle("depleted", Boolean(result.firstEmpty));
        const title = document.createElement("strong");
        title.textContent = result.firstEmpty
            ? "At this rate, you would run out of money after " + withdrawalTiming(result.firstEmpty, plan.withdrawalsPerYear) +
                " (withdrawal " + result.firstEmpty + ")."
            : "Your balance stays positive through all planned withdrawals.";
        status.append(title);
        if (result.unpaid >= 0.005) {
            status.append("The account would fall short of your planned withdrawals by " +
                investmentMoney(result.unpaid) + " in total.");
        }
        if (result.firstEmpty && plan.deposit && result.firstEmpty < plan.years * plan.withdrawalsPerYear) {
            status.append(" The projection includes later contributions.");
        }
        const needed = document.createElement("p");
        needed.textContent = "To keep at least $0.01 after every withdrawal, you would need to start with " +
            investmentMoney(result.minimum) + ".";
        if (result.minimum - plan.start >= 0.005) {
            needed.textContent += " That’s " + investmentMoney(result.minimum - plan.start) +
                " more than your starting amount.";
        }
        status.append(needed);
    }

    const totals = document.getElementById("investmentTotals");
    totals.replaceChildren();
    for (const [label, value] of [
        ["Starting amount", plan.start], ["Contributions", result.contributions],
        ["Investment growth", result.growth], ["Withdrawn", result.withdrawn]
    ]) {
        const group = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const figure = document.createElement("dd");
        figure.textContent = investmentMoney(value);
        group.append(term, figure);
        totals.append(group);
    }
    drawInvestmentChart([plan.start, ...result.annual.map(row => row.balance)],
        result.firstEmpty / plan.withdrawalsPerYear);
    const rows = document.getElementById("investmentRows");
    rows.replaceChildren();
    for (const entry of result.annual) {
        const row = rows.insertRow();
        row.insertCell().textContent = entry.year;
        for (const value of [entry.contributions, entry.growth, entry.withdrawn, entry.balance]) {
            row.insertCell().textContent = investmentMoney(value);
        }
    }
    investmentResults.hidden = false;
    heading.focus({ preventScroll: true });
    investmentResults.scrollIntoView({ block: "start" });
}

investmentForm.addEventListener("submit", event => {
    event.preventDefault();
    clearInvestmentResults();
    const dollars = input => Number(input.value.replace(/,/g, ""));
    const frequency = input => input.value === "semiWeekly" ? 104 : getPeriodsPerYear(input.value);
    const plan = {
        start: dollars(investmentFields.investmentStart),
        deposit: dollars(investmentFields.investmentDeposit),
        depositsPerYear: frequency(investmentFields.depositFrequency),
        withdrawal: dollars(investmentFields.investmentWithdrawal),
        withdrawalsPerYear: frequency(investmentFields.withdrawalFrequency),
        annualReturn: investmentFields.investmentReturn.valueAsNumber / 100,
        years: investmentFields.investmentYears.valueAsNumber
    };
    function showError(message) {
        investmentError.textContent = message;
        investmentError.hidden = false;
    }
    if (![plan.start, plan.deposit, plan.withdrawal].every(value => Number.isFinite(value) && value >= 0)) {
        return showError("Enter valid dollar amounts of zero or more.");
    }
    if (!plan.start && !plan.deposit && !plan.withdrawal) {
        return showError("Enter a starting amount, contribution or withdrawal.");
    }
    if (plan.annualReturn <= -1) {
        return showError("Enter an annual return greater than −100%.");
    }
    const result = calculateInvestmentGoal(plan);
    if (![result.balance, result.minimum, result.contributions, result.unpaid, result.withdrawn]
        .every(value => Number.isSafeInteger(Math.round(value * 100)))) {
        return showError("The projection is too large to calculate to the cent. Try a shorter period or smaller amounts.");
    }
    showInvestmentResults(plan, result);
    window.budgetAnalytics?.investmentCalculated();
});
