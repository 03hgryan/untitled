/**
 * Automation Service - Single purpose functions for automation management
 */

export interface AutomationStartResult {
  automationId: string;
  initialUrl: string;
  userRequest: string;
  userAnswers: Record<string, string>;
}

export interface AutomationStatus {
  automationId: string;
  automationStatus: 'running' | 'paused' | 'completed' | 'error';
  stepStatus: 'pending' | 'loading' | 'completed' | 'error';
  stepName: string;
  initialUrl: string;
  userRequest: string;
  userAnswers: Record<string, string>;
  previousSteps: any[];  // Full AutomationStep type from AutomationStateManager
  currentStep: any | null;
  totalStepsCompleted: number;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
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
      automationId: response.result.automationId,
      initialUrl: response.result.initialUrl,
      userRequest: response.result.userRequest,
      userAnswers: response.result.userAnswers
    };
  }

  /**
   * Gets current automation status from AutomationStateManager via background
   */
  static async getAutomationStatus(): Promise<AutomationStatus | null> {
    const response = await chrome.runtime.sendMessage({
      type: "GET_AUTOMATION_STATUS"
    });

    if (!response.success || !response.automation) {
      return null;
    }

    return response.automation;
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
      // Check if there's an automation-ready task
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

      if (taskState.phase !== "automation-ready" || taskState.status !== "completed") {
        return {
          valid: false,
          error: "Please complete the data saving process before starting automation"
        };
      }

      if (!taskState.userRequest || !taskState.userAnswers) {
        return {
          valid: false,
          error: "Missing user request or answers - please complete the request form"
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