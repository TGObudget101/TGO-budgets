// ==============================
// GET HTML ELEMENTS
// ==============================

// Modal
const getAddModal = document.getElementById("addItemModal");
const modalTitle = document.getElementById("modalTitle");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const modalSubmitBtn = document.getElementById("modalSubmitBtn");
const modalDeleteBtn = document.getElementById("modalDeleteBtn");

// Form
const itemForm = document.getElementById("ItemForm");

const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const frequencyInput = document.getElementById("frequency");

// Essential expense checkbox
const essentialExpenseContainer =
    document.getElementById("essentialExpenseContainer");

const essentialExpenseInput =
    document.getElementById("essentialExpense");


// ==============================
// PEOPLE
// ==============================

// Left-side people controls
const addPersonBtn =
    document.getElementById("addPersonBtn");

const peopleList =
    document.getElementById("peopleList");


// Person modal
const personModal =
    document.getElementById("personModal");

const personModalTitle =
    document.getElementById("personModalTitle");

const personForm =
    document.getElementById("personForm");

const personNameInput =
    document.getElementById("personName");

const personSaveBtn =
    document.getElementById("personSaveBtn");

const personDeleteBtn =
    document.getElementById("personDeleteBtn");

const personCloseBtn =
    document.getElementById("personCloseBtn");


// ==============================
// PEOPLE DATA
// ==============================

// Load saved people from localStorage
const people =
    JSON.parse(
        localStorage.getItem("budgetPeople")
    ) || [];


// null means we are adding a new person.
// A number means we are editing an existing person.
let editingPersonIndex = null;


// ==============================
// ADD PERSON BUTTON
// ==============================

addPersonBtn.addEventListener("click", function () {

    // Maximum of 2 people
    if (people.length >= 2) {

        alert(
            "You can add a maximum of 2 people."
        );

        return;
    }


    // We are adding a new person
    editingPersonIndex = null;


    // Clear any old name
    personForm.reset();


    // Set up the modal for Add mode
    personModalTitle.textContent =
        "Add Person";

    personSaveBtn.textContent =
        "Add";

    personDeleteBtn.hidden =
        true;


    // Open the modal
    personModal.showModal();

});


// ==============================
// SAVE PERSON
// ==============================

personForm.addEventListener("submit", function (event) {

    // Prevent the page from refreshing
    event.preventDefault();


    // Remove spaces from the beginning
    // and end of the name
    const personName =
        personNameInput.value.trim();


    // Do not allow an empty name
    if (personName === "") {

        alert(
            "Please enter a name."
        );

        return;
    }


    // Extra JavaScript protection
    // for the 25-character maximum
    if (personName.length > 15) {

        alert(
            "The name cannot be more than 15 characters."
        );

        return;
    }


    // ==============================
    // ADD NEW PERSON
    // ==============================

    if (editingPersonIndex === null) {

        // Maximum of 2 people
        if (people.length >= 2) {

            alert(
                "You can add a maximum of 2 people."
            );

            return;
        }


        people.push({
            name: personName
        });

    }


    // ==============================
    // EDIT EXISTING PERSON
    // ==============================

    else {

        people[editingPersonIndex].name =
            personName;

    }


    // Save people to localStorage
    savePeople();


    // Update the names shown on the page
    displayPeople();


    // Stop editing
    editingPersonIndex = null;


    // Reset and close the modal
    personForm.reset();

    personModal.close();

});


// ==============================
// SAVE PEOPLE TO LOCAL STORAGE
// ==============================

function savePeople() {
    clearAllowanceResults();

    localStorage.setItem(
        "budgetPeople",
        JSON.stringify(people)
    );

}


// ==============================
// DISPLAY PEOPLE
// ==============================
function displayPeople() {

    // Remove the old displayed names
    peopleList.innerHTML = "";


    // ==============================
    // ADD PERSON BUTTON
    // ==============================

    // Hide Add Person once the maximum
    // of 2 people has been reached
    if (people.length >= 2) {

        addPersonBtn.hidden = true;

    } else {

        addPersonBtn.hidden = false;

    }


    // ==============================
    // DISPLAY PEOPLE
    // ==============================

    people.forEach(function (person, index) {

        const personButton =
            document.createElement("button");


        personButton.type =
            "button";


        personButton.classList.add(
            "person-name-button"
        );


        personButton.textContent =
            person.name;


        // Remember which person this button belongs to
        personButton.dataset.index =
            index;


        // ==============================
        // CLICK PERSON TO EDIT
        // ==============================

        personButton.addEventListener("click", function () {

            // Remember which person is being edited
            editingPersonIndex = index;


            // Put their current name into the input
            personNameInput.value =
                person.name;


            // Change the modal to Edit mode
            personModalTitle.textContent =
                "Edit Person";

            personSaveBtn.textContent =
                "Update";


            // Show the Delete button
            personDeleteBtn.hidden =
                false;


            // Open the modal
            personModal.showModal();

        });


        peopleList.appendChild(
            personButton
        );

    });

}



// ==============================
// DELETE PERSON
// ==============================

personDeleteBtn.addEventListener("click", function () {

    // Make sure a person is being edited
    if (editingPersonIndex === null) {
        return;
    }

    const userConfirmed = confirm(
        "Are you sure you want to delete this person? " +
        "Income and expenses assigned only to them will also be deleted. " +
        "Shared income and expenses will become 100% assigned to the remaining person."
    );

    if (!userConfirmed) {
        return;
    }

    // Get the ID of the person being deleted
    const deletedPersonId = people[editingPersonIndex].id;

    // ==============================
    // UPDATE INCOME AND EXPENSES
    // ==============================

    // Loop backwards so items can be safely removed
    for (let i = budgetItems.length - 1; i >= 0; i--) {

        const item = budgetItems[i];

        // Skip older items without person assignments
        if (!Array.isArray(item.personIds)) {
            continue;
        }

        // Check if this item belongs to the deleted person
        if (!item.personIds.includes(deletedPersonId)) {
            continue;
        }

        // Remove the deleted person from the item
        item.personIds = item.personIds.filter(
            function (personId) {
                return personId !== deletedPersonId;
            }
        );

        // ==============================
        // DELETE ITEMS WITH NO PEOPLE
        // ==============================

        // If this item belonged only to the
        // deleted person, remove it entirely
        if (item.personIds.length === 0) {

            budgetItems.splice(i, 1);

            continue;
        }

        // ==============================
        // GIVE REMAINING PERSON 100%
        // ==============================

        // Our app supports a maximum of 2 people,
        // so only one person can remain
        const remainingPersonId = item.personIds[0];

        // Give the remaining person the full
        // income or expense amount
        item.personAmounts = {
            [remainingPersonId]: item.amount
        };

    }

    // Save updated income and expenses
    saveBudgetItems();

    // Refresh income and expense tables
    displayBudgetItems();

    // ==============================
    // DELETE PERSON
    // ==============================

    people.splice(editingPersonIndex, 1);

    // Save updated people
    savePeople();

    // Refresh displayed people
    displayPeople();

    // Stop editing
    editingPersonIndex = null;

    // Reset form
    personForm.reset();

    // Close modal
    personModal.close();

});


// ==============================
// CLOSE PERSON MODAL
// ==============================

personCloseBtn.addEventListener("click", function () {

    // Stop editing
    editingPersonIndex = null;


    // Clear the form
    personForm.reset();


    // Hide the Delete button
    personDeleteBtn.hidden = true;


    // Restore Add mode
    personModalTitle.textContent =
        "Add Person";

    personSaveBtn.textContent =
        "Add";


    // Close the modal
    personModal.close();

});



// ==============================
// CLICK OUTSIDE PERSON MODAL TO CLOSE
// ==============================

personModal.addEventListener("click", function (event) {

    // Ignore clicks originating from buttons,
    // inputs, or other elements inside the modal.
    if (event.target !== personModal) {
        return;
    }

    const modalBox =
        personModal.getBoundingClientRect();

    const clickedOutside =
        event.clientX < modalBox.left ||
        event.clientX > modalBox.right ||
        event.clientY < modalBox.top ||
        event.clientY > modalBox.bottom;

    if (clickedOutside) {

        // Stop editing
        editingPersonIndex = null;

        // Clear the form
        personForm.reset();

        // Hide Delete button
        personDeleteBtn.hidden = true;

        // Restore Add mode
        personModalTitle.textContent = "Add Person";
        personSaveBtn.textContent = "Add";

        // Close modal
        personModal.close();
    }

});



// Display saved people when the page loads
displayPeople();


// ==============================
// MAIN BUTTONS
// ==============================

const addIncomeBtn = document.getElementById("addIncomeBtn");
const addExpenseBtn = document.getElementById("addExpenseBtn");
const addSavingsBtn = document.getElementById("addSavingsBtn");
const resetBtn = document.getElementById("resetBtn");


// ==============================
// SAVINGS PRIORITY ELEMENTS
// ==============================

const savingsPriorityContainer =
    document.getElementById("savingsPriorityContainer");

const savingsPriorityInput =
    document.getElementById("savingsPriority");

