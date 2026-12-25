const accountCount = document.getElementById("accountCount");
const expenseAssignments = document.getElementById("expenseAssignments");
const generateAllowanceBtn = document.getElementById("generateAllowanceBtn");
const allowanceResults = document.getElementById("allowanceResults");

function clearAllowanceResults() {
    allowanceResults.hidden = true;
    allowanceResults.replaceChildren();
}

function allowanceElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

const accountCards = document.getElementById("accountCards");
const addAccountBtn = document.getElementById("addAccountBtn");
const allowanceAccounts = JSON.parse(localStorage.getItem("allowanceAccounts")) || [];
let selectedExpense = null;
let mergeSource = null;
let draggedExpense = null;

function saveAllowanceAccounts() {
    localStorage.setItem("allowanceAccounts", JSON.stringify(allowanceAccounts));
    clearAllowanceResults();
}

function newAllowanceAccount() {
    const id = allowanceAccounts.reduce((max, account) => Math.max(max, account.id), 0) + 1;
    const account = { id, name: "Account " + id, autoName: true };
    allowanceAccounts.push(account);
    return account;
}

function defaultAccountName(id, members) {
    const names = members.map(expense => expense.description.trim()).filter(Boolean);
    if (!names.length) return "Account " + id;
    const label = names.join(" + ");
    return label.length <= 40 ? label : names.length + " expenses";
}

// Older budgets stored the account number on each expense. Keep these numbers
// stable across renames and deletions. A null assignment means deliberately unassigned.
function initializeAllowanceAccounts(expenses) {
    let changed = false;
    for (const { allowanceAccount: id } of expenses) {
        if (id != null && !allowanceAccounts.some(account => account.id === id)) {
            allowanceAccounts.push({ id, name: "Account " + id, autoName: true });
            changed = true;
        }
    }
    for (const expense of expenses) {
        if (expense.allowanceAccount === undefined) {
            expense.allowanceAccount = newAllowanceAccount().id;
            changed = true;
        }
    }
    // Older accounts have no flag. Only replace the original numbered placeholders.
    let renamed = false;
    for (const account of allowanceAccounts) {
        const automatic = account.autoName ?? (!account.name || account.name === "Account " + account.id);
        if (!automatic) continue;
        const members = expenses.filter(expense => expense.allowanceAccount === account.id);
        const name = defaultAccountName(account.id, members);
        if (account.name !== name || account.autoName !== true) {
            account.name = name;
            account.autoName = true;
            renamed = true;
        }
    }
    if (changed || renamed) {
        allowanceAccounts.sort((a, b) => a.id - b.id);
        saveAllowanceAccounts();
        if (changed) saveBudgetItems();
    }
}

function allowanceButton(className, text) {
    const button = allowanceElement("button", className, text);
    button.type = "button";
    return button;
}

function selectAllowanceMove(expense, source) {
    selectedExpense = expense;
    mergeSource = source;
    for (const button of expenseAssignments.children) {
        button.setAttribute("aria-pressed", button.expense === expense);
    }
    for (const card of accountCards.children) {
        const account = card.account;
        const merging = account === source;
        const target = card.querySelector(".account-target");
        const merge = card.querySelector(".merge-account");
        merge.textContent = merging ? "Cancel" : "Merge";
        card.classList.toggle("merge-source", merging);
        card.classList.remove("drag-over");
        const hint = target.querySelector(".move-hint");
        target.classList.toggle("can-receive", !merging && Boolean(source || expense));
        hint.hidden = !source && !expense;
        hint.disabled = merging;
        hint.setAttribute("aria-label", (source ? "Merge into " : "Move expense to ") + account.name);
        merge.setAttribute("aria-label", merging ? "Cancel merge" : "Merge " + account.name);
        card.querySelector(".delete-account").setAttribute("aria-label", "Delete " + account.name);
        hint.textContent = merging ? "Choose another account" :
            source ? "Merge here" : expense ? "Move here" : "";
    }
}

