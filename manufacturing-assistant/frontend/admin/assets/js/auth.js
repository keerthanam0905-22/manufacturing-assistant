/**
 * auth.js
 * Manufacturing Manual Intelligence Assistant - Common Role-Based Authentication Controller
 * Handles client-side validation, password visibility toggling, video background fallback,
 * and Django REST API authentication integration with strict role-matching enforcement.
 */

'use strict';

// ==========================================================================
// Authentication Configuration & Endpoints
// ==========================================================================
const AUTH_CONFIG = {
    // Configurable base URL for Django REST API backend
    API_BASE_URL: 'http://localhost:8000/api',
    LOGIN_ENDPOINT: '/auth/login/',

    // Exact supported user roles
    VALID_ROLES: ['admin', 'engineer', 'supervisor'],

    // Role-based redirect destinations upon successful backend authorization
    ROLE_REDIRECTS: {
        admin: 'pages/dashboard.html',
        engineer: '../engineer/index.html',
        supervisor: '../supervisor/index.html'
    },

    // Session storage key for authenticated token and user details
    SESSION_STORAGE_KEY: 'mma_auth_session'
};

// ==========================================================================
// DOM Elements Cache
// ==========================================================================
const DOM = {
    form: document.getElementById('login-form'),
    roleSelect: document.getElementById('role'),
    emailInput: document.getElementById('email'),
    passwordInput: document.getElementById('password'),
    togglePasswordBtn: document.getElementById('toggle-password'),
    togglePasswordIcon: document.getElementById('toggle-password-icon'),
    submitBtn: document.getElementById('login-btn'),
    btnSpinner: document.getElementById('btn-spinner'),
    btnText: document.getElementById('btn-text'),
    authAlert: document.getElementById('auth-alert'),
    bgVideo: document.getElementById('bg-video'),
    videoWrapper: document.querySelector('.video-bg-wrapper')
};

// Track submission state to prevent repeated or overlapping requests
let isSubmitting = false;

// ==========================================================================
// Background Video Playback & Fallback Handling
// ==========================================================================
function initVideoBackground() {
    const video = DOM.bgVideo;
    if (!video) return;

    // Ensure muted is set both as attribute and DOM property for universal autoplay
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;

    const attemptPlay = () => {
        const playPromise = video.play();
        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    console.info('[VIDEO] Background video is playing successfully.');
                })
                .catch((err) => {
                    console.warn('[VIDEO] Autoplay deferred by browser security policy. Will play on first interaction:', err);
                });
        }
    };

    attemptPlay();

    // Universal browser fallback: if browser deferred autoplay, start on first user interaction
    const interactionEvents = ['click', 'keydown', 'touchstart', 'scroll'];
    const startOnInteraction = () => {
        if (video.paused) {
            video.play().catch(() => {});
        }
        interactionEvents.forEach(evt => window.removeEventListener(evt, startOnInteraction));
    };
    interactionEvents.forEach(evt => window.addEventListener(evt, startOnInteraction, { passive: true }));

    // Listen for error only if video really fails
    video.addEventListener('error', (e) => {
        console.error('[VIDEO] Video element reported error:', video.error);
    });
}

// ==========================================================================
// Password Visibility Toggle
// ==========================================================================
function initPasswordToggle() {
    if (!DOM.togglePasswordBtn || !DOM.passwordInput || !DOM.togglePasswordIcon) return;

    DOM.togglePasswordBtn.addEventListener('click', () => {
        const isPassword = DOM.passwordInput.getAttribute('type') === 'password';
        const newType = isPassword ? 'text' : 'password';

        DOM.passwordInput.setAttribute('type', newType);
        DOM.togglePasswordBtn.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
        DOM.togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');

        if (isPassword) {
            DOM.togglePasswordIcon.classList.remove('bi-eye-fill');
            DOM.togglePasswordIcon.classList.add('bi-eye-slash-fill');
        } else {
            DOM.togglePasswordIcon.classList.remove('bi-eye-slash-fill');
            DOM.togglePasswordIcon.classList.add('bi-eye-fill');
        }
    });
}

