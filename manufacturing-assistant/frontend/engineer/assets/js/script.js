/**
 * =========================================================================
 * Manufacturing Assistant - Field Engineer Dashboard
 * File: script.js
 * Framework: Vanilla JavaScript (ES6+) & Bootstrap 5
 * =========================================================================
 */

// =========================================================================
// DJANGO REST API INTEGRATION CONFIGURATION
// =========================================================================
// When the Django backend and AI engine are deployed, configure the base
// API URL and toggle USE_DJANGO_BACKEND to true.
const DJANGO_API_CONFIG = {
  // DJANGO REST API INTEGRATION POINT: Update with Django server URL
  BASE_URL: 'http://localhost:8000/api',
  ENDPOINTS: {
    GET_MACHINES: '/machines/',
    ASK_AI: '/ai/query/',
    GET_HISTORY: '/queries/history/',
    CLEAR_HISTORY: '/queries/history/clear/'
  },
  // Set to true for live prototype demonstration:
  USE_DJANGO_BACKEND: true,
  REQUEST_TIMEOUT_MS: 30000
};

// =========================================================================
// MACHINE CATALOG & VERIFIED REFERENCE METADATA
// =========================================================================

const MACHINE_CATALOG = {
  'M-HP200': {
    name: 'HP-200 Industrial Hydraulic Press (Model: HP-200)',
    shortName: 'HP-200 Press',
    manualName: 'HP-200 Operations & Maintenance Manuals',
    revision: 'Rev 1.0',
    defaultPage: 'Page 3 (Alarm Reference & Inspection)'
  },
  'HP-200': {
    name: 'HP-200 Industrial Hydraulic Press (Model: HP-200)',
    shortName: 'HP-200 Press',
    manualName: 'HP-200 Operations & Maintenance Manuals',
    revision: 'Rev 1.0',
    defaultPage: 'Page 3 (Alarm Reference & Inspection)'
  },
  'M-AC90': {
    name: 'AC-90 Industrial Air Compressor System (Model: AC-90)',
    shortName: 'AC-90 Compressor',
    manualName: 'AC-90 Operations and Maintenance Manual',
    revision: 'Rev 1.0',
    defaultPage: 'Page 2 (Alarm & Diagnostic Limits)'
  },
  'AC-90': {
    name: 'AC-90 Industrial Air Compressor System (Model: AC-90)',
    shortName: 'AC-90 Compressor',
    manualName: 'AC-90 Operations and Maintenance Manual',
    revision: 'Rev 1.0',
    defaultPage: 'Page 2 (Alarm & Diagnostic Limits)'
  },
  'CNC-500': {
    name: 'CNC Milling Machine 5-Axis (Model: CNC-500-HD)',
    shortName: 'CNC Milling (CNC-500)',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    defaultPage: 'Page 142 (Section 4.3.2)'
  },
  'HMP-250': {
    name: 'Hydraulic Injection Molding Press (Model: HMP-250-V)',
    shortName: 'Hydraulic Press (HMP-250)',
    manualName: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    defaultPage: 'Page 88 (Section 5.2.0)'
  },
  'IRB-6700': {
    name: 'Industrial Robotic Arm 6-Axis (Model: IRB-6700-200)',
    shortName: 'Robotic Arm (IRB-6700)',
    manualName: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    defaultPage: 'Page 22 (Section 1.4.1)'
  },
  'ACS-100': {
    name: 'Automated Conveyor Sorting System (Model: ACS-100-PRO)',
    shortName: 'Conveyor Sorter (ACS-100)',
    manualName: 'ACS-100 Conveyor Operational & Maintenance Handbook',
    revision: 'Rev 1.9 (2023)',
    defaultPage: 'Page 47 (Section 3.3.4)'
  }
};