// Membership lives only on the expense. Moving it replaces its previous account.
function removeAllowanceAccount(source, destination = null) {
    for (const expense of budgetItems) {
        if (expense.type === "expense" && expense.allowanceAccount === source.id) {
            expense.allowanceAccount = destination?.id ?? null;
        }
    }
    allowanceAccounts.splice(allowanceAccounts.indexOf(source), 1);
    saveAllowanceAccounts();
    saveBudgetItems();
    displayAllowanceAccounts();
}

function assignAllowanceExpense(expense, account) {
    expense.allowanceAccount = account?.id ?? null;
    saveBudgetItems();
    displayAllowanceAccounts();
}

function moveToAllowanceAccount(account) {
    if (mergeSource && mergeSource !== account) {
        removeAllowanceAccount(mergeSource, account);
    } else if (selectedExpense) {
        assignAllowanceExpense(selectedExpense, account);
    }
}

function enableExpenseDrag(element, expense) {
    element.draggable = true;
    element.ondragstart = event => {
        draggedExpense = expense;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", expense.description);
        selectAllowanceMove(expense, null);
    };
    element.ondragend = () => {
        draggedExpense = null;
        selectAllowanceMove(null, null);
    };
}

// Only an actual drop changes membership. Cancelling a drag leaves it intact.
document.addEventListener("dragover", event => {
    if (!draggedExpense) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const destination = event.target.closest(".account-card");
    for (const card of accountCards.children) {
        card.classList.toggle("drag-over", card === destination);
    }
});

document.addEventListener("drop", event => {
    if (!draggedExpense) return;
    event.preventDefault();
    const expense = draggedExpense;
    draggedExpense = null;
    assignAllowanceExpense(expense, event.target.closest(".account-card")?.account);
});

function buildExpenseButton(expense) {
    const button = allowanceButton("expense-tile", "");
    button.expense = expense;
    enableExpenseDrag(button, expense);
    const owners = people.filter(person => expense.personIds?.includes(person.id));
    const account = allowanceAccounts.find(item => item.id === expense.allowanceAccount);
    const details = allowanceElement("span", "expense-details", expense.description);
    const ownerLabels = owners.map(person => {
        const share = itemShare(expense, person.id);
        return owners.length > 1 && Number.isFinite(share)
            ? person.name + " " + formatCurrency(share) : person.name;
    });
    details.append(allowanceElement("small", "", ownerLabels.join(" & ")));
    const amount = allowanceElement("span", "expense-amount", formatCurrency(expense.amount));
    amount.append(allowanceElement("small", "", getFrequencyName(expense.frequency)));
    button.append(details, amount, allowanceElement("span", "expense-destination", account?.name ?? "Unassigned"));
    button.classList.toggle("unassigned", !account);
    button.onclick = () => selectAllowanceMove(selectedExpense === expense ? null : expense, null);
    return button;
}

