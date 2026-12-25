// Generate letter-size PDFs locally. All dimensions are in points from the top left.
const reportButton = document.getElementById("generateReportBtn");
const reportStatus = document.getElementById("reportStatus");

function prepareBudgetReport() {
    const expenses = budgetItems.filter(item => item.type === "expense");
    initializeAllowanceAccounts(expenses);
    const error = getAllocationError(expenses, "report");
    reportStatus.textContent = error;
    reportStatus.classList.toggle("error", Boolean(error));
    reportButton.disabled = Boolean(error);
    return !error;
}

reportButton.addEventListener("click", () => {
    if (!prepareBudgetReport()) return;
    try {
        const plans = people.map(calculatePersonPayAllocation);
        const today = new Date();
        const pdf = createBudgetReport(plans, today);
        window.budgetAnalytics?.reportGenerated();
        const link = document.createElement("a");
        link.download = "Budget-Report-" + today.toLocaleDateString("sv-SE") + ".pdf";
        link.href = URL.createObjectURL(pdf);
        document.body.append(link);
        link.click();
        window.budgetAnalytics?.reportExported();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        reportStatus.textContent = "Your PDF is ready. The download has started.";
    } catch (error) {
        console.error("Budget report generation failed", error);
        reportStatus.classList.add("error");
        reportStatus.textContent = "The PDF could not be created. Please try again.";
    }
});

// End-of-week deposits. Convert the effective annual return to its weekly
// equivalent and keep full precision until the report formats each amount.
function investmentProjection(weeklyDeposit, annualReturn, years) {
    const weeklyRate = Math.expm1(Math.log1p(annualReturn) / 52);
    const data = [{ contributions: 0, growth: 0, balance: 0 }];
    let balance = 0;
    for (let year = 1; year <= years; year++) {
        for (let week = 0; week < 52; week++) {
            balance = balance * (1 + weeklyRate) + weeklyDeposit;
        }
        const contributions = weeklyDeposit * 52 * year;
        data.push({ contributions, growth: balance - contributions, balance });
    }
    return data;
}