// Structure-Aware Knowledge Base for Realistic Simulation
const MOCK_KNOWLEDGE_BASE = [
  {
    keywords: ['e-304', 'overheat', 'spindle', 'thermal', 'temperature'],
    machine: 'CNC-500',
    title: 'Spindle Overheat (Error E-304) Resolution Procedure',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 142 (Section 4.3.2)',
    confidence: '98.4%',
    hierarchy: 'Chapter 4 > Spindle Subsystem > 4.3 Thermal Alarms > 4.3.2 Error E-304',
    answerHtml: `
      <p class="mb-2">According to the technical service manual, <strong>Error E-304</strong> indicates that spindle bearing thermistor <code>TH-02</code> has exceeded the operating ceiling of <strong>75.0 °C</strong>. Follow the certified steps below:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1"><strong>Engage Controlled Feed Hold:</strong> Immediately pause the active cycle via the control pendant. Do not cut main breaker power suddenly to prevent thermal shock to ceramic bearings.</li>
        <li class="mb-1"><strong>Check Coolant Circuit Flow:</strong> Verify chiller reservoir fluid level and ensure manifold supply valve <code>V-12</code> is in the fully open position.</li>
        <li class="mb-1"><strong>Inspect Return Filter Mesh:</strong> Clear cartridge filter <code>F-02</code> of swarf or metal fines that may impede cooling return pressure.</li>
        <li><strong>Mandatory Idle Dwell:</strong> Maintain auxiliary chiller circulation for a minimum of 20 minutes until temperature stabilizes below 50.0 °C before clearing the alarm.</li>
      </ol>
      <div class="alert alert-warning py-2 px-3 small mb-0 d-flex align-items-center gap-2">
        <i class="bi bi-exclamation-triangle-fill flex-shrink-0 text-warning fs-5"></i>
        <div>
          <strong>Safety Protocol:</strong> If the temperature does not drop below 60.0 °C within 10 minutes of coolant circulation, initiate Lockout/Tagout (LOTO) and contact the Shift Supervisor.
        </div>
      </div>
    `
  },
  {
    keywords: ['torque', 'filter', 'hydraulic', 'replacement'],
    machine: 'HMP-250',
    title: 'Hydraulic Return Filter Replacement & Torque Specifications',
    manualName: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    page: 'Page 88 (Section 5.2.0)',
    confidence: '97.1%',
    hierarchy: 'Chapter 5 > Hydraulic Circuit Maintenance > 5.2 High-Pressure Return Filters',
    answerHtml: `
      <p class="mb-2">Filter element cartridge <code>HYD-FC-88</code> must be serviced under zero hydraulic residual pressure conditions:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1"><strong>Depressurize Hydraulic Accumulator:</strong> Actuate bleed valve <code>BV-01</code> to verify manometer reads 0.0 bar before loosening manifold.</li>
        <li class="mb-1"><strong>Extract & Inspect Cartridge:</strong> Remove old element; inspect bottom sump for brass particles indicative of pump wear.</li>
        <li class="mb-1"><strong>Install New Cartridge:</strong> Coat Viton O-ring with clean ISO VG 46 mineral oil.</li>
        <li><strong>Torque Housing:</strong> Tighten retaining cap using calibrated torque wrench to exactly <span class="badge bg-primary">45.0 Nm ± 2.0 Nm</span>.</li>
      </ol>
      <div class="alert alert-info py-2 px-3 small mb-0">
        <i class="bi bi-info-circle-fill me-1"></i> <strong>Note:</strong> Purge air via bleed nipple G-3 until bubble-free stream appears prior to full load clamping.
      </div>
    `
  },
  {
    keywords: ['loto', 'emergency', 'shutdown', 'lockout', 'tagout', 'safety'],
    machine: 'IRB-6700',
    title: 'Emergency Shutdown & Lockout/Tagout (LOTO) Protocol',
    manualName: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    page: 'Page 22 (Section 1.4.1)',
    confidence: '99.5%',
    hierarchy: 'Chapter 1 > Plant Safety & Hazard Isolation > 1.4 Electrical & Pneumatic LOTO',
    answerHtml: `
      <p class="mb-2"><strong>Level 4 Hazardous Stored Energy System:</strong> Follow OSHA 1910.147 and ISO 10218-1 mandatory isolation procedure:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1">Depress emergency stop button <code>ES-01</code> on teach pendant or cell safety fence gate.</li>
        <li class="mb-1">Rotate Main Isolation Disconnect switch <code>Q1</code> on IRC5 controller to position <strong>OFF (0)</strong>.</li>
        <li class="mb-1">Apply personal safety padlock and danger tag to disconnect hasp.</li>
        <li>Discharge counterweight pneumatic assist reservoir by opening manual drain valve <code>PV-04</code>.</li>
      </ol>
      <div class="alert alert-danger py-2 px-3 small mb-0">
        <i class="bi bi-shield-fill-x me-1"></i> <strong>Critical:</strong> Verify zero energy state across all 3 phases (L1/L2/L3) with a CAT IV 600V certified multimeter before cell entry.
      </div>
    `
  },
  {
    keywords: ['calibration', 'homing', 'axis', 'sensor', 'zero'],
    machine: 'CNC-500',
    title: 'Axis Optical Proximity Sensor Calibration & Zero Offset',
    manualName: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 95 (Section 3.5.1)',
    confidence: '95.6%',
    hierarchy: 'Chapter 3 > Axis Drives & Servos > 3.5 Homing Proximity Calibration',
    answerHtml: `
      <p class="mb-2">If axis homing repeatability exhibits deviation exceeding 0.005 mm, execute the calibration routine:</p>
      <ol class="ps-3 mb-3">
        <li class="mb-1">Clean optical sensor glass face using lint-free wipe dampened with 99% isopropyl alcohol.</li>
        <li class="mb-1">Check sensor detection air gap with non-magnetic feeler gauge (Nominal: <strong>1.50 mm ± 0.15 mm</strong>).</li>
        <li class="mb-1">Jog axis in manual 1% feed towards granite reference cube until tactile micrometer registers 0.000.</li>
        <li>In CNC controller MDI mode, execute parameter update <code>G92 X0.000 Y0.000 Z0.000</code>.</li>
      </ol>
    `
  }
];

// Query History Data with localStorage persistence across page routes
const STORAGE_KEY = 'mma_query_history';

const DEFAULT_QUERY_HISTORY = [
  {
    id: 1,
    timestamp: '12:15 PM',
    machine: 'CNC Milling (CNC-500)',
    question: 'How do I troubleshoot Spindle Overheat Error E-304?',
    manual: 'CNC-500 5-Axis Milling Service Manual',
    revision: 'Rev 3.4 (2025)',
    page: 'Page 142 (Section 4.3.2)'
  },
  {
    id: 2,
    timestamp: '11:42 AM',
    machine: 'Hydraulic Press (HMP-250)',
    question: 'What is the hydraulic filter replacement procedure and torque spec?',
    manual: 'HMP-250 Hydraulic Press Maintenance Guide',
    revision: 'Rev 2.1 (2024)',
    page: 'Page 88 (Section 5.2.0)'
  },
  {
    id: 3,
    timestamp: '10:05 AM',
    machine: 'Robotic Arm (IRB-6700)',
    question: 'Show Emergency Shutdown and Lockout/Tagout (LOTO) protocol.',
    manual: 'IRB-6700 Industrial Robot Safety & Integration Manual',
    revision: 'Rev 4.0 (2025)',
    page: 'Page 22 (Section 1.4.1)'
  }
];

function loadQueryHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[Query History] Failed to parse localStorage history:', e);
  }
  return [...DEFAULT_QUERY_HISTORY];
}

function persistQueryHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queryHistory));
  } catch (e) {
    console.warn('[Query History] Failed to save history to localStorage:', e);
  }
}

let queryHistory = loadQueryHistory();

// =========================================================================
// INITIALIZATION ON DOM READY
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize UI Event Handlers
  setupFormHandlers();
  setupMachineSelection();
  setupPromptChips();
  setupSidebarNavigation();

  // 2. Render Initial History Table
  renderQueryHistoryTable();

  // 3. Sync initial machine metadata with KPI cards (if machineSelect present or default)
  const machineSelect = document.getElementById('machineSelect');
  const initialMachineKey = machineSelect ? machineSelect.value : 'CNC-500';
  updateMachineMetadataUI(initialMachineKey);

  // 4. Handle pre-filled query param if redirected from Query History page
  const urlParams = new URLSearchParams(window.location.search);
  const reaskQuery = urlParams.get('q');
  if (reaskQuery) {
    const qInput = document.getElementById('questionInput');
    if (qInput) {
      qInput.value = reaskQuery;
      qInput.focus();
    }
  }

  // 5. Initialize Knowledge Gap Workflow Controller
  if (typeof KnowledgeGapEngineer !== 'undefined') {
    KnowledgeGapEngineer.init();
  }

  // 6. Initialize Voice Assistant & Dynamic Machines Sync
  initVoiceAssistant();
  fetchMachinesFromDjango();

  console.log('[Manufacturing Assistant] Field Engineer Dashboard initialized.');
  console.log('[Django Integration Status] USE_DJANGO_BACKEND =', DJANGO_API_CONFIG.USE_DJANGO_BACKEND);
});

/**
 * Dynamically fetches machines list from Django REST backend
 */
function fetchMachinesFromDjango() {
  if (!DJANGO_API_CONFIG.USE_DJANGO_BACKEND) return;
  const endpoint = `${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.GET_MACHINES}`;
  fetch(endpoint)
    .then(res => res.json())
    .then(machines => {
      if (Array.isArray(machines) && machines.length > 0) {
        const select = document.getElementById('machineSelect');
        if (select) {
          const currentVal = select.value;
          select.innerHTML = '';
          machines.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.id;
            opt.textContent = `${m.name} (Model: ${m.model || m.id})`;
            if (m.id === currentVal || (currentVal === 'CNC-500' && m.id === 'M-HP200')) {
              opt.selected = true;
            }
            select.appendChild(opt);
            if (!MACHINE_CATALOG[m.id]) {
              MACHINE_CATALOG[m.id] = {
                name: m.name,
                shortName: m.shortName || m.name,
                manualName: m.manualName || `${m.name} Manual`,
                revision: m.revision || 'Rev 1.0',
                defaultPage: 'Page 1'
              };
            }
          });
          updateMachineMetadataUI(select.value);
        }
      }
    })
    .catch(err => {
      console.warn('[Machines Sync] Using local catalog fallback:', err);
    });
}

/**
 * Initializes browser SpeechRecognition and SpeechSynthesis for the voice assistant
 */
function initVoiceAssistant() {
  const micBtn = document.getElementById('voiceInputBtn');
  const micIcon = document.getElementById('voiceMicIcon');
  const questionInput = document.getElementById('questionInput');
  const speakBtn = document.getElementById('speakAnswerBtn');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (micBtn) {
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.lang = 'en-US';
      recognition.interimResults = false;

      let isListening = false;

      micBtn.addEventListener('click', () => {
        if (!isListening) {
          try {
            recognition.start();
            isListening = true;
            if (micIcon) micIcon.className = 'bi bi-mic-fill text-danger';
            showAppToast('Voice active: Please speak your maintenance question clearly.');
          } catch (e) {
            console.warn('Speech recognition start error:', e);
          }
        } else {
          recognition.stop();
          isListening = false;
          if (micIcon) micIcon.className = 'bi bi-mic-fill';
        }
      });

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (questionInput) {
          questionInput.value = transcript;
          showAppToast(`Voice captured: "${transcript}"`);
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        isListening = false;
        if (micIcon) micIcon.className = 'bi bi-mic-fill';
      };

      recognition.onend = () => {
        isListening = false;
        if (micIcon) micIcon.className = 'bi bi-mic-fill';
      };
    } else {
      micBtn.addEventListener('click', () => {
        showAppToast('Browser speech recognition not supported in this browser. Please use text input.');
      });
    }
  }

  if (speakBtn && 'speechSynthesis' in window) {
    speakBtn.addEventListener('click', () => {
      const answerBody = document.getElementById('answerBody');
      if (!answerBody) return;
      const textToSpeak = answerBody.innerText || answerBody.textContent;
      if (!textToSpeak.trim()) {
        showAppToast('No answer content available to speak.');
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak.slice(0, 350));
      utterance.lang = 'en-US';
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
      showAppToast('Speaking technical resolution aloud.');
    });
  }
}


// =========================================================================
// SIDEBAR NAVIGATION & SCROLL
// =========================================================================
function setupSidebarNavigation() {
  const navLinks = document.querySelectorAll('.sidebar .nav-link');
  
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
    });
  });

  // Focus Question Box on "Ask AI" nav click
  const navAskAi = document.getElementById('navAskAi');
  if (navAskAi) {
    navAskAi.addEventListener('click', () => {
      setTimeout(() => {
        const input = document.getElementById('questionInput');
        if (input) input.focus();
      }, 300);
    });
  }
}