const savingsCalculatorBtn = document.getElementById("savingsCalculatorBtn");
const savingsCalculator = document.getElementById("savingsCalculator");
const savingsCalculatorForm = document.getElementById("savingsCalculatorForm");
const savingsGoalAmount = document.getElementById("savingsGoalAmount");
const savingsGoalDate = document.getElementById("savingsGoalDate");
const savingsEstimate = document.getElementById("savingsEstimate");
const appliedSavingsNote = document.getElementById("appliedSavingsNote");

function hideSavingsNote() {
    appliedSavingsNote.hidden = true;
}

amountInput.addEventListener("input", hideSavingsNote);
frequencyInput.addEventListener("change", hideSavingsNote);
getAddModal.addEventListener("close", hideSavingsNote);

function firstOfNextMonth(date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

function updateSavingsEstimate() {
    const goal = Number(savingsGoalAmount.value.replace(/,/g, ""));
    const goalCents = Math.round(goal * 100);
    savingsGoalAmount.setCustomValidity(
        savingsGoalAmount.value && (!Number.isSafeInteger(goalCents) || goalCents < 1)
            ? "Enter a valid savings amount of at least $0.01."
            : ""
    );
    const start = firstOfNextMonth(new Date());
    // The goal date also rounds forward, so it can fall in the second deposit month.
    const earliestGoal = firstOfNextMonth(start);
    const month = String(earliestGoal.getMonth() + 1).padStart(2, "0");
    savingsGoalDate.min = earliestGoal.getFullYear() + "-" + month + "-01";
    const formatDate = date => date.toLocaleDateString("en-CA", { dateStyle: "long" });
    const dateHint = "Choose " + formatDate(earliestGoal) + " or later for your goal date.";
    savingsGoalDate.setCustomValidity("");
    savingsEstimate.classList.remove("date-error");
    savingsEstimate.textContent = "First deposit on " + formatDate(start) + ". " + dateHint;
    if (!savingsGoalDate.value) return;

    // Use local calendar dates. The rounded end is the first month after
    // the final deposit, so it doesn't add another contribution.
    const [year, goalMonth] = savingsGoalDate.value.split("-").map(Number);
    const end = new Date(year, goalMonth, 1);
    const months = (end.getFullYear() - start.getFullYear()) * 12 +
        end.getMonth() - start.getMonth();
    if (months < 2) {
        const error = "After rounding, your savings period must be longer than one month. " + dateHint;
        savingsGoalDate.setCustomValidity(error);
        savingsEstimate.classList.add("date-error");
        savingsEstimate.textContent = error;
        return;
    }

    const assumption = "This estimate assumes you start saving on " + formatDate(start) +
        " and need the money by " + formatDate(end) + ".*";
    savingsEstimate.textContent = assumption;
    if (!savingsGoalAmount.validity.valid) return;

    const monthlyAmount = Math.ceil(goalCents / months) / 100;
    savingsEstimate.textContent = months + " monthly deposits of " +
        formatCurrency(monthlyAmount) + ".\n" + assumption;
    return { monthlyAmount, assumption };
}

savingsCalculatorBtn.addEventListener("click", () => {
    updateSavingsEstimate();
    savingsCalculator.showModal();
});

savingsCalculatorForm.addEventListener("input", updateSavingsEstimate);
savingsCalculatorForm.addEventListener("submit", event => {
    event.preventDefault();
    const estimate = updateSavingsEstimate();
    if (!estimate) {
        savingsCalculatorForm.reportValidity();
        return;
    }
    frequencyInput.value = "monthly";
    amountInput.value = estimate.monthlyAmount.toFixed(2);
    amountInput.dispatchEvent(new Event("input", { bubbles: true }));
    appliedSavingsNote.textContent = estimate.assumption +
        "\n* Both dates are rounded up to the first of the following month.";
    appliedSavingsNote.hidden = false;
    savingsCalculator.close();
});

document.getElementById("cancelSavingsBtn").addEventListener("click", () => {
    savingsCalculator.close();
});


// ==============================
// RESET SAVINGS PRIORITY
// ==============================

// When the form resets, hide and disable the
// Savings Priority dropdown so it does not
// interfere with Income or Expense forms.

itemForm.addEventListener("reset", function () {
    savingsCalculatorBtn.hidden = true;
    savingsCalculatorForm.reset();

    savingsPriorityContainer.hidden = true;
    savingsPriorityInput.disabled = true;

});


// ==============================
// ADD SAVINGS BUTTON
// ==============================

addSavingsBtn.addEventListener("click", function () {

    // Require at least one person
    if (people.length === 0) {

        alert(
            "You must first add a person before adding savings."
        );

        return;
    }

    // We are adding a new item
    editingIndex = null;

    currentItemType = "savings";

    // Reset previous form values
    itemForm.reset();

    // Display person checkboxes after resetting
    displayItemPeople();

    // Default savings frequency to monthly
    frequencyInput.value = "monthly";

    // Savings does not use the Essential checkbox
    essentialExpenseContainer.hidden = true;
    essentialExpenseInput.checked = false;

    // Display Savings Priority dropdown
    savingsCalculatorBtn.hidden = false;
    savingsPriorityContainer.hidden = false;
    savingsPriorityInput.disabled = false;

    // Default to paying before essential expenses
    savingsPriorityInput.value = "beforeExpenses";

    // Update modal title and buttons
    modalTitle.textContent = "Add Savings";

    modalSubmitBtn.textContent = "Add";

    modalDeleteBtn.hidden = true;

    // Open the modal
    getAddModal.showModal();

});

// Tables
const incomeTableBody = document.getElementById("incomeTableBody");
const expenseTableBody = document.getElementById("expenseTableBody");

// ==============================
// PAGE NAVIGATION
// ==============================

// Get the navigation buttons
const pageTabs = document.querySelectorAll(".page-tab");

// Get the pages
const appPages = document.querySelectorAll(".app-page");

// Listen for a click on each navigation button
pageTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
        // Find out which page this button should open
        const pageToOpen = tab.dataset.page;

        // Hide every page
        appPages.forEach(function (page) {
            page.hidden = true;
        });

        // Remove the highlight from every tab
        pageTabs.forEach(function (pageTab) {
            pageTab.classList.remove("active");
        });

        // Show the page connected to the button clicked
        document.getElementById(pageToOpen).hidden = false;

        if (pageToOpen === "allowancePage") {
            displayAllowanceAccounts();
        } else if (pageToOpen === "reportPage") {
            prepareBudgetReport();
        }

        // Highlight the button that was clicked
        tab.classList.add("active");
        window.budgetAnalytics?.openSection(pageToOpen);
    });
});

// ==============================
// HOW TO USE
// ==============================

const guideSearch = document.getElementById("guideSearch");
const guideStatus = document.getElementById("guideStatus");
const toggleGuide = document.getElementById("toggleGuide");
const guideSections = document.querySelectorAll(".guide-section");
const guideTopics = document.querySelectorAll(".guide-section details");

function updateGuideToggle() {
    const visible = Array.from(guideTopics).filter(topic => !topic.hidden);
    toggleGuide.disabled = visible.length === 0;
    toggleGuide.textContent = visible.length && visible.every(topic => topic.open)
        ? "Collapse all" : "Expand all";
}

guideTopics.forEach(topic => topic.addEventListener("toggle", updateGuideToggle));
toggleGuide.addEventListener("click", () => {
    const expand = Array.from(guideTopics).some(topic => !topic.hidden && !topic.open);
    for (const topic of guideTopics) {
        if (!topic.hidden) topic.open = expand;
    }
    updateGuideToggle();
});

guideSearch.addEventListener("input", () => {
    const words = guideSearch.value.toLowerCase().match(/\S+/g) || [];
    let matches = 0;
    for (const section of guideSections) {
        const heading = section.querySelector("h2").textContent;
        for (const topic of section.querySelectorAll("details")) {
            const text = (heading + " " + topic.textContent).toLowerCase();
            topic.hidden = !words.every(word => text.includes(word));
            topic.open = words.length ? !topic.hidden : topic === guideTopics[0];
            if (!topic.hidden) matches++;
        }
        section.hidden = !section.querySelector("details:not([hidden])");
    }
    guideStatus.textContent = !words.length ? "" : matches
        ? matches + (matches === 1 ? " topic found" : " topics found")
        : "No matching topics. Try another word or clear the search.";
    updateGuideToggle();
});

document.querySelectorAll("[data-open-page]").forEach(button => {
    const tab = document.querySelector('.page-tab[data-page="' + button.dataset.openPage + '"]');
    button.setAttribute("aria-label", "Open " + tab.textContent.trim());
    button.addEventListener("click", () => {
        tab.click();
        tab.focus();
        window.scrollTo(0, 0);
    });
});

// ==============================
// FORMAT AMOUNT WHILE TYPING
// ==============================

function formatAmountInput(event) {
    const input = event.target;
    const [whole, decimals] = input.value.replace(/[^0-9.]/g, "").split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    input.value = decimals === undefined ? grouped : grouped + "." + decimals.slice(0, 2);
}

amountInput.addEventListener("input", formatAmountInput);
savingsGoalAmount.addEventListener("input", formatAmountInput);

// ==============================
// BUDGET DATA
// ==============================

// Get saved items from localStorage
const savedBudgetItems = JSON.parse(localStorage.getItem("budgetItems")) || [];