function buildAccountCard(account, members) {
    const card = document.createElement("div");
    card.className = "account-card";
    card.account = account;
    const header = document.createElement("div");
    header.className = "account-tools";
    const paymentMethod = document.createElement("select");
    paymentMethod.autocomplete = "off";
    paymentMethod.className = "account-payment-method";
    paymentMethod.setAttribute("aria-label", "Payment method for " + account.name);
    paymentMethod.add(new Option("Pay from account", "account"));
    paymentMethod.add(new Option("Pay with Credit Card", "creditCard"));
    paymentMethod.value = account.paymentMethod ?? "account";
    paymentMethod.onchange = () => {
        account.paymentMethod = paymentMethod.value;
        saveAllowanceAccounts();
    };

    const name = document.createElement("input");
    name.autocomplete = "off";
    name.type = "text";
    name.maxLength = 40;
    name.value = account.name;
    name.setAttribute("aria-label", "Account name " + account.id);
    name.oninput = () => {
        const customName = name.value.trim();
        account.autoName = !customName;
        account.name = customName || defaultAccountName(account.id, members);
        paymentMethod.setAttribute("aria-label", "Payment method for " + account.name);
        saveAllowanceAccounts();
        for (const button of expenseAssignments.children) {
            if (button.expense.allowanceAccount === account.id) {
                button.querySelector(".expense-destination").textContent = account.name;
            }
        }
    };
    name.onblur = () => { name.value = account.name; };
    name.onchange = () => selectAllowanceMove(selectedExpense, mergeSource);
    name.onkeydown = event => {
        if (event.key === "Enter") name.blur();
    };
    const merge = allowanceButton("merge-account", "Merge");
    merge.disabled = allowanceAccounts.length < 2;
    merge.onclick = () => selectAllowanceMove(null, mergeSource === account ? null : account);
    const remove = allowanceButton("delete-account", "Delete");
    remove.title = "Delete this account and keep its expenses unassigned";
    remove.onclick = () => removeAllowanceAccount(account);
    header.append(name, merge, remove);

    const target = allowanceElement("div", "account-target", "");
    const contents = document.createElement("span");
    contents.className = "account-contents";
    if (!members.length) contents.append(allowanceElement("span", "empty-account", "Drop expenses here"));
    for (const expense of members) {
        const row = allowanceElement("span", "account-row", "");
        const line = allowanceButton("account-member", expense.description);
        enableExpenseDrag(line, expense);
        line.onclick = event => {
            if (mergeSource || (selectedExpense && selectedExpense !== expense)) return;
            event.stopPropagation();
            selectAllowanceMove(selectedExpense ? null : expense, null);
        };
        line.append(allowanceElement("span", "", formatCurrency(expense.amount) + " · " + getFrequencyName(expense.frequency)));
        const unassign = allowanceButton("unassign-expense", "×");
        unassign.title = "Unassign " + expense.description;
        unassign.setAttribute("aria-label", unassign.title);
        unassign.onclick = event => {
            event.stopPropagation();
            assignAllowanceExpense(expense, null);
        };
        row.append(line, unassign);
        contents.append(row);
    }
    target.append(contents, allowanceButton("move-hint", ""));
    target.onclick = () => moveToAllowanceAccount(account);
    card.append(header, paymentMethod, target);
    return card;
}

addAccountBtn.addEventListener("click", () => {
    newAllowanceAccount();
    saveAllowanceAccounts();
    displayAllowanceAccounts();
    const name = accountCards.lastElementChild.querySelector("input");
    name.focus();
    name.select();
});

document.getElementById("allowancePage").addEventListener("keydown", event => {
    if (event.key === "Escape") selectAllowanceMove(null, null);
});

function displayAllowanceAccounts() {
    const expenses = budgetItems.filter(item => item.type === "expense");
    initializeAllowanceAccounts(expenses);
    document.getElementById("expenseCount").textContent = expenses.length;
    accountCount.textContent = allowanceAccounts.length;
    expenseAssignments.replaceChildren(...expenses.map(buildExpenseButton));
    accountCards.replaceChildren(...allowanceAccounts.map(account =>
        buildAccountCard(account, expenses.filter(item => item.allowanceAccount === account.id))
    ));
    selectAllowanceMove(null, null);
    validateAllowanceAccounts(expenses);
}

function getAllocationError(expenses, output = "flowchart") {
    const unassigned = expenses.filter(expense =>
        !allowanceAccounts.some(account => account.id === expense.allowanceAccount)
    );
    let message = "";
    if (!expenses.length && !budgetItems.some(item => item.type === "savings")) {
        message = "Add an expense or savings item on the Income & Expenses page to get started.";
    } else if (unassigned.length) {
        const names = unassigned.map(expense => expense.description).join(", ");
        message = "Assign these expenses before generating the " + output + " — " + names + ".";
    } else if (!budgetItems.some(item => item.type === "income")) {
        message = "Add an income on the Income & Expenses page to generate your " + output + ".";
    } else if (budgetItems.some(item => !people.some(person => item.personIds?.includes(person.id)))) {
        message = "Assign each budget item to a person on the Income & Expenses page.";
    }
    return message || getSplitError();
}

function validateAllowanceAccounts(expenses) {
    const message = getAllocationError(expenses);
    const notice = document.getElementById("allowanceNotice");
    notice.textContent = message;
    notice.hidden = !message;
    generateAllowanceBtn.disabled = Boolean(message);
    return !message;
}

const creditCardNote = "These expenses will be paid with a credit card first. The credit card will then be paid back with funds from this account.";

