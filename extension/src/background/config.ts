/**
 * Configuration - Centralized configuration and constants
 */

export const API_CONFIG = {
  BASE_URL: 'http://localhost:8000',
  ENDPOINTS: {
    // Automation endpoints
    ANALYZE: '/api/automation/analyze/',
    PLAN: '/api/automation/plan/',
    PLAN_ENHANCED: '/api/automation/plan-enhanced/',
    REQUESTS: '/api/automation/requests/',
    REQUEST_BY_ID: '/api/automation/requests/{id}/',
    SAVE_REQUEST_WITH_ANSWERS: '/api/automation/save-answers/',
    FIND_INITIAL_URL: '/api/automation/find-initial-url/',

    // Execution endpoints
    VALIDATE_PLAN: '/api/execution/validate-plan/',
    MARK_STEP_COMPLETED: '/api/execution/mark-step-completed/',

    // Gemini endpoints
    GEMINI_ANALYZE: '/api/gemini/text/analyze/',
  }
} as const;

export const CHROME_CONFIG = {
  // Screenshot settings
  SCREENSHOT: {
    FORMAT: 'png' as const,
    QUALITY: 90,
    CAPTURE_BEYOND_VIEWPORT: true,
    OPTIMIZE_FOR_SPEED: false,
  },

  // Navigation settings
  NAVIGATION: {
    TIMEOUT_MS: 10000,
  },

  // Click preview settings
  CLICK_PREVIEW: {
    MARKER_DURATION_MS: 30000,
    MARKER_SIZE: 8,
  },

  // Debugger settings
  DEBUGGER: {
    VERSION: '1.3',
  },
} as const;

export const STORAGE_KEYS = {
  CURRENT_REQUEST: 'currentRequest',
  REQUEST_STATE: 'requestState',
} as const;