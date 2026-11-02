/**
 * Manufacturing Assistant - Supervisor Operations Portal
 * Handles floor telemetry monitoring, incident sign-offs, RAG audit stream, and shift handovers.
 */

// Configuration for Backend Integration
const API_CONFIG = {
  BASE_URL: 'http://localhost:8000/api', // Adjust when backend is running
  ENDPOINTS: {
    MACHINES: '/supervisor/machines',
    INCIDENTS: '/supervisor/incidents',
    SIGN_OFF: '/supervisor/sign-off',
    BROADCAST: '/supervisor/broadcast',
    HANDOVER: '/supervisor/handover',
    REINDEX: '/rag/reindex'
  },
  USE_MOCK_FALLBACK: true
};

// Machine Telemetry Catalog
const SUPERVISOR_MACHINES = {
  'CNC-102': {
    name: 'CNC Milling Station A-102',
    status: 'Warning',
    statusClass: 'bg-warning text-dark',
    temp: '78.4 °C',
    rpm: '5,420 RPM',
    vib: '4.2 mm/s',
    manual: 'Manual-CNC-M102-v4.2.pdf',
    chunks: 248
  },
  'HYD-400': {
    name: 'Hydraulic Press Unit HP-400',
    status: 'Operational',
    statusClass: 'bg-success',
    temp: '52.1 °C',
    rpm: 'Static',
    vib: '0.8 mm/s',
    manual: 'Manual-HP400-Hydraulics-v2.1.pdf',
    chunks: 190
  },
  'ROB-07': {
    name: 'Robotic Welding Arm KUKA-R7',
    status: 'Operational',
    statusClass: 'bg-success',
    temp: '44.3 °C',
    rpm: '3,100 RPM',
    vib: '1.1 mm/s',
    manual: 'Manual-KUKA-R7-Robotics-v3.0.pdf',
    chunks: 310
  },
  'CNV-12': {
    name: 'Packaging Conveyor Line L-12',
    status: 'Maintenance',
    statusClass: 'bg-danger',
    temp: '61.0 °C',
    rpm: '1,200 RPM',
    vib: '3.9 mm/s',
    manual: 'Manual-PackConveyor-L12-v1.8.pdf',
    chunks: 114
  }
};

let activeIncidentsCount = 3;

// =========================================================================
// LIVE DJANGO API INTEGRATION
// =========================================================================
function getSupervisorToken() {
  try {
    const s = JSON.parse(sessionStorage.getItem('mma_auth_session') || '{}');
    return s.token || 'a53a6b857c91288030fc4cb4edf8dca42e385d9b'; // fallback supervisor token
  } catch(e) { return 'a53a6b857c91288030fc4cb4edf8dca42e385d9b'; }
}

async function loadLiveMachines() {
  try {
    const res = await fetch('http://localhost:8000/api/supervisor/machines', {
      headers: { 'Authorization': `Token ${getSupervisorToken()}`, 'Accept': 'application/json' }
    });
    if (!res.ok) return;
    const machines = await res.json();
    // Update summary counters if elements exist
    const totalEl = document.getElementById('statTotalMachines');
    const operationalEl = document.getElementById('statOperational');
    const warningEl = document.getElementById('statWarning');
    const maintenanceEl = document.getElementById('statMaintenance');
    if (totalEl) totalEl.textContent = machines.length;
    if (operationalEl) operationalEl.textContent = machines.filter(m => m.status === 'Operational').length;
    if (warningEl) warningEl.textContent = machines.filter(m => m.status === 'Warning').length;
    if (maintenanceEl) maintenanceEl.textContent = machines.filter(m => m.status === 'Maintenance').length;
    console.log('[Supervisor] Loaded', machines.length, 'live machines from backend.');
  } catch(e) {
    console.warn('[Supervisor] Live machines fetch failed, using static data:', e);
  }
}

