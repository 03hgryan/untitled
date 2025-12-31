/**
 * Automation State Manager - Detailed automation execution state management
 * Purpose: Track step-by-step automation execution with all details
 * This is separate from UI workflow state (see TaskStateManager)
 */

// Step action types for different automation actions
export type StepActionType =
  | 'navigation'        // Navigate to URL
  | 'screenshot'        // Capture screenshot
  | 'ai-analysis'       // AI analyzing page
  | 'click'            // Click element
  | 'type'             // Type text
  | 'select'           // Select dropdown
  | 'wait'             // Wait for element/condition
  | 'scroll'           // Scroll page
  | 'extract'          // Extract data
  | 'validate';        // Validate condition

// Individual automation step
export interface AutomationStep {
  id: string;                          // Unique step ID
  stepIndex: number;                   // Sequential step number
  stepName: string;                    // Human-readable step name
  actionType: StepActionType;          // Type of action
  status: 'pending' | 'loading' | 'completed' | 'error';

  // Step data (filled progressively as step executes)
  screenshot?: boolean;                // Whether screenshot was successfully captured
  targetUrl?: string;                  // For navigation steps
  coordinates?: { x: number; y: number }; // For click steps
  inputText?: string;                  // For type steps
  elementSelector?: string;            // CSS/XPath selector
  aiPlan?: any;                        // AI-generated plan for this step

  // Timing
  startedAt?: string;
  completedAt?: string;
  duration?: number;                   // milliseconds

  // Error handling
  errorMessage?: string;
  retryCount?: number;

  // Additional metadata
  metadata?: Record<string, any>;
}

// Main automation state structure
export interface AutomationState {
  // Automation identification
  automationId: string;                // Unique automation session ID

  // Overall status
  automationStatus: 'running' | 'paused' | 'completed' | 'error';

  // Current step status (for UI display)
  stepStatus: 'pending' | 'loading' | 'completed' | 'error';
  stepName: string;                    // Current step name being executed

  // Request context
  userRequest: string;
  userAnswers: Record<string, string>;
  initialUrl: string;

  // Step tracking
  previousSteps: AutomationStep[];     // Completed steps
  currentStep: AutomationStep | null;  // Step being executed

  // Timing
  startedAt: string;
  completedAt?: string;
  updatedAt: string;

  // Error tracking
  errorMessage?: string;

  // Metadata
  totalStepsCompleted: number;
}

export class AutomationStateManager {
  private static readonly STORAGE_KEY = 'automation_state';
  private static readonly CURRENT_AUTOMATION_KEY = 'current_automation_id';