// =========================================================================
// MACHINE SELECTION HANDLER
// =========================================================================
function setupMachineSelection() {
  const machineSelect = document.getElementById('machineSelect');
  if (!machineSelect) return;

  machineSelect.addEventListener('change', (e) => {
    const selectedKey = e.target.value;
    updateMachineMetadataUI(selectedKey);
    showAppToast(`Context switched to: ${MACHINE_CATALOG[selectedKey]?.shortName || selectedKey}`);
  });
}

function updateMachineMetadataUI(machineKey) {
  const machine = MACHINE_CATALOG[machineKey];
  if (!machine) return;

  // Update Top KPI cards
  const kpiMachine = document.getElementById('kpiTargetMachine');
  const kpiManual = document.getElementById('kpiManualName');
  const sidebarMachine = document.getElementById('sidebarMachineName');

  if (kpiMachine) kpiMachine.textContent = machine.shortName;
  if (kpiManual) kpiManual.textContent = machine.manualName;
  if (sidebarMachine) sidebarMachine.textContent = machine.shortName;

  // Update initial source fields if not yet answered
  const sourceManual = document.getElementById('sourceManualName');
  const sourceRev = document.getElementById('sourceRevision');
  const sourcePg = document.getElementById('sourcePage');

  if (sourceManual) sourceManual.textContent = machine.manualName;
  if (sourceRev) sourceRev.textContent = machine.revision;
  if (sourcePg) sourcePg.textContent = machine.defaultPage;
}

// =========================================================================
// QUICK PROMPT CHIPS HANDLER
// =========================================================================
function setupPromptChips() {
  const chips = document.querySelectorAll('.prompt-chip');
  const questionInput = document.getElementById('questionInput');
  
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      const query = chip.getAttribute('data-query');
      if (questionInput && query) {
        questionInput.value = query;
        questionInput.focus();
      }
    });
  });
}

// =========================================================================
// QUESTION FORM & "ASK AI" SUBMISSION
// =========================================================================
function setupFormHandlers() {
  const form = document.getElementById('aiQuestionForm');
  const resetBtn = document.getElementById('resetQuestionBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const viewFullManualBtn = document.getElementById('viewFullManualBtn');

  // Reset button
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const questionInput = document.getElementById('questionInput');
      if (questionInput) {
        questionInput.value = '';
        questionInput.focus();
      }
    });
  }

  // Clear history button
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', handleClearHistory);
  }

  // View full manual link
  if (viewFullManualBtn) {
    viewFullManualBtn.addEventListener('click', () => {
      const manualName = document.getElementById('sourceManualName').textContent.trim();
      showAppToast(`Opening document viewer for: ${manualName}`);
    });
  }

  // Submit Question
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const machineKey = document.getElementById('machineSelect').value;
      const questionText = document.getElementById('questionInput').value.trim();

      if (!questionText) {
        showAppToast('Please enter a machine question first.');
        document.getElementById('questionInput').focus();
        return;
      }

      // Execute AI Query
      submitAiQuestion(machineKey, questionText);
    });
  }
}

/**
 * Handles the AI question dispatch (routes between Django API and Mock Data)
 */
function submitAiQuestion(machineKey, question) {
  setLoadingState(true);

  // =====================================================================
  // DJANGO REST API INTEGRATION POINT
  // =====================================================================
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    /**
     * Django REST API Endpoint: POST /api/ai/query/
     * 
     * Expected Request Payload:
     * {
     *   "machine_id": machineKey,
     *   "question": question,
     *   "structure_aware": true
     * }
     * 
     * Expected Response JSON Schema:
     * {
     *   "status": "success",
     *   "title": "Spindle Overheat Resolution",
     *   "answer_html": "<p>Steps to resolve...</p>",
     *   "confidence": "98.4%",
     *   "source": {
     *      "manual_name": "CNC-500 Service Manual",
     *      "revision": "Rev 3.4 (2025)",
     *      "page_number": "Page 142",
     *      "hierarchy": "Chapter 4 > Spindle Subsystem"
     *   }
     * }
     */
    const endpointUrl = `${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.ASK_AI}`;

    let authHeader = '';
    try {
      const session = JSON.parse(sessionStorage.getItem('mma_auth_session') || '{}');
      if (session && session.token) {
        authHeader = `Token ${session.token}`;
      } else {
        // Fallback demo engineer token
        authHeader = 'Token 6e2571b57bb57498164fe20b62d7804d7a4f35cf';
      }
    } catch(e) {
      authHeader = 'Token 6e2571b57bb57498164fe20b62d7804d7a4f35cf';
    }

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (authHeader) {
      headers['Authorization'] = authHeader;
    }

    fetch(endpointUrl, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        machine_id: machineKey,
        question: question,
        structure_aware: true
      })
    })
    .then(response => {
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      setLoadingState(false);
      if (data.status === 'insufficient_evidence' || data.status === 'no_evidence') {
        renderMissingDocumentNotice(machineKey, question);
      } else {
        renderAiResponse({
          title: data.title || `${machineKey} Technical Resolution`,
          answerHtml: data.answer_html,
          manualName: data.source ? data.source.manual_name : '',
          revision: data.source ? data.source.revision : '',
          page: data.source ? data.source.page_number : '',
          hierarchy: data.source ? data.source.hierarchy : '',
          confidence: data.confidence || '95%'
        }, machineKey, question);
      }
    })
    .catch(error => {
      console.error('[Django API Error]', error);
      setLoadingState(false);
      showAppToast(`Backend connection failed: ${error.message}. Falling back to offline knowledge base.`);
      // Graceful fallback to mock data
      processMockQuery(machineKey, question);
    });


  } else {
    // =====================================================================
    // OFFLINE MOCK SIMULATION (Active during development)
    // =====================================================================
    setTimeout(() => {
      setLoadingState(false);
      processMockQuery(machineKey, question);
    }, 600);
  }
}