async function loadLiveIncidents() {
  try {
    const res = await fetch('http://localhost:8000/api/supervisor/incidents', {
      headers: { 'Authorization': `Token ${getSupervisorToken()}`, 'Accept': 'application/json' }
    });
    if (!res.ok) return;
    const gaps = await res.json();
    if (!gaps.length) return;

    // Inject live knowledge gaps into the incidents table if it exists
    const tbody = document.getElementById('liveKnowledgeGapsBody');
    if (tbody) {
      tbody.innerHTML = gaps.map(g => `
        <tr>
          <td><code class="text-warning">${g.machine || '—'}</code></td>
          <td class="text-white-50 small">${(g.question || '').slice(0, 80)}…</td>
          <td><span class="badge bg-warning text-dark">Unanswered</span></td>
          <td class="text-muted small">${g.timestamp || '—'}</td>
          <td><span class="badge bg-info text-dark">Attach Manual PDF</span></td>
        </tr>`).join('');
      const badge = document.getElementById('incidentBadgeCount');
      if (badge) badge.textContent = gaps.length;
      activeIncidentsCount = gaps.length;
    }
    console.log('[Supervisor] Loaded', gaps.length, 'live knowledge-gap incidents.');
  } catch(e) {
    console.warn('[Supervisor] Live incidents fetch failed, using static data:', e);
  }
}

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  setupFilterHandlers();
  setupFormHandlers();
  // Load live backend data
  loadLiveMachines();
  loadLiveIncidents();
});

// Real-time Clock
function initClock() {
  const clockEl = document.getElementById('liveClock');
  function updateTime() {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString();
  }
  updateTime();
  setInterval(updateTime, 1000);
}

// Setup Filters & Search
function setupFilterHandlers() {
  const filterBtns = document.querySelectorAll('#filterStatusGroup button');
  const machineCards = document.querySelectorAll('.machine-card-col');
  const searchInput = document.getElementById('machineSearchInput');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filterValue = btn.getAttribute('data-filter');
      applyFilters(filterValue, searchInput ? searchInput.value : '');
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const activeBtn = document.querySelector('#filterStatusGroup button.active');
      const filterValue = activeBtn ? activeBtn.getAttribute('data-filter') : 'all';
      applyFilters(filterValue, e.target.value);
    });
  }
}

function applyFilters(statusFilter, searchText) {
  const query = searchText.toLowerCase().trim();
  const machineCards = document.querySelectorAll('.machine-card-col');

  machineCards.forEach(card => {
    const cardStatus = card.getAttribute('data-status');
    const cardName = (card.getAttribute('data-name') || '').toLowerCase();

    const matchesStatus = (statusFilter === 'all' || cardStatus === statusFilter);
    const matchesSearch = (!query || cardName.includes(query));

    if (matchesStatus && matchesSearch) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });
}