  /**
   * Creates a new automation state
   */
  static async createAutomation(
    initialUrl: string,
    userRequest: string,
    userAnswers: Record<string, string>
  ): Promise<string> {
    const automationId = `auto_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const automationState: AutomationState = {
      automationId,
      automationStatus: 'running',
      stepStatus: 'pending',
      stepName: 'Initializing automation',
      userRequest,
      userAnswers,
      initialUrl,
      previousSteps: [],
      currentStep: null,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      totalStepsCompleted: 0
    };

    try {
      // Get existing automations
      const existingAutomations = await this.getAllAutomations();

      // Add new automation
      existingAutomations[automationId] = automationState;

      // Save to storage
      await chrome.storage.local.set({ [this.STORAGE_KEY]: existingAutomations });

      // Set as current automation
      await chrome.storage.local.set({ [this.CURRENT_AUTOMATION_KEY]: automationId });

      console.log(`🚀 Created automation state: ${automationId}`);
      return automationId;

    } catch (error) {
      console.error('❌ Failed to create automation state:', error);
      throw error;
    }
  }

  /**
   * Gets the current active automation state
   */
  static async getCurrentAutomation(): Promise<AutomationState | null> {
    try {
      const result = await chrome.storage.local.get([this.CURRENT_AUTOMATION_KEY]);
      const currentAutomationId = result[this.CURRENT_AUTOMATION_KEY];

      if (!currentAutomationId) {
        console.log('🔍 No current automation');
        return null;
      }

      return await this.getAutomation(currentAutomationId);

    } catch (error) {
      console.error('❌ Failed to get current automation:', error);
      return null;
    }
  }

  /**
   * Gets a specific automation by ID
   */
  static async getAutomation(automationId: string): Promise<AutomationState | null> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId] || null;

      if (automation) {
        console.log(`🔍 Retrieved automation: ${automationId} (${automation.automationStatus})`);
      } else {
        console.log(`🔍 Automation not found: ${automationId}`);
      }

      return automation;

    } catch (error) {
      console.error('❌ Failed to get automation:', error);
      return null;
    }
  }

  /**
   * Gets all automations
   */
  static async getAllAutomations(): Promise<Record<string, AutomationState>> {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      return result[this.STORAGE_KEY] || {};
    } catch (error) {
      console.error('❌ Failed to get automations:', error);
      return {};
    }
  }

  /**
   * Updates automation status
   */
  static async updateAutomationStatus(
    automationId: string,
    status: AutomationState['automationStatus'],
    errorMessage?: string
  ): Promise<void> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId];

      if (!automation) {
        throw new Error(`Automation not found: ${automationId}`);
      }

      automation.automationStatus = status;
      automation.updatedAt = new Date().toISOString();

      if (status === 'completed') {
        automation.completedAt = new Date().toISOString();
      }

      if (errorMessage) {
        automation.errorMessage = errorMessage;
      }

      automations[automationId] = automation;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

      console.log(`📋 Updated automation ${automationId} status: ${status}`);
      console.log(`\n📄 Full Automation State Object:`);
      console.log(JSON.stringify(automation, null, 2));

    } catch (error) {
      console.error('❌ Failed to update automation status:', error);
      throw error;
    }
  }

  /**
   * Starts a new step (creates currentStep)
   */
  static async startStep(
    automationId: string,
    stepName: string,
    actionType: StepActionType,
    metadata?: Partial<AutomationStep>
  ): Promise<string> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId];

      if (!automation) {
        throw new Error(`Automation not found: ${automationId}`);
      }

      // Move current step to previous steps if it's completed
      if (automation.currentStep && automation.currentStep.status === 'completed') {
        automation.previousSteps.push(automation.currentStep);
        automation.totalStepsCompleted++;
      }

      // Create new step
      const stepId = `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const stepIndex = automation.previousSteps.length;

      const newStep: AutomationStep = {
        id: stepId,
        stepIndex,
        stepName,
        actionType,
        status: 'loading',
        startedAt: new Date().toISOString(),
        retryCount: 0,
        ...metadata
      };

      automation.currentStep = newStep;
      automation.stepName = stepName;
      automation.stepStatus = 'loading';
      automation.updatedAt = new Date().toISOString();

      automations[automationId] = automation;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

      // Enhanced logging
      console.log(`\n${'='.repeat(60)}`);
      console.log(`▶️  NEW AUTOMATION STEP STARTED`);
      console.log(`${'='.repeat(60)}`);
      console.log(`Step #${stepIndex + 1}: ${stepName}`);
      console.log(`Action Type: ${actionType}`);
      console.log(`Step ID: ${stepId}`);
      console.log(`Automation: ${automationId}`);
      console.log(`Total Completed: ${automation.totalStepsCompleted}`);
      if (metadata?.targetUrl) {
        console.log(`Target URL: ${metadata.targetUrl}`);
      }

      console.log(`\n📄 Full Automation State Object:`);
      console.log(JSON.stringify(automation, null, 2));
      console.log(`${'='.repeat(60)}\n`);

      return stepId;

    } catch (error) {
      console.error('❌ Failed to start step:', error);
      throw error;
    }
  }

  /**
   * Updates the current step's data
   */
  static async updateCurrentStep(
    automationId: string,
    updates: Partial<AutomationStep>
  ): Promise<void> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId];

      if (!automation) {
        throw new Error(`Automation not found: ${automationId}`);
      }

      if (!automation.currentStep) {
        throw new Error('No current step to update');
      }

      // Merge updates
      automation.currentStep = {
        ...automation.currentStep,
        ...updates
      };

      automation.updatedAt = new Date().toISOString();

      automations[automationId] = automation;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

      console.log(`🔄 Updated current step: ${automation.currentStep.stepName}`);
      console.log(`\n📄 Full Automation State Object:`);
      console.log(JSON.stringify(automation, null, 2));

    } catch (error) {
      console.error('❌ Failed to update current step:', error);
      throw error;
    }
  }

  /**
   * Completes the current step
   */
  static async completeCurrentStep(
    automationId: string,
    finalData?: Partial<AutomationStep>
  ): Promise<void> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId];

      if (!automation) {
        throw new Error(`Automation not found: ${automationId}`);
      }

      if (!automation.currentStep) {
        throw new Error('No current step to complete');
      }

      const completedAt = new Date().toISOString();
      const startedAt = new Date(automation.currentStep.startedAt!);
      const duration = new Date(completedAt).getTime() - startedAt.getTime();

      // Mark as completed
      automation.currentStep = {
        ...automation.currentStep,
        ...finalData,
        status: 'completed',
        completedAt,
        duration
      };

      automation.stepStatus = 'completed';
      automation.updatedAt = completedAt;

      automations[automationId] = automation;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

      // Enhanced logging
      console.log(`\n${'='.repeat(60)}`);
      console.log(`✅ AUTOMATION STEP COMPLETED`);
      console.log(`${'='.repeat(60)}`);
      console.log(`Step #${automation.currentStep.stepIndex + 1}: ${automation.currentStep.stepName}`);
      console.log(`Action Type: ${automation.currentStep.actionType}`);
      console.log(`Duration: ${(duration / 1000).toFixed(2)}s`);
      console.log(`Status: ${automation.currentStep.status}`);
      if (finalData?.screenshot) {
        console.log(`📸 Screenshot: Captured successfully`);
      }

      console.log(`\n📄 Full Automation State Object:`);
      console.log(JSON.stringify(automation, null, 2));
      console.log(`${'='.repeat(60)}\n`);

    } catch (error) {
      console.error('❌ Failed to complete current step:', error);
      throw error;
    }
  }

  /**
   * Marks the current step as failed
   */
  static async failCurrentStep(
    automationId: string,
    errorMessage: string
  ): Promise<void> {
    try {
      const automations = await this.getAllAutomations();
      const automation = automations[automationId];

      if (!automation) {
        throw new Error(`Automation not found: ${automationId}`);
      }

      if (!automation.currentStep) {
        throw new Error('No current step to fail');
      }

      const completedAt = new Date().toISOString();
      const startedAt = new Date(automation.currentStep.startedAt!);
      const duration = new Date(completedAt).getTime() - startedAt.getTime();

      // Mark as error
      automation.currentStep = {
        ...automation.currentStep,
        status: 'error',
        errorMessage,
        completedAt,
        duration
      };

      automation.stepStatus = 'error';
      automation.errorMessage = errorMessage;
      automation.updatedAt = completedAt;

      automations[automationId] = automation;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

      // Enhanced logging
      console.log(`\n${'='.repeat(60)}`);
      console.log(`❌ AUTOMATION STEP FAILED`);
      console.log(`${'='.repeat(60)}`);
      console.log(`Step #${automation.currentStep.stepIndex + 1}: ${automation.currentStep.stepName}`);
      console.log(`Action Type: ${automation.currentStep.actionType}`);
      console.log(`Duration: ${(duration / 1000).toFixed(2)}s`);
      console.log(`Error: ${errorMessage}`);
      if (automation.currentStep.retryCount && automation.currentStep.retryCount > 0) {
        console.log(`Retry Count: ${automation.currentStep.retryCount}`);
      }

      console.log(`\n📄 Full Automation State Object:`);
      console.log(JSON.stringify(automation, null, 2));
      console.log(`${'='.repeat(60)}\n`);

    } catch (error) {
      console.error('❌ Failed to mark step as failed:', error);
      throw error;
    }
  }

  /**
   * Gets the current automation ID
   */
  static async getCurrentAutomationId(): Promise<string | null> {
    try {
      const result = await chrome.storage.local.get([this.CURRENT_AUTOMATION_KEY]);
      return result[this.CURRENT_AUTOMATION_KEY] || null;
    } catch (error) {
      console.error('❌ Failed to get current automation ID:', error);
      return null;
    }
  }

  /**
   * Clears the current automation reference
   */
  static async clearCurrentAutomation(): Promise<void> {
    try {
      await chrome.storage.local.remove([this.CURRENT_AUTOMATION_KEY]);
      console.log('🗑️  Cleared current automation reference');
    } catch (error) {
      console.error('❌ Failed to clear current automation:', error);
    }
  }

  /**
   * Deletes a specific automation
   */
  static async deleteAutomation(automationId: string): Promise<void> {
    try {
      const automations = await this.getAllAutomations();

      if (automations[automationId]) {
        delete automations[automationId];
        await chrome.storage.local.set({ [this.STORAGE_KEY]: automations });

        // If this was the current automation, clear the reference
        const currentAutomationId = await this.getCurrentAutomationId();
        if (currentAutomationId === automationId) {
          await this.clearCurrentAutomation();
        }

        console.log(`🗑️  Deleted automation: ${automationId}`);
      } else {
        console.warn(`⚠️  Automation not found for deletion: ${automationId}`);
      }

    } catch (error) {
      console.error('❌ Failed to delete automation:', error);
      throw error;
    }
  }

  /**
   * Clears all automations (for cleanup)
   */
  static async clearAllAutomations(): Promise<void> {
    try {
      await chrome.storage.local.remove([this.STORAGE_KEY, this.CURRENT_AUTOMATION_KEY]);
      console.log('🗑️  Cleared all automations');
    } catch (error) {
      console.error('❌ Failed to clear all automations:', error);
      throw error;
    }
  }
}