/**
 * Searches the knowledge base and workflow requests:
 * 1. Checks verified knowledge base entries.
 * 2. Checks newly approved/indexed workflow manuals.
 * 3. Checks if an active knowledge gap request already exists (prevents duplicate submission).
 * 4. If no document is found, renders the missing-document gap alert with "Notify Supervisor" button.
 */
function processMockQuery(machineKey, question) {
  const qLower = question.toLowerCase();
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];

  // 1. Check direct keyword match in verified catalog
  let match = MOCK_KNOWLEDGE_BASE.find(item => 
    item.keywords.some(kw => qLower.includes(kw))
  );

  if (match) {
    renderAiResponse(match, machineKey, question);
    return;
  }

  // 2. Check if a workflow request was resolved (indexed by Admin)
  if (typeof KnowledgeGapWorkflow !== 'undefined') {
    const allRequests = KnowledgeGapWorkflow.getRequests();
    
    // Check for resolved manual matching this query or machine
    const resolvedReq = allRequests.find(r => 
      r.status === 'Resolved' && 
      (r.machineId === machineKey || qLower.includes(r.machineId.toLowerCase()) || r.question.toLowerCase().includes(qLower) || qLower.includes(r.question.toLowerCase().slice(0, 20)))
    );

    if (resolvedReq && resolvedReq.submittedPdf) {
      const pdf = resolvedReq.submittedPdf;
      const resolvedMatch = {
        title: `Verified Manual Ingestion Match: ${pdf.fileName}`,
        manualName: pdf.fileName,
        revision: 'Rev 2.0 (Newly Indexed)',
        page: 'OEM Section 4.5 &bull; Chunks Verified',
        confidence: '98.6%',
        hierarchy: `${resolvedReq.machineName} > OEM Archive > Technical Ingestion`,
        answerHtml: `
          <div class="alert alert-success py-2 px-3 small mb-3 d-flex align-items-center gap-2">
            <i class="bi bi-shield-check text-success fs-5"></i>
            <div>
              <strong>Newly Approved &amp; Vector-Indexed Document:</strong> This answer was synthesized directly from the technical manual uploaded by Plant Supervisor and approved by System Admin (Request <strong>${resolvedReq.id}</strong>).
            </div>
          </div>
          <p class="mb-2 text-white">
            According to the newly indexed manual <strong>${escapeHtml(pdf.fileName)}</strong>:
          </p>
          <div class="p-3 border rounded border-secondary border-opacity-25 bg-dark mb-3">
            <strong class="d-block mb-1 text-warning"><i class="bi bi-file-earmark-check me-1"></i>Extracted Specification &amp; Calibration SOP:</strong>
            <p class="small text-white-50 mb-2">
              "${escapeHtml(pdf.explanation || 'Complete wiring schematic and torque calibration charts.')}"
            </p>
            <ul class="mb-0 ps-3 small text-white-50">
              <li>Apply standard OEM calibration torque with precision digital dynamometer.</li>
              <li>Verify telemetry baud rate register is configured to 115200 bps on port RS-485.</li>
              <li>Ensure sensor zero-drift offset remains within ±0.05% threshold before cycling.</li>
            </ul>
          </div>
        `
      };
      renderAiResponse(resolvedMatch, machineKey, question);
      return;
    }

    // 3. Check if an unresolved request already exists for this query/machine
    const existingReq = allRequests.find(r => 
      (r.status === 'Pending' || r.status === 'Under Review' || r.status === 'PDF Submitted to Admin') &&
      (r.question.toLowerCase() === qLower || qLower.includes(r.question.toLowerCase().slice(0, 25)) || r.question.toLowerCase().includes(qLower.slice(0, 25)))
    );

    if (existingReq) {
      renderExistingRequestNotice(existingReq, machineKey, question);
      return;
    }
  }

  // 4. Missing PDF Condition: No verified document found in knowledge base
  renderMissingDocumentNotice(machineKey, question);
}

function renderAiResponse(data, machineKey, question) {
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];

  // 1. Update AI Answer Area
  document.getElementById('answerHeading').innerHTML = `
    <i class="bi bi-tools text-primary me-2"></i>${escapeHtml(data.title)}
  `;
  document.getElementById('answerBody').innerHTML = data.answerHtml;
  document.getElementById('answerConfidence').textContent = `Confidence: ${data.confidence || '98.0%'}`;
  
  const now = new Date();
  document.getElementById('answerTimestamp').innerHTML = `
    <i class="bi bi-clock-history me-1"></i>Last Updated: Today at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
  `;

  // 2. Update Source Information (Requirement 5)
  document.getElementById('sourceManualName').textContent = data.manualName;
  document.getElementById('sourceManualName').title = data.manualName;
  document.getElementById('sourceRevision').textContent = data.revision;
  document.getElementById('sourcePage').textContent = data.page;
  
  if (data.hierarchy) {
    document.getElementById('sourceHierarchy').textContent = `Path: ${data.hierarchy}`;
  }

  // 3. Add to Query History
  addQueryToHistory({
    machine: machine.shortName,
    question: question,
    manual: data.manualName,
    revision: data.revision,
    page: data.page
  });

  // 4. Smooth scroll into view
  const answerContainer = document.getElementById('aiAnswerContainer');
  if (answerContainer) {
    answerContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  showAppToast('AI Answer and verified source citations updated.');
}

/**
 * Manages button loading spinner states
 */