// Remove any broken old items
const budgetItems = savedBudgetItems.filter(function (item) {
    return item !== null && typeof item.amount === "number" && Number.isFinite(item.amount);
});

// Save cleaned data back to localStorage
localStorage.setItem("budgetItems", JSON.stringify(budgetItems));

// Keeps track of whether we are adding
// income or expense
let currentItemType = "";

// Keeps track of which array item is being edited
//
// null = adding a new item
// 0 = first item
// 1 = second item
// etc.

let editingIndex = null;


// ==============================
// DISPLAY PERSON CHECKBOXES
// ==============================

function displayItemPeople(selectedPersonIds = []) {

    const container =
        document.getElementById("itemPeopleOptions");

    container.innerHTML = "";

    let peopleUpdated = false;

    people.forEach(function (person, index) {

        // Give each person a permanent ID
        if (!person.id) {
            person.id =
                "person-" + Date.now() + "-" +
                index + "-" +
                Math.random().toString(36).slice(2);

            peopleUpdated = true;
        }

        // Create row for this person
        const row = document.createElement("div");
        row.classList.add("item-person-row");

        // Create name and checkbox
        const label = document.createElement("label");
        label.classList.add("item-person-option");

        const checkbox = document.createElement("input");
        checkbox.autocomplete = "off";
        checkbox.type = "checkbox";
        checkbox.name = "itemPerson";
        checkbox.value = person.id;

        if (people.length === 1) {

            checkbox.checked = true;

            // One person cannot be unchecked
            checkbox.addEventListener("click", function (event) {
                event.preventDefault();
            });

        } else {

            checkbox.checked =
                selectedPersonIds.includes(person.id);
        }

        label.appendChild(checkbox);
        label.appendChild(
            document.createTextNode(person.name)
        );

        row.appendChild(label);

        // ==============================
        // DOLLAR AND PERCENTAGE INPUTS
        // ==============================

        const allocationFields =
            document.createElement("div");

        allocationFields.classList.add(
            "person-allocation-fields"
        );

        allocationFields.hidden = true;

        // Dollar field
        const dollarField =
            document.createElement("label");

        dollarField.classList.add("person-share-field");

        const dollarSymbol =
            document.createElement("span");

        dollarSymbol.textContent = "$";

        const dollarInput =
            document.createElement("input");

        dollarInput.type = "text";
        dollarInput.autocomplete = "off";
        dollarInput.inputMode = "decimal";
        dollarInput.classList.add("person-share-dollar");
        dollarInput.dataset.personId = person.id;
        dollarInput.value = "0.00";

        dollarField.appendChild(dollarSymbol);
        dollarField.appendChild(dollarInput);

        // Percentage field
        const percentField =
            document.createElement("label");

        percentField.classList.add("person-share-field");

        const percentInput =
            document.createElement("input");

        percentInput.type = "text";
        percentInput.autocomplete = "off";
        percentInput.inputMode = "decimal";
        percentInput.classList.add("person-share-percent");
        percentInput.dataset.personId = person.id;
        percentInput.value = "0.00";

        const percentSymbol =
            document.createElement("span");

        percentSymbol.textContent = "%";

        percentField.appendChild(percentInput);
        percentField.appendChild(percentSymbol);

        allocationFields.appendChild(dollarField);
        allocationFields.appendChild(percentField);

        row.appendChild(allocationFields);
        container.appendChild(row);

    
        checkbox.addEventListener("change", function () {
            updateAllocationVisibility();
        });

        // Recalculate whenever a dollar amount changes
        dollarInput.addEventListener("input", function () {
            updateFromPersonInput(row, "dollar");
        });

        // Recalculate whenever a percentage changes
        percentInput.addEventListener("input", function () {
            updateFromPersonInput(row, "percent");
        });

        // Display two decimal places after editing
        [dollarInput, percentInput].forEach(function (input) {
            input.addEventListener("blur", function () {
                if (allocationError.hidden && input.value !== "") {
                    input.value = Number(input.value).toFixed(2);
                }
            });
        });
    });

    if (peopleUpdated) {
        savePeople();
    }

    // Create the allocation warning message
    const allocationError = document.createElement("div");

    allocationError.classList.add("person-allocation-error");
    allocationError.setAttribute("role", "alert");
    allocationError.hidden = true;

    allocationError.textContent =
        "The amount you entered is higher than the total income or expense.";

    container.appendChild(allocationError);

    // Remember the first person's percentage
    let firstPersonPercentage = 50;

    // Read the total as cents to avoid money rounding errors
    function getTotalCents() {
        const amount =
            Number(amountInput.value.replace(/,/g, "")) || 0;

        return Math.max(0, Math.round(amount * 100));
    }

    // Accept only numbers and up to two decimal places
    function cleanNumberInput(input) {
        let value = input.value.replace(/[^0-9.]/g, "");

        const parts = value.split(".");

        if (parts.length > 1) {
            value =
                parts[0] + "." +
                parts.slice(1).join("").slice(0, 2);
        }

        input.value = value;

        return Number(value) || 0;
    }

    // Update the four allocation boxes
    function displaySplit(firstCents, secondCents, activeInput = null) {

        const rows = container.querySelectorAll(".item-person-row");

        if (rows.length !== 2) {
            return;
        }

        const totalCents = getTotalCents();

        const dollarValues = [
            (firstCents / 100).toFixed(2),
            (secondCents / 100).toFixed(2)
        ];

        const percentValues = totalCents === 0
            ? ["0.00", "0.00"]
            : [
                (firstCents / totalCents * 100).toFixed(2),
                (secondCents / totalCents * 100).toFixed(2)
            ];

        rows.forEach(function (row, index) {

            const dollarInput =
                row.querySelector(".person-share-dollar");

            const percentInput =
                row.querySelector(".person-share-percent");

            // Do not overwrite the input being typed in
            if (dollarInput !== activeInput) {
                dollarInput.value = dollarValues[index];
            }

            if (percentInput !== activeInput) {
                percentInput.value = percentValues[index];
            }
        });
    }

    // Calculate when a person edits a dollar or percentage
    function updateFromPersonInput(row, inputType) {

        const rows = Array.from(
            container.querySelectorAll(".item-person-row")
        );

        const personIndex = rows.indexOf(row);

        const input = row.querySelector(
            inputType === "dollar"
                ? ".person-share-dollar"
                : ".person-share-percent"
        );

        const enteredValue = cleanNumberInput(input);

        const totalCents = getTotalCents();

        const maximumValue =
            inputType === "dollar"
                ? totalCents / 100
                : 100;

        // Prevent values greater than the total or 100%
        if (enteredValue > maximumValue) {
            allocationError.hidden = false;
            return;
        }

        allocationError.hidden = true;

        // If the total is zero, everything must be zero
        if (totalCents === 0) {
            firstPersonPercentage = 50;
            displaySplit(0, 0);
            return;
        }

        let enteredCents;

        if (inputType === "dollar") {
            enteredCents = Math.round(enteredValue * 100);
        } else {
            enteredCents = Math.round(
                totalCents * enteredValue / 100
            );
        }

        // Calculate the other person's reciprocal share
        const firstCents =
            personIndex === 0
                ? enteredCents
                : totalCents - enteredCents;

        const secondCents = totalCents - firstCents;

        // Remember the allocation for changes to total amount
        firstPersonPercentage =
            inputType === "percent"
                ? (personIndex === 0
                    ? enteredValue
                    : 100 - enteredValue)
                : firstCents / totalCents * 100;

        displaySplit(firstCents, secondCents, input);
    }

    // Show allocation fields only when both are selected
    function updateAllocationVisibility() {

        const checkedPeople = container.querySelectorAll(
            'input[name="itemPerson"]:checked'
        );

        const showFields =
            people.length === 2 &&
            checkedPeople.length === 2;

        const fields = container.querySelectorAll(
            ".person-allocation-fields"
        );

        fields.forEach(function (field) {
            field.hidden = !showFields;
        });

        allocationError.hidden = true;

        if (!showFields) {
            return;
        }

        // Start with an even split
        firstPersonPercentage = 50;

        const totalCents = getTotalCents();
        const firstCents = Math.round(totalCents / 2);

        displaySplit(firstCents, totalCents - firstCents);
    }

    // Recalculate when the total amount changes
    amountInput.oninput = function () {

        const checkedPeople = container.querySelectorAll(
            'input[name="itemPerson"]:checked'
        );

        if (checkedPeople.length !== 2) {
            return;
        }

        const totalCents = getTotalCents();

        const firstCents = Math.round(
            totalCents * firstPersonPercentage / 100
        );

        allocationError.hidden = true;

        displaySplit(firstCents, totalCents - firstCents);
    };

    // Set initial visibility
    updateAllocationVisibility();
}




// ==============================
// ADD INCOME BUTTON
// ==============================
addIncomeBtn.addEventListener("click", function () {

    // Check if at least one person has been added
    if (people.length === 0) {
        alert("You must first add a person before adding income and expenses.");
        return;
    }

    editingIndex = null;

    currentItemType = "income";

    itemForm.reset();

    // Build the person checkboxes AFTER reset
    displayItemPeople();

    frequencyInput.value = "biweekly";

    // Income does not use the Essential checkbox
    essentialExpenseContainer.hidden = true;

    // Make sure it is unchecked
    essentialExpenseInput.checked = false;

    modalTitle.textContent = "Add Income";

    modalSubmitBtn.textContent = "Add";

    modalDeleteBtn.hidden = true;

    getAddModal.showModal();
});