function createBudgetReport(plans, date) {
    const navy = "0.04 0.15 0.27";
    const slate = "0.26 0.34 0.43";
    const green = "0.10 0.40 0.33";
    const mint = "0.90 0.96 0.94";
    const blue = "0.94 0.96 0.99";
    const red = "0.63 0.20 0.24";
    const pink = "1 0.91 0.92";
    const gold = "1 0.87 0.49";
    const white = "1 1 1";
    const rule = "0.82 0.87 0.91";
    const pages = [];
    const reportDate = date.toLocaleDateString("en-CA", { dateStyle: "long" });
    const measure = document.createElement("canvas").getContext("2d");
    const money = cents => formatCurrency(cents / 100);
    // WinAnsi codes 128–159 include smart quotes, dashes and the euro sign.
    const punctuation = "€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ";

    // The built-in PDF fonts cover Western European text. Use a small stencil
    // for other scripts so names render with the browser's own fallback fonts.
    function stencil(value, font, width, size, x, y, color) {
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil((width + 4) * 4);
        canvas.height = Math.ceil(size * 1.7 * 4);
        const ctx = canvas.getContext("2d");
        ctx.scale(4, 4);
        ctx.font = font;
        ctx.fillText(value, 2, size * 1.2);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let hex = "";
        for (let row = 0; row < canvas.height; row++) {
            for (let col = 0; col < canvas.width; col += 8) {
                let byte = 0;
                for (let i = 0; i < 8 && col + i < canvas.width; i++) {
                    if (data[(row * canvas.width + col + i) * 4 + 3] >= 100) byte |= 128 >> i;
                }
                hex += byte.toString(16).padStart(2, "0");
            }
        }
        return `q ${color} rg ${canvas.width / 4} 0 0 ${canvas.height / 4} ${x - 2} ${792 - y - size * 0.5} cm
BI /W ${canvas.width} /H ${canvas.height} /IM true /D [1 0] /BPC 1 /F /AHx ID
${hex}>
EI Q\n`;
    }

    class Page {
        constructor() {
            this.content = "";
            this.links = [];
            pages.push(this);
        }

        box(x, y, width, height, color) {
            this.content += `${color} rg ${x} ${792 - y - height} ${width} ${height} re f\n`;
        }

        polygon(points, color) {
            this.content += color + " rg " + points.map(([x, y], i) =>
                `${x} ${792 - y} ${i ? "l" : "m"}`).join(" ") + " h f\n";
        }

        text(label, x, y, size = 11, options = {}) {
            const { bold = false, color = navy, align = "left", width = 532 } = options;
            const value = String(label).replace(/\s+/g, " ").trim();
            measure.font = (bold ? "bold " : "") + size + "px Arial, sans-serif";
            measure.fontKerning = "none";
            const length = measure.measureText(value).width;
            if (length > width) {
                size = Math.floor(size * width / length * 100) / 100;
                measure.font = (bold ? "bold " : "") + size + "px Arial, sans-serif";
            }
            const used = measure.measureText(value).width;
            if (align === "right") x -= used;
            if (align === "center") x -= used / 2;
            x = Number(x.toFixed(2));
            const bytes = Array.from(value, ch => {
                const code = ch.codePointAt(0);
                if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) return code;
                const index = punctuation.indexOf(ch);
                return index < 0 || code === 0 ? -1 : index + 128;
            });
            if (bytes.includes(-1)) {
                this.content += stencil(value, measure.font, used, size, x, y, color);
                return;
            }
            // Hex strings keep user-entered text separate from PDF syntax.
            const hex = bytes.map(byte => byte.toString(16).padStart(2, "0")).join("");
            this.content += `BT ${color} rg /F${bold ? 2 : 1} ${size} Tf ${x} ${792 - y} Td <${hex}> Tj ET\n`;
        }

        arrow(from, to, y) {
            this.box(from, y - 0.75, to - from - 6, 1.5, navy);
            this.polygon([[to - 7, y - 4], [to, y], [to - 7, y + 4]], navy);
        }
    }

    const right = { align: "right" };
    const center = { align: "center" };
    function sectionPage(title, label, continued = false) {
        const page = new Page();
        page.box(40, 32, 18, 3, green);
        page.text("YOUR EVERYDAY BUDGET", 66, 37, 9, { bold: true, color: green });
        page.text(label, 572, 38, 12, { ...right, bold: true, width: 280 });
        page.text(title, 40, 81, 26, { bold: true });
        if (continued) page.text("CONTINUED", 572, 79, 9, { ...right, bold: true, color: slate });
        page.box(40, 96, 532, 1, rule);
        return page;
    }

    function balanceBar(page, y, label, amount) {
        const negative = amount < 0;
        const style = { bold: true, color: negative ? red : green };
        page.box(40, y, 532, 37, negative ? pink : mint);
        page.text(label, 53, y + 23, 11, style);
        page.text(formatCurrency(amount), 558, y + 24, 14, { ...right, ...style, width: 172 });
    }

    function bankHeader(person, income, continued, remaining) {
        const page = sectionPage("Bank Allocation", person.name, continued);
        page.box(40, 122, 225, 69, pink);
        page.text(income.description, 152, 141, 12, { ...center, bold: true, width: 207 });
        page.text(formatCurrency(income.amount), 152, 163, 17, { ...center, bold: true, width: 207 });
        page.text(getFrequencyName(income.frequency), 152, 180, 10, { ...center, color: slate });
        page.arrow(265, 318, 157);
        page.polygon([[318,157],[445,107],[572,157],[445,207]], gold);
        page.text("Main/Operating Account", 445, 153, 11, { ...center, bold: true });
        page.text(formatCurrency(income.amount), 445, 170, 13, { ...center, bold: true, width: 163 });
        page.box(444, 207, 1.5, 14, navy);
        page.box(51, 220, 395, 1.5, navy);
        balanceBar(page, 673, remaining < 0 ? "Shortfall per paycheque" : "Allowance left per paycheque", remaining / 100);
        return page;
    }

    function bankPages(person, income) {
        const { transfers, remaining } = getAllowanceTransfers(income);
        const top = 237;
        const bottom = 652;
        let page = bankHeader(person, income, false, remaining);
        let y = top;
        let spine = 220;
        if (!transfers.size) page.text("No transfers from this income.", 68, y + 18, 12, { color: slate });
        for (const { destination, cents, items } of transfers.values()) {
            const credit = destination.paymentMethod === "creditCard";
            const base = credit ? 81 : 39;
            const capacity = Math.floor((bottom - top - base) / 17);
            // Keep ordinary accounts whole. Split oversized ones only between
            // complete expense lines and repeat the account heading.
            for (let offset = 0; offset < items.length; offset += capacity) {
                const rows = items.slice(offset, offset + capacity);
                const height = base + rows.length * 17;
                if (y + height > bottom) {
                    page = bankHeader(person, income, true, remaining);
                    y = top;
                    spine = 220;
                }
                const mid = y + Math.round(height / 2);
                page.box(51, spine, 1.5, mid - spine + 1, navy);
                page.arrow(51, 170, mid);
                page.box(60, mid - 10, 96, 20, white);
                page.text(offset ? "Continued" : money(cents), 108, mid + 4, 11,
                    { ...center, bold: true, width: 92 });
                page.box(170, y, 402, height, mint);
                page.box(170, y, 3, height, green);
                page.text(destination.name + (offset ? " (continued)" : ""), 185, y + 21, 13,
                    { bold: true, color: green, width: 372 });
                rows.forEach((item, i) => {
                    page.text(transferItemLabel(item), 185, y + 40 + i * 17, 11, { width: 372 });
                });
                if (credit) {
                    page.box(185, y + height - 43, 372, 1, rule);
                    const split = creditCardNote.indexOf(". ") + 1;
                    page.text(creditCardNote.slice(0, split), 185, y + height - 27, 10, { color: slate, width: 372 });
                    page.text(creditCardNote.slice(split), 185, y + height - 13, 10, { color: slate, width: 372 });
                }
                spine = mid;
                y += height + 12;
            }
        }
    }

    function tableRow(page, y, cells, columns, heading = false, shaded = false) {
        page.box(40, y, 532, 25, heading ? navy : shaded ? blue : white);
        cells.forEach((value, i) => {
            const x = i === 0 ? 52 : columns[i] - 12;
            const width = columns[i] - (columns[i - 1] || 40) - 24;
            page.text(value, x, y + 17, heading ? 10 : 11, {
                bold: heading || i > 0, align: i ? "right" : "left",
                color: heading ? white : navy, width
            });
        });
    }

    function payPages(person, incomes) {
        let page;
        let y;
        for (const income of incomes) {
            const rows = income.allocations.map(item => [
                allocationLabel(item),
                formatCurrency(item.deductionPerPay)
            ]);
            if (!rows.length) rows.push(["No expenses allocated", formatCurrency(0)]);
            // Reserve space for both balance bars on the final income.
            const capacity = incomes.length > 1 && income === incomes.at(-1) ? 18 : 19;
            for (let offset = 0; offset < rows.length; offset += capacity) {
                page = sectionPage("Pay Allocation", person.name, offset > 0);
                page.text(income.description, 40, 128, 16, { bold: true, width: 322 });
                page.text(formatCurrency(income.amount) + "  ·  " + getFrequencyName(income.frequency),
                    572, 128, 12, { ...right, color: green, bold: true, width: 195 });
                const columns = [405, 572];
                tableRow(page, 147, ["Expense or savings", "Deduction per pay"], columns, true);
                y = 172;
                rows.slice(offset, offset + capacity).forEach((row, i) => {
                    tableRow(page, y, row, columns, false, i % 2 === 0);
                    y += 25;
                });
            }
            balanceBar(page, y + 4, "Remaining per paycheque", income.remainingPerPay);
            y += 58;
        }

        if (incomes.length > 1) {
            const remaining = incomes.reduce((total, income) => total + income.remainingPerPay, 0);
            balanceBar(page, y, "Remaining across one payment from each income", remaining);
            y += 54;
        }

        const extras = calculateExtraPaychequeMoney(incomes);
        if (!extras.details.length) return;
        const explanation = [
            "Your monthly expenses are budgeted using 2 bi-weekly or 4 weekly paycheques per month.",
            "In a typical year, you receive 2 additional bi-weekly paycheques or 4 additional weekly paycheques.",
            "It is your responsibility to keep track of which months you have extra pay periods.",
            "We can't tell you what to do with your money but USE IT TO PAY OFF DEBTS OR INVEST IT"
        ];
        const tableTop = 38 + explanation.length * 15;
        const columns = [250, 351, 464, 572];
        for (let offset = 0; offset < extras.details.length; offset += 17) {
            const rows = extras.details.slice(offset, offset + 17);
            if (y + tableTop + 25 + rows.length * 25 + 58 > 723) {
                page = sectionPage("Pay Allocation", person.name, true);
                y = 113;
            }
            page.text("Extra Paycheque Opportunities", 40, y + 18, 15, { bold: true });
            explanation.forEach((line, i) => page.text(line, 40, y + 39 + i * 15, 11, { color: slate }));
            tableRow(page, y + tableTop, ["Income source", "Extra pays / year", "Extra per pay", "Annual extra"], columns, true);
            y += tableTop + 25;
            rows.forEach((row, i) => {
                tableRow(page, y, [row.incomeName, row.extraPaychequesPerYear,
                    formatCurrency(row.extraPerPaycheque), formatCurrency(row.annualExtra)], columns, false, i % 2 === 0);
                y += 25;
            });
        }
        balanceBar(page, y + 4, "Potential annual extra", extras.annualTotal);
    }

    function investingPage(title) {
        const page = sectionPage(title, "Retirement example");
        const data = investmentProjection(100, 0.08, 40);
        const halfway = data[20];
        const final = data[40];

        page.text("Saving and investing regularly for retirement gives even small contributions time to grow.", 40, 123, 12);
        page.text("When you reinvest your earnings, they can earn returns of their own. This is compounding.", 40, 141, 12);

        page.text("$100 a week for 20 years", 40, 181, 17, { bold: true });
        page.text("8% average annual return", 572, 180, 11, { ...right, color: green, bold: true });
        const figures = [
            ["Your contributions", halfway.contributions, blue, navy],
            ["Investment growth", halfway.growth, mint, green],
            ["Balance after 20 years", halfway.balance, navy, white]
        ];
        figures.forEach(([label, amount, background, color], i) => {
            const x = 40 + i * 186;
            page.box(x, 196, 160, 66, background);
            page.text(label, x + 80, 218, 11, { ...center, color });
            page.text(formatCurrency(amount), x + 80, 244, 18, { ...center, color, bold: true });
            if (i < 2) page.text(i === 0 ? "+" : "=", x + 173, 235, 16, { ...center, bold: true });
        });

        page.text("How the balance grows over 40 years", 40, 301, 16, { bold: true });
        page.box(40, 315, 10, 10, navy);
        page.text("Contributions", 56, 324, 10, { color: slate });
        page.box(150, 315, 10, 10, green);
        page.text("Investment growth", 166, 324, 10, { color: slate });

        // Draw both stacked areas from the annual balances as native PDF paths.
        const x = year => 98 + 11.5 * year;
        const y = amount => Number((520 - amount / 1500000 * 174).toFixed(2));
        const ticks = ["$0", "$500,000", "$1,000,000", "$1,500,000"];
        ticks.forEach((label, i) => {
            const level = y(i * 500000);
            page.text(label, 89, level + 3, 9, { ...right, color: slate });
            page.box(x(0), level, x(40) - x(0), 0.7, rule);
        });
        const balances = data.map((point, year) => [x(year), y(point.balance)]);
        page.polygon([...balances, [x(40), y(0)]], green);
        page.polygon([[x(0), y(0)], [x(40), y(final.contributions)], [x(40), y(0)]], navy);
        for (let year = 0; year <= 40; year += 5) {
            page.text(year, x(year), 536, 10, { ...center, color: slate });
        }
        page.text("Years invested", x(20), 554, 10, { ...center, color: slate });
        for (const year of [20, 40]) {
            const [px, py] = balances[year];
            page.box(px - 3, py - 3, 6, 6, gold);
            page.box(px - 91, py - 1, 88, 1, slate);
            page.text(formatCurrency(data[year].balance), px - 96, py + 3, 11, { ...right, bold: true });
        }

        page.box(40, 575, 532, 78, mint);
        page.box(40, 575, 3, 78, green);
        page.text("What changes if you keep going?", 55, 598, 14, { bold: true, color: green });
        page.text("Another 20 years of weekly deposits would add " + formatCurrency(final.contributions - halfway.contributions) +
            " of your own money.", 55, 619, 11, { width: 502 });
        page.text("At year 40, your balance would include " + formatCurrency(final.contributions) +
            " in contributions and " + formatCurrency(final.growth) + " in growth.", 55, 636, 11, { width: 502 });

        page.text("This example starts at $0 and adds $100 at the end of each week, for 52 deposits per year.", 40, 681, 10, { color: slate });
        page.text("It assumes a constant 8% effective annual return, compounded weekly, with earnings reinvested.", 40, 697, 10, { color: slate });
        page.text("Actual returns vary and losses are possible. Fees, taxes and inflation are excluded.", 40, 713, 10, { color: slate });
    }

    const cover = new Page();
    const investingTitle = "The Power of Long-Term Investing";
    const sections = [
        ["Bank Allocation", "Transfers from your operating account"],
        ["Pay Allocation", "Deductions and balances for each income"],
        [investingTitle, "How weekly contributions can grow over 40 years"]
    ];
    const starts = [];
    for (const [section] of sections) {
        starts.push(pages.length);
        if (section === investingTitle) {
            investingPage(section);
            continue;
        }
        for (const { person, incomes } of plans) {
            if (!incomes.length) {
                const page = sectionPage(section, person.name);
                const assigned = getBudgetItemsForPerson(person).length > 0;
                page.text(assigned ? "Add income to cover this person's expenses or savings." :
                    "No budget items assigned.", 40, 134, 12, { color: slate });
            } else if (section === "Bank Allocation") {
                for (const income of incomes) bankPages(person, income);
            } else {
                payPages(person, incomes);
            }
        }
    }

    // Lay out the index after pagination, including internal links.
    cover.box(0, 0, 612, 310, navy);
    cover.box(40, 49, 26, 4, gold);
    cover.text("YOUR EVERYDAY BUDGET", 76, 55, 10, { color: white, bold: true });
    cover.text("Budget Report", 40, 153, 44, { bold: true, color: white });
    cover.text(plans.map(plan => plan.person.name).join(" & "), 42, 202, 19, { color: white, width: 522 });
    cover.text(reportDate, 42, 235, 13, { color: white });
    cover.box(40, 308, 120, 5, gold);
    cover.text("Index", 40, 357, 23, { bold: true });
    cover.text("PAGE", 572, 357, 10, { ...right, bold: true, color: slate });
    sections.forEach(([section, description], i) => {
        const y = 376 + i * 68;
        const first = starts[i] + 1;
        const last = starts[i + 1] ?? pages.length;
        cover.box(40, y, 532, 1, rule);
        cover.text("0" + (i + 1), 40, y + 28, 13, { bold: true, color: green });
        cover.text(section, 80, y + 28, 16, { bold: true });
        cover.text(description, 80, y + 47, 11, { color: slate });
        cover.text(first === last ? first : first + " - " + last, 572, y + 28, 14, { ...right, bold: true });
        cover.links.push({ y, height: 68, target: starts[i] });
    });
    cover.box(40, 580, 532, 1, rule);
    cover.box(40, 604, 532, 78, blue);
    cover.box(40, 604, 3, 78, gold);
    cover.text("Double-check your numbers", 55, 626, 13, { bold: true });
    cover.text("This report helps you plan your budget, but you're ultimately responsible for your finances.",
        55, 646, 11, { color: slate, width: 502 });
    cover.text("Check the amounts against your pay stubs, bills and bank statements before moving money.",
        55, 663, 11, { color: slate, width: 502 });
    cover.text("All amounts are in Canadian dollars.", 40, 710, 11, { color: slate });
    pages.forEach((page, i) => {
        page.box(40, 739, 532, 1, rule);
        page.text("Your Everyday Budget   ·   " + reportDate, 40, 759, 9, { color: slate });
        page.text("Page " + (i + 1) + " of " + pages.length, 572, 759, 9, { ...right, color: slate });
    });
    return encodeReportPdf(pages);
}

// Page commands contain only ASCII, including hex-encoded text and stencils.
// String offsets therefore equal byte offsets in the PDF cross-reference table.
function encodeReportPdf(pages) {
    const pageId = i => 5 + 2 * i;
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => pageId(i) + " 0 R").join(" ")}] >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
    ];
    pages.forEach(({ content, links }, i) => {
        const annotations = links.map(({ y, height, target }) =>
            `<< /Type /Annot /Subtype /Link /Rect [40 ${792-y-height} 572 ${792-y}] /Border [0 0 0] /Dest [${pageId(target)} 0 R /Fit] >>`);
        objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]
/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Annots [${annotations.join(" ")}]
/Contents ${pageId(i) + 1} 0 R >>`);
        objects.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
    });

    let pdf = "%PDF-1.4\n";
    let xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    objects.forEach((object, i) => {
        xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
        pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    });
    const offset = pdf.length;
    pdf += xref + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
    return new Blob([pdf], { type: "application/pdf" });
}