// Setup Form Handlers (Sign-Off, Broadcast, Handover)
function setupFormHandlers() {
  // Sign-Off Form
  const signOffForm = document.getElementById('signOffForm');
  if (signOffForm) {
    signOffForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const modalEl = document.getElementById('signOffModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      const assetName = document.getElementById('modalTargetAsset').value;
      showSupervisorToast(`Sign-off authorized for ${assetName}. Incident marked resolved.`);
      
      // Update badge count
      decrementIncidentCount();
    });
  }

  // Broadcast Form
  const broadcastForm = document.getElementById('broadcastForm');
  if (broadcastForm) {
    broadcastForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const modalEl = document.getElementById('broadcastModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      const target = document.getElementById('broadcastTarget').value;
      const text = document.getElementById('broadcastText').value;
      showSupervisorToast(`Floor broadcast dispatched to [${target}]: "${text.substring(0, 40)}..."`);
    });
  }

  // Shift Handover Form
  const handoverForm = document.getElementById('handoverForm');
  if (handoverForm) {
    handoverForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const notes = document.getElementById('handoverNotes').value;
      const archiveList = document.getElementById('handoverArchiveList');

      if (archiveList) {
        const now = new Date();
        const timeStr = `Today, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        const newItem = document.createElement('div');
        newItem.className = 'list-group-item py-2 border-start border-4 border-primary';
        newItem.innerHTML = `
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong class="text-primary">Shift 1 (Day) &bull; Lead: Elena Rostova (Published)</strong>
            <span class="text-muted">${timeStr}</span>
          </div>
          <p class="mb-0 text-muted">${escapeHtml(notes)}</p>
        `;
        archiveList.prepend(newItem);
      }

      showSupervisorToast('Shift 1 Handover report published to next shift log.');
    });
  }
}

// Tab Switching Helper
function switchToTab(tabId) {
  const triggerEl = document.getElementById(tabId);
  if (triggerEl) {
    const tabInstance = new bootstrap.Tab(triggerEl);
    tabInstance.show();
  }
}

// Incident Actions
function approveIncident(rowId, assetName) {
  const row = document.getElementById(rowId);
  if (row) {
    row.classList.add('table-success');
    const actionCell = row.cells[6];
    if (actionCell) {
      actionCell.innerHTML = `
        <span class="badge bg-success"><i class="bi bi-check-circle-fill me-1"></i>Approved & Signed</span>
      `;
    }
  }
  decrementIncidentCount();
  showSupervisorToast(`Sign-off approved for ${assetName}. Work order closed.`);
}

function rejectIncident(rowId) {
  const row = document.getElementById(rowId);
  if (row) {
    row.classList.add('table-danger');
    const actionCell = row.cells[6];
    if (actionCell) {
      actionCell.innerHTML = `
        <span class="badge bg-danger"><i class="bi bi-shield-slash me-1"></i>Escalated to Plant Head</span>
      `;
    }
  }
  showSupervisorToast(`Incident escalated to Plant Head Maintenance Operations.`);
}

function decrementIncidentCount() {
  if (activeIncidentsCount > 0) {
    activeIncidentsCount--;
    const badge = document.getElementById('incidentBadgeCount');
    if (badge) badge.textContent = activeIncidentsCount;
  }
}

// Open Sign-Off Modal with Context
function openSignOffModal(assetName, desc) {
  const modalTargetAsset = document.getElementById('modalTargetAsset');
  const modalTargetDesc = document.getElementById('modalTargetDesc');
  if (modalTargetAsset) modalTargetAsset.value = assetName;
  if (modalTargetDesc) modalTargetDesc.value = desc;

  const modalEl = document.getElementById('signOffModal');
  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

// Open Machine Details Modal
function viewMachineDetails(machineId) {
  const data = SUPERVISOR_MACHINES[machineId];
  if (!data) return;

  document.getElementById('detailMachineName').textContent = data.name;
  
  const statusEl = document.getElementById('detailStatus');
  statusEl.className = `badge ${data.statusClass}`;
  statusEl.textContent = data.status;

  document.getElementById('detailTemp').textContent = data.temp;
  document.getElementById('detailRPM').textContent = data.rpm;
  document.getElementById('detailVib').textContent = data.vib;
  document.getElementById('detailManual').textContent = data.manual;

  const modalEl = document.getElementById('machineDetailsModal');
  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

// Trigger Manual Re-Indexing Mock
function triggerReindex() {
  showSupervisorToast('Triggered structure-aware RAG re-indexing on all PDF machine manuals...');
}

// Show Toast
function showSupervisorToast(msg) {
  const toastEl = document.getElementById('supervisorToast');
  const msgEl = document.getElementById('supervisorToastMsg');
  if (toastEl && msgEl) {
    msgEl.textContent = msg;
    const toast = new bootstrap.Toast(toastEl, { delay: 4000 });
    toast.show();
  }
}

// Utility: Escape HTML
function escapeHtml(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}


// =========================================================================
// KNOWLEDGE GAP WORKFLOW - SUPERVISOR CONTROLLER (PHASE 2)
// Frontend simulation and interaction adapter connecting to KnowledgeGapWorkflow
// =========================================================================
const KnowledgeGapSupervisor = {
  activeRequestId: null,
  selectedPdfFile: null,
  currentStatusFilter: 'all',
  currentSearchQuery: '',

  init: function () {
    if (typeof KnowledgeGapWorkflow === 'undefined') {
      console.warn('[KnowledgeGapSupervisor] KnowledgeGapWorkflow service not loaded.');
      return;
    }

    // 1. Mount Topbar Notification Bell
    KnowledgeGapWorkflow.renderNotificationBell('#supervisorWorkflowNotifMount', 'supervisor', (action) => {
      switchToTab('knowledge-gaps-tab');
      if (action && action.reqId) {
        this.openRequestDetails(action.reqId);
      }
    });

    // 2. Initial Render
    this.renderTable();
    this.updateOverviewCards();
    this.updateBadges();

    // 3. Setup Filter & Search Event Listeners
    this.setupFilters();

    // 4. Setup PDF Dropzone & Submission Listeners
    this.setupPdfUpload();

    // 5. Setup Action Buttons
    this.setupActions();

    console.log('[KnowledgeGapSupervisor] Initialized successfully.');
  },

  updateBadges: function () {
    const requests = KnowledgeGapWorkflow.getRequests();
    const pendingCount = requests.filter(r => r.status === 'Pending' || r.status === 'Under Review').length;

    const tabBadge = document.getElementById('tabGapRequestsBadge');
    if (tabBadge) tabBadge.textContent = pendingCount;

    const headerBadge = document.getElementById('headerGapRequestsBadge');
    if (headerBadge) headerBadge.textContent = pendingCount;
  },

  updateOverviewCards: function () {
    const all = KnowledgeGapWorkflow.getRequests();
    const total = all.length;
    const pending = all.filter(r => r.status === 'Pending').length;
    const review = all.filter(r => r.status === 'Under Review').length;
    const completed = all.filter(r => r.status === 'Resolved' || r.status === 'PDF Submitted to Admin').length;

    const elTotal = document.getElementById('kgrStatTotal');
    const elPending = document.getElementById('kgrStatPending');
    const elReview = document.getElementById('kgrStatReview');
    const elCompleted = document.getElementById('kgrStatCompleted');

    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elReview) elReview.textContent = review;
    if (elCompleted) elCompleted.textContent = completed;
  },

  setupFilters: function () {
    const filterBtns = document.querySelectorAll('#kgrFilterStatusGroup button');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentStatusFilter = btn.getAttribute('data-status');
        this.renderTable();
      });
    });

    const searchInput = document.getElementById('kgrSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.currentSearchQuery = e.target.value.trim();
        this.renderTable();
      });
    }
  },

  renderTable: function () {
    const tbody = document.getElementById('kgrTableBody');
    if (!tbody) return;

    const requests = KnowledgeGapWorkflow.getRequests({
      status: this.currentStatusFilter,
      search: this.currentSearchQuery
    });

    if (requests.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-4 text-muted">
            <i class="bi bi-inbox fs-3 d-block mb-1 text-muted"></i>
            No knowledge gap requests found matching the current criteria.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = requests.map(r => {
      const dateFormatted = new Date(r.createdAt).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      let statusBadgeClass = 'pending';
      if (r.status === 'Under Review') statusBadgeClass = 'under-review';
      else if (r.status === 'PDF Submitted to Admin') statusBadgeClass = 'pdf-submitted';
      else if (r.status === 'Resolved') statusBadgeClass = 'resolved';
      else if (r.status === 'Rejected') statusBadgeClass = 'rejected';

      return `
        <tr id="row-kgr-${r.id}">
          <td class="ps-3 fw-bold font-monospace text-white">${r.id}</td>
          <td>
            <div class="fw-semibold text-white">${escapeHtml(r.engineerName)}</div>
            <small class="text-muted font-monospace">${r.engineerId}</small>
          </td>
          <td>
            <span class="text-white-50 text-truncate d-inline-block" style="max-width: 170px;" title="${escapeHtml(r.machineName)}">
              ${escapeHtml(r.machineName)}
            </span>
          </td>
          <td>
            <div class="text-white text-truncate" style="max-width: 280px;" title="${escapeHtml(r.question)}">
              "${escapeHtml(r.question)}"
            </div>
            ${r.submittedPdf ? `<small class="text-success"><i class="bi bi-paperclip me-1"></i>${escapeHtml(r.submittedPdf.fileName)}</small>` : ''}
          </td>
          <td class="text-nowrap text-muted">${dateFormatted}</td>
          <td>
            <span class="badge-gap ${statusBadgeClass}">
              ${r.status}
            </span>
          </td>
          <td class="text-end pe-3 text-nowrap">
            <button type="button" class="btn btn-sm btn-outline-warning py-1 px-2" onclick="KnowledgeGapSupervisor.openRequestDetails('${r.id}')">
              <i class="bi bi-eye me-1"></i> View Details
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  refreshTable: function () {
    this.renderTable();
    this.updateOverviewCards();
    this.updateBadges();
    showSupervisorToast('Knowledge gap queue refreshed.');
  },

  openRequestDetails: function (requestId) {
    const req = KnowledgeGapWorkflow.getRequestById(requestId);
    if (!req) return;

    this.activeRequestId = requestId;

    document.getElementById('kgrModalRequestId').textContent = `Request ID: ${req.id}`;
    
    // Status Badge
    let statusBadgeClass = 'pending';
    if (req.status === 'Under Review') statusBadgeClass = 'under-review';
    else if (req.status === 'PDF Submitted to Admin') statusBadgeClass = 'pdf-submitted';
    else if (req.status === 'Resolved') statusBadgeClass = 'resolved';
    else if (req.status === 'Rejected') statusBadgeClass = 'rejected';

    const statusBadge = document.getElementById('kgrModalStatusBadge');
    if (statusBadge) {
      statusBadge.className = `badge-gap ${statusBadgeClass} mt-1`;
      statusBadge.textContent = req.status;
    }

    const dateFormatted = new Date(req.createdAt).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    document.getElementById('kgrModalTimestamp').textContent = dateFormatted;
    document.getElementById('kgrModalEngineerName').textContent = req.engineerName;
    document.getElementById('kgrModalEngineerId').textContent = `ID: ${req.engineerId}`;
    document.getElementById('kgrModalMachineName').textContent = req.machineName;
    document.getElementById('kgrModalMachineId').textContent = `Tag: ${req.machineId}`;
    document.getElementById('kgrModalQuestionText').textContent = `"${req.question}"`;

    // Notes Input
    const notesInput = document.getElementById('kgrModalNotesInput');
    if (notesInput) {
      notesInput.value = req.supervisorNotes || '';
    }

    // Existing PDF box
    const existingPdfBox = document.getElementById('kgrModalExistingPdfBox');
    if (existingPdfBox) {
      if (req.submittedPdf) {
        existingPdfBox.classList.remove('d-none');
        document.getElementById('kgrModalExistingPdfName').textContent = req.submittedPdf.fileName;
        document.getElementById('kgrModalExistingPdfNotes').textContent = req.submittedPdf.explanation || 'Submitted by Supervisor.';
      } else {
        existingPdfBox.classList.add('d-none');
      }
    }

    // Button states
    const btnUnderReview = document.getElementById('btnMarkUnderReview');
    if (btnUnderReview) {
      if (req.status === 'Under Review' || req.status === 'PDF Submitted to Admin' || req.status === 'Resolved') {
        btnUnderReview.classList.add('d-none');
      } else {
        btnUnderReview.classList.remove('d-none');
      }
    }

    const btnSubmitPdf = document.getElementById('btnOpenSubmitPdfModal');
    if (btnSubmitPdf) {
      if (req.status === 'Resolved') {
        btnSubmitPdf.classList.add('d-none');
      } else {
        btnSubmitPdf.classList.remove('d-none');
      }
    }

    const modalEl = document.getElementById('kgrDetailsModal');
    const modal = new bootstrap.Modal(modalEl);
    modal.show();
  },

  setupActions: function () {
    // Mark Under Review
    const btnMarkReview = document.getElementById('btnMarkUnderReview');
    if (btnMarkReview) {
      btnMarkReview.addEventListener('click', () => {
        if (!this.activeRequestId) return;
        const notes = document.getElementById('kgrModalNotesInput')?.value || '';
        
        KnowledgeGapWorkflow.updateRequestStatus(this.activeRequestId, 'Under Review', notes);
        this.renderTable();
        this.updateOverviewCards();
        this.updateBadges();

        // Close details modal
        const modalEl = document.getElementById('kgrDetailsModal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();

        showSupervisorToast(`Request ${this.activeRequestId} marked as Under Review.`);
      });
    }

    // Open PDF Submission Modal from Details Modal
    const btnOpenPdf = document.getElementById('btnOpenSubmitPdfModal');
    if (btnOpenPdf) {
      btnOpenPdf.addEventListener('click', () => {
        // Close details modal first
        const detailsModalEl = document.getElementById('kgrDetailsModal');
        const detailsModal = bootstrap.Modal.getInstance(detailsModalEl);
        if (detailsModal) detailsModal.hide();

        // Open PDF modal
        setTimeout(() => {
          this.openPdfModal(this.activeRequestId);
        }, 300);
      });
    }
  },

  openPdfModal: function (requestId) {
    const req = KnowledgeGapWorkflow.getRequestById(requestId);
    if (!req) return;

    this.activeRequestId = requestId;
    this.selectedPdfFile = null;

    // Reset Form & Alerts
    document.getElementById('kgrPdfTargetTitle').textContent = `${req.id} • ${req.machineName}`;
    document.getElementById('kgrPdfTargetQuestion').textContent = `"${req.question}"`;
    document.getElementById('kgrExplanationInput').value = '';

    const errorAlert = document.getElementById('kgrPdfErrorAlert');
    if (errorAlert) errorAlert.classList.add('d-none');

    const successAlert = document.getElementById('kgrPdfSuccessAlert');
    if (successAlert) successAlert.classList.add('d-none');

    const formFields = document.getElementById('kgrPdfFormFields');
    if (formFields) formFields.classList.remove('d-none');

    const btnSubmit = document.getElementById('btnSubmitPdfToAdmin');
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('d-none');
    }

    this.resetDropzoneUI();

    const modalEl = document.getElementById('kgrPdfModal');
    const modal = new bootstrap.Modal(modalEl);
    modal.show();
  },

  setupPdfUpload: function () {
    const dropzone = document.getElementById('kgrDropzone');
    const fileInput = document.getElementById('kgrFileInput');
    const btnRemove = document.getElementById('btnRemoveSelectedPdf');
    const btnSubmit = document.getElementById('btnSubmitPdfToAdmin');

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());

      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });

      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
      });

      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          this.handleFileSelection(e.dataTransfer.files[0]);
        }
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          this.handleFileSelection(e.target.files[0]);
        }
      });
    }

    if (btnRemove) {
      btnRemove.addEventListener('click', (e) => {
        e.stopPropagation();
        this.resetDropzoneUI();
      });
    }

    if (btnSubmit) {
      btnSubmit.addEventListener('click', () => {
        this.submitPdfToAdmin();
      });
    }
  },

  handleFileSelection: function (file) {
    const errorAlert = document.getElementById('kgrPdfErrorAlert');
    const errorMsg = document.getElementById('kgrPdfErrorMessage');

    // Frontend validation: PDF files only
    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    if (!isPdf) {
      if (errorAlert && errorMsg) {
        errorMsg.textContent = `Invalid file format "${file.name}". Please upload a technical PDF document (.pdf only).`;
        errorAlert.classList.remove('d-none');
        errorAlert.classList.add('d-flex');
      }
      this.resetDropzoneUI();
      return;
    }

    // Size limit check (50 MB)
    if (file.size > 50 * 1024 * 1024) {
      if (errorAlert && errorMsg) {
        errorMsg.textContent = 'File size exceeds maximum threshold of 50 MB.';
        errorAlert.classList.remove('d-none');
        errorAlert.classList.add('d-flex');
      }
      this.resetDropzoneUI();
      return;
    }

    // File is valid
    if (errorAlert) {
      errorAlert.classList.add('d-none');
      errorAlert.classList.remove('d-flex');
    }

    this.selectedPdfFile = file;

    // Show selected card, hide dropzone
    const dropzone = document.getElementById('kgrDropzone');
    const fileCard = document.getElementById('kgrSelectedFileCard');
    const fileNameEl = document.getElementById('kgrSelectedFileName');
    const fileSizeEl = document.getElementById('kgrSelectedFileSize');

    if (dropzone) dropzone.classList.add('d-none');
    if (fileCard) fileCard.classList.remove('d-none');
    if (fileNameEl) fileNameEl.textContent = file.name;
    if (fileSizeEl) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      fileSizeEl.textContent = `${sizeMb} MB &bull; Ready for upload`;
    }
  },

  resetDropzoneUI: function () {
    this.selectedPdfFile = null;
    const dropzone = document.getElementById('kgrDropzone');
    const fileCard = document.getElementById('kgrSelectedFileCard');
    const fileInput = document.getElementById('kgrFileInput');

    if (dropzone) dropzone.classList.remove('d-none');
    if (fileCard) fileCard.classList.add('d-none');
    if (fileInput) fileInput.value = '';
  },

  submitPdfToAdmin: function () {
    const errorAlert = document.getElementById('kgrPdfErrorAlert');
    const errorMsg = document.getElementById('kgrPdfErrorMessage');
    const explanationInput = document.getElementById('kgrExplanationInput');
    const explanation = explanationInput ? explanationInput.value.trim() : '';

    if (!this.selectedPdfFile) {
      if (errorAlert && errorMsg) {
        errorMsg.textContent = 'Please select a technical PDF document to upload before submitting.';
        errorAlert.classList.remove('d-none');
        errorAlert.classList.add('d-flex');
      }
      return;
    }

    if (!explanation) {
      if (errorAlert && errorMsg) {
        errorMsg.textContent = 'Please provide brief explanation notes explaining how this PDF addresses the engineer question.';
        errorAlert.classList.remove('d-none');
        errorAlert.classList.add('d-flex');
      }
      if (explanationInput) explanationInput.focus();
      return;
    }

    if (errorAlert) {
      errorAlert.classList.add('d-none');
      errorAlert.classList.remove('d-flex');
    }

    // Execute Submission via KnowledgeGapWorkflow Service
    const updatedReq = KnowledgeGapWorkflow.submitPdf(this.activeRequestId, {
      fileName: this.selectedPdfFile.name,
      fileSize: this.selectedPdfFile.size,
      explanation: explanation
    });

    // Show Success State
    const successAlert = document.getElementById('kgrPdfSuccessAlert');
    const formFields = document.getElementById('kgrPdfFormFields');
    const btnSubmit = document.getElementById('btnSubmitPdfToAdmin');

    if (successAlert) {
      successAlert.classList.remove('d-none');
      successAlert.classList.add('d-flex');
    }
    if (formFields) formFields.classList.add('d-none');
    if (btnSubmit) btnSubmit.classList.add('d-none');

    // Update UI components
    this.renderTable();
    this.updateOverviewCards();
    this.updateBadges();

    showSupervisorToast(`PDF "${this.selectedPdfFile.name}" submitted to Admin for approval.`);

    // Auto-close modal after 2.5 seconds
    setTimeout(() => {
      const modalEl = document.getElementById('kgrPdfModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }, 2500);
  }
};
