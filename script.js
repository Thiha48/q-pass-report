(function() {
    "use strict";
    const APP_VERSION = "v3.0.1";
    const PARTIALS = ["login", "morning", "daily"];
    const MAX_ITEMS = 7;
    const MAX_PROGRESS_ITEMS = 3;

    async function loadPartials() {
        const anchor = document.getElementById("page-choose");
        if (!anchor) return;
        const chunks = await Promise.all(
            PARTIALS.map(async (name) => {
                const url = new URL(`partials/${name}.html`, window.location.href);
                const res = await fetch(url);
                if (!res.ok) {
                    throw new Error(`Failed to load ${url}: ${res.status}`);
                }
                return res.text();
            }),
        );
        for (let i = chunks.length - 1; i >= 0; i--) {
            anchor.insertAdjacentHTML("beforebegin", chunks[i]);
        }
    }

    let pages = {};
    let currentReportContent = "";
    let morningInitialized = false;

    function setGroupError(group, message) {
        if (!group || !message) return;
        group.classList.add("has-error");
        const control = group.querySelector("input, select");
        if (control) control.setAttribute("aria-invalid", "true");
        const err = setNameFieldError(group, document.getElementById("daily-plan-actual-error"), message);
        if (err) err.textContent = message;
    }

    function clearGroupError(group) {
        if (!group) return;
        group.classList.remove("has-error");
        const control = group.querySelector("input, select, textarea");
        if (control) control.removeAttribute("aria-invalid");
        for (let i = 0; i < group.children.length; i++) {
            const c = group.children[i];
            if (c.classList && c.classList.contains("field-error")) {
                c.textContent = "";
                break;
            }
        }
    }

    function setBlockError(el, message) {
        if (!el) return;
        el.textContent = message || "";
        el.classList.toggle("is-visible", !!message);
    }

    function clearBlockError(el) {
        if (!el) return;
        el.textContent = "";
        el.classList.remove("is-visible");
    }

    function setNameFieldError(groupEl, blockEl, message) {
        if (!groupEl || !blockEl || !message) return;
        groupEl.classList.add("has-error");
        const control = groupEl.querySelector("input, select, textarea");
        if (control) control.setAttribute("aria-invalid", "true");
        setBlockError(blockEl, message);
    }

    function clearNameFieldError(groupEl, blockEl) {
        if (!groupEl || !blockEl) return;
        groupEl.classList.remove("has-error");
        const control = groupEl.querySelector("input, select, textarea");
        if (control) control.removeAttribute("aria-invalid");
        clearBlockError(blockEl);
    }

    function clearMorningFormErrors() {
        clearNameFieldError(
            document.getElementById("morning-name-group"),
            document.getElementById("morning-name-error"),
        );
        document
        .querySelectorAll("#page-morning .input-group.has-error")
        .forEach(clearGroupError);
        clearBlockError(document.getElementById("morning-plan-empty-error"));
    }

    function clearDailyFormErrors() {
        clearNameFieldError(
            document.getElementById("daily-name-group"),
            document.getElementById("daily-name-error"),
        );
        document
        .querySelectorAll("#page-daily .input-group.has-error")
        .forEach(clearGroupError);
        clearBlockError(document.getElementById("daily-plan-error"));
        clearBlockError(document.getElementById("daily-plan-actual-error"));
    }

    function showPage(name) {
        Object.values(pages).forEach((p) => {
            if (p) p.classList.remove("is-active");
        });
        const el = pages[name];
        if (el) el.classList.add("is-active");
        syncReportSwitch(
            name === "morning" ? "morning" : name === "daily" ? "daily" : null,
        );
    }

    function syncReportSwitch(active) {
        if (!active) return;
        document.querySelectorAll(".report-switch").forEach((sw) => {
            sw.querySelectorAll(".switch-btn").forEach((btn) => {
                btn.classList.toggle("active", btn.dataset.switch === active);
            });
        });
    }

    function logout() {
        sessionStorage.removeItem("qp_auth");
        const pass = document.getElementById("login-pass");
        if (pass) pass.value = "";
        showPage("login");
    }

    function initMorningIfNeeded() {
        if (morningInitialized) return;
        morningInitialized = true;
        const list = document.getElementById("morning-plan-list");
        if (list && list.children.length === 0) addMorningPlan();
    }

    document.addEventListener("DOMContentLoaded", async function () {
        let partialsLoaded = false;
        try {
            await loadPartials();
            partialsLoaded = true;

            // add app version
            const appVersionEl = document.getElementById("app-version");
            if (appVersionEl) {
                appVersionEl.textContent = APP_VERSION;
            }
        } catch (e) {
            return;
        }

        pages = {
            login: document.getElementById("page-login"),
            choose: document.getElementById("page-choose"),
            morning: document.getElementById("page-morning"),
            daily: document.getElementById("page-daily"),
        };

        if (
            !partialsLoaded ||
            !pages.login ||
            !pages.morning ||
            !pages.daily ||
            !pages.choose
        ) {
            return;
        }

        const y = new Date().getFullYear();
        ["footer-year", "footer-year-choose", "footer-year-morning"].forEach(
            (id) => {
                const el = document.getElementById(id);
                if (el) el.textContent = y;
            },
        );

        if (sessionStorage.getItem("qp_auth") === "1") {
            showPage("choose");
        } else {
            showPage("login");
        }

        addPlanReport();
        addActualReport();
        addNextReport();
        updateProblemState();

        document
        .getElementById("login-form")
        .addEventListener("submit", function (e) {
            e.preventDefault();
            const uG = document.getElementById("login-user-group");
            const pG = document.getElementById("login-pass-group");
            const uErr = document.getElementById("login-user-error");
            const pErr = document.getElementById("login-pass-error");
            const u = document.getElementById("login-user");
            const p = document.getElementById("login-pass");
            clearNameFieldError(uG, uErr);
            clearNameFieldError(pG, pErr);
            let ok = true;
            if (!u.value.trim()) {
                setNameFieldError(uG, uErr, "Please enter a username.");
                ok = false;
            }
            if (!p.value.trim()) {
                setNameFieldError(pG, pErr, "Please enter a password.");
                ok = false;
            }
            if (!ok) return;
            sessionStorage.setItem("qp_auth", "1");
            showPage("choose");
        });

        document
        .getElementById("login-form")
        .addEventListener("input", function (e) {
            if (e.target.id === "login-user") {
                clearNameFieldError(
                    document.getElementById("login-user-group"),
                    document.getElementById("login-user-error"),
                );
            }
            if (e.target.id === "login-pass") {
                clearNameFieldError(
                    document.getElementById("login-pass-group"),
                    document.getElementById("login-pass-error"),
                );
            }
        });

        const pageMorning = document.getElementById("page-morning");
        pageMorning.addEventListener("input", function (e) {
            if (e.target.id === "morning-name") {
                clearNameFieldError(
                document.getElementById("morning-name-group"),
                document.getElementById("morning-name-error"),
                );
            }
            const g = e.target.closest(".input-group");
            if (g) clearGroupError(g);
            clearBlockError(document.getElementById("morning-plan-empty-error"));
        });

        const pageDaily = document.getElementById("page-daily");
        pageDaily.addEventListener("input", function (e) {
            if (e.target.id === "name") {
                clearNameFieldError(
                document.getElementById("daily-name-group"),
                document.getElementById("daily-name-error"),
                );
            }
            const g = e.target.closest(".input-group");
            if (g) clearGroupError(g);
            clearBlockError(document.getElementById("daily-plan-actual-error"));
        });
        pageDaily.addEventListener("change", function (e) {
            const g = e.target.closest(".input-group");
            if (g) clearGroupError(g);
            clearBlockError(document.getElementById("daily-plan-actual-error"));
        });

        document.getElementById("choose-logout").addEventListener("click", logout);
        document
        .querySelectorAll("[data-logout]")
        .forEach((b) => b.addEventListener("click", logout));

        document
        .querySelectorAll("[data-back]")
        .forEach((b) => b.addEventListener("click", () => showPage("choose")));

        document.querySelectorAll(".choose-card").forEach((card) => {
            card.addEventListener("click", () => {
                if (card.dataset.go === "morning") {
                initMorningIfNeeded();
                showPage("morning");
                } else if (card.dataset.go === "daily") {
                showPage("daily");
                }
            });
        });

        document.querySelectorAll("[data-switch]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const t = btn.dataset.switch;
                if (t === "morning") {
                initMorningIfNeeded();
                showPage("morning");
                } else if (t === "daily") {
                showPage("daily");
                }
            });
        });

        document.querySelector(".add-plan").addEventListener("click", (e) => {
            e.preventDefault();
            addPlanReport();
        });
        document.querySelector(".add-actual").addEventListener("click", (e) => {
            e.preventDefault();
            addActualReport();
        });
        document.querySelector(".add-next").addEventListener("click", (e) => {
            e.preventDefault();
            addNextReport();
        });
        document.querySelector(".add-problem").addEventListener("click", (e) => {
            e.preventDefault();
            addProblemReport();
        });

        document
        .querySelector(".add-morning-plan")
        .addEventListener("click", (e) => {
            e.preventDefault();
            addMorningPlan();
        });

        document
        .getElementById("morning-submit")
        .addEventListener("click", onMorningSubmit);
        document.getElementById("submit").addEventListener("click", onDailySubmit);

        document
        .getElementById("confirm-download-btn")
        .addEventListener("click", onConfirmDownload);
        document
        .getElementById("cancel-btn")
        .addEventListener("click", () => toggleModal(false));
        document
        .getElementById("close-modal-x")
        .addEventListener("click", () => toggleModal(false));
    });

    function checkMax(list) {
        return list.children.length >= (list.id === "problems-list" ? MAX_PROGRESS_ITEMS : MAX_ITEMS);
    }

    function bindDatePicker(input) {
        input.addEventListener("click", function () {
            if (typeof this.showPicker === "function") this.showPicker();
        });
    }

    function addMorningPlan() {
        const list = document.getElementById("morning-plan-list");
        if (checkMax(list)) return;

        const isFirst = list.children.length === 0;
        const div = document.createElement("div");
        div.className = "dynamic-row";
        const btnHtml = isFirst ?
            "" :
            `<button type="button" class="remove-item-btn remove" aria-label="Remove"><i class="fas fa-xmark"></i></button>`;
        div.innerHTML = `
        <div class="input-group">
            <input type="text" name="morning-plan[]" placeholder="Plan item" autocomplete="off"/>
            <i class="fas fa-flag icon"></i>
        </div>
        ${btnHtml}
        `;

        if (!isFirst) {
        div.querySelector(".remove").addEventListener("click", function (e) {
            e.preventDefault();
            div.remove();
        });
        }

        list.appendChild(div);
    }

    function addPlanReport() {
        const list = document.getElementById("plan-list");
        if (checkMax(list)) return;

        const isFirst = list.children.length === 0;
        const div = document.createElement("div");
        div.className = "dynamic-row";
        const btnHtml = isFirst ?
            "" :
            `<button type="button" class="remove-item-btn remove" aria-label="Remove"><i class="fas fa-xmark"></i></button>`;
        div.innerHTML = `
        <div class="input-group">
            <input type="text" name="plan[]" placeholder="Plan item" autocomplete="off"/>
            <i class="fas fa-flag icon"></i>
        </div>
        ${btnHtml}
        `;

        if (!isFirst) {
            div.querySelector(".remove").addEventListener("click", function(e) {
                e.preventDefault();
                div.remove();
            });
        }

        list.appendChild(div);
    }

    function addNextReport() {
        const list = document.getElementById("next-list");
        if (checkMax(list)) return;

        const isFirst = list.children.length === 0;
        const div = document.createElement("div");
        div.className = "dynamic-row";
        const btnHtml = isFirst ?
            "" :
            `<button type="button" class="remove-item-btn remove" aria-label="Remove"><i class="fas fa-xmark"></i></button>`;
        div.innerHTML = `
        <div class="input-group">
            <input type="text" name="next[]" placeholder="Next step" autocomplete="off"/>
            <i class="fas fa-arrow-right icon"></i>
        </div>
        ${btnHtml}
        `;

        if (!isFirst) {
            div.querySelector(".remove").addEventListener("click", function(e) {
                e.preventDefault();
                div.remove();
            });
        }

        list.appendChild(div);
    }

    function addProblemReport() {
        const list = document.getElementById("problems-list");
        if (checkMax(list)) return;

        const div = document.createElement("div");
        div.className = "dynamic-row";
        div.innerHTML = `
        <div class="input-group">
            <input type="text" name="problem[]" placeholder="Problem description" autocomplete="off"/>
            <i class="fas fa-bug icon"></i>
        </div>
        <button type="button" class="remove-item-btn remove" aria-label="Remove"><i class="fas fa-xmark"></i></button>
        `;

        div.querySelector(".remove").addEventListener("click", function(e) {
            e.preventDefault();
            div.remove();
            updateProblemState();
        });

        list.appendChild(div);
        updateProblemState();
    }

    function updateProblemState() {
        const list = document.getElementById("problems-list");
        const emptyMsg = document.getElementById("no-problems-msg");
        if (!emptyMsg) return;
        emptyMsg.style.display =
            list.children.length === 0 ? "inline-flex" : "none";
    }

    function addActualReport() {
        const list = document.getElementById("actuals-list");
        if (checkMax(list)) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        const todayStr = `${year}-${month}-${day}`;
        const isFirst = list.children.length === 0;
        const div = document.createElement("div");
        div.className = "actual-block";
        const btnHtml = isFirst ?
            "" :
            `<button type="button" class="actual-remove-btn remove" title="Remove task" aria-label="Remove task"><span class="actual-remove-btn-inner" aria-hidden="true"><i class="fas fa-xmark"></i></span></button>`;

        div.innerHTML = `
        <div class="actual-header-row">
            <div class="actual-header" id="actual-header">
                <div class="input-group full-width">
                    <input type="text" name="title[]" placeholder="Task title" autocomplete="off"/>
                    <i class="fas fa-heading icon"></i>
                </div>
            </div>
            ${btnHtml}
        </div>
        <div class="input-grid">
            <div class="input-group">
                <input type="text" name="branch[]" placeholder="Branch" autocomplete="off"/>
                <i class="fas fa-code-branch icon"></i>
            </div>
            <div class="input-group">
                <input type="date" name="deadline[]" min="${todayStr}" autocomplete="off"/>
                <i class="fas fa-calendar icon"></i>
            </div>
            <div class="input-group">
                <select name="status[]" class="status-select">
                    <option value="in-progress">In progress</option>
                    <option value="complete">Complete</option>
                </select>
                <i class="fas fa-spinner icon"></i>
            </div>
            <div class="input-group progress-container">
                <input type="text" name="progress[]" placeholder="Progress (%)" autocomplete="off"/>
                <i class="fas fa-percent icon"></i>
            </div>
        </div>
        `;

        if (!isFirst) {
            div.querySelector(".actual-remove-btn")
                .addEventListener("click", function(e) {
                    e.preventDefault();
                    div.remove();
                });
        }

        const deadlineInput = div.querySelector('input[name="deadline[]"]');
        if (deadlineInput) bindDatePicker(deadlineInput);

        list.appendChild(div);
    }

    function buildMorningReportString() {
        const nameEl = document.getElementById("morning-name");
        const name = nameEl ? nameEl.value.trim() : "";
        const planInputs = document.querySelectorAll(
            'input[name="morning-plan[]"]',
        );

        let content = "";
        content += `■ ${name}\n`;
        content += `Plan\n`;
        planInputs.forEach((input) => {
            const val = input.value.trim();
            if (val) content += `    - ${val}\n`;
        });
        return content;
    }

    function onMorningSubmit() {
        clearMorningFormErrors();
        const nameEl = document.getElementById("morning-name");
        const name = nameEl ? nameEl.value.trim() : "";
        const planInputs = document.querySelectorAll(
            'input[name="morning-plan[]"]',
        );
        const hasValue = (inputs) =>
        Array.from(inputs).some((input) => input.value.trim() !== "");

        if (!name) {
            setNameFieldError(
                document.getElementById("morning-name-group"),
                document.getElementById("morning-name-error"),
                "Please enter a reporter name.",
            );
            return;
        }
        if (!hasValue(planInputs)) {
            const planList = document.getElementById("morning-plan-list");
            const groups = planList.querySelectorAll(".input-group");
            for (let i = 0; i < groups.length; i++) {
                setNameFieldError(groups[i], document.getElementById("morning-plan-empty-error"), "Add at least one plan item with text.");
            }
            return;
        }

        currentReportContent = buildMorningReportString();
        document.getElementById("modal-preview-content").textContent =
        currentReportContent;
        toggleModal(true);
    }

    function onDailySubmit() {
        clearDailyFormErrors();
        const name = document.querySelector('input[name="name"]');
        const planInputs = document.querySelectorAll('input[name="plan[]"]');
        const titleInputs = document.querySelectorAll('input[name="title[]"]');
        const statusInputs = document.querySelectorAll('select[name="status[]"]');
        const progressInputs = document.querySelectorAll(
            'input[name="progress[]"]',
        );
        const nextInputs = document.querySelectorAll('input[name="next[]"]');
        const hasValue = (inputs) =>
        Array.from(inputs).some((input) => input.value.trim() !== "");

        if (!name.value.trim()) {
            setNameFieldError(
                document.getElementById("daily-name-group"),
                document.getElementById("daily-name-error"),
                "Please enter a reporter name.",
            );
            return;
        }

        if (!hasValue(planInputs)) {
            const planList = document.getElementById("plan-list");
            const groups = planList.querySelectorAll(".input-group");
            for (let i = 0; i < groups.length; i++) {
                setNameFieldError(groups[i], document.getElementById("daily-plan-error"), "Add at least one plan item with text.");
            };
            return;
        }

        if (!hasValue(titleInputs)) {
            const actualList = document.getElementById("actual-header");
            const groups = actualList.querySelectorAll(".input-group");
            for (let i = 0; i < groups.length; i++) {
                setNameFieldError(groups[i], document.getElementById("daily-plan-actual-error"), "Add at least one actual task title with text.");
            };
            return;
        };

        for (let i = 0; i < progressInputs.length; i++) {
            const progressVal = progressInputs[i].value.trim();
            const statusVal = statusInputs[i].value;
            const progressGroup = progressInputs[i].closest(".input-group");
            const statusGroup = statusInputs[i].closest(".input-group");

            if (progressVal === "") {
                setGroupError(
                    progressGroup,
                    `Progress is required`,
                );
                return;
            }

            const progressNum = Number(progressVal);
            if (isNaN(progressNum) || progressNum < 0 || progressNum > 100) {
                setGroupError(
                    progressGroup,
                    `Progress must be a number from 0 to 100`,
                );
                return;
            }

            if (statusVal === "in-progress" && progressNum === 100) {
                setGroupError(
                    statusGroup,
                    `Set status to Complete when progress is 100%.`,
                );
                return;
            }

            if (statusVal === "complete" && progressNum < 100) {
                setGroupError(
                    statusGroup,
                    `Use In progress until progress reaches 100%.`,
                );
                return;
            }
        }

        if (!hasValue(nextInputs)) {
            const nextList = document.getElementById("next-list");
            const groups = nextList.querySelectorAll(".input-group");
            for (let i = 0; i < groups.length; i++) {
                setNameFieldError(groups[i], document.getElementById("daily-next-error"), "Add at least one next item with text.");
            };
            return;
        }

        currentReportContent = buildReportString();
        document.getElementById("modal-preview-content").textContent =
        currentReportContent;
        toggleModal(true);
    }

    function buildReportString() {
        const name = document.querySelector('input[name="name"]');
        const planInputs = document.querySelectorAll('input[name="plan[]"]');
        const nextInputs = document.querySelectorAll('input[name="next[]"]');
        const problemInputs = document.querySelectorAll('input[name="problem[]"]');
        const titleInputs = document.querySelectorAll('input[name="title[]"]');
        const branchInputs = document.querySelectorAll('input[name="branch[]"]');
        const deadlineInputs = document.querySelectorAll(
            'input[name="deadline[]"]',
        );
        const statusInputs = document.querySelectorAll('select[name="status[]"]');
        const progressInputs = document.querySelectorAll(
            'input[name="progress[]"]',
        );

        let content = "";
        content += `■ ${name.value.trim()}\n`;

        content += `Plan\n`;
        planInputs.forEach((input) => {
            const val = input.value.trim();
            if (val) content += `    - ${val}\n`;
        });

        content += `\nActual\n`;
        titleInputs.forEach((titleInput, index) => {
            const title = titleInput.value.trim();
            if (!title) return;

            content += `    - ${title}\n`;

            const branch = branchInputs[index]?.value?.trim();
            const deadline = deadlineInputs[index]?.value?.trim();
            const status = statusInputs[index]?.value?.trim();
            const progress = progressInputs[index]?.value?.trim();

            if (branch) content += `        ● branch    - ${branch}\n`;
            if (deadline) content += `        ● deadline  - ${deadline}\n`;
            if (status) content += `        ● status    - ${status}\n`;
            if (progress) content += `        ● progress  - ${progress}%\n`;
            content += `\n`;
        });

        content += `Next\n`;
        nextInputs.forEach((input) => {
            const val = input.value.trim();
            if (val) content += `    - ${val}\n`;
        });

        content += `\nProblem\n`;
        let hasProblem = false;
        problemInputs.forEach((input) => {
            const val = input.value.trim();
            if (val) {
                hasProblem = true;
                content += `    - ${val}\n`;
            }
        });
        if (!hasProblem) content += `    - Nothing\n`;

        return content;
    }

    function onConfirmDownload() {
        const blob = new Blob([currentReportContent], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        const dateStr = new Date().toISOString().split("T")[0];
        link.download = `report_${dateStr}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toggleModal(false);
    }

    const modal = document.getElementById("confirm-modal");

    function toggleModal(show) {
        if (!modal) return;
        if (show) modal.classList.add("active");
        else modal.classList.remove("active");
    }
})();