function setLoadingState(isLoading) {
  const btn = document.getElementById('askAiBtn');
  const spinner = document.getElementById('btnSpinner');
  const icon = document.getElementById('btnIcon');
  const text = document.getElementById('btnText');

  if (!btn) return;

  if (isLoading) {
    btn.disabled = true;
    if (spinner) spinner.classList.remove('d-none');
    if (icon) icon.classList.add('d-none');
    if (text) text.textContent = 'Searching Manuals...';
  } else {
    btn.disabled = false;
    if (spinner) spinner.classList.add('d-none');
    if (icon) icon.classList.remove('d-none');
    if (text) text.textContent = 'Ask AI';
  }
}

// =========================================================================
// QUERY HISTORY MANAGEMENT
// =========================================================================
function addQueryToHistory(entry) {
  const now = new Date();
  const newRecord = {
    id: Date.now(),
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    machine: entry.machine,
    question: entry.question,
    manual: entry.manual,
    revision: entry.revision,
    page: entry.page
  };

  queryHistory.unshift(newRecord);
  persistQueryHistory();
  renderQueryHistoryTable();

  // DJANGO REST API INTEGRATION POINT: POST /api/queries/history/
  // If Django backend is enabled, send record to server for persistence:
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    fetch(`${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.GET_HISTORY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRecord)
    }).catch(err => console.error('[Django History Log Error]', err));
  }
}

function renderQueryHistoryTable() {
  const tbody = document.getElementById('historyTableBody');
  const counterBadge = document.getElementById('historyCounterBadge');
  
  if (counterBadge) counterBadge.textContent = queryHistory.length;
  if (!tbody) return;

  if (queryHistory.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-4 text-muted">
          <i class="bi bi-clock-history d-block fs-3 mb-1 text-secondary opacity-50"></i>
          No queries recorded yet. Use the "Ask AI" form above to begin.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = queryHistory.map(item => `
    <tr>
      <td class="ps-4 text-white-50 font-monospace">${item.timestamp}</td>
      <td class="fw-semibold text-white">${escapeHtml(item.machine)}</td>
      <td>
        <span class="d-inline-block text-truncate text-white-50" style="max-width: 320px;" title="${escapeHtml(item.question)}">
          ${escapeHtml(item.question)}
        </span>
      </td>
      <td>
        <span class="badge bg-dark text-cyan border border-info border-opacity-25 font-monospace">
          <i class="bi bi-file-earmark-pdf me-1 text-info"></i>${escapeHtml(item.manual)} &bull; ${escapeHtml(item.page)}
        </span>
      </td>
      <td class="text-end pe-4">
        <button class="btn btn-sm btn-link text-info text-decoration-none py-0" onclick="reRunQuery('${escapeHtml(item.question)}')">
          Re-ask <i class="bi bi-arrow-clockwise"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

function handleClearHistory() {
  queryHistory = [];
  persistQueryHistory();
  renderQueryHistoryTable();
  showAppToast('Query history cleared.');

  // DJANGO REST API INTEGRATION POINT: DELETE /api/queries/history/
  if (DJANGO_API_CONFIG.USE_DJANGO_BACKEND) {
    fetch(`${DJANGO_API_CONFIG.BASE_URL}${DJANGO_API_CONFIG.ENDPOINTS.CLEAR_HISTORY}`, {
      method: 'DELETE'
    }).catch(err => console.error('[Django History Clear Error]', err));
  }
}

// Global function to re-run query from history table
window.reRunQuery = function(questionText) {
  const questionInput = document.getElementById('questionInput');
  if (questionInput) {
    questionInput.value = questionText;
    questionInput.focus();
    const form = document.getElementById('aiQuestionForm');
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } else {
    window.location.href = `index.html?q=${encodeURIComponent(questionText)}#askAiSection`;
  }
};

// =========================================================================
// UTILITY FUNCTIONS
// =========================================================================
function showAppToast(message) {
  const toastEl = document.getElementById('appToast');
  const toastMsg = document.getElementById('toastMessage');
  if (toastEl && toastMsg) {
    toastMsg.textContent = message;
    const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
    toast.show();
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.toString().replace(/[&<>'"]/g, 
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
// KNOWLEDGE GAP WORKFLOW - FIELD ENGINEER CONTROLLER (PHASE 4)
// =========================================================================

/**
 * Renders the "No Relevant Technical Manual Found" gap interface
 * with an interactive "Notify Supervisor" button.
 */
function renderMissingDocumentNotice(machineKey, question) {
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];
  const answerContainer = document.getElementById('aiAnswerContainer');

  // Update Answer Header & Badges
  const headingEl = document.getElementById('answerHeading');
  if (headingEl) {
    headingEl.innerHTML = `
      <i class="bi bi-file-earmark-x text-warning me-2"></i>No Relevant Technical Manual Found
    `;
  }

  const confidenceEl = document.getElementById('answerConfidence');
  if (confidenceEl) {
    confidenceEl.className = 'badge bg-dark text-warning border border-warning border-opacity-50';
    confidenceEl.textContent = 'Confidence: < 35% (Below Retrieval Threshold)';
  }

  const now = new Date();
  const timeEl = document.getElementById('answerTimestamp');
  if (timeEl) {
    timeEl.innerHTML = `
      <i class="bi bi-clock-history me-1"></i>Search Completed: Today at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
    `;
  }

  // Render Missing Document Body with Action Card
  const bodyEl = document.getElementById('answerBody');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="alert alert-warning border-warning border-opacity-30 mb-3" style="background: rgba(245, 158, 11, 0.08);">
        <div class="d-flex align-items-start gap-2">
          <i class="bi bi-exclamation-triangle-fill text-warning fs-5 mt-1 flex-shrink-0"></i>
          <div>
            <strong class="text-white d-block mb-1">Knowledge Gap Identified in Technical Documentation</strong>
            <p class="text-white-50 small mb-0">
              The AI Technical Copilot scanned all indexed manuals for <strong>${escapeHtml(machine.name)}</strong>, but found no verified SOPs, wiring diagrams, or schematics matching: <em>"${escapeHtml(question)}"</em>.
            </p>
          </div>
        </div>
      </div>

      <div class="p-3 rounded border border-secondary border-opacity-25 bg-dark mb-2" id="supervisorNotificationCard">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div class="fw-semibold text-white small mb-1">
              <i class="bi bi-arrow-right-circle text-warning me-1"></i> Request Technical Manual Sourcing
            </div>
            <p class="text-white-50 small mb-0" style="font-size:0.78rem;">
              Notify Plant Supervisor Elena Rostova to investigate equipment archives and upload the required PDF manual for Admin approval.
            </p>
          </div>
          <button type="button" class="btn btn-warning fw-semibold px-3 py-2 btn-notify-supervisor" id="btnNotifySupervisor">
            <i class="bi bi-send-check-fill me-1"></i> Notify Supervisor
          </button>
        </div>
      </div>

      <div id="supervisorNotificationFeedback"></div>
    `;
  }

  // Update Source Information Card to show unindexed status
  const srcManual = document.getElementById('sourceManualName');
  const srcRev = document.getElementById('sourceRevision');
  const srcPage = document.getElementById('sourcePage');
  const srcPath = document.getElementById('sourceHierarchy');

  if (srcManual) {
    srcManual.textContent = 'None Indexed';
    srcManual.title = 'No relevant technical manual found in vector index';
  }
  if (srcRev) srcRev.textContent = 'Unmatched';
  if (srcPage) srcPage.textContent = 'N/A';
  if (srcPath) srcPath.textContent = 'Path: Unresolved Knowledge Gap > Sourcing Required';

  // Attach Notify Supervisor Event Listener
  const notifyBtn = document.getElementById('btnNotifySupervisor');
  if (notifyBtn) {
    notifyBtn.addEventListener('click', () => {
      handleNotifySupervisor(machineKey, question);
    });
  }

  // Smooth scroll to answer
  if (answerContainer) {
    answerContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  showAppToast('No relevant manual found. Knowledge gap resolution available.');
}

/**
 * Handles Supervisor notification dispatch and prevents duplicate submissions
 */
function handleNotifySupervisor(machineKey, question) {
  const notifyBtn = document.getElementById('btnNotifySupervisor');
  const feedbackEl = document.getElementById('supervisorNotificationFeedback');

  if (notifyBtn) {
    notifyBtn.disabled = true;
    notifyBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span> Submitting Request...';
  }

  if (typeof KnowledgeGapWorkflow === 'undefined') {
    showAppToast('Workflow service offline. Unable to dispatch notification.');
    if (notifyBtn) notifyBtn.disabled = false;
    return;
  }

  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];

  // Dispatch new Knowledge Gap Request
  const newReq = KnowledgeGapWorkflow.createRequest({
    engineerId: 'ENG-104',
    engineerName: 'Field Engineer (Alex Rivera)',
    machineId: machineKey,
    machineName: machine.name,
    question: question
  });

  // Update button to confirmed state
  if (notifyBtn) {
    notifyBtn.className = 'btn btn-success fw-semibold px-3 py-2';
    notifyBtn.disabled = true;
    notifyBtn.innerHTML = `<i class="bi bi-check2-circle me-1"></i> Supervisor Notified (${newReq.id})`;
  }

  // Show detailed confirmation banner
  if (feedbackEl) {
    feedbackEl.innerHTML = `
      <div class="alert alert-success mt-3 py-2 px-3 small border border-success border-opacity-30" style="background: rgba(34, 197, 94, 0.1);">
        <div class="d-flex align-items-center gap-2">
          <i class="bi bi-check-circle-fill text-success fs-5"></i>
          <div>
            <strong class="text-white d-block">Knowledge Gap Request Logged (${newReq.id})</strong>
            <span class="text-white-50">Plant Supervisor Elena Rostova has been notified. When the manual is submitted and approved by System Admin, you will receive an automatic topbar alert.</span>
          </div>
        </div>
      </div>
    `;
  }

  // Add query to history with (Gap Request Logged) indicator
  addQueryToHistory({
    machine: machine.shortName,
    question: `${question} [Req: ${newReq.id}]`,
    manual: 'Knowledge Gap Request Logged',
    revision: 'Pending Review',
    page: newReq.id
  });

  showAppToast(`Request ${newReq.id} submitted to Plant Supervisor.`);
}

/**
 * Renders notice when a request has already been logged for this question
 */
function renderExistingRequestNotice(existingReq, machineKey, question) {
  const machine = MACHINE_CATALOG[machineKey] || MACHINE_CATALOG['CNC-500'];
  const answerContainer = document.getElementById('aiAnswerContainer');

  const headingEl = document.getElementById('answerHeading');
  if (headingEl) {
    headingEl.innerHTML = `
      <i class="bi bi-hourglass-split text-warning me-2"></i>Knowledge Gap Request In Progress (${existingReq.id})
    `;
  }

  const confidenceEl = document.getElementById('answerConfidence');
  if (confidenceEl) {
    confidenceEl.className = 'badge bg-dark text-warning border border-warning border-opacity-50';
    confidenceEl.textContent = `Status: ${existingReq.status}`;
  }

  const bodyEl = document.getElementById('answerBody');
  if (bodyEl) {
    let statusText = 'Plant Supervisor is actively investigating plant archives for a candidate manual.';
    let badgeClass = 'under-review';

    if (existingReq.status === 'Pending') {
      statusText = 'Awaiting Plant Supervisor initial investigation and document sourcing.';
      badgeClass = 'pending';
    } else if (existingReq.status === 'PDF Submitted to Admin') {
      statusText = `Plant Supervisor has submitted "${existingReq.submittedPdf?.fileName || 'candidate manual'}". Awaiting Admin approval & vector ingestion.`;
      badgeClass = 'pdf-submitted';
    }

    bodyEl.innerHTML = `
      <div class="p-3 rounded border border-warning border-opacity-30 mb-3" style="background: rgba(245, 158, 11, 0.08);">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge-gap ${badgeClass}">${existingReq.status}</span>
          <small class="text-muted font-monospace">ID: ${existingReq.id}</small>
        </div>
        <h6 class="text-white fw-bold mb-1">Previous Request Already Logged</h6>
        <p class="text-white-50 small mb-2">
          ${statusText}
        </p>
        <div class="small text-muted font-monospace">
          Created: ${new Date(existingReq.createdAt).toLocaleString()} &bull; Machine: ${escapeHtml(existingReq.machineName)}
        </div>
      </div>
      <div class="d-flex justify-content-end">
        <button class="btn btn-sm btn-secondary-glass" disabled>
          <i class="bi bi-clock-history me-1"></i> Duplicate Request Prevented
        </button>
      </div>
    `;
  }

  if (answerContainer) {
    answerContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  showAppToast(`Request ${existingReq.id} is already in progress (${existingReq.status}).`);
}

/**
 * Controller singleton for Engineer workflow events and notification bell
 */
const KnowledgeGapEngineer = {
  init: function () {
    if (typeof KnowledgeGapWorkflow === 'undefined') {
      console.warn('[KnowledgeGapEngineer] KnowledgeGapWorkflow service not loaded.');
      return;
    }

    // 1. Mount Topbar Notification Bell
    KnowledgeGapWorkflow.renderNotificationBell('#engineerWorkflowNotifMount', 'engineer', (action) => {
      this.handleNotificationClick(action);
    });

    // 2. Setup Document Viewer Modal Actions
    const btnAskAbout = document.getElementById('btnAskAboutManual');
    if (btnAskAbout) {
      btnAskAbout.addEventListener('click', () => {
        const modalEl = document.getElementById('engineerDocViewerModal');
        if (modalEl) {
          const bsModal = bootstrap.Modal.getInstance(modalEl);
          if (bsModal) bsModal.hide();
        }

        const questionInput = document.getElementById('questionInput');
        if (questionInput) {
          questionInput.focus();
          const form = document.getElementById('aiQuestionForm');
          if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }

    // 3. Setup "View Full Manual" trigger
    const viewFullBtn = document.getElementById('viewFullManualBtn');
    if (viewFullBtn) {
      viewFullBtn.addEventListener('click', () => {
        const currentManual = document.getElementById('sourceManualName')?.textContent?.trim() || 'Manual';
        this.openManualViewer(currentManual);
      });
    }

    console.log('[KnowledgeGapEngineer] Initialized successfully.');
  },

  handleNotificationClick: function (action) {
    if (!action || !action.reqId) return;

    const req = KnowledgeGapWorkflow.getRequestById(action.reqId);
    if (!req) return;

    if (req.status === 'Resolved') {
      // Switch machine dropdown if available
      const machineSelect = document.getElementById('machineSelect');
      if (machineSelect && req.machineId) {
        machineSelect.value = req.machineId;
        updateMachineMetadataUI(req.machineId);
      }

      // Pre-fill question
      const questionInput = document.getElementById('questionInput');
      if (questionInput) questionInput.value = req.question;

      // Automatically run AI search to render the newly indexed answer
      submitAiQuestion(req.machineId || 'CNC-500', req.question);

      showAppToast(`Loaded newly indexed manual for request ${req.id}`);
    } else {
      this.openManualViewer(req.submittedPdf?.fileName || 'Technical Manual', req);
    }
  },

  openManualViewer: function (docName, reqData = null) {
    const modalEl = document.getElementById('engineerDocViewerModal');
    if (!modalEl) return;

    const elTitle = document.getElementById('engViewerDocTitle');
    const elMeta = document.getElementById('engViewerDocMeta');
    const elExcerpt = document.getElementById('engViewerDocExcerpt');
    const elReqId = document.getElementById('engineerDocViewerReqId');
    const elGapText = document.getElementById('engViewerGapText');

    if (elTitle) elTitle.textContent = docName;
    if (elReqId) elReqId.textContent = reqData ? `Request ID: ${reqData.id}` : 'Verified Vector Index Document';

    if (elMeta) {
      elMeta.innerHTML = `Applicable Equipment: <strong>${reqData ? reqData.machineName : 'Active Workstation'}</strong> &bull; Format: <strong>PDF 1.7 (OCR)</strong>`;
    }

    if (elExcerpt) {
      elExcerpt.innerHTML = `
        <h6 class="text-white fw-bold mb-2"><i class="bi bi-file-earmark-text text-info me-2"></i>Section Index &amp; Operational Overview</h6>
        <p class="text-white-50 small mb-2">
          ${reqData?.submittedPdf?.explanation || 'Full technical service documentation covering component schematics, diagnostic fault trees, and torque specifications.'}
        </p>
        <div class="alert alert-secondary py-2 px-3 small mb-0 text-white font-monospace" style="font-size:0.75rem;">
          [Vector Ingestion Status: PyMuPDF Extracted &bull; Chunked &bull; Qdrant Collection Ready]
        </div>
      `;
    }

    if (elGapText) {
      elGapText.innerHTML = reqData 
        ? `Sourced by Plant Supervisor Elena Rostova for Request <strong>${reqData.id}</strong> &bull; Approved by System Admin.`
        : 'Active manufacturer manual verified in local technical repository.';
    }

    const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
    bsModal.show();
  }
};

window.KnowledgeGapEngineer = KnowledgeGapEngineer;
