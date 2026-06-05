(function() {
    "use strict";
    const APP_VERSION = "v3.0.2";
    const PARTIALS = ["login", "morning", "daily"];
    const MAX_ITEMS = 7;
    const MAX_PROGRESS_ITEMS = 3;
    const DATA_VERSION = 1;
    const SS_TOKEN = "qp_token";
    const SS_USERNAME = "qp_username";

    function setAppLoading(active) {
        const el = document.getElementById("app-loading");
        if (el) {
            el.classList.toggle("is-visible", !!active);
            el.setAttribute("aria-hidden", active ? "false" : "true");
        }
        document.body.style.overflow = active ? "hidden" : "";
    }

    function authFetch(input, init) {
        init = init || {};
        const headers = new Headers(init.headers || {});
        const token = sessionStorage.getItem(SS_TOKEN);
        if (token) {
            headers.set("Authorization", "Bearer " + token);
        }
        return fetch(input, Object.assign({}, init, { headers: headers }));
    }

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
    /** @type {"morning"|"daily"} */
    let currentReportKind = "daily";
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
        clearBlockError(document.getElementById("daily-next-error"));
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
        if (name === "morning" || name === "daily") {
            applyStoredUsername();
        }
    }

    function syncReportSwitch(active) {
        if (!active) return;
        document.querySelectorAll(".report-switch").forEach((sw) => {
            sw.querySelectorAll(".switch-btn").forEach((btn) => {
                btn.classList.toggle("active", btn.dataset.switch === active);
            });
        });
    }

    function resetNameEditButton(editBtnId) {
        const editBtn = document.getElementById(editBtnId);
        if (!editBtn) return;
        editBtn.classList.remove("is-active");
        const icon = editBtn.querySelector("i");
        if (icon) icon.className = "fas fa-pen";
        editBtn.title = "Edit name";
        editBtn.setAttribute("aria-label", "Edit name");
    }

    function setNameFieldLocked(nameEl, editBtnId, locked) {
        if (!nameEl) return;
        nameEl.readOnly = locked;
        nameEl.classList.toggle("readonly", locked);
        if (locked) resetNameEditButton(editBtnId);
    }

    function setupNameEditToggle(nameInputId, editBtnId) {
        const nameEl = document.getElementById(nameInputId);
        const editBtn = document.getElementById(editBtnId);
        if (!nameEl || !editBtn) return;

        editBtn.addEventListener("click", function () {
            if (nameEl.readOnly) {
                nameEl.readOnly = false;
                nameEl.classList.remove("readonly");
                nameEl.focus();
                editBtn.classList.add("is-active");
                const icon = editBtn.querySelector("i");
                if (icon) icon.className = "fas fa-check";
                editBtn.title = "Done editing";
                editBtn.setAttribute("aria-label", "Done editing");
            } else {
                setNameFieldLocked(nameEl, editBtnId, true);
            }
        });
    }

    function formatReporterLine(name, location) {
        const trimmedName = String(name || "").trim();
        const trimmedLocation = String(location || "").trim();
        if (!trimmedName) return "";
        if (!trimmedLocation) return `■ ${trimmedName}`;
        return `■ ${trimmedName}【${trimmedLocation}】`;
    }

    function applyStoredUsername() {
        const username = sessionStorage.getItem(SS_USERNAME);
        const morningName = document.getElementById("morning-name");
        const dailyName = document.querySelector('input[name="name"]');

        if (username) {
            if (morningName) {
                morningName.value = username;
                setNameFieldLocked(morningName, "morning-name-edit", true);
            }
            if (dailyName) {
                dailyName.value = username;
                setNameFieldLocked(dailyName, "daily-name-edit", true);
            }
        } else {
            if (morningName) setNameFieldLocked(morningName, "morning-name-edit", false);
            if (dailyName) setNameFieldLocked(dailyName, "daily-name-edit", false);
        }
    }

        document.addEventListener('click', function(e) {
            const label = e.target.closest('.location-toggle-group .toggle-btn');
            if (!label) return;

            e.preventDefault(); 

            const radio = label.previousElementSibling; 
            if (radio && radio.type === 'radio') {
                radio.checked = true;
            }
        });

    function resetReportForms() {
        clearMorningFormErrors();
        clearDailyFormErrors();

        const morningName = document.getElementById("morning-name");
        if (morningName) morningName.value = "";
        resetNameEditButton("morning-name-edit");

        const morningDefaultRadio = document.getElementById("morning-office");
        if (morningDefaultRadio) morningDefaultRadio.checked = true;

        const morningList = document.getElementById("morning-plan-list");
        if (morningList) {
            morningList.innerHTML = "";
            addMorningPlan();
        }
        morningInitialized = true;

        const dailyName = document.querySelector('input[name="name"]');
        if (dailyName) dailyName.value = "";
        resetNameEditButton("daily-name-edit");

        const dailyDefaultRadio = document.getElementById("daily-office");
        if (dailyDefaultRadio) dailyDefaultRadio.checked = true;

        const planList = document.getElementById("plan-list");
        if (planList) {
            planList.innerHTML = "";
            addPlanReport();
        }
        const actualsList = document.getElementById("actuals-list");
        if (actualsList) {
            actualsList.innerHTML = "";
            addActualReport();
        }
        const nextList = document.getElementById("next-list");
        if (nextList) {
            nextList.innerHTML = "";
            addNextReport();
        }
        const probList = document.getElementById("problems-list");
        if (probList) {
            probList.innerHTML = "";
            updateProblemState();
        }

        currentReportContent = "";
        toggleModal(false);
        applyStoredUsername();
    }

    function logout() {
        sessionStorage.removeItem(SS_TOKEN);
        sessionStorage.removeItem(SS_USERNAME);
        const pass = document.getElementById("login-pass");
        if (pass) pass.value = "";
        resetReportForms();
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

        if (sessionStorage.getItem(SS_TOKEN)) {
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
            (async function login() {
                setAppLoading(true);
                try {
                    const res = await fetch("/api/login", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            username: u.value.trim(),
                            password: p.value,
                        }),
                    });
                    const data = await res.json().catch(function () {
                        return {};
                    });
                    if (!res.ok || !data.ok || !data.token) {
                        const msg =
                            (data && data.error) ||
                            (res.status === 401
                                ? "Invalid username or password."
                                : "Login failed.");
                        setNameFieldError(uG, uErr, msg);
                        setNameFieldError(pG, pErr, msg);
                        return;
                    }
                    sessionStorage.setItem(SS_TOKEN, data.token);
                    sessionStorage.setItem(SS_USERNAME, data.username);
                    resetReportForms();
                    showPage("choose");
                } catch (err) {
                    alert("Cannot reach server. Use vercel dev for local API.");
                } finally {
                    setAppLoading(false);
                }
            })();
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
        applyStoredUsername();
        setupNameEditToggle("morning-name", "morning-name-edit");
        setupNameEditToggle("name", "daily-name-edit");

        pageMorning.addEventListener("input", function (e) {
            if (e.target.id === "morning-name") {
                clearNameFieldError(
                document.getElementById("morning-name-group"),
                document.getElementById("morning-name-error"),
                );
            }

            if (e.target.closest("#morning-plan-list")) {
                document
                    .querySelectorAll("#morning-plan-list .input-group")
                    .forEach(clearGroupError);
                clearBlockError(
                    document.getElementById("morning-plan-empty-error"),
                );
            } else {
                const g = e.target.closest(".input-group");
                if (g) clearGroupError(g);
            }
        });

        pageMorning.addEventListener("change", function (e) {
            if (e.target.name === "morning-location") {
                clearNameFieldError(
                    document.getElementById("morning-location-group"),
                );
            }
        });

        const pageDaily = document.getElementById("page-daily");
        pageDaily.addEventListener("input", function (e) {
            if (e.target.id === "name") {
                clearNameFieldError(
                document.getElementById("daily-name-group"),
                document.getElementById("daily-name-error"),
                );
            }
            const actualBlock = e.target.closest(".actual-block");
            if (actualBlock) {
                actualBlock
                    .querySelectorAll(".input-group")
                    .forEach(clearGroupError);
                clearBlockError(
                    document.getElementById("daily-plan-actual-error"),
                );
            } else {
                const g = e.target.closest(".input-group");
                if (g) clearGroupError(g);
                clearBlockError(
                    document.getElementById("daily-plan-actual-error"),
                );
            }

            if (e.target.closest("#plan-list")) {
                clearBlockError(document.getElementById("daily-plan-error"));
                document
                    .querySelectorAll("#plan-list .input-group")
                    .forEach(clearGroupError);
            }
            if (e.target.closest("#next-list")) {
                clearBlockError(document.getElementById("daily-next-error"));
                document
                    .querySelectorAll("#next-list .input-group")
                    .forEach(clearGroupError);
            }
        });
        pageDaily.addEventListener("change", function (e) {
            const actualBlock = e.target.closest(".actual-block");

            if (e.target.name === "daily-location") {
                clearNameFieldError(
                    document.getElementById("daily-location-group"),
                );
            }

            if (actualBlock) {
                actualBlock
                    .querySelectorAll(".input-group")
                    .forEach(clearGroupError);
                clearBlockError(
                    document.getElementById("daily-plan-actual-error"),
                );
            } else {
                const g = e.target.closest(".input-group");
                if (g) clearGroupError(g);
                clearBlockError(
                    document.getElementById("daily-plan-actual-error"),
                );
            }

            if (e.target.closest("#plan-list")) {
                clearBlockError(document.getElementById("daily-plan-error"));
                document
                    .querySelectorAll("#plan-list .input-group")
                    .forEach(clearGroupError);
            }
            if (e.target.closest("#next-list")) {
                clearBlockError(document.getElementById("daily-next-error"));
                document
                    .querySelectorAll("#next-list .input-group")
                    .forEach(clearGroupError);
            }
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
            .getElementById("morning-get-data")
            .addEventListener("click", onMorningGetData);
        document
            .getElementById("daily-get-data")
            .addEventListener("click", onDailyGetData);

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

    function collectMorningFormData() {
        const nameEl = document.getElementById("morning-name");
        const name = nameEl ? nameEl.value : "";
        const location = document.querySelector('input[name="morning-location"]:checked')?.value || "Office";

        const plans = Array.from(
            document.querySelectorAll('input[name="morning-plan[]"]'),
        ).map((input) => input.value);
        return { v: DATA_VERSION, name, location, plans };
    }

    function collectDailyFormData() {
        const nameEl = document.querySelector('input[name="name"]');
        const name = nameEl ? nameEl.value : "";
        const location = document.querySelector('input[name="daily-location"]:checked')?.value || "Office";

        const plans = Array.from(
            document.querySelectorAll('input[name="plan[]"]'),
        ).map((input) => input.value);
        const actuals = Array.from(
            document.querySelectorAll("#actuals-list .actual-block"),
        ).map((block) => ({
            title: block.querySelector('input[name="title[]"]')?.value ?? "",
            branch: block.querySelector('input[name="branch[]"]')?.value ?? "",
            deadline: block.querySelector('input[name="deadline[]"]')?.value ?? "",
            status: block.querySelector('select[name="status[]"]')?.value ??
                "in-progress",
            progress: block.querySelector('input[name="progress[]"]')?.value ?? "",
        }));
        const next = Array.from(
            document.querySelectorAll('input[name="next[]"]'),
        ).map((input) => input.value);
        const problems = Array.from(
            document.querySelectorAll('input[name="problem[]"]'),
        ).map((input) => input.value);
        return { v: DATA_VERSION, name, location, plans, actuals, next, problems };
    }

    function applyMorningFormData(data) {
        if (!data || data.v !== DATA_VERSION) return false;
        const nameEl = document.getElementById("morning-name");
        if (nameEl) nameEl.value = typeof data.name === "string" ? data.name : "";
        const locationEl = document.querySelector('input[name="morning-location"]:checked');
        if (locationEl) {
            locationEl.value = data.location;
        }
        if (sessionStorage.getItem(SS_USERNAME)) {
            setNameFieldLocked(nameEl, "morning-name-edit", true);
        }
        const list = document.getElementById("morning-plan-list");
        if (!list) return false;
        list.innerHTML = "";
        const plans = Array.isArray(data.plans) ? data.plans : [];
        const n = Math.max(1, plans.length);
        for (let i = 0; i < n; i++) addMorningPlan();
        list.querySelectorAll('input[name="morning-plan[]"]').forEach(
            (input, i) => {
                if (plans[i] != null) input.value = String(plans[i]);
            },
        );
        return true;
    }

    function applyDailyFormData(data) {
        if (!data || data.v !== DATA_VERSION) return false;
        const nameEl = document.querySelector('input[name="name"]');
        if (nameEl) nameEl.value = typeof data.name === "string" ? data.name : "";
        const locationEl = document.querySelector('input[name="daily-location"]:checked');
        
        if (locationEl) {
            locationEl.value = data.location;
        }
        if (sessionStorage.getItem(SS_USERNAME)) {
            setNameFieldLocked(nameEl, "daily-name-edit", true);
        }

        const planList = document.getElementById("plan-list");
        if (planList) {
            planList.innerHTML = "";
            const plans = Array.isArray(data.plans) ? data.plans : [];
            const pn = Math.max(1, plans.length);
            for (let i = 0; i < pn; i++) addPlanReport();
            planList.querySelectorAll('input[name="plan[]"]').forEach(
                (input, i) => {
                    if (plans[i] != null) input.value = String(plans[i]);
                },
            );
        }

        const actualsList = document.getElementById("actuals-list");
        if (actualsList) {
            actualsList.innerHTML = "";
            const actuals = Array.isArray(data.actuals) ? data.actuals : [];
            const an = Math.max(1, actuals.length);
            for (let i = 0; i < an; i++) addActualReport();
            const blocks = actualsList.querySelectorAll(".actual-block");
            actuals.forEach((a, i) => {
                const block = blocks[i];
                if (!block || !a) return;
                const title = block.querySelector('input[name="title[]"]');
                const branch = block.querySelector('input[name="branch[]"]');
                const deadline = block.querySelector('input[name="deadline[]"]');
                const status = block.querySelector('select[name="status[]"]');
                const progress = block.querySelector('input[name="progress[]"]');
                if (title) title.value = a.title != null ? String(a.title) : "";
                if (branch) branch.value = a.branch != null ? String(a.branch) : "";
                if (deadline) {
                    deadline.value = a.deadline != null ? String(a.deadline) : "";
                    deadline.removeAttribute("min");
                }
                if (status &&
                    (a.status === "in-progress" || a.status === "complete")) {
                    status.value = a.status;
                }
                if (progress) {
                    progress.value = a.progress != null ? String(a.progress) : "";
                }
            });
        }

        const nextList = document.getElementById("next-list");
        if (nextList) {
            nextList.innerHTML = "";
            const next = Array.isArray(data.next) ? data.next : [];
            const nn = Math.max(1, next.length);
            for (let i = 0; i < nn; i++) addNextReport();
            nextList.querySelectorAll('input[name="next[]"]').forEach(
                (input, i) => {
                    if (next[i] != null) input.value = String(next[i]);
                },
            );
        }

        const probList = document.getElementById("problems-list");
        if (probList) {
            probList.innerHTML = "";
            const problems = Array.isArray(data.problems) ? data.problems : [];
            problems.forEach((text) => {
                const t = String(text ?? "").trim();
                if (!t) return;
                addProblemReport();
                const inputs = probList.querySelectorAll(
                    'input[name="problem[]"]',
                );
                const last = inputs[inputs.length - 1];
                if (last) last.value = t;
            });
            updateProblemState();
        }

        return true;
    }

    async function onMorningGetData() {
        clearMorningFormErrors();
        if (!sessionStorage.getItem(SS_TOKEN)) {
            window.alert("Log in to load your morning report from the server.");
            return;
        }
        setAppLoading(true);
        try {
            const res = await authFetch("/api/morning-report");
            const payload = await res.json().catch(() => ({}));
            if (res.status === 401) {
                window.alert(
                    "Please log in again to load your morning report from the server.",
                );
                return;
            }
            if (res.status === 404) {
                window.alert("No morning report saved on the server yet.");
                return;
            }
            if (res.ok && payload.ok && payload.data) {
                if (applyMorningFormData(payload.data)) return;
                window.alert("Saved data could not be loaded.");
                return;
            }
            window.alert("Could not load data from the server.");
        } catch (e) {
            window.alert("Could not load data from the server.");
        } finally {
            setAppLoading(false);
        }
    }

    async function onDailyGetData() {
        clearDailyFormErrors();
        if (!sessionStorage.getItem(SS_TOKEN)) {
            window.alert("Log in to load your daily report from the server.");
            return;
        }
        setAppLoading(true);
        try {
            const res = await authFetch("/api/daily-report");
            const payload = await res.json().catch(() => ({}));
            if (res.status === 401) {
                window.alert(
                    "Please log in again to load your daily report from the server.",
                );
                return;
            }
            if (res.status === 404) {
                window.alert("No daily report saved on the server yet.");
                return;
            }
            if (res.ok && payload.ok && payload.data) {
                if (applyDailyFormData(payload.data)) return;
                window.alert("Saved data could not be loaded.");
                return;
            }
            window.alert("Could not load data from the server.");
        } catch (e) {
            window.alert("Could not load data from the server.");
        } finally {
            setAppLoading(false);
        }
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
            <div class="actual-header">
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
        const location = document.querySelector('input[name="morning-location"]:checked')?.value || "Office";
        const planInputs = document.querySelectorAll(
            'input[name="morning-plan[]"]',
        );

        let content = "";
        content += `${formatReporterLine(name, location)}\n`;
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
        const location = document.querySelector('input[name="morning-location"]:checked')?.value || "Office";
        const planInputs = document.querySelectorAll(
            'input[name="morning-plan[]"]',
        );
        const NameGroup = document.getElementById("morning-name-group");
        const NameError = document.getElementById("morning-name-error");
        const LocationGroup = document.getElementById("morning-location-group");
        const PlanError = document.getElementById("morning-plan-empty-error");

        const isValidName = validateName(name, NameGroup, NameError);
        if (!isValidName) return;
        const isValidPlan = validateItems(planInputs, PlanError, "Add at least one plan item with text.");
        if (!isValidPlan) return;

        currentReportKind = "morning";
        currentReportContent = buildMorningReportString();
        document.getElementById("modal-preview-content").textContent =
        currentReportContent;
        toggleModal(true);
    }

    function onDailySubmit() {
        clearDailyFormErrors();
        const nameEl = document.querySelector('input[name="name"]');
        const name = nameEl ? nameEl.value.trim() : "";
        const location = document.querySelector('input[name="daily-location"]:checked')?.value || "Office";
        const planInputs = document.querySelectorAll('input[name="plan[]"]');
        const titleInputs = document.querySelectorAll('input[name="title[]"]');
        const statusInputs = document.querySelectorAll('select[name="status[]"]');
        const progressInputs = document.querySelectorAll(
            'input[name="progress[]"]',
        );
        const nextInputs = document.querySelectorAll('input[name="next[]"]');
        const NameGroup = document.getElementById("daily-name-group");
        const NameError = document.getElementById("daily-name-error");
        const LocationGroup = document.getElementById("daily-location-group");
        const PlanError = document.getElementById("daily-plan-error");
        const TitleError = document.getElementById("daily-plan-actual-error");
        const NextError = document.getElementById("daily-next-error");

        const isValidName = validateName(name, NameGroup, NameError);
        if (!isValidName) return;

        const isValidPlan = validateItems(planInputs, PlanError, "Add at least one plan item with text.");
        if (!isValidPlan) return;

        const isValidTitle = validateItems(titleInputs, TitleError, "Please enter a title for each task.");
        if (!isValidTitle) return;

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

        const isValidNext = validateItems(nextInputs, NextError, "Add at least one next item with text.");
        if (!isValidNext) return;

        currentReportKind = "daily";
        currentReportContent = buildReportString();
        document.getElementById("modal-preview-content").textContent =
        currentReportContent;
        toggleModal(true);
    }

    function validateName(name, nameGroup, nameError) {
        if (!name) {
            setNameFieldError(
                nameGroup,
                nameError,
                "Please enter a reporter name.",
            );
            return false;
        }
        return true;
    }

    function validateItems(
        inputs,
        error,
        message
    ) {
        for (let i = 0; i < inputs.length; i++) {
            if (!inputs[i].value.trim()) {
                const group = inputs[i].closest(".input-group");
                setNameFieldError(
                    group,
                    error,
                    message,
                );
                return false;
            }
        }
        return true;
    }

    function buildReportString() {
        const name = document.querySelector('input[name="name"]');
        const location = document.querySelector('input[name="daily-location"]:checked')?.value || "Office";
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
        content += `${formatReporterLine(name ? name.value.trim() : "", location)}\n`;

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

    async function onConfirmDownload() {
        const doDownload = () => {
            const blob = new Blob([currentReportContent], { type: "text/plain" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            const dateStr = new Date().toISOString().split("T")[0];
            const base =
                currentReportKind === "morning" ? "morning-report" : "report";
            link.download = `${base}_${dateStr}.txt`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            toggleModal(false);
        };

        if (currentReportKind === "morning" && sessionStorage.getItem(SS_TOKEN)) {
            setAppLoading(true);
            try {
                const res = await authFetch("/api/morning-report", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(collectMorningFormData()),
                });
                const data = await res.json().catch(() => ({}));
                if (!data.ok) {
                    window.alert(
                        data.error ||
                            "Could not save morning report to the server.",
                    );
                    return;
                }
                doDownload();
            } catch (e) {
                window.alert("Could not save morning report to the server.");
            } finally {
                setAppLoading(false);
            }
            return;
        }

        if (currentReportKind === "daily" && sessionStorage.getItem(SS_TOKEN)) {
            setAppLoading(true);
            try {
                const res = await authFetch("/api/daily-report", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(collectDailyFormData()),
                });
                const data = await res.json().catch(() => ({}));
                if (!data.ok) {
                    window.alert(
                        data.error ||
                            "Could not save daily report to the server.",
                    );
                    return;
                }
                doDownload();
            } catch (e) {
                window.alert("Could not save daily report to the server.");
            } finally {
                setAppLoading(false);
            }
            return;
        }

        doDownload();
    }

    const modal = document.getElementById("confirm-modal");

    function toggleModal(show) {
        if (!modal) return;
        if (show) modal.classList.add("active");
        else modal.classList.remove("active");
    }
})();
