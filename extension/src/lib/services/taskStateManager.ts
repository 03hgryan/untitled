/**
 * Task State Manager - UI Workflow State Management
 * Purpose: Track which phase the user is in for UI restoration
 * This is separate from automation execution details (see AutomationStateManager)
 */

// Workflow phases for the user journey
export type WorkflowPhase =
  | 'text-analysis'      // User entering/analyzing request
  | 'url-discovery'      // Finding initial URL from request
  | 'data-saving'        // Saving request data to backend
  | 'automation-ready'   // Ready to start automation
  | 'automation-running'; // Automation is executing

export interface TaskState {
  phase: WorkflowPhase;
  status: 'loading' | 'completed' | 'error';

  // Minimal data for UI restoration
  userRequest?: string;
  userAnswers?: Record<string, string>;

  // Reference to automation session when running
  automationId?: string;

  // Error message for UI display
  errorMessage?: string;
}

export class TaskStateManager {
  private static readonly STORAGE_KEY = 'current_task_state';

  /**
   * Sets the current task state
   */
  static async setCurrentTask(taskState: TaskState): Promise<void> {
    try {
      // Get previous state for comparison
      const previousState = await this.getCurrentTask();

      await chrome.storage.local.set({ [this.STORAGE_KEY]: taskState });

      // Enhanced logging with state transition details
      if (previousState) {
        console.log(`\n${'='.repeat(60)}`);
        console.log(`📋 TASK STATE TRANSITION`);
        console.log(`${'='.repeat(60)}`);
        console.log(`Previous: ${previousState.phase} (${previousState.status})`);
        console.log(`Current:  ${taskState.phase} (${taskState.status})`);

        if (previousState.phase !== taskState.phase) {
          console.log(`🔄 Phase changed: ${previousState.phase} → ${taskState.phase}`);
        }

        if (previousState.status !== taskState.status) {
          console.log(`📊 Status changed: ${previousState.status} → ${taskState.status}`);
        }
      } else {
        console.log(`\n${'='.repeat(60)}`);
        console.log(`📋 TASK STATE INITIALIZED`);
        console.log(`${'='.repeat(60)}`);
        console.log(`Phase:  ${taskState.phase}`);
        console.log(`Status: ${taskState.status}`);
      }

      // Log additional details
      if (taskState.userRequest) {
        console.log(`📝 Request: ${taskState.userRequest.substring(0, 50)}${taskState.userRequest.length > 50 ? '...' : ''}`);
      }

      if (taskState.automationId) {
        console.log(`🔗 Linked to automation: ${taskState.automationId}`);
      }

      if (taskState.errorMessage) {
        console.log(`❌ Error: ${taskState.errorMessage}`);
      }

      console.log(`\n📄 Full Task State Object:`);
      console.log(JSON.stringify(taskState, null, 2));
      console.log(`${'='.repeat(60)}\n`);

    } catch (error) {
      console.error('❌ Failed to save task state:', error);
      throw error;
    }
  }

  /**
   * Gets the current task state
   */
  static async getCurrentTask(): Promise<TaskState | null> {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      const taskState = result[this.STORAGE_KEY] || null;

      if (taskState) {
        console.log(`🔍 Retrieved task: ${taskState.phase} (${taskState.status})`);
      } else {
        console.log('🔍 No task state found');
      }

      return taskState;
    } catch (error) {
      console.error('❌ Failed to get task state:', error);
      return null;
    }
  }

  /**
   * Utility method to set task state with explicit parameters
   */
  static async setTask(
    phase: WorkflowPhase,
    status: 'loading' | 'completed' | 'error',
    options: {
      userRequest?: string;
      userAnswers?: Record<string, string>;
      automationId?: string;
      errorMessage?: string;
    } = {}
  ): Promise<void> {
    const taskState: TaskState = {
      phase,
      status,
      ...options
    };

    await this.setCurrentTask(taskState);
  }

  /**
   * Clears the current task (when resetting workflow)
   */
  static async clearTask(): Promise<void> {
    try {
      const currentTask = await this.getCurrentTask();

      await chrome.storage.local.remove([this.STORAGE_KEY]);

      console.log('🗑️ Task state cleared:', currentTask?.phase || 'none');
    } catch (error) {
      console.error('❌ Failed to clear task state:', error);
      throw error;
    }
  }

  /**
   * Helper: Check if currently in automation phase
   */
  static async isAutomationRunning(): Promise<boolean> {
    const taskState = await this.getCurrentTask();
    return taskState?.phase === 'automation-running' && taskState.status === 'loading';
  }

  /**
   * Helper: Get automation ID if in automation phase
   */
  static async getAutomationId(): Promise<string | null> {
    const taskState = await this.getCurrentTask();
    return taskState?.automationId || null;
  }
}
