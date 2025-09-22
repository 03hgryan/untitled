/**
 * App Store - Centralized state management using Chrome storage
 */

import type { Step } from '../services/aiService';

export interface AppState {
  // Request data
  text: string;
  missingInfo: any;
  answers: Record<string, string>;
  steps: Step[];

  // UI state
  showSteps: boolean;
  showRequests: boolean;
  currentStatus: string;

  // Execution state
  executionMode: boolean;
  currentStepIndex: number;
  originalSteps: Step[];
  currentAnalysis: any;
  isAnalyzing: boolean;
  executionHistory: any[];
  additionalContext: Record<string, string>;

  // Selected request
  selectedRequest: any;
  loadingPlan: boolean;
}

const STORAGE_KEYS = {
  APP_STATE: "appState",
  REQUEST_STATE: "requestState",
} as const;

export class AppStore {
  /**
   * Get current app state
   */
  static async getState(): Promise<AppState> {
    try {
      const result = await chrome.storage.local.get([STORAGE_KEYS.APP_STATE]);
      return result[STORAGE_KEYS.APP_STATE] || this.getDefaultState();
    } catch (error) {
      console.error("Error getting state:", error);
      return this.getDefaultState();
    }
  }

  /**
   * Save app state
   */
  static async saveState(state: Partial<AppState>): Promise<void> {
    try {
      const currentState = await this.getState();
      const newState = { ...currentState, ...state, timestamp: Date.now() };

      await chrome.storage.local.set({
        [STORAGE_KEYS.APP_STATE]: newState,
      });
    } catch (error) {
      console.error("Error saving state:", error);
    }
  }

  /**
   * Clear app state
   */
  static async clearState(): Promise<void> {
    try {
      await chrome.storage.local.remove([STORAGE_KEYS.APP_STATE, STORAGE_KEYS.REQUEST_STATE]);
    } catch (error) {
      console.error("Error clearing state:", error);
    }
  }

  /**
   * Update specific field in state
   */
  static async updateField<K extends keyof AppState>(field: K, value: AppState[K]): Promise<void> {
    const updates = { [field]: value } as Partial<AppState>;
    await this.saveState(updates);
  }

  /**
   * Get default state
   */
  private static getDefaultState(): AppState {
    return {
      text: "",
      missingInfo: null,
      answers: {},
      steps: [],
      showSteps: false,
      showRequests: false,
      currentStatus: "",
      executionMode: false,
      currentStepIndex: 0,
      originalSteps: [],
      currentAnalysis: null,
      isAnalyzing: false,
      executionHistory: [],
      additionalContext: {},
      selectedRequest: null,
      loadingPlan: false,
    };
  }

  /**
   * Subscribe to state changes
   */
  static onStateChange(callback: (state: AppState) => void): void {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && changes[STORAGE_KEYS.APP_STATE]) {
        const newState = changes[STORAGE_KEYS.APP_STATE].newValue;
        if (newState) {
          callback(newState);
        }
      }
    });
  }

  /**
   * Reset to initial state
   */
  static async reset(): Promise<void> {
    await this.saveState(this.getDefaultState());
  }
}