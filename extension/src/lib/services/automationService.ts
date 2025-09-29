/**
 * Automation Service - Single purpose functions for automation management
 */

export interface AutomationStartResult {
  initialUrl: string;
  userRequest: string;
  userAnswers: Record<string, string>;
}

export interface AutomationStep {
  stepIndex: number;
  stepName: string;
  status: 'pending' | 'loading' | 'completed' | 'error';
  needsNavigation: boolean;
  targetUrl?: string;
  screenshot?: string; // Required for all steps
  startedAt?: string;
  completedAt?: string;
  errorMessage?: string;
  data?: any;
}

export interface AutomationStatus {
  taskName: string;
  taskStatus: 'loading' | 'completed' | 'error';
  isAutomation: boolean;
  startedAt?: string;
  completedAt?: string;
  errorMessage?: string;
  currentStepIndex: number;
  steps: AutomationStep[];
  data?: any;
}

export class AutomationService {

  /**
   * Starts automation execution by communicating with background service
   */
  static async startAutomation(): Promise<AutomationStartResult> {
    const response = await chrome.runtime.sendMessage({
      type: "START_AUTOMATION"
    });

    if (!response.success) {
      throw new Error(`Automation start failed: ${response.error}`);
    }

    return {
      initialUrl: response.result.initialUrl,
      userRequest: response.result.userRequest,
      userAnswers: response.result.userAnswers
    };
  }

  /**
   * Gets current automation status from background service
   */
  static async getAutomationStatus(): Promise<AutomationStatus | null> {
    const response = await chrome.runtime.sendMessage({
      type: "GET_CURRENT_TASK_STATE"
    });

    if (!response.success || !response.taskState) {
      return null;
    }

    const taskState = response.taskState;

    // Only return if it's an automation task
    if (taskState.taskName !== "Automation") {
      return null;
    }

    return {
      taskName: taskState.taskName,
      taskStatus: taskState.taskStatus,
      isAutomation: taskState.data?.isAutomation || false,
      startedAt: taskState.data?.startedAt,
      completedAt: taskState.data?.completedAt,
      errorMessage: taskState.data?.errorMessage,
      data: taskState.data
    };
  }

  /**
   * Completes automation and updates status
   */
  static async completeAutomation(): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: "COMPLETE_AUTOMATION"
    });

    if (!response.success) {
      throw new Error(`Automation completion failed: ${response.error}`);
    }
  }

  /**
   * Stops automation and sets error status
   */
  static async stopAutomation(errorMessage?: string): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: "STOP_AUTOMATION",
      errorMessage: errorMessage || "Automation stopped by user"
    });

    if (!response.success) {
      throw new Error(`Automation stop failed: ${response.error}`);
    }
  }

  /**
   * Validates that automation can be started
   */
  static async validateAutomationStart(): Promise<{ valid: boolean; error?: string }> {
    try {
      // Check if there's a completed DataSaving task
      const response = await chrome.runtime.sendMessage({
        type: "GET_CURRENT_TASK_STATE"
      });

      if (!response.success || !response.taskState) {
        return {
          valid: false,
          error: "No task state found - please complete the request form first"
        };
      }

      const taskState = response.taskState;

      if (taskState.taskName !== "DataSaving" || taskState.taskStatus !== "completed") {
        return {
          valid: false,
          error: "Please complete the data saving process before starting automation"
        };
      }

      if (!taskState.data?.initialUrl) {
        return {
          valid: false,
          error: "No initial URL found - please complete the request form"
        };
      }

      return { valid: true };

    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : "Validation failed"
      };
    }
  }

  /**
   * Navigates to the automation URL
   */
  static async navigateToUrl(url: string): Promise<void> {
    const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!currentTab.id) {
      throw new Error("No active tab found");
    }

    await chrome.tabs.update(currentTab.id, { url });
  }
}