// ==============================
// ADD EXPENSE BUTTON
// ==============================

addExpenseBtn.addEventListener("click", function () {

    // Check if at least one person has been added
    if (people.length === 0) {
        alert("You must first add a person before adding income and expenses.");
        return;
    }

    editingIndex = null;

    currentItemType = "expense";

    itemForm.reset();

    // Build person checkboxes AFTER resetting the form
    displayItemPeople();

    frequencyInput.value = "monthly";

    // Show the Essential checkbox for expenses
    essentialExpenseContainer.hidden = false;

    // New expenses start unchecked
    essentialExpenseInput.checked = false;

    modalTitle.textContent = "Add Expense";

    modalSubmitBtn.textContent = "Add";

    modalDeleteBtn.hidden = true;

    getAddModal.showModal();
});



// ==============================
// CLOSE MODAL BUTTON
// ==============================

modalCloseBtn.addEventListener("click", function () {
    closeAndResetModal();
});


// ==============================
// CLEAR PERSON VALIDATION ERROR
// ==============================

const itemPeopleOptions =
    document.getElementById("itemPeopleOptions");

itemPeopleOptions.addEventListener("change", function () {

    const firstPersonCheckbox =
        itemPeopleOptions.querySelector(
            'input[name="itemPerson"]'
        );

    // Clear any old browser validation error
    if (firstPersonCheckbox) {
        firstPersonCheckbox.setCustomValidity("");
    }

    // Check whether at least one person is selected
    const selectedPerson =
        itemPeopleOptions.querySelector(
            'input[name="itemPerson"]:checked'
        );

    // Hide the custom error as soon as
    // at least one person is selected
    if (selectedPerson) {
        document.getElementById(
            "personSelectionError"
        ).hidden = true;
    }

});



// ==============================
// FORM SUBMISSION
// ==============================

itemForm.addEventListener("submit", function (event) {


    // Stop page refresh
    event.preventDefault();

    // Get form values
    const description = descriptionInput.value.trim();

    // Remove commas before converting to number
    const amount = Number(amountInput.value.replace(/,/g, ""));

    
const frequency = frequencyInput.value;


// ==============================
// VALIDATE PERSON SELECTION
// ==============================

// Find all person checkboxes
const personCheckboxes = document.querySelectorAll(
    '#itemPeopleOptions input[name="itemPerson"]'
);

// Find all checked person checkboxes
const selectedPeople = document.querySelectorAll(
    '#itemPeopleOptions input[name="itemPerson"]:checked'
);

// Get our custom validation message
const personSelectionError =
    document.getElementById("personSelectionError");

// Clear any previous browser validation error
if (personCheckboxes.length > 0) {
    personCheckboxes[0].setCustomValidity("");
}

// Check if at least one person is selected
if (selectedPeople.length === 0) {

    // Display our custom message on the right
    personSelectionError.hidden = false;

    // Stop the form from saving
    return;
}

// Hide the message if selection is valid
personSelectionError.hidden = true;

// Make sure amount is valid
if (!Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid amount.");
    return;
}


// ==============================
// SAVE PERSON ALLOCATIONS
// ==============================

// Get IDs of selected people
const personIds = Array.from(selectedPeople, function (checkbox) {
    return checkbox.value;
});

// Store each person's dollar amount
const personAmounts = {};

// Total amount in cents
const totalCents = Math.round(amount * 100);

// Find the allocation warning
const allocationError = document.querySelector(
    ".person-allocation-error"
);

// One person receives the entire amount
if (selectedPeople.length === 1) {

    personAmounts[personIds[0]] = totalCents / 100;

}

// Two people share the amount
else if (selectedPeople.length === 2) {

    let allocatedCents = 0;
    let invalidAllocation = false;

    selectedPeople.forEach(function (checkbox) {

        const row = checkbox.closest(".item-person-row");

        const dollarInput = row.querySelector(
            ".person-share-dollar"
        );

        const percentInput = row.querySelector(
            ".person-share-percent"
        );

        const dollarText = dollarInput.value.trim();
        const percentText = percentInput.value.trim();

        // Only allow numbers with up to 2 decimal places
        const validNumber = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;

        if (
            !validNumber.test(dollarText) ||
            !validNumber.test(percentText)
        ) {
            invalidAllocation = true;
            return;
        }

        const dollars = Number(dollarText);
        const percent = Number(percentText);

        const personCents = Math.round(dollars * 100);

        // Prevent amounts exceeding the total
        if (
            personCents > totalCents ||
            percent > 100
        ) {
            invalidAllocation = true;
            return;
        }

        personAmounts[checkbox.value] =
            personCents / 100;

        allocatedCents += personCents;
    });

    // Do not save invalid allocations
    if (invalidAllocation) {

        allocationError.textContent =
            "The amount you entered is higher than the amount of the income or expense, or is invalid.";

        allocationError.hidden = false;

        return;
    }

    // Both allocations must equal the total amount
    if (allocatedCents !== totalCents) {

        allocationError.textContent =
            "The two person allocations must equal the total income or expense.";

        allocationError.hidden = false;

        return;
    }

    // Everything is valid
    allocationError.hidden = true;
}


// ==============================
// CREATE BUDGET ITEM
// ==============================

const item = {
    type: currentItemType,
    description: description,
    amount: amount,
    frequency: frequency,

    // Save selected people
    personIds: personIds,

    // Save dollar amount belonging to each person
    personAmounts: personAmounts,

    // Essential applies only to expenses
    essential: currentItemType === "expense"
        ? essentialExpenseInput.checked
        : false,

    // Savings Priority applies only to savings
    savingsPriority: currentItemType === "savings"
        ? savingsPriorityInput.value
        : null,
};


    // ==========================
    // ADD MODE
    // ==========================

    if (editingIndex === null) {
        budgetItems.push(item);
    }

    // ==========================
    // EDIT MODE
    // ==========================
    else {
        if (item.type === "expense") {
            item.allowanceAccount = budgetItems[editingIndex].allowanceAccount;
        }
        budgetItems[editingIndex] = item;
    }

    // Save
    saveBudgetItems();

    // Update tables
    displayBudgetItems();

    // Reset and close modal
    closeAndResetModal();
});


// ==============================
// DISPLAY BUDGET ITEMS
// ==============================

function displayBudgetItems() {

    // ==============================
    // GET SAVINGS TABLE
    // ==============================

    const savingsTableBody =
        document.getElementById("savingsTableBody");

    // ==============================
    // CLEAR ALL THREE TABLES
    // ==============================

    incomeTableBody.innerHTML = "";
    expenseTableBody.innerHTML = "";
    savingsTableBody.innerHTML = "";

    // ==============================
    // ALWAYS SHOW SPLIT COLUMNS
    // ==============================

    document.getElementById("incomeSplitHeading").hidden = false;
    document.getElementById("expenseSplitHeading").hidden = false;
    document.getElementById("savingsSplitHeading").hidden = false;

    // ==============================
    // ORGANIZE ITEMS BY OWNER
    // ==============================

    const sortedItems = budgetItems.map(function (item, index) {

        const assignedPeople = people.filter(function (person) {

            return Array.isArray(item.personIds) &&
                item.personIds.includes(person.id);

        });

        let ownerOrder;

        // Individual items: Person 1, then Person 2
        if (assignedPeople.length === 1) {

            ownerOrder = people.findIndex(function (person) {
                return person.id === assignedPeople[0].id;
            });

        }

        // Shared items appear afterward
        else if (assignedPeople.length === 2) {

            ownerOrder = people.length;

        }

        // Unassigned items appear last
        else {

            ownerOrder = people.length + 1;

        }

        return {
            item: item,
            originalIndex: index,
            ownerOrder: ownerOrder
        };

    });

    // ==============================
    // SORT BY OWNER
    // ==============================

    sortedItems.sort(function (a, b) {

        if (a.ownerOrder === b.ownerOrder) {
            return a.originalIndex - b.originalIndex;
        }

        return a.ownerOrder - b.ownerOrder;

    });

    // ==============================
    // DISPLAY EACH ITEM
    // ==============================

    sortedItems.forEach(function (entry) {

        const item = entry.item;
        const originalIndex = entry.originalIndex;

        const row = document.createElement("tr");

        // ==============================
        // OWNER
        // ==============================

        const ownerCell = document.createElement("td");

        const assignedPeople = people.filter(function (person) {

            return Array.isArray(item.personIds) &&
                item.personIds.includes(person.id);

        });

        if (assignedPeople.length > 0) {

            ownerCell.textContent = assignedPeople
                .map(function (person) {
                    return person.name;
                })
                .join(" / ");

        } else {

            ownerCell.textContent = "Unassigned";

        }

        // ==============================
        // DESCRIPTION
        // ==============================

        const descriptionCell = document.createElement("td");

        // Only expenses display the Essential label
        if (item.type === "expense" && item.essential === true) {

            descriptionCell.textContent =
                item.description + " (Essential)";

        } else {

            descriptionCell.textContent = item.description;

        }

        // ==============================
        // FREQUENCY
        // ==============================

        const frequencyCell = document.createElement("td");

        frequencyCell.textContent =
            getFrequencyName(item.frequency);

        // ==============================
        // SPLIT
        // ==============================

        const splitCell = document.createElement("td");

        if (assignedPeople.length === 2) {

            const splitAmounts = assignedPeople.map(
                function (person) {

                    const personAmount =
                        item.personAmounts?.[person.id];

                    if (
                        typeof personAmount === "number" &&
                        Number.isFinite(personAmount)
                    ) {

                        return formatCurrency(personAmount);

                    }

                    return "—";

                }
            );

            splitCell.textContent =
                splitAmounts.join(" / ");

        } else {

            splitCell.textContent = "";

        }

        // ==============================
        // TOTAL AMOUNT
        // ==============================

        const amountCell = document.createElement("td");

        if (
            typeof item.amount === "number" &&
            Number.isFinite(item.amount)
        ) {

            amountCell.textContent =
                formatCurrency(item.amount);

        } else {

            amountCell.textContent = "Invalid amount";

        }

        // ==============================
        // BUILD TABLE ROW
        // ==============================

        row.appendChild(ownerCell);
        row.appendChild(descriptionCell);
        row.appendChild(frequencyCell);
        row.appendChild(splitCell);
        row.appendChild(amountCell);

        // ==============================
        // CLICK ROW TO EDIT
        // ==============================

        row.addEventListener("click", function () {
            openEditModal(originalIndex);
        });

        // ==============================
        // PUT ITEM IN CORRECT TABLE
        // ==============================

        if (item.type === "income") {

            incomeTableBody.appendChild(row);

        } else if (item.type === "expense") {

            expenseTableBody.appendChild(row);

        } else if (item.type === "savings") {

            savingsTableBody.appendChild(row);

        }

    });

}