function getAllowanceTransfers(income) {
    const transfers = new Map();
    let allocated = 0;
    let allocatedCents = 0;
    for (const allocation of income.allocations) {
        const savings = allocation.type === "savings";
        const key = savings ? "Savings" : allocation.allowanceAccount;
        if (!transfers.has(key)) {
            const destination = savings ? { name: "Savings" } :
                allowanceAccounts.find(account => account.id === key);
            transfers.set(key, { destination, cents: 0, items: [] });
        }
        const transfer = transfers.get(key);

        // Round the running total so the displayed transfers add up to the pay.
        allocated += allocation.deductionPerPay;
        const cents = Math.round(allocated * 100) - allocatedCents;
        allocatedCents += cents;
        transfer.cents += cents;
        transfer.items.push({
            name: savings ? allocation.expenseName.replace(/^Savings: /, "") : allocation.expenseName,
            shareLabel: allocation.shareLabel,
            cents
        });
    }
    return { transfers, remaining: Math.round(income.amount * 100) - allocatedCents };
}

function transferItemLabel(item) {
    const amount = formatCurrency(item.cents / 100);
    return item.name + ": " + (item.shareLabel
        ? item.shareLabel + " · " + amount + " from this pay"
        : amount);
}

function buildAllowanceFlow(income) {
    const flow = document.createElement("section");
    flow.className = "allowance-flow";
    const start = allowanceElement("h3", "flow-income", income.description);
    start.append(allowanceElement("strong", "", formatCurrency(income.amount)),
        allowanceElement("small", "", getFrequencyName(income.frequency)));
    const source = document.createElement("div");
    source.className = "flow-source";
    const operating = allowanceElement("div", "flow-operating", "Main/Operating Account");
    operating.append(allowanceElement("strong", "", formatCurrency(income.amount)));
    source.append(start, operating);
    const branches = document.createElement("div");
    branches.className = "flow-branches";

    const { transfers, remaining } = getAllowanceTransfers(income);
    for (const transfer of transfers.values()) {
        const { destination } = transfer;
        const step = document.createElement("div");
        step.className = "flow-step";
        const arrow = allowanceElement("div", "flow-arrow", "");
        arrow.append(allowanceElement("strong", "", formatCurrency(transfer.cents / 100)));

        const account = document.createElement("div");
        account.className = "flow-account";
        account.append(allowanceElement("h4", "", destination.name));
        for (const item of transfer.items) {
            account.append(allowanceElement("div", "", transferItemLabel(item)));
        }
        if (destination.paymentMethod === "creditCard") {
            account.append(allowanceElement("small", "credit-card-note", creditCardNote));
        }
        step.append(arrow, account);
        branches.append(step);
    }

    const end = allowanceElement("div", "flow-balance", remaining < 0 ? "Shortfall" : "Allowance left");
    end.classList.toggle("shortfall", remaining < 0);
    end.append(allowanceElement("strong", "", formatCurrency(Math.abs(remaining) / 100)));
    source.append(end);
    flow.append(source);
    if (branches.childElementCount) flow.append(branches);
    return flow;
}

generateAllowanceBtn.addEventListener("click", () => {
    clearAllowanceResults();
    if (!validateAllowanceAccounts(budgetItems.filter(item => item.type === "expense"))) return;
    for (const person of people) {
        const { incomes } = calculatePersonPayAllocation(person);
        if (!incomes.length && !getBudgetItemsForPerson(person).length) continue;
        allowanceResults.append(allowanceElement("h2", "", "Bank Allocation for " + person.name));
        if (!incomes.length) {
            allowanceResults.append(allowanceElement("p", "", "Add income for " + person.name +
                " to cover their assigned expenses or savings."));
            for (const item of getBudgetItemsForPerson(person)) {
                allowanceResults.append(allowanceElement("div", "", item.description + ": " +
                    formatCurrency(item.amount) + " " + getFrequencyName(item.frequency).toLowerCase()));
            }
        } else {
            allowanceResults.append(allowanceElement("p", "", "Amounts shown are per paycheque."));
            for (const income of incomes) allowanceResults.append(buildAllowanceFlow(income));
        }
    }
    allowanceResults.hidden = false;
    allowanceResults.focus({ preventScroll: true });
    allowanceResults.scrollIntoView({ block: "start" });
    window.budgetAnalytics?.allowanceCalculated();
});