// ==========================================================================
// Alert Banner Helper
// ==========================================================================
function showAuthAlert(message, type = 'danger') {
    if (!DOM.authAlert) return;

    DOM.authAlert.className = `alert alert-${type}`;
    DOM.authAlert.innerHTML = `
        <div class="d-flex align-items-center">
            <i class="bi ${type === 'success' ? 'bi-check-circle-fill' : type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-exclamation-octagon-fill'} me-2 fs-6"></i>
            <div>${message}</div>
        </div>
    `;
    DOM.authAlert.classList.remove('d-none');
}

function hideAuthAlert() {
    if (!DOM.authAlert) return;
    DOM.authAlert.classList.add('d-none');
    DOM.authAlert.innerHTML = '';
}

// ==========================================================================
// Form Validation Helpers
// ==========================================================================
function validateEmail(email) {
    // RFC 5322 compliant regex for corporate/standard email formats
    const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    return emailPattern.test(String(email).trim());
}

function setFieldValidationState(inputElement, isValid, customMessage = '') {
    const inputGroup = inputElement.closest('.input-group');
    const feedbackElement = inputGroup ? inputGroup.nextElementSibling : null;

    if (!isValid) {
        if (inputGroup) inputGroup.classList.add('is-invalid');
        inputElement.classList.add('is-invalid');
        inputElement.setAttribute('aria-invalid', 'true');
        if (feedbackElement && feedbackElement.classList.contains('invalid-feedback') && customMessage) {
            feedbackElement.textContent = customMessage;
        }
    } else {
        if (inputGroup) inputGroup.classList.remove('is-invalid');
        inputElement.classList.remove('is-invalid');
        inputElement.removeAttribute('aria-invalid');
    }
}

function clearValidationErrors() {
    hideAuthAlert();
    [DOM.roleSelect, DOM.emailInput, DOM.passwordInput].forEach((el) => {
        if (el) setFieldValidationState(el, true);
    });
}

function attachInputValidationListeners() {
    // Real-time clearance of errors when the user edits fields
    DOM.roleSelect?.addEventListener('change', () => {
        if (DOM.roleSelect.value) {
            setFieldValidationState(DOM.roleSelect, true);
        }
    });

    DOM.emailInput?.addEventListener('input', () => {
        if (DOM.emailInput.value.trim() && validateEmail(DOM.emailInput.value.trim())) {
            setFieldValidationState(DOM.emailInput, true);
        }
    });

    DOM.passwordInput?.addEventListener('input', () => {
        if (DOM.passwordInput.value.trim()) {
            setFieldValidationState(DOM.passwordInput, true);
        }
    });
}

// ==========================================================================
// Loading & Form Submission State
// ==========================================================================
function setLoadingState(isLoading) {
    isSubmitting = isLoading;

    if (DOM.submitBtn) {
        DOM.submitBtn.disabled = isLoading;
    }

    if (DOM.btnSpinner) {
        if (isLoading) {
            DOM.btnSpinner.classList.remove('d-none');
        } else {
            DOM.btnSpinner.classList.add('d-none');
        }
    }

    if (DOM.btnText) {
        DOM.btnText.textContent = isLoading ? 'Authenticating...' : 'Authenticate & Access Portal';
    }

    // Disable inputs while request is actively dispatched to avoid mutation
    [DOM.roleSelect, DOM.emailInput, DOM.passwordInput, DOM.togglePasswordBtn].forEach((el) => {
        if (el) el.disabled = isLoading;
    });
}

