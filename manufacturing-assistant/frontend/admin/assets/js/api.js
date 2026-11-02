/**
 * api.js
 * Manufacturing Manual Intelligence Assistant - Centralized Django REST API Client
 * 
 * Strict Architecture Rules:
 * 1. Communicates exclusively with Preksha's Django REST API backend.
 * 2. Never communicates directly with Qdrant or OpenAI.
 * 3. Clearly indicates pending backend contracts rather than generating fake mock success.
 */

'use strict';

const API_CONFIG = {
    // Django REST API Base URL
    BASE_URL: 'http://localhost:8000/api',

    // Session storage key configured during login
    SESSION_STORAGE_KEY: 'mma_auth_session',

    // Endpoints mapped to Django REST API views
    ENDPOINTS: {
        // Authentication & Profile
        AUTH_ME: '/auth/me/',
        AUTH_LOGOUT: '/auth/logout/',

        // Overview / Metrics
        STATS_OVERVIEW: '/admin/stats/overview/',

        // Machine Management
        MACHINES_LIST: '/machines/',
        MACHINE_DETAIL: (id) => `/machines/${id}/`,

        // Manual Management
        MANUALS_LIST: '/manuals/',
        MANUAL_UPLOAD: '/manuals/upload/',
        MANUAL_DETAIL: (id) => `/manuals/${id}/`,
        MANUAL_STATUS: (id) => `/manuals/${id}/status/`,

        // AI Knowledge Base & Pipeline
        AI_KB_STATUS: '/ai/knowledge-base/status/',
        AI_PIPELINE_STATUS: '/ai/pipeline/status/',

        // User Management
        USERS_LIST: '/users/',
        USER_ROLE_UPDATE: (id) => `/users/${id}/role/`,

        // System Activity Logs
        ACTIVITY_LOGS: '/logs/activity/'
    }
};

/**
 * Standard HTTP Request Wrapper for Django REST API
 */
async function request(endpoint, options = {}) {
    const url = `${API_CONFIG.BASE_URL}${endpoint}`;
    
    // Retrieve authentication token if present
    let token = null;
    try {
        const session = JSON.parse(sessionStorage.getItem(API_CONFIG.SESSION_STORAGE_KEY) || '{}');
        token = session.token || session.access || null;
    } catch (e) {
        token = null;
    }

    const headers = {
        'Accept': 'application/json',
        ...(options.headers || {})
    };

    // Attach Bearer token if available
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Do not set Content-Type for FormData (browser sets boundary automatically)
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers
        });

        // Parse JSON or return empty object
        let data = {};
        try {
            data = await response.json();
        } catch (e) {
            data = { statusText: response.statusText };
        }

        if (!response.ok) {
            return {
                ok: false,
                status: response.status,
                error: data.detail || data.message || `Request failed with status ${response.status}`,
                data: null,
                isPendingContract: response.status === 404
            };
        }

        return {
            ok: true,
            status: response.status,
            data: data,
            error: null
        };

    } catch (networkError) {
        // Django backend offline or endpoint not yet configured
        return {
            ok: false,
            status: 0,
            error: `Unable to reach Django API at ${url}. Backend server is currently offline or pending integration.`,
            data: null,
            isPendingContract: true
        };
    }
}

/**
 * API Module Exports
 */
const API = {
    // ----------------------------------------------------------------------
    // 1. Dashboard Overview Stats
    // ----------------------------------------------------------------------
    stats: {
        async getOverview() {
            return await request(API_CONFIG.ENDPOINTS.STATS_OVERVIEW);
        }
    },

    // ----------------------------------------------------------------------
    // 2. Machine Management
    // ----------------------------------------------------------------------
    machines: {
        async list(queryParams = {}) {
            const query = new URLSearchParams(queryParams).toString();
            const endpoint = query ? `${API_CONFIG.ENDPOINTS.MACHINES_LIST}?${query}` : API_CONFIG.ENDPOINTS.MACHINES_LIST;
            return await request(endpoint);
        },

        async getById(id) {
            return await request(API_CONFIG.ENDPOINTS.MACHINE_DETAIL(id));
        },

        async create(machineData) {
            return await request(API_CONFIG.ENDPOINTS.MACHINES_LIST, {
                method: 'POST',
                body: JSON.stringify(machineData)
            });
        },

        async update(id, machineData) {
            return await request(API_CONFIG.ENDPOINTS.MACHINE_DETAIL(id), {
                method: 'PUT',
                body: JSON.stringify(machineData)
            });
        },

        async delete(id) {
            return await request(API_CONFIG.ENDPOINTS.MACHINE_DETAIL(id), {
                method: 'DELETE'
            });
        }
    },

    // ----------------------------------------------------------------------
    // 3. Manual Management
    // ----------------------------------------------------------------------
    manuals: {
        async list(queryParams = {}) {
            const query = new URLSearchParams(queryParams).toString();
            const endpoint = query ? `${API_CONFIG.ENDPOINTS.MANUALS_LIST}?${query}` : API_CONFIG.ENDPOINTS.MANUALS_LIST;
            return await request(endpoint);
        },

        async getDetails(id) {
            return await request(API_CONFIG.ENDPOINTS.MANUAL_DETAIL(id));
        },

        async getStatus(id) {
            return await request(API_CONFIG.ENDPOINTS.MANUAL_STATUS(id));
        },

        async upload(formData) {
            return await request(API_CONFIG.ENDPOINTS.MANUAL_UPLOAD, {
                method: 'POST',
                body: formData
            });
        }
    },

    // ----------------------------------------------------------------------
    // 4. User Management (Admin, Engineer, Supervisor)
    // ----------------------------------------------------------------------
    users: {
        async list() {
            return await request(API_CONFIG.ENDPOINTS.USERS_LIST);
        },

        async updateRole(userId, newRole) {
            return await request(API_CONFIG.ENDPOINTS.USER_ROLE_UPDATE(userId), {
                method: 'PATCH',
                body: JSON.stringify({ role: newRole })
            });
        }
    },

    // ----------------------------------------------------------------------
    // 5. Activity Logs
    // ----------------------------------------------------------------------
    logs: {
        async list() {
            return await request(API_CONFIG.ENDPOINTS.ACTIVITY_LOGS);
        }
    },

    // ----------------------------------------------------------------------
    // 6. AI Knowledge Base & Pipeline Status
    // ----------------------------------------------------------------------
    ai: {
        async getKnowledgeBaseStatus() {
            return await request(API_CONFIG.ENDPOINTS.AI_KB_STATUS);
        },

        async getPipelineStatus() {
            return await request(API_CONFIG.ENDPOINTS.AI_PIPELINE_STATUS);
        }
    },

    // ----------------------------------------------------------------------
    // Helper: Non-intrusive UI notice for pending Django endpoints
    // ----------------------------------------------------------------------
    notifyContractPending(containerId, moduleName) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const notice = document.createElement('div');
        notice.className = 'alert alert-info py-2 px-3 mb-3 d-flex align-items-center gap-2';
        notice.style.fontSize = '0.82rem';
        notice.style.background = 'rgba(201, 154, 86, 0.14)';
        notice.style.borderColor = 'rgba(201, 154, 86, 0.35)';
        notice.style.color = '#F5EBE0';
        notice.innerHTML = `
            <i class="bi bi-info-circle-fill" style="color: #E9B96E; font-size: 1rem;"></i>
            <div>
                <strong style="color: #E9B96E;">${moduleName} Backend Contract Pending:</strong> Connected to Django endpoint. Awaiting Preksha's REST API deployment.
            </div>
        `;
        container.prepend(notice);
    }
};

window.MMA_API = API;

