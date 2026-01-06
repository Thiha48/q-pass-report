document.addEventListener('DOMContentLoaded', function() {
    // Initial Items
    addPlanReport();
    addActualReport();
    addNextReport();
    updateProblemState();

    // Set footer year
    document.getElementById('footer-year').textContent = new Date().getFullYear();
});

// Event Listeners for Adding Items
document.querySelector('.add-plan').addEventListener('click', (e) => { e.preventDefault(); addPlanReport(); });
document.querySelector('.add-actual').addEventListener('click', (e) => { e.preventDefault(); addActualReport(); });
document.querySelector('.add-next').addEventListener('click', (e) => { e.preventDefault(); addNextReport(); });
document.querySelector('.add-problem').addEventListener('click', (e) => { e.preventDefault(); addProblemReport(); });

// --- HELPER FUNCTIONS ---

function checkMax(list) {
    if (list.children.length >= 5) {
        return true;
    }
    return false;
}

// 1. Plan Report Logic
function addPlanReport() {
    const list = document.getElementById('plan-list');
    if (checkMax(list)) return;

    const isFirst = list.children.length === 0;
    const div = document.createElement('div');
    div.className = 'dynamic-item input-wrapper floating-label';
    const btnHtml = isFirst ? '' : `<button class="btn-icon remove"><i class="fa-solid fa-xmark"></i></button>`;
    div.innerHTML = `
        <input type="text" name="plan[]" placeholder=" " autocomplete="off"/>
        <label>Plan Item</label>
        ${btnHtml}
    `;

    // Remove button logic
    if (!isFirst) {
        div.querySelector('.remove').addEventListener('click', function(e) {
            e.preventDefault();
            div.remove();
        });
    }

    list.appendChild(div);
}

// 2. Next Report Logic (Similar to Plan)
function addNextReport() {
    const list = document.getElementById('next-list');
    if (checkMax(list)) return;

    const isFirst = list.children.length === 0;
    const div = document.createElement('div');
    div.className = 'dynamic-item input-wrapper floating-label';
    const btnHtml = isFirst ? '' : `<button class="btn-icon remove"><i class="fa-solid fa-xmark"></i></button>`;
    div.innerHTML = `
        <input type="text" name="next[]" placeholder=" " autocomplete="off"/>
        <label>Next Step</label>
        ${btnHtml}
    `;

    if (!isFirst) {
        div.querySelector('.remove').addEventListener('click', function(e) {
            e.preventDefault();
            div.remove();
        });
    }

    list.appendChild(div);
}

// 3. Problem Report Logic
function addProblemReport() {
    const list = document.getElementById('problems-list');
    if (checkMax(list)) return;

    const div = document.createElement('div');
    div.className = 'dynamic-item input-wrapper floating-label';
    div.innerHTML = `
        <input type="text" name="problem[]" placeholder=" " autocomplete="off"/>
        <label>Problem Description</label>
        <button class="btn-icon remove"><i class="fa-solid fa-xmark"></i></button>
    `;

    div.querySelector('.remove').addEventListener('click', function(e) {
        e.preventDefault();
        div.remove();
        updateProblemState();
    });

    list.appendChild(div);
    updateProblemState();
}

function updateProblemState() {
    const list = document.getElementById('problems-list');
    const emptyMsg = document.getElementById('no-problems-msg');
    
    if (list.children.length === 0) {
        emptyMsg.style.display = 'block';
    } else {
        emptyMsg.style.display = 'none';
    }
}

// 4. Actual Report Logic (Complex Grid)
function addActualReport() {
    const list = document.getElementById('actuals-list');
    if (checkMax(list)) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    const isFirst = list.children.length === 0;
    const div = document.createElement('div');
    div.className = 'actual-item';
    const btnHtml = isFirst ? '' : `<button class="actual-remove-btn" title="Remove Task"><i class="fa-solid fa-xmark"></i></button>`;
    
    // Using a cleaner grid layout
    div.innerHTML = `
        ${btnHtml}
        
        <div class="actual-header">
            <div class="input-wrapper floating-label" style="width: 100%;">
                <input type="text" name="title[]" placeholder=" " autocomplete="off"/>
                <label>Task Title</label>
            </div>
        </div>

        <div class="actual-grid">
            <div class="input-wrapper floating-label">
                <input type="text" name="branch[]" placeholder=" " autocomplete="off"/>
                <label>Branch</label>
            </div>
            <div class="input-wrapper floating-label">
                <input type="date" name="deadline[]" min="${todayStr}" placeholder=" " autocomplete="off" onclick="this.showPicker()"/>
                <label>Deadline</label>
            </div>
            <div class="input-wrapper">
                <select name="status[]" style="height: 100%;">
                    <option value="in-progress">In Progress</option>
                    <option value="complete">Complete</option>
                </select>
            </div>
            <div class="input-wrapper floating-label">
                <input type="text" name="progress[]" placeholder=" " autocomplete="off"/>
                <label>Progress (%)</label>
            </div>
        </div>
    `;

    if (!isFirst) {
        div.querySelector('.actual-remove-btn').addEventListener('click', function(e) {
            e.preventDefault();
            div.remove();
        });
    }

    list.appendChild(div);
}