// ==============================
// OPEN EDIT MODAL
// ==============================

function openEditModal(index) {
    // Remember which item is being edited
    editingIndex = index;

    

// Get that item
const item = budgetItems[index];

// Remember its type
currentItemType = item.type;

// Put saved values into form
descriptionInput.value = item.description;

// Display amount with commas
amountInput.value = item.amount.toLocaleString("en-CA", {
    maximumFractionDigits: 2,
});

frequencyInput.value = item.frequency;

// ==============================
// RESTORE PERSON SELECTION
// ==============================

const savedPersonIds = Array.isArray(item.personIds)
    ? item.personIds
    : [];

// Build the checkboxes after setting the total amount
displayItemPeople(savedPersonIds);

// ==============================
// RESTORE SAVED DOLLAR ALLOCATIONS
// ==============================

if (
    savedPersonIds.length === 2 &&
    item.personAmounts &&
    typeof item.personAmounts === "object"
) {

    const checkedPeople = Array.from(
        document.querySelectorAll(
            '#itemPeopleOptions input[name="itemPerson"]:checked'
        )
    );

    // Both people must still exist and be selected
    if (checkedPeople.length === 2) {

        const firstPersonId = checkedPeople[0].value;
        const secondPersonId = checkedPeople[1].value;

        const firstCents = Math.round(
            Number(item.personAmounts[firstPersonId]) * 100
        );

        const secondCents = Math.round(
            Number(item.personAmounts[secondPersonId]) * 100
        );

        const totalCents = Math.round(item.amount * 100);

        // Restore only if the saved allocations are valid
        if (
            Number.isFinite(firstCents) &&
            Number.isFinite(secondCents) &&
            firstCents >= 0 &&
            secondCents >= 0 &&
            firstCents + secondCents === totalCents
        ) {

            const firstDollarInput =
                checkedPeople[0]
                    .closest(".item-person-row")
                    .querySelector(".person-share-dollar");

            // Restore Person 1's saved dollar amount
            firstDollarInput.value =
                (firstCents / 100).toFixed(2);

            // Recalculate the other three boxes
            // using the existing allocation logic
            firstDollarInput.dispatchEvent(
                new Event("input", { bubbles: true })
            );
        }
    }
}



// ==============================
// CONFIGURE MODAL BY ITEM TYPE
// ==============================

// Start by hiding both special options
savingsCalculatorBtn.hidden = item.type !== "savings";
savingsCalculatorForm.reset();
essentialExpenseContainer.hidden = true;
essentialExpenseInput.checked = false;

savingsPriorityContainer.hidden = true;
savingsPriorityInput.disabled = true;

// ==============================
// EDIT INCOME
// ==============================

if (item.type === "income") {

    modalTitle.textContent = "Edit Income";

}

// ==============================
// EDIT EXPENSE
// ==============================

else if (item.type === "expense") {

    modalTitle.textContent = "Edit Expense";

    // Show the Essential checkbox
    essentialExpenseContainer.hidden = false;

    // Restore saved Essential selection
    essentialExpenseInput.checked =
        item.essential === true;

}

// ==============================
// EDIT SAVINGS
// ==============================

else if (item.type === "savings") {

    modalTitle.textContent = "Edit Savings";

    // Show Savings Priority dropdown
    savingsPriorityContainer.hidden = false;

    // Enable the dropdown
    savingsPriorityInput.disabled = false;

    // Restore previously saved priority
    // Default to before expenses if missing
    savingsPriorityInput.value =
        [
            "beforeExpenses",
            "afterEssential",
            "afterAllExpenses"
        ].includes(item.savingsPriority)
            ? item.savingsPriority
            : "beforeExpenses";

}

    // Change Add button to Update
    modalSubmitBtn.textContent = "Update";

    // Show Delete button
    modalDeleteBtn.hidden = false;

    // Open modal
    getAddModal.showModal();
}

// ==============================
// DELETE ITEM
// ==============================

modalDeleteBtn.addEventListener("click", function () {
    // Make sure something is actually being edited
    if (editingIndex === null) {
        return;
    }

    // Remove one item from array
    budgetItems.splice(editingIndex, 1);

    // Save updated array
    saveBudgetItems();

    // Update tables
    displayBudgetItems();

    // Close modal
    closeAndResetModal();
});

// ==============================
// SAVE TO LOCAL STORAGE
// ==============================

function saveBudgetItems() {
    clearAllowanceResults();
    localStorage.setItem("budgetItems", JSON.stringify(budgetItems));
}


// ==============================
// CLOSE AND RESET MODAL
// ==============================

function closeAndResetModal() {
    // Reset form
    itemForm.reset();

    // Reset Essential checkbox
    essentialExpenseInput.checked = false;

    // Hide Essential option until an expense is opened
    essentialExpenseContainer.hidden = true;

    // Stop editing
    editingIndex = null;

    currentItemType = "";

    // Restore button
    modalSubmitBtn.textContent = "Add";

    // Hide Delete button
    modalDeleteBtn.hidden = true;

    // Close modal
    getAddModal.close();
}


// ==============================
// CLEAR VALIDATION WHEN MODAL CLOSES
// ==============================

getAddModal.addEventListener("close", function () {

    // Hide the custom person selection error
    const personSelectionError =
        document.getElementById("personSelectionError");

    personSelectionError.hidden = true;

    // Clear any previous browser validation errors
    const personCheckboxes =
        document.querySelectorAll(
            '#itemPeopleOptions input[name="itemPerson"]'
        );

    personCheckboxes.forEach(function (checkbox) {
        checkbox.setCustomValidity("");
    });

});


// ==============================
// FREQUENCY DISPLAY NAMES
// ==============================

function getFrequencyName(frequency) {
    if (frequency === "weekly") {
        return "Weekly";
    }

    if (frequency === "biweekly") {
        return "Bi-Weekly";
    }

    if (frequency === "twiceMonth") {
        return "Twice a Month";
    }

    if (frequency === "monthly") {
        return "Monthly";
    }

    if (frequency === "bimonthly") {
        return "Bi-Monthly";
    }

    if (frequency === "quarterly") {
        return "Quarterly";
    }

    if (frequency === "semiAnnually") {
        return "Semi Annually";
    }

    if (frequency === "annually") {
        return "Annually";
    }

    return frequency;
}

// ==============================
// RESET ENTIRE BUDGET
// ==============================

resetBtn.addEventListener("click", function () {

    const userConfirmed = confirm(
        "Are you sure you want to reset your entire budget?"
    );

    if (userConfirmed) {

        // Clear income and expenses
        budgetItems.length = 0;

        localStorage.removeItem("budgetItems");
        localStorage.removeItem("allowanceAccounts");


        // Clear people
        people.length = 0;

        localStorage.removeItem("budgetPeople");


        // Refresh the page after resetting
        window.location.reload();
    }
});


// ==============================
// CLICK OUTSIDE MODAL TO CLOSE
// ==============================

getAddModal.addEventListener("click", function (event) {

    // Ignore clicks originating from elements
    // inside the modal.
    if (event.target !== getAddModal) {
        return;
    }

    const modalBox = getAddModal.getBoundingClientRect();

    const clickedOutside =
        event.clientX < modalBox.left ||
        event.clientX > modalBox.right ||
        event.clientY < modalBox.top ||
        event.clientY > modalBox.bottom;

    if (clickedOutside) {
        closeAndResetModal();
    }
});