// ==========================================================================
// Django REST API Authentication Integration
// ==========================================================================
async function authenticateUser(credentials) {
    const { role: selectedRole, email, password } = credentials;

    const requestUrl = `${AUTH_CONFIG.API_BASE_URL}${AUTH_CONFIG.LOGIN_ENDPOINT}`;
    const payload = {
        email: email,
        password: password,
        requested_role: selectedRole
    };

    try {
        const response = await fetch(requestUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        // Parse response body
        let data = {};
        try {
            data = await response.json();
        } catch (e) {
            data = {};
        }

        if (response.ok) {
            // STRICT SECURITY: Do not trust frontend role without backend authorization
            const authorizedRole = (data.role || (data.user && data.user.role) || '').toLowerCase();

            if (!authorizedRole) {
                showAuthAlert(
                    'Security Error: The authentication server did not return an authorized role for this account. Access denied.',
                    'danger'
                );
                return;
            }

            // Verify authorized role against selected role
            if (authorizedRole !== selectedRole.toLowerCase()) {
                showAuthAlert(
                    `Role Authorization Mismatch: Your account is authorized as <strong>${authorizedRole.toUpperCase()}</strong>, but you attempted to login as <strong>${selectedRole.toUpperCase()}</strong>. Access denied.`,
                    'danger'
                );
                return;
            }

            // Store authenticated session securely
            const sessionData = {
                token: data.token || data.access || null,
                refreshToken: data.refresh || null,
                role: authorizedRole,
                email: email,
                name: (data.user && data.user.name) || email.split('@')[0],
                loginTime: new Date().toISOString()
            };
            sessionStorage.setItem(AUTH_CONFIG.SESSION_STORAGE_KEY, JSON.stringify(sessionData));

            showAuthAlert(`Authentication successful! Redirecting to ${authorizedRole.toUpperCase()} Dashboard...`, 'success');

            // Redirect to appropriate dashboard based on authorized role
            const redirectUrl = AUTH_CONFIG.ROLE_REDIRECTS[authorizedRole] || 'pages/dashboard.html';
            setTimeout(() => {
                window.location.href = redirectUrl;
            }, 800);

        } else {
            // Backend returned 400/401/403/500 error
            const errorMessage = 
                data.detail || 
                data.error || 
                data.message || 
                (data.non_field_errors && data.non_field_errors.join(' ')) ||
                `Authentication failed (${response.status} ${response.statusText}). Please check your credentials.`;

            showAuthAlert(errorMessage, 'danger');
        }

    } catch (networkError) {
        // Handle server offline / network unreachable / API contract pending
        console.warn('Authentication API endpoint unreachable:', networkError);
        showAuthAlert(
            `<strong>Backend Connection Pending:</strong> Form validated successfully for <strong>${selectedRole.toUpperCase()}</strong>. The Django REST API at <code>${requestUrl}</code> is currently not reachable. Once Preksha confirms the API contract and the backend is running, live authentication will be completed.`,
            'warning'
        );
    }
}

// ==========================================================================
// Form Submission Handler
// ==========================================================================
async function handleFormSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    clearValidationErrors();

    const selectedRole = (DOM.roleSelect?.value || '').trim().toLowerCase();
    const email = (DOM.emailInput?.value || '').trim();
    const password = (DOM.passwordInput?.value || '');

    let isValid = true;
    let firstInvalidElement = null;

    // 1. Role validation
    if (!selectedRole || !AUTH_CONFIG.VALID_ROLES.includes(selectedRole)) {
        setFieldValidationState(DOM.roleSelect, false, 'Please select one of the authorized roles: Admin, Engineer, or Supervisor.');
        isValid = false;
        if (!firstInvalidElement) firstInvalidElement = DOM.roleSelect;
    } else {
        setFieldValidationState(DOM.roleSelect, true);
    }

    // 2. Email validation
    if (!email) {
        setFieldValidationState(DOM.emailInput, false, 'Corporate email address is required.');
        isValid = false;
        if (!firstInvalidElement) firstInvalidElement = DOM.emailInput;
    } else if (!validateEmail(email)) {
        setFieldValidationState(DOM.emailInput, false, 'Please enter a valid corporate email format (e.g. user@enterprise.com).');
        isValid = false;
        if (!firstInvalidElement) firstInvalidElement = DOM.emailInput;
    } else {
        setFieldValidationState(DOM.emailInput, true);
    }

    // 3. Password validation
    if (!password || password.trim().length === 0) {
        setFieldValidationState(DOM.passwordInput, false, 'Password is required to authenticate.');
        isValid = false;
        if (!firstInvalidElement) firstInvalidElement = DOM.passwordInput;
    } else {
        setFieldValidationState(DOM.passwordInput, true);
    }

    // If client validation fails, set focus on the first invalid field
    if (!isValid) {
        if (firstInvalidElement) firstInvalidElement.focus();
        return;
    }

    // Begin authentication request
    setLoadingState(true);

    try {
        await authenticateUser({
            role: selectedRole,
            email: email,
            password: password
        });
    } finally {
        setLoadingState(false);
    }
}

// ==========================================================================
// Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initVideoBackground();
    initPasswordToggle();
    attachInputValidationListeners();

    if (DOM.form) {
        DOM.form.addEventListener('submit', handleFormSubmit);
    }
});