// // Global variable to store the generated text temporarily
let currentReportContent = ""; 

// 1. Initial Submit Click - Opens Modal
document.getElementById('submit').addEventListener('click', function() {
    const name = document.querySelector('input[name="name"]');
    
    // Collect Inputs
    const planInputs = document.querySelectorAll('input[name="plan[]"]');
    const titleInputs = document.querySelectorAll('input[name="title[]"]');
    const statusInputs = document.querySelectorAll('select[name="status[]"]');
    const progressInputs = document.querySelectorAll('input[name="progress[]"]');
    
    // Basic Validation
    const hasValue = (inputs) => Array.from(inputs).some(input => input.value.trim() !== '');

    if (!name.value.trim()) {
        alert('Please enter a Reporter Name.');
        return;
    }
    
    if (!hasValue(planInputs) && !hasValue(titleInputs)) {
        alert('Please fill in at least one Plan or Actual item.');
        return;
    }

    for (let i = 0; i < progressInputs.length; i++) {
        const progressVal = progressInputs[i].value.trim();
        const statusVal = statusInputs[i].value;

        if (progressVal !== '') {
            const progressNum = Number(progressVal);

            if (isNaN(progressNum) || progressNum < 0 || progressNum > 100) {
                alert(`Error in Actual Row ${i + 1}: Progress must be a number between 0 and 100.`);
                return;
            }

            if (statusVal === 'in-progress' && progressNum === 100) {
                alert(`Error in Actual Row ${i + 1}: Status cannot be "In Progress" if progress is 100%. Please change status to "Complete".`);
                return;
            }

            if (statusVal === 'complete' && progressNum < 100) {
                alert(`Error in Actual Row ${i + 1}: Status cannot be "Complete" if progress is less than 100%. Please change status to "In Progress".`);
                return;
            }
        }
    }

    // Generate the text string
    currentReportContent = buildReportString();
    
    // Show text in modal
    document.getElementById('modal-preview-content').textContent = currentReportContent;
    
    // Open Modal
    toggleModal(true);
});

// 2. Build the Report String (Does not download yet)
function buildReportString() {
    const name = document.querySelector('input[name="name"]');
    const planInputs = document.querySelectorAll('input[name="plan[]"]');
    const nextInputs = document.querySelectorAll('input[name="next[]"]');
    const problemInputs = document.querySelectorAll('input[name="problem[]"]');
    
    const titleInputs = document.querySelectorAll('input[name="title[]"]');
    const branchInputs = document.querySelectorAll('input[name="branch[]"]');
    const deadlineInputs = document.querySelectorAll('input[name="deadline[]"]');
    const statusInputs = document.querySelectorAll('select[name="status[]"]');
    const progressInputs = document.querySelectorAll('input[name="progress[]"]');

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

        const branch = branchInputs[index]?.value?.trim();
        const deadline = deadlineInputs[index]?.value?.trim();
        const status = statusInputs[index]?.value?.trim();
        const progress = progressInputs[index]?.value?.trim();

        if (branch)   content += `        ● branch    - ${branch}\n`;
        if (deadline) content += `        ● deadline  - ${deadline}\n`;
        if (status)   content += `        ● status    - ${status}\n`;
        if (progress) content += `        ● progress  - ${progress}%\n`;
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

    return content;
}

// 3. Confirm Download Button
document.getElementById('confirm-download-btn').addEventListener('click', function() {
    const name = document.querySelector('input[name="name"]').value.trim();
    const safeName = name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    
    const blob = new Blob([currentReportContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.download = `report_${dateStr}.txt`;
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toggleModal(false);
});

// 4. Modal Open/Close Logic
const modal = document.getElementById('confirm-modal');
const cancelBtn = document.getElementById('cancel-btn');
const closeXBtn = document.getElementById('close-modal-x');

function toggleModal(show) {
    if (show) {
        modal.classList.add('active');
    } else {
        modal.classList.remove('active');
    }
}

// Close events
cancelBtn.addEventListener('click', () => toggleModal(false));
closeXBtn.addEventListener('click', () => toggleModal(false));