// ==============================
// GET BUDGET ITEMS FOR ONE PERSON
// ==============================

function getBudgetItemsForPerson(person) {

    return budgetItems

        // Find income and expenses assigned
        // to this person
        .filter(function (item) {

            return Array.isArray(item.personIds) &&
                item.personIds.includes(person.id);

        })

        // Create a copy of each item using
        // this person's assigned dollar amount
        .map(function (item) {

            let personAmount;

            // If there is only one owner,
            // that person receives the full amount
            if (item.personIds.length === 1) {

                personAmount = item.amount;

            } else {

                // If shared, use the saved
                // dollar allocation for this person
                personAmount =
                    item.personAmounts?.[person.id];

            }

            // Return a copy without changing
            // the original budget item
            return {
                ...item,
                amount: personAmount
            };

        });

}



// ==============================
// PREPARE PAY ALLOCATION FOR ONE PERSON
// ==============================

function preparePersonAllocationData(person) {

    // Get only this person's income and expenses
    // using their assigned dollar amounts
    const personItems = getBudgetItemsForPerson(person);

    // ==============================
    // PREPARE INCOME
    // ==============================

    const incomes = personItems
        .filter(function (item) {
            return item.type === "income";
        })
        .map(function (item) {

            const periodsPerYear =
                getPeriodsPerYear(item.frequency);

            return {
                description: item.description,
                amount: item.amount,
                frequency: item.frequency,
                periodsPerYear: periodsPerYear,
                annualAmount: item.amount * periodsPerYear,
                annualRemaining: item.amount * periodsPerYear,
                remainingPerPay: item.amount,
                allocations: []
            };
        });

    // Highest annual income first
    incomes.sort(function (a, b) {
        return b.annualAmount - a.annualAmount;
    });

 
// ==============================
// PREPARE EXPENSES AND SAVINGS
// ==============================

const expenses = personItems

    // Include expenses AND savings
    .filter(function (item) {
        return item.type === "expense" ||
               item.type === "savings";
    })

    .map(function (item) {

        const periodsPerYear =
            getPeriodsPerYear(item.frequency);

        let deductionPriority;

        // ==============================
        // SAVINGS PRIORITIES
        // ==============================

        if (item.type === "savings") {

            if (item.savingsPriority === "beforeExpenses") {

                deductionPriority = 0;

            } else if (item.savingsPriority === "afterEssential") {

                deductionPriority = 2;

            } else if (item.savingsPriority === "afterAllExpenses") {

                deductionPriority = 4;

            } else {

                // Default for savings without a priority
                deductionPriority = 0;
            }

        }

        // ==============================
        // EXPENSE PRIORITIES
        // ==============================

        else if (item.essential === true) {

            // Essential expenses
            deductionPriority = 1;

        } else {

            // Non-essential expenses
            deductionPriority = 3;
        }

        
return {

    // Remember whether this is an expense or savings
    type: item.type,
    allowanceAccount: item.allowanceAccount,

    // Identify savings in the Pay Allocation table
    description: item.type === "savings"
        ? "Savings: " + item.description
        : item.description,

    amount: item.amount,

    frequency: item.frequency,

    essential:
        item.type === "expense" &&
        item.essential === true,

    deductionPriority: deductionPriority,

    periodsPerYear: periodsPerYear,

    annualAmount:
        item.amount * periodsPerYear

};


    });


// ==============================
// SORT EXPENSES AND SAVINGS
// ==============================

expenses.sort(function (a, b) {

    // First sort by deduction priority
    if (a.deductionPriority !== b.deductionPriority) {

        return a.deductionPriority - b.deductionPriority;

    }

    // Within the same priority level,
    // process the highest annual amount first
    return b.annualAmount - a.annualAmount;

});


    // Return this person's prepared data
    return {
        person: person,
        incomes: incomes,
        expenses: expenses
    };
}



// ==============================
// CALCULATE PAY ALLOCATION
// FOR ONE PERSON
// ==============================

function calculatePersonPayAllocation(person) {

    // Prepare this person's income and expenses
    const personData =
        preparePersonAllocationData(person);

    const incomes = personData.incomes;
    const expenses = personData.expenses;

    // Start allocating expenses to the first income
    let incomeIndex = 0;

    // Give each income its full available amount
    incomes.forEach(function (income) {
        income.remainingPerPay = income.amount;
    });

    // ==============================
    // ALLOCATE EXPENSES
    // ==============================

    expenses.forEach(function (expense) {

        // Monthly expenses use a 4-week budget month
        const isMonthlyExpense =
            expense.frequency === "monthly";

        let expenseRemaining;

        if (isMonthlyExpense) {
            expenseRemaining = expense.amount;
        } else {
            expenseRemaining = expense.annualAmount;
        }

        // Continue until the expense is allocated
        // or no income sources remain
        while (
            expenseRemaining > 0.0001 &&
            incomeIndex < incomes.length
        ) {

            const income = incomes[incomeIndex];

            const isLastIncome =
                incomeIndex === incomes.length - 1;

            let requiredDeductionPerPay;

            // ==============================
            // MONTHLY EXPENSE
            // ==============================

            if (isMonthlyExpense) {

                const paysPerBudgetMonth =
                    getBudgetPaysPerMonth(
                        income.frequency
                    );

                requiredDeductionPerPay =
                    expenseRemaining / paysPerBudgetMonth;

            }

            // ==============================
            // OTHER EXPENSE FREQUENCIES
            // ==============================

            else {

                requiredDeductionPerPay =
                    expenseRemaining / income.periodsPerYear;

            }

            let actualDeductionPerPay;

            // ==============================
            // LAST INCOME SOURCE
            // ==============================

            if (isLastIncome) {

                // Allow negative remaining income
                // when expenses exceed income
                actualDeductionPerPay =
                    requiredDeductionPerPay;

            }

            // ==============================
            // OTHER INCOME SOURCES
            // ==============================

            else {

                // Move to the next income if this
                // income has no money available
                if (income.remainingPerPay <= 0) {

                    incomeIndex++;
                    continue;

                }

                // Never deduct more than is available
                actualDeductionPerPay = Math.min(
                    requiredDeductionPerPay,
                    income.remainingPerPay
                );

            }

            
// ==============================
// RECORD THE ALLOCATION
// ==============================

income.allocations.push({

    expenseName: expense.description,
    allowanceAccount: expense.allowanceAccount,

    // Remember if this is an expense or savings
    type: expense.type,

    // Remember how often the payment occurs
    frequency: expense.frequency,

    essential: expense.essential,

    // Amount deducted from each paycheque
    deductionPerPay: actualDeductionPerPay

});


            // Reduce available income
            income.remainingPerPay -=
                actualDeductionPerPay;

            // ==============================
            // REDUCE REMAINING EXPENSE
            // ==============================

            if (isMonthlyExpense) {

                const paysPerBudgetMonth =
                    getBudgetPaysPerMonth(
                        income.frequency
                    );

                expenseRemaining -=
                    actualDeductionPerPay *
                    paysPerBudgetMonth;

            } else {

                expenseRemaining -=
                    actualDeductionPerPay *
                    income.periodsPerYear;

            }

            // Remove tiny rounding differences
            if (Math.abs(expenseRemaining) < 0.0001) {
                expenseRemaining = 0;
            }

            // Move to next income if this one
            // has been completely allocated
            if (
                !isLastIncome &&
                income.remainingPerPay <= 0.0001
            ) {

                incomeIndex++;

            }

        }

    });

    // ==============================
    // RETURN THIS PERSON'S PLAN
    // ==============================

    return {
        person: person,
        incomes: incomes
    };

}


// ==============================
// GENERATE PAY ALLOCATION PLAN
// ==============================

const generatePayAllocationBtn = document.getElementById("generatePayAllocationBtn");




