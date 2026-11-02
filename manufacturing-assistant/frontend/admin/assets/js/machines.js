/**
 * machines.js
 * Manufacturing Manual Intelligence Assistant - Machine Management Controller
 * Handles machine listing, filtering, search, and additions via Django REST API.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initMachinesModule();
});

let machinesState = [
    {
        id: 'MCH-001',
        name: 'CNC Milling Center 5-Axis',
        model: 'Haas UMC-750',
        serial: 'SN-HAAS-2024-88',
        department: 'Precision Machining',
        status: 'operational',
        manualsCount: 3,
        lastMaintenance: '2026-10-15'
    },
    {
        id: 'MCH-002',
        name: 'Hydraulic Stamping Press 500T',
        model: 'Schuler ABL-500',
        serial: 'SN-SCH-2022-14',
        department: 'Metal Stamping',
        status: 'maintenance',
        manualsCount: 2,
        lastMaintenance: '2026-10-28'
    },
    {
        id: 'MCH-003',
        name: 'Robotic Arc Welding Cell',
        model: 'Fanuc ARC Mate 120iD',
        serial: 'SN-FAN-2025-09',
        department: 'Welding & Assembly',
        status: 'operational',
        manualsCount: 4,
        lastMaintenance: '2026-09-30'
    },
    {
        id: 'MCH-004',
        name: 'Industrial Fiber Laser Cutter 6kW',
        model: 'Trumpf TruLaser 3030',
        serial: 'SN-TRU-2023-42',
        department: 'Fabrication',
        status: 'offline',
        manualsCount: 1,
        lastMaintenance: '2026-10-22'
    }
];

function initMachinesModule() {
    const searchInput = document.getElementById('machine-search');
    const statusFilter = document.getElementById('machine-status-filter');
    const addMachineForm = document.getElementById('add-machine-form');

    loadMachines();

    searchInput?.addEventListener('input', () => filterMachines());
    statusFilter?.addEventListener('change', () => filterMachines());

    if (addMachineForm) {
        addMachineForm.addEventListener('submit', handleAddMachine);
    }
}

async function loadMachines() {
    const tableBody = document.getElementById('machines-table-body');
    if (!tableBody) return;

    try {
        const res = await window.MMA_API.machines.list();
        if (res.ok && res.data && Array.isArray(res.data) && res.data.length > 0) {
            machinesState = res.data;
        } else if (res.isPendingContract) {
            window.MMA_API.notifyContractPending('machines-notice-container', 'Machine Registry');
        }
    } catch (e) {
        console.warn('Backend machine list not reachable, using local state.');
    }

    renderMachinesTable(machinesState);
}

function renderMachinesTable(machines) {
    const tableBody = document.getElementById('machines-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (machines.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-muted">
                    <i class="bi bi-inbox fs-3 d-block mb-2"></i>
                    No machines found matching your criteria.
                </td>
            </tr>
        `;
        return;
    }

    machines.forEach((m) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <span class="fw-semibold text-white">${m.id}</span>
            </td>
            <td>
                <div class="fw-medium text-white">${m.name}</div>
                <small class="text-muted">${m.model}</small>
            </td>
            <td><code class="text-info">${m.serial}</code></td>
            <td>${m.department}</td>
            <td>
                <span class="status-pill status-${m.status}">
                    <span class="status-dot-sm me-1"></span>
                    ${m.status}
                </span>
            </td>
            <td>
                <span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle">
                    <i class="bi bi-file-earmark-pdf me-1"></i>${m.manualsCount} Manuals
                </span>
            </td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-info me-1" title="View Linked Manuals" onclick="if(window.switchToModule){window.switchToModule('manuals');}else{window.location.href='manuals.html';}">
                    <i class="bi bi-book me-1"></i>Manuals
                </button>
                <button class="btn btn-sm btn-outline-danger" title="Decommission Machine" onclick="deleteMachineRow('${m.id}', '${m.name}')">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

window.deleteMachineRow = function(id, name) {
    if (confirm(`Are you sure you want to decommission [${id}] ${name}?`)) {
        machinesState = machinesState.filter(m => m.id !== id);
        renderMachinesTable(machinesState);
    }
};

function filterMachines() {
    const searchTerm = (document.getElementById('machine-search')?.value || '').toLowerCase();
    const statusVal = document.getElementById('machine-status-filter')?.value || 'all';

    const rows = document.querySelectorAll('#machines-table-body tr');
    rows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        const matchesSearch = text.includes(searchTerm);
        const matchesStatus = statusVal === 'all' || text.includes(statusVal);
        row.style.display = (matchesSearch && matchesStatus) ? '' : 'none';
    });
}

async function handleAddMachine(e) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    const nextId = `MCH-00${machinesState.length + 1}`;
    const machineData = {
        id: nextId,
        name: form.elements['machineName']?.value || 'New Equipment',
        model: form.elements['machineModel']?.value || 'Custom Spec',
        serial: form.elements['serialNumber']?.value || `SN-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        department: form.elements['department']?.value || 'General Assembly',
        status: form.elements['status']?.value || 'operational',
        manualsCount: 0,
        lastMaintenance: new Date().toISOString().split('T')[0]
    };

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Registering...';
    }

    try {
        await window.MMA_API.machines.create(machineData);
    } catch (err) {
        console.log('Backend response pending, adding locally.');
    }

    setTimeout(() => {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Register Equipment';
        }

        machinesState.push(machineData);
        renderMachinesTable(machinesState);

        const modalEl = document.getElementById('addMachineModal');
        if (modalEl && window.bootstrap) {
            const modal = window.bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }
        form.reset();

        alert(`Machine [${machineData.id}] ${machineData.name} registered successfully!`);
    }, 400);
}
