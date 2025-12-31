document.addEventListener('DOMContentLoaded', function() {
    addPlanReport();
    addActualReport();
    addNextReport();

    // Set footer year
    document.getElementById('footer-year').textContent = "© " + new Date().getFullYear();
});
document.querySelector('.add-plan').addEventListener('click', function(e) {
    e.preventDefault();
    addPlanReport();
});

document.querySelector('.add-actual').addEventListener('click', function(e) {
    e.preventDefault();
    addActualReport();
});

document.querySelector('.add-next').addEventListener('click', function(e) {
    e.preventDefault();
    addNextReport();
});

document.querySelector('.add-problem').addEventListener('click', function(e) {
    e.preventDefault();
    const defaultValue = document.getElementById('problem-title');
    defaultValue.style.display = 'none';

    const problemsList = document.getElementById('problems-list');
    const div = document.createElement('div');
    div.className = 'input-group';
    div.innerHTML = `
        <input type="text" name="problem[]" placeholder=" " autocomplete="off"/>
        <div class="label">Problem</div>
        <button class="close">x</button>
    `;

    if (checkMax(problemsList)) return;
    let closeBtn = div.querySelector('.close');
    closeBtn.addEventListener('click', function(e) {
        e.preventDefault();
        close(problemsList, div);
        if (problemsList.children.length === 0) {
            defaultValue.style.display = 'flex';
        }
    });
    problemsList.appendChild(div);

});

function addPlanReport() {
    const planList = document.getElementById('plan-list');
    const div = document.createElement('div');
    div.className = 'input-group';
    div.innerHTML = `
        <input type="text" name="plan[]" placeholder=" " autocomplete="off"/>
        <div class="label">Plan</div>
        <button class="close">x</button>
    `;

    if (checkMax(planList)) return;

    if (planList.children.length > 0) {
        let closeBtn = div.querySelector('.close');
        closeBtn.addEventListener('click', function(e) {
            e.preventDefault();
            close(planList, div);
        });
    } else {
        div.querySelector('.close').style.display = 'none';
    }
    planList.appendChild(div);
}

function addActualReport() {
    const actualsList = document.getElementById('actuals-list');
    const div = document.createElement('div');
    div.className = 'actual-item';
    const isFirstItem = actualsList.children.length === 0;

    div.innerHTML = `
        <div class="input-group title-group">
            <input type="text" name="title[]" placeholder=" " autocomplete="off"/>
            <div class="label">Title</div>
            <button type="button" class="close">x</button>
        </div>

        <div class="input-group branch-group">
            <input type="text" name="branch[]" placeholder=" " autocomplete="off"/>
            <div class="label">Branch</div>
            <button type="button" class="close">x</button>
        </div>

        <div class="input-group deadline-group">
            <input type="text" name="deadline[]" placeholder=" " autocomplete="off"/>
            <div class="label">Deadline</div>
            <button type="button" class="close">x</button>
        </div>

        <div class="input-group status-group">
            <select name="status[]">
                <option value="in-progress">In Progress</option>
                <option value="complete">Complete</option>
            </select>
        </div>

        <div class="input-group progress-group">
            <input type="text" name="progress[]" placeholder=" " autocomplete="off"/>
            <div class="label">Progress</div>
        </div>
    `;

    if (checkMax(actualsList)) return;

    actualsList.appendChild(div);

    const titleClose = div.querySelector('.title-group .close');
    const branchClose = div.querySelector('.branch-group .close');
    const deadlineClose = div.querySelector('.deadline-group .close');

    // First item → hide all close buttons
    if (isFirstItem) {
        titleClose.style.display = 'none';
        branchClose.style.display = 'none';
        deadlineClose.style.display = 'none';
        return;
    }

    if (actualsList.children.length > 0) div.classList.add('underline');

    // Title close → remove entire item (but keep at least one)
    titleClose.addEventListener('click', function(e) {
        e.preventDefault();
        if (actualsList.children.length > 1) {
            div.remove();
        }
    });

    // Branch close → remove only branch group
    branchClose.addEventListener('click', function(e) {
        e.preventDefault();
        div.querySelector('.branch-group').remove();
    });

    // Deadline close → remove only deadline group
    deadlineClose.addEventListener('click', function(e) {
        e.preventDefault();
        div.querySelector('.deadline-group').remove();
    });
}