generatePayAllocationBtn.addEventListener("click", function () {
    
// ==============================
// CHECK INCOME, EXPENSES AND SAVINGS
// ==============================

// Check whether at least one income exists
const hasIncome = budgetItems.some(function (item) {
    return item.type === "income";
});

// Check whether at least one expense exists
const hasExpense = budgetItems.some(function (item) {
    return item.type === "expense";
});

// Check whether at least one savings item exists
const hasSavings = budgetItems.some(function (item) {
    return item.type === "savings";
});

// ==============================
// VALIDATE REQUIREMENTS
// ==============================

// Income is always required
if (!hasIncome) {

    alert(
        "You must add at least one income to generate a Pay Allocation Plan."
    );

    return;
}

// Either an expense OR a savings item is required
if (!hasExpense && !hasSavings) {

    alert(
        "You must add at least one expense or savings item to generate a Pay Allocation Plan."
    );

    return;
}


    // ==============================
    // PREPARE INCOMES
    // ==============================

    const incomes = budgetItems
        .filter(function (item) {
            return item.type === "income";
        })
        .map(function (item) {
            const periodsPerYear = getPeriodsPerYear(item.frequency);

            return {
                description: item.description,

                amount: item.amount,

                frequency: item.frequency,

                periodsPerYear: periodsPerYear,

                annualAmount: item.amount * periodsPerYear,

                annualRemaining: item.amount * periodsPerYear,

                allocations: [],
            };
        });

    // Highest annual income first
    incomes.sort(function (a, b) {
        return b.annualAmount - a.annualAmount;
    });

    // ==============================
    // PREPARE EXPENSES
    // ==============================

    const expenses = budgetItems
        .filter(function (item) {
            return item.type === "expense";
        })
        .map(function (item) {
            const periodsPerYear = getPeriodsPerYear(item.frequency);

            return {
                description: item.description,

                amount: item.amount,

                frequency: item.frequency,

                essential: item.essential === true,

                periodsPerYear: periodsPerYear,

                annualAmount: item.amount * periodsPerYear,
            };
        });

    // ==============================
    // SORT EXPENSES
    // ==============================

    expenses.sort(function (a, b) {
        // Essential expenses always come first
        if (a.essential && !b.essential) {
            return -1;
        }

        if (!a.essential && b.essential) {
            return 1;
        }

        // If both expenses have the same
        // Essential status, sort highest
        // annual expense to lowest
        return b.annualAmount - a.annualAmount;
    });

    // ==============================
    // ALLOCATE EXPENSES TO INCOMES
    // ==============================

    let incomeIndex = 0;

    // Each income begins with its full
    // paycheque available.
    incomes.forEach(function (income) {
        income.remainingPerPay = income.amount;
    });

    expenses.forEach(function (expense) {
        /*
        MONTHLY EXPENSES:

        Monthly expenses use a standard
        4-week month instead of annual averaging.

        Example:

        $100 monthly expense

        Weekly income:
        $100 / 4 = $25 per pay

        Bi-weekly income:
        $100 / 2 = $50 per pay
    */

        const isMonthlyExpense = expense.frequency === "monthly";

        /*
        Monthly expenses are tracked using
        the monthly amount.

        All other expenses continue to use
        their annual amount.
    */

        let expenseRemaining;

        if (isMonthlyExpense) {
            expenseRemaining = expense.amount;
        } else {
            expenseRemaining = expense.annualAmount;
        }

        while (expenseRemaining > 0.0001 && incomeIndex < incomes.length) {
            const income = incomes[incomeIndex];

            const isLastIncome = incomeIndex === incomes.length - 1;

            let requiredDeductionPerPay;

            // ==============================
            // MONTHLY EXPENSE
            // ==============================

            if (isMonthlyExpense) {
                const paysPerBudgetMonth = getBudgetPaysPerMonth(income.frequency);

                requiredDeductionPerPay = expenseRemaining / paysPerBudgetMonth;
            }

            // ==============================
            // ALL OTHER EXPENSES
            // ==============================
            else {
                requiredDeductionPerPay = expenseRemaining / income.periodsPerYear;
            }

            let actualDeductionPerPay;

            // ==============================
            // LAST INCOME
            // ==============================

            /*
            If this is the last income,
            put the entire remaining expense
            onto it.

            This allows the final income
            to become negative if necessary.
        */

            if (isLastIncome) {
                actualDeductionPerPay = requiredDeductionPerPay;
            }

            // ==============================
            // OTHER INCOMES
            // ==============================
            else {
                /*
                If this income has no money
                remaining, move to the
                next income.
            */

                if (income.remainingPerPay <= 0) {
                    incomeIndex++;

                    continue;
                }

                /*
                Never take more than this
                income currently has available.
            */

                actualDeductionPerPay = Math.min(
                    requiredDeductionPerPay,

                    income.remainingPerPay
                );
            }

            // ==============================
            // SAVE ALLOCATION
            // ==============================

            income.allocations.push({
                expenseName: expense.description,

                essential: expense.essential,

                deductionPerPay: actualDeductionPerPay,
            });

            // Reduce this income's available
            // money per paycheque.
            income.remainingPerPay -= actualDeductionPerPay;

            // ==============================
            // REDUCE EXPENSE REMAINING
            // ==============================

            if (isMonthlyExpense) {
                /*
                Convert the deduction back
                into monthly dollars.

                Example:

                $50 bi-weekly
                × 2 normal pays
                = $100/month covered
            */

                const paysPerBudgetMonth = getBudgetPaysPerMonth(income.frequency);

                expenseRemaining -= actualDeductionPerPay * paysPerBudgetMonth;
            } else {
                /*
                Other expenses remain based
                on annual dollars.
            */

                expenseRemaining -= actualDeductionPerPay * income.periodsPerYear;
            }

            // Avoid tiny decimal leftovers
            if (Math.abs(expenseRemaining) < 0.0001) {
                expenseRemaining = 0;
            }

            // If this income is used up,
            // continue with the next income.
            if (!isLastIncome && income.remainingPerPay <= 0.0001) {
                incomeIndex++;
            }
        }
    });


    // ==============================
    // DISPLAY A PLAN FOR EACH PERSON
    // ==============================

    const payAllocationPage =
        document.getElementById("payAllocationPage");

    // Remove the previous overall results, if any
    const existingResults =
        document.getElementById("payAllocationResults");

    if (existingResults) {
        existingResults.remove();
    }

    // Remove previously generated person plans
    const previousPlans =
        document.getElementById("personPayAllocationPlans");

    if (previousPlans) {
        previousPlans.remove();
    }

    // Create a container for all person plans
    const plansContainer =
        document.createElement("div");

    plansContainer.id = "personPayAllocationPlans";

    // Generate a separate plan for every person
    people.forEach(function (person) {

        // Calculate using this person's amounts only
        const personPlan =
            calculatePersonPayAllocation(person);

        // Create a section for this person
        const personSection =
            document.createElement("section");

        personSection.classList.add(
            "person-pay-allocation"
        );

        // Display the person's name
        const heading =
            document.createElement("h2");

        heading.textContent =
            "Pay Allocation for " + person.name;

        personSection.appendChild(heading);

        
// ==============================
// CHECK THIS PERSON'S INCOME
// ==============================

if (personPlan.incomes.length === 0) {

    const message =
        document.createElement("p");

    // Get this person's assigned income,
    // expenses, and savings
    const personItems =
        getBudgetItemsForPerson(person);

    // Check whether they have expenses or savings
    const hasDeductions = personItems.some(function (item) {

        return item.type === "expense" ||
               item.type === "savings";

    });

    if (hasDeductions) {

        message.textContent =
            person.name +
            " has expenses or savings assigned, " +
            "but no income. Add an income for this " +
            "person to generate their Pay Allocation Plan.";

    } else {

        message.textContent =
            "No income, expenses, or savings are assigned to " +
            person.name + ".";

    }

    personSection.appendChild(message);

} else {


           
// ==============================
// DISPLAY PERSON'S PAY ALLOCATION
// ==============================

displayPayAllocationPlan(
    personPlan.incomes
);

// Get the generated allocation results
const generatedResults =
    document.getElementById("payAllocationResults");

// Remove ID so another person can have results
generatedResults.removeAttribute("id");

// Add allocation results under this person
personSection.appendChild(generatedResults);


// ==============================
// CALCULATE EXTRA PAYCHEQUE MONEY
// ==============================

const extraMoney =
    calculateExtraPaychequeMoney(personPlan.incomes);

// Only display if there are qualifying
// monthly expense deductions
if (extraMoney.details.length > 0) {

    
// Create summary section
const extraSection =
    document.createElement("section");

extraSection.classList.add(
    "budget-section",
    "extra-paycheque-section"
);


    // ==============================
    // SECTION TITLE
    // ==============================

    const extraTitle =
        document.createElement("h2");

    extraTitle.textContent =
        "Extra Paycheque Opportunities";

    extraSection.appendChild(extraTitle);


    // ==============================
    // EXPLANATION
    // ==============================

    const explanation =
        document.createElement("p");

    
explanation.textContent =
    "Your monthly expenses are budgeted using " +
    "2 bi-weekly or 4 weekly paycheques per month. " +
    "In a typical year, you receive 2 additional " +
    "bi-weekly paycheques or 4 additional weekly " +
    "paycheques. It is your responsibility to keep " +
    "track of which months you have extra pay periods. " +
    "We can't tell you what to do with your money but " +
    "USE IT TO PAY OFF DEBTS OR INVEST IT";


    explanation.style.padding = "0 26px";
    explanation.style.lineHeight = "1.6";

    extraSection.appendChild(explanation);


    // ==============================
    // CREATE RESULTS TABLE
    // ==============================

    const extraTable =
        document.createElement("table");

    const tableHead =
        document.createElement("thead");

    const headerRow =
        document.createElement("tr");

    const headings = [
        "Income Source",
        "Extra Pays / Year",
        "Extra Per Pay",
        "Annual Extra"
    ];

    headings.forEach(function (headingText) {

        const th = document.createElement("th");

        th.textContent = headingText;

        headerRow.appendChild(th);

    });

    tableHead.appendChild(headerRow);
    extraTable.appendChild(tableHead);

    const tableBody =
        document.createElement("tbody");


    // ==============================
    // DISPLAY EACH INCOME SOURCE
    // ==============================

    extraMoney.details.forEach(function (detail) {

        const row = document.createElement("tr");

        const values = [
            detail.incomeName,
            detail.extraPaychequesPerYear,
            formatCurrency(detail.extraPerPaycheque),
            formatCurrency(detail.annualExtra)
        ];

        values.forEach(function (value) {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);

        });

        tableBody.appendChild(row);

    });

    extraTable.appendChild(tableBody);
    extraSection.appendChild(extraTable);


    // ==============================
    // ANNUAL TOTAL
    // ==============================

    const totalMessage =
        document.createElement("div");

    totalMessage.classList.add(
        "allocation-summary",
        "positive-summary"
    );

    totalMessage.textContent =
        "Potential additional money annually from months with extra pay periods: " +
        formatCurrency(extraMoney.annualTotal);

    extraSection.appendChild(totalMessage);

    // ==============================
    // ADD SUMMARY TO PERSON'S PLAN
    // ==============================

    personSection.appendChild(extraSection);

}

        }

        // Add this person's section to the page
        plansContainer.appendChild(
            personSection
        );
    });

    // Display everyone's allocation plans
    payAllocationPage.appendChild(
        plansContainer
    );

});



