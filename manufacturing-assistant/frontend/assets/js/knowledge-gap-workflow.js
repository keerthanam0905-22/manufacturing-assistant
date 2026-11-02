/**
 * knowledge-gap-workflow.js
 * Manufacturing Assistant - Three-Role Knowledge Gap Resolution Workflow
 * 
 * FRONTEND DEMONSTRATION & SAMPLE DATA STORE
 * NOTE: localStorage is utilized strictly for client-side state demonstration
 * between the three role portals (Engineer -> Supervisor -> Admin).
 * 
 * All service functions are structured as API adapters ready for replacement
 * with asynchronous Django REST API endpoints.
 */

(function (window) {
    'use strict';

    // Storage keys for demo session state
    const STORAGE_KEY_REQUESTS = 'mfg_demo_knowledge_gap_requests_v1';
    const STORAGE_KEY_NOTIFS   = 'mfg_demo_workflow_notifications_v1';

    // Default Seed Sample Data
    const DEFAULT_REQUESTS = [
        {
            id: 'KGR-1041',
            engineerId: 'ENG-101',
            engineerName: 'Alex Rivera',
            machineId: 'CNC-500',
            machineName: 'CNC Milling Machine 5-Axis (CNC-500-HD)',
            question: 'How do I troubleshoot Spindle Overheat Error E-304?',
            createdAt: '2026-11-01T09:30:00Z',
            status: 'Resolved',
            supervisorNotes: 'Verified with OEM service guide. Chiller flush procedure approved.',
            submittedPdf: {
                fileName: 'CNC-500-MNT-Manual-Rev3.4.pdf',
                fileSize: 4820000,
                explanation: 'Official Haas spindle maintenance section 4.3.2 covers thermal ceiling.',
                submittedAt: '2026-11-01T11:15:00Z'
            },
            adminDecision: {
                decision: 'Approved',
                decidedAt: '2026-11-01T11:45:00Z',
                indexingStatus: 'Successfully Indexed'
            }
        },
        {
            id: 'KGR-1042',
            engineerId: 'ENG-102',
            engineerName: 'Marcus Chen',
            machineId: 'HMP-250',
            machineName: 'Hydraulic Injection Molding Press (HMP-250-V)',
            question: 'What is the laser cutting nozzle alignment spec and hydraulic pressure differential for HMP-250?',
            createdAt: '2026-11-02T08:15:00Z',
            status: 'Pending',
            supervisorNotes: '',
            submittedPdf: null,
            adminDecision: null
        },
        {
            id: 'KGR-1043',
            engineerId: 'ENG-103',
            engineerName: 'Sarah Jenkins',
            machineId: 'IRB-6700',
            machineName: 'Industrial Robotic Arm 6-Axis (IRB-6700-200)',
            question: 'Robotic arm safety interlock optical beam sensor bypass calibration procedure during maintenance.',
            createdAt: '2026-11-02T09:00:00Z',
            status: 'Under Review',
            supervisorNotes: 'Investigating ABB field service bulletin for optical curtain alignment.',
            submittedPdf: null,
            adminDecision: null
        },
        {
            id: 'KGR-1044',
            engineerId: 'ENG-104',
            engineerName: 'Dev Patel',
            machineId: 'ACS-100',
            machineName: 'Automated Conveyor Sorting System (ACS-100-PRO)',
            question: 'Conveyor sorting drive motor torque sensor calibration and telemetry baud rate setting.',
            createdAt: '2026-11-02T10:10:00Z',
            status: 'PDF Submitted to Admin',
            supervisorNotes: 'Found OEM supplementary electrical manual from plant archive.',
            submittedPdf: {
                fileName: 'ACS-100-Drive-Motor-Torque-Calibration-Rev2.pdf',
                fileSize: 3250000,
                explanation: 'Contains complete wiring schematic and 45 Nm torque calibration chart.',
                submittedAt: '2026-11-02T10:45:00Z'
            },
            adminDecision: null
        }
    ];

    const DEFAULT_NOTIFICATIONS = [
        // Supervisor Notifications
        {
            id: 'NOTIF-SUP-1',
            targetRole: 'supervisor',
            title: 'New Unanswered Question',
            message: 'Engineer Marcus Chen (ENG-102) requested manual data for Hydraulic Press HMP-250.',
            timestamp: '15 mins ago',
            read: false,
            requestId: 'KGR-1042',
            actionType: 'open_request'
        },
        {
            id: 'NOTIF-SUP-2',
            targetRole: 'supervisor',
            title: 'Under Review Notice',
            message: 'Request KGR-1043 (Sarah Jenkins) is awaiting technical PDF attachment.',
            timestamp: '1 hour ago',
            read: true,
            requestId: 'KGR-1043',
            actionType: 'open_request'
        },
        // Admin Notifications
        {
            id: 'NOTIF-ADM-1',
            targetRole: 'admin',
            title: 'New PDF Awaiting Approval',
            message: 'Supervisor Elena Rostova submitted "ACS-100-Drive-Motor-Torque-Calibration-Rev2.pdf" for approval.',
            timestamp: '30 mins ago',
            read: false,
            requestId: 'KGR-1044',
            actionType: 'review_pdf'
        },
        // Engineer Notifications
        {
            id: 'NOTIF-ENG-1',
            targetRole: 'engineer',
            title: 'Manual Added to Knowledge Base',
            message: 'Good news! A new manual related to your question on Spindle Overheat (E-304) has been indexed.',
            documentName: 'CNC-500-MNT-Manual-Rev3.4.pdf',
            question: 'How do I troubleshoot Spindle Overheat Error E-304?',
            timestamp: '2 hours ago',
            read: false,
            requestId: 'KGR-1041',
            actionType: 'view_manual'
        }
    ];

    // ============================================================
    // INTERNAL STORAGE ENGINE (Client-Side Simulation Layer)
    // ============================================================
    class WorkflowStore {
        static getRequests() {
            try {
                const stored = localStorage.getItem(STORAGE_KEY_REQUESTS);
                if (stored) return JSON.parse(stored);
            } catch (e) {
                console.warn('[WorkflowStore] localStorage unavailable, using defaults');
            }
            this.setRequests(DEFAULT_REQUESTS);
            return DEFAULT_REQUESTS;
        }

        static setRequests(data) {
            try {
                localStorage.setItem(STORAGE_KEY_REQUESTS, JSON.stringify(data));
            } catch (e) {}
        }

        static getNotifications() {
            try {
                const stored = localStorage.getItem(STORAGE_KEY_NOTIFS);
                if (stored) return JSON.parse(stored);
            } catch (e) {
                console.warn('[WorkflowStore] localStorage unavailable, using defaults');
            }
            this.setNotifications(DEFAULT_NOTIFICATIONS);
            return DEFAULT_NOTIFICATIONS;
        }

        static setNotifications(data) {
            try {
                localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify(data));
            } catch (e) {}
        }
    }

    // ============================================================
    // WORKFLOW SERVICE API ADAPTER
    // (Ready to swap with Django REST API fetch calls)
    // ============================================================
    const KnowledgeGapWorkflow = {
        /**
         * Get requests filtered by status or search keyword
         */
        getRequests: function (filters = {}) {
            let list = WorkflowStore.getRequests();
            if (filters.status && filters.status !== 'all') {
                list = list.filter(r => r.status.toLowerCase() === filters.status.toLowerCase());
            }
            if (filters.search) {
                const q = filters.search.toLowerCase();
                list = list.filter(r => 
                    r.id.toLowerCase().includes(q) ||
                    r.engineerName.toLowerCase().includes(q) ||
                    r.machineName.toLowerCase().includes(q) ||
                    r.question.toLowerCase().includes(q)
                );
            }
            return list;
        },

        /**
         * Get single request by ID
         */
        getRequestById: function (id) {
            const list = WorkflowStore.getRequests();
            return list.find(r => r.id === id) || null;
        },

        /**
         * Engineer creates a new Knowledge Gap Request
         */
        createRequest: function (data) {
            const list = WorkflowStore.getRequests();
            const newId = `KGR-${1040 + list.length + 1}`;
            const newReq = {
                id: newId,
                engineerId: data.engineerId || 'ENG-101',
                engineerName: data.engineerName || 'Field Engineer',
                machineId: data.machineId || 'CNC-500',
                machineName: data.machineName || 'Machinery Unit',
                question: data.question || '',
                createdAt: new Date().toISOString(),
                status: 'Pending',
                supervisorNotes: '',
                submittedPdf: null,
                adminDecision: null
            };
            list.unshift(newReq);
            WorkflowStore.setRequests(list);

            // Add notification for Supervisor
            this.addNotification({
                targetRole: 'supervisor',
                title: 'New Unanswered Question',
                message: `New request ${newId} received from ${newReq.engineerName}.`,
                requestId: newId,
                actionType: 'open_request'
            });

            return newReq;
        },

        /**
         * Supervisor updates status (e.g. "Under Review")
         */
        updateRequestStatus: function (id, status, notes = null) {
            const list = WorkflowStore.getRequests();
            const req = list.find(r => r.id === id);
            if (!req) return null;

            req.status = status;
            if (notes !== null) req.supervisorNotes = notes;

            WorkflowStore.setRequests(list);
            return req;
        },

        /**
         * Supervisor submits a relevant PDF to Admin
         */
        submitPdf: function (id, { fileName, fileSize, explanation }) {
            const list = WorkflowStore.getRequests();
            const req = list.find(r => r.id === id);
            if (!req) return null;

            req.status = 'PDF Submitted to Admin';
            req.submittedPdf = {
                fileName: fileName || 'Uploaded-Technical-Manual.pdf',
                fileSize: fileSize || 3500000,
                explanation: explanation || 'Provided by Plant Supervisor.',
                submittedAt: new Date().toISOString()
            };

            WorkflowStore.setRequests(list);

            // Dispatch notification to Admin
            this.addNotification({
                targetRole: 'admin',
                title: 'Supervisor Submitted PDF',
                message: `Supervisor has submitted "${req.submittedPdf.fileName}" for approval (Request ${id}).`,
                requestId: id,
                actionType: 'review_pdf'
            });

            return req;
        },

        /**
         * Admin reviews PDF: Approve or Reject
         */
        reviewPdf: function (id, { decision, rejectionReason = '', onPipelineProgress = null }) {
            const list = WorkflowStore.getRequests();
            const req = list.find(r => r.id === id);
            if (!req) return null;

            if (decision === 'Approved') {
                req.status = 'Resolved';
                req.adminDecision = {
                    decision: 'Approved',
                    decidedAt: new Date().toISOString(),
                    indexingStatus: 'Approved'
                };
                WorkflowStore.setRequests(list);

                // Notify Engineer that new PDF is available
                this.addNotification({
                    targetRole: 'engineer',
                    title: 'New Manual Available & Indexed',
                    message: `Manual "${req.submittedPdf?.fileName || 'Technical Manual'}" has been approved and indexed into the AI Knowledge Base.`,
                    documentName: req.submittedPdf?.fileName,
                    question: req.question,
                    requestId: id,
                    actionType: 'view_manual'
                });

                // Simulate Frontend Indexing Pipeline (Separated Demo State)
                if (typeof onPipelineProgress === 'function') {
                    const steps = ['Approved', 'Processing', 'Indexing', 'Successfully Indexed'];
                    steps.forEach((step, idx) => {
                        setTimeout(() => {
                            req.adminDecision.indexingStatus = step;
                            WorkflowStore.setRequests(list);
                            onPipelineProgress(step, idx === steps.length - 1);
                        }, (idx + 1) * 800);
                    });
                }

            } else if (decision === 'Rejected') {
                req.status = 'Under Review'; // Returns to Supervisor
                req.adminDecision = {
                    decision: 'Rejected',
                    decidedAt: new Date().toISOString(),
                    rejectionReason: rejectionReason || 'Information does not match compliance checklist.'
                };
                WorkflowStore.setRequests(list);

                // Notify Supervisor
                this.addNotification({
                    targetRole: 'supervisor',
                    title: 'PDF Submission Rejected',
                    message: `Admin rejected submission for ${id}. Reason: "${req.adminDecision.rejectionReason}".`,
                    requestId: id,
                    actionType: 'open_request'
                });
            }

            return req;
        },

        // ========================================================
        // NOTIFICATIONS API
        // ========================================================
        getNotifications: function (role) {
            const notifs = WorkflowStore.getNotifications();
            if (!role) return notifs;
            return notifs.filter(n => n.targetRole === role);
        },

        getUnreadCount: function (role) {
            const list = this.getNotifications(role);
            return list.filter(n => !n.read).length;
        },

        markNotificationRead: function (id) {
            const list = WorkflowStore.getNotifications();
            const notif = list.find(n => n.id === id);
            if (notif) {
                notif.read = true;
                WorkflowStore.setNotifications(list);
            }
        },

        markAllNotificationsRead: function (role) {
            const list = WorkflowStore.getNotifications();
            list.forEach(n => {
                if (!role || n.targetRole === role) {
                    n.read = true;
                }
            });
            WorkflowStore.setNotifications(list);
        },

        addNotification: function ({ targetRole, title, message, requestId, actionType, documentName, question }) {
            const list = WorkflowStore.getNotifications();
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                targetRole,
                title,
                message,
                documentName: documentName || null,
                question: question || null,
                timestamp: 'Just now',
                read: false,
                requestId,
                actionType: actionType || 'open_request'
            };
            list.unshift(newNotif);
            WorkflowStore.setNotifications(list);
            return newNotif;
        },

        // ========================================================
        // REUSABLE NOTIFICATION BELL UI COMPONENT
        // ========================================================
        renderNotificationBell: function (containerSelector, role, onAction = null) {
            const container = typeof containerSelector === 'string' 
                ? document.querySelector(containerSelector) 
                : containerSelector;

            if (!container) return;

            const notifs = this.getNotifications(role);
            const unreadCount = notifs.filter(n => !n.read).length;

            const html = `
                <div class="workflow-notification-wrapper" id="workflowNotifWrap-${role}">
                    <button class="btn-notification-bell" id="btnWorkflowNotif-${role}" title="Workflow Notifications" aria-label="Notifications" type="button">
                        <i class="bi bi-bell-fill"></i>
                        <span class="notification-badge-count ${unreadCount === 0 ? 'zero' : ''}" id="workflowNotifBadge-${role}">${unreadCount}</span>
                    </button>
                    <div class="workflow-notification-menu" id="workflowNotifMenu-${role}">
                        <div class="notification-menu-header">
                            <h6><i class="bi bi-bell me-1 text-warning"></i> Notifications</h6>
                            <button type="button" class="btn-mark-all-read" id="btnMarkAllRead-${role}">Mark all read</button>
                        </div>
                        <div class="notification-menu-list" id="workflowNotifList-${role}">
                            ${this._buildNotificationItemsHtml(notifs)}
                        </div>
                    </div>
                </div>
            `;

            container.innerHTML = html;
            this._attachNotificationEvents(role, onAction);
        },

        _buildNotificationItemsHtml: function (notifs) {
            if (!notifs || notifs.length === 0) {
                return '<div class="notification-empty-state"><i class="bi bi-bell-slash fs-4 d-block mb-1 text-muted"></i>No workflow notifications</div>';
            }

            return notifs.map(n => `
                <div class="notification-item ${n.read ? 'read' : 'unread'}" data-notif-id="${n.id}" data-req-id="${n.requestId || ''}" data-action="${n.actionType}">
                    <div class="notification-item-icon">
                        <i class="bi ${n.actionType === 'review_pdf' ? 'bi-file-earmark-check-fill' : n.actionType === 'view_manual' ? 'bi-journal-bookmark-fill' : 'bi-chat-left-dots-fill'}"></i>
                    </div>
                    <div class="notification-item-content">
                        <div class="notification-item-title">${this._escape(n.title)}</div>
                        <div class="notification-item-desc">${this._escape(n.message)}</div>
                        ${n.documentName ? `<div class="notification-item-doc text-warning small mt-1"><i class="bi bi-file-earmark-pdf me-1"></i>${this._escape(n.documentName)}</div>` : ''}
                        ${n.question ? `<div class="notification-item-q text-white-50 small fst-italic mt-1" style="font-size:0.75rem;">&ldquo;${this._escape(n.question.length > 60 ? n.question.slice(0, 58) + '...' : n.question)}&rdquo;</div>` : ''}
                        <div class="notification-item-meta mt-1">
                            <span><i class="bi bi-clock me-1"></i>${this._escape(n.timestamp)}</span>
                            ${n.requestId ? `<span class="badge bg-dark border border-secondary font-monospace" style="font-size:0.65rem;">${n.requestId}</span>` : ''}
                        </div>
                    </div>
                </div>
            `).join('');
        },

        _attachNotificationEvents: function (role, onAction) {
            const btn = document.getElementById(`btnWorkflowNotif-${role}`);
            const menu = document.getElementById(`workflowNotifMenu-${role}`);
            const markAllBtn = document.getElementById(`btnMarkAllRead-${role}`);
            const listEl = document.getElementById(`workflowNotifList-${role}`);

            if (!btn || !menu) return;

            // Toggle dropdown
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                menu.classList.toggle('show');
            });

            // Mark all read
            if (markAllBtn) {
                markAllBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.markAllNotificationsRead(role);
                    this.updateNotificationBadge(role);
                    listEl.querySelectorAll('.notification-item.unread').forEach(el => {
                        el.classList.remove('unread');
                        el.classList.add('read');
                    });
                });
            }

            // Click single notification
            if (listEl) {
                listEl.addEventListener('click', (e) => {
                    const item = e.target.closest('.notification-item');
                    if (!item) return;

                    const notifId = item.getAttribute('data-notif-id');
                    const reqId = item.getAttribute('data-req-id');
                    const action = item.getAttribute('data-action');

                    this.markNotificationRead(notifId);
                    item.classList.remove('unread');
                    item.classList.add('read');
                    this.updateNotificationBadge(role);
                    menu.classList.remove('show');

                    if (typeof onAction === 'function') {
                        onAction({ notifId, reqId, action });
                    }
                });
            }

            // Close on click outside
            document.addEventListener('click', (e) => {
                if (!e.target.closest(`#workflowNotifWrap-${role}`)) {
                    menu.classList.remove('show');
                }
            });
        },

        updateNotificationBadge: function (role) {
            const count = this.getUnreadCount(role);
            const badge = document.getElementById(`workflowNotifBadge-${role}`);
            if (badge) {
                badge.textContent = count;
                if (count === 0) {
                    badge.classList.add('zero');
                } else {
                    badge.classList.remove('zero');
                }
            }
        },

        _escape: function (str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }
    };

    // Expose on global window object
    window.KnowledgeGapWorkflow = KnowledgeGapWorkflow;

})(window);