function addNextReport() {
    const nextList = document.getElementById('next-list');
    const div = document.createElement('div');
    div.className = 'input-group';
    div.innerHTML = `
        <input type="text" name="next[]" placeholder=" " autocomplete="off"/>
        <div class="label">Next</div>
        <button class="close">x</button>
    `;

    if (checkMax(nextList)) return;

    if (nextList.children.length > 0) {
        let closeBtn = div.querySelector('.close');
        closeBtn.addEventListener('click', function(e) {
            e.preventDefault();
            close(nextList, div);
        });
    } else {
        div.querySelector('.close').style.display = 'none';
    }
    nextList.appendChild(div);
}

function close(list, div) {
    list.removeChild(div);
}

function checkMax(list) {
    if (list.children.length >= 5) {
        return true;
    }
    return false;
}

document.getElementById('submit').addEventListener('click', function() {
    const name = document.querySelector('input[name="name"]');
    const planInputs = document.querySelectorAll('input[name="plan[]"]');
    const titleInputs = document.querySelectorAll('input[name="title[]"]');
    const branchInputs = document.querySelectorAll('input[name="branch[]"]');
    const statusInputs = document.querySelectorAll('select[name="status[]"]');
    const progressInputs = document.querySelectorAll('input[name="progress[]"]');
    const nextInputs = document.querySelectorAll('input[name="next[]"]');
    const problemInputs = document.querySelectorAll('input[name="problem[]"]');

    const hasValue = (inputs) =>
        Array.from(inputs).some(input => input.value.trim() !== '');

    const hasValidProgress = () =>
        Array.from(progressInputs).every(input => {
            const val = input.value.trim();
            if (val === '') return false;

            const num = Number(val);
            return Number.isFinite(num) && num >= 0 && num <= 100;
        });

    if (
        !name.value.trim() ||
        !hasValue(planInputs) ||
        !hasValue(titleInputs) ||
        !hasValue(progressInputs) ||
        !hasValue(nextInputs)
    ) {
        alert('Please fill in all required fields.');
        return;
    }

    if (!hasValidProgress()) {
        alert('Please enter valid progress values (0-100).');
        return;
    }

    generateReport(
        name,
        planInputs,
        titleInputs,
        branchInputs,
        statusInputs,
        progressInputs,
        nextInputs,
        problemInputs
    );
});

function generateReport(
    name,
    planInputs,
    titleInputs,
    branchInputs,
    statusInputs,
    progressInputs,
    nextInputs,
    problemInputs
) {

    let content = '';
    content += `■ ${name.value.trim()}\n`;

    /* ---------- PLAN ---------- */
    content += `Plan\n`;
    planInputs.forEach(input => {
        const val = input.value.trim();
        if (val) {
            content += `    - ${val}\n`;
        }
    });

    /* ---------- ACTUAL ---------- */
    content += `\nActual\n`;
    titleInputs.forEach((titleInput, index) => {
        const title = titleInput.value.trim();
        if (!title) return;

        content += `    - ${title}\n`;

        const branch = branchInputs[index] ? .value.trim();
        const status = statusInputs[index] ? .value.trim();
        const progress = progressInputs[index] ? .value.trim();

        if (branch) {
            content += `        ● branch    - ${branch}\n`;
        }
        if (status) {
            content += `        ● status    - ${status}\n`;
        }
        if (progress) {
            content += `        ● progress  - ${progress}%\n`;
        }

        content += `\n`;
    });

    /* ---------- NEXT ---------- */
    content += `Next\n`;
    nextInputs.forEach(input => {
        const val = input.value.trim();
        if (val) {
            content += `    - ${val}\n`;
        }
    });

    /* ---------- PROBLEM ---------- */
    content += `\nProblem\n`;
    let hasProblem = false;
    problemInputs.forEach(input => {
        const val = input.value.trim();
        if (val) {
            hasProblem = true;
            content += `    - ${val}\n`;
        }
    });
    if (!hasProblem) {
        content += `    - Nothing\n`;
    }

    // Create a Blob (Binary Large Object) of the text
    const blob = new Blob([content], {
        type: "text/plain"
    });
    const url = URL.createObjectURL(blob);

    // Create a hidden link and "click" it to trigger download
    const link = document.createElement("a");
    link.href = url;
    link.download = "report.txt";
    document.body.appendChild(link);
    link.click();

    // Cleanup
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};