// ==============================
// CALCULATE EXTRA PAYCHEQUE MONEY
// ==============================

function calculateExtraPaychequeMoney(incomes) {

    const extraPaychequeDetails = [];

    let annualExtraTotalCents = 0;

    // Examine each income source separately
    incomes.forEach(function (income) {

        // Only weekly and bi-weekly income qualifies
        if (
            income.frequency !== "weekly" &&
            income.frequency !== "biweekly"
        ) {
            return;
        }

        // Standard extra paycheques per year
        const extraPaychequesPerYear =
            income.frequency === "weekly" ? 4 : 2;

        // ==============================
        // FIND MONTHLY EXPENSE DEDUCTIONS
        // ==============================

        const monthlyExpenseCents =
            income.allocations.reduce(function (total, allocation) {

                // Include only monthly expenses
                // Do not include savings
                if (
                    allocation.type !== "expense" ||
                    allocation.frequency !== "monthly"
                ) {
                    return total;
                }

                const deduction = allocation.deductionPerPay;

                if (!Number.isFinite(deduction) || deduction <= 0) {
                    return total;
                }

                // Convert dollars to cents
                return total + Math.round(deduction * 100);

            }, 0);

        // Skip income without monthly expense deductions
        if (monthlyExpenseCents === 0) {
            return;
        }

        // ==============================
        // CALCULATE ANNUAL EXTRA MONEY
        // ==============================

        const annualExtraCents =
            monthlyExpenseCents * extraPaychequesPerYear;

        // Add to the person's annual total
        annualExtraTotalCents += annualExtraCents;

        // Record results for this income source
        extraPaychequeDetails.push({

            incomeName: income.description,

            frequency: income.frequency,

            extraPaychequesPerYear: extraPaychequesPerYear,

            extraPerPaycheque: monthlyExpenseCents / 100,

            annualExtra: annualExtraCents / 100

        });

    });

    // Return the calculated information
    return {

        details: extraPaychequeDetails,

        annualTotal: annualExtraTotalCents / 100

    };
}


// ==============================
// PERIODS PER YEAR
// ==============================

function getPeriodsPerYear(frequency) {

    if (frequency === "weekly") {
        return 52;
    }

    if (frequency === "biweekly") {
        return 26;
    }

    if (frequency === "twiceMonth") {
        return 24;
    }

    if (frequency === "monthly") {
        return 12;
    }

    if (frequency === "bimonthly") {
        return 6;
    }

    if (frequency === "quarterly") {
        return 4;
    }

    if (frequency === "semiAnnually") {
        return 2;
    }

    if (frequency === "annually") {
        return 1;
    }

    return 1;
}

// ==============================
// NORMAL PAY PERIODS PER MONTH
// ==============================

function getBudgetPaysPerMonth(frequency) {
    /*
        We use a standard 4-week budgeting month.

        Weekly:
        4 normal paycheques per month.

        Bi-Weekly:
        2 normal paycheques per month.

        Twice a Month:
        2 paycheques per month.

        Monthly:
        1 paycheque per month.
    */

    if (frequency === "weekly") {
        return 4;
    }

    if (frequency === "biweekly") {
        return 2;
    }

    if (frequency === "twiceMonth") {
        return 2;
    }

    if (frequency === "monthly") {
        return 1;
    }

    /*
        These income frequencies are less
        common, but we still need a value
        so the calculation can continue.
    */

    if (frequency === "bimonthly") {
        return 0.5;
    }

    if (frequency === "quarterly") {
        return 1 / 3;
    }

    if (frequency === "semiAnnually") {
        return 1 / 6;
    }

    if (frequency === "annually") {
        return 1 / 12;
    }

    return 1;
}

// ==============================
// DISPLAY PAY ALLOCATION PLAN
// ==============================

function displayPayAllocationPlan(incomes) {
    const payAllocationPage = document.getElementById("payAllocationPage");

    // Look for an existing results area
    let resultsContainer = document.getElementById("payAllocationResults");

    // Create it the first time
    if (!resultsContainer) {
        resultsContainer = document.createElement("div");

        resultsContainer.id = "payAllocationResults";

        payAllocationPage.appendChild(resultsContainer);
    }

    // Remove the old plan before
    // generating a new one
    resultsContainer.innerHTML = "";

    // Create a separate table
    // for every income
    incomes.forEach(function (income) {
        const section = document.createElement("section");

        section.classList.add("budget-section", "allocation-section");

        // ==============================
        // INCOME TITLE
        // ==============================

        const title = document.createElement("h2");

        title.textContent =
            income.description + " — " + formatCurrency(income.amount) + " " + getFrequencyName(income.frequency);

        section.appendChild(title);

        // ==============================
        // TABLE
        // ==============================

        const table = document.createElement("table");

        const tableHead = document.createElement("thead");

        const headerRow = document.createElement("tr");

        const expenseHeading = document.createElement("th");

        expenseHeading.textContent = "Expense";

        const deductionHeading = document.createElement("th");

        deductionHeading.textContent = "Deduction Per Pay";

        headerRow.appendChild(expenseHeading);

        headerRow.appendChild(deductionHeading);

        tableHead.appendChild(headerRow);

        table.appendChild(tableHead);

        // ==============================
        // TABLE BODY
        // ==============================

        const tableBody = document.createElement("tbody");

        if (income.allocations.length === 0) {
            const emptyRow = document.createElement("tr");

            const emptyCell = document.createElement("td");

            emptyCell.textContent = "No expenses allocated";

            const emptyAmount = document.createElement("td");

            emptyAmount.textContent = formatCurrency(0);

            emptyRow.appendChild(emptyCell);

            emptyRow.appendChild(emptyAmount);

            tableBody.appendChild(emptyRow);
        } else {
            income.allocations.forEach(function (allocation) {
                const row = document.createElement("tr");

                const expenseCell = document.createElement("td");

                // Show "(Essential)" beside essential expenses
                if (allocation.essential === true) {
                    expenseCell.textContent = allocation.expenseName + " (Essential)";
                } else {
                    expenseCell.textContent = allocation.expenseName;
                }

                const deductionCell = document.createElement("td");

                deductionCell.textContent = formatCurrency(allocation.deductionPerPay);

                row.appendChild(expenseCell);

                row.appendChild(deductionCell);

                tableBody.appendChild(row);
            });
        }

        // ==============================
        // REMAINING AMOUNT
        // ==============================

        const remainingRow = document.createElement("tr");

        const remainingLabel = document.createElement("td");

        remainingLabel.textContent = "Remaining";

        const remainingAmount = document.createElement("td");

        const remainingPerPay = income.remainingPerPay;

        remainingAmount.textContent = formatCurrency(remainingPerPay);

        // Add a class so we can later
        // make positive green and
        // negative red
        if (remainingPerPay >= 0) {
            remainingAmount.classList.add("positive-remaining");
        } else {
            remainingAmount.classList.add("negative-remaining");
        }

        remainingRow.appendChild(remainingLabel);

        remainingRow.appendChild(remainingAmount);

        tableBody.appendChild(remainingRow);

        table.appendChild(tableBody);

        section.appendChild(table);

        resultsContainer.appendChild(section);
    });

    // ==============================
    // OVERALL SUMMARY
    // ==============================

    const totalRemaining = incomes.reduce(function (total, income) {
        return total + income.remainingPerPay;
    }, 0);

    const summary = document.createElement("div");

    summary.classList.add("allocation-summary");

    if (totalRemaining >= 0) {
        summary.textContent =
            "After paying all your expenses, you have " + formatCurrency(totalRemaining) + " left over.";

        summary.classList.add("positive-summary");
    } else {
        summary.textContent =
            "After paying all your expenses, you are in a deficit of " + formatCurrency(Math.abs(totalRemaining)) + ".";

        summary.classList.add("negative-summary");
    }

    resultsContainer.appendChild(summary);
}

// ==============================
// FORMAT MONEY
// ==============================

function formatCurrency(amount) {
    return amount.toLocaleString("en-CA", {
        style: "currency",
        currency: "CAD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

// ==============================
// DISPLAY SAVED DATA ON LOAD
// ==============================

displayBudgetItems();
