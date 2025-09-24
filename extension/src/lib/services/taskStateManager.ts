/**
 * Task State Manager - Simple background state management
 */

export interface TaskState {
  taskName: string; // e.g., "AnalyzingUserText", "FindingInitialUrl", "SavingUserData", "AutomationReady"
  taskStatus: 'loading' | 'completed' | 'error';
  data: any; // Frontend display data only
}

export class TaskStateManager {
  private static readonly STORAGE_KEY = 'current_task_state';

  /**
   * Sets the current task state
   */
  static async setCurrentTask(taskState: TaskState): Promise<void> {
    try {
      await chrome.storage.local.set({ [this.STORAGE_KEY]: taskState });
      console.log(`📋 Task state set: ${taskState.taskName} (${taskState.taskStatus})`);
      console.log(`💾 Stored task data:`, taskState.data);
    } catch (error) {
      console.error('❌ Failed to save task state:', error);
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
        console.log(`🔍 Retrieved task: ${taskState.taskName} (${taskState.taskStatus})`);
        console.log(`📋 Task data:`, taskState.data);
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
   * Utility method to set task state
   */
  static async setTask(taskName: string, taskStatus: 'loading' | 'completed' | 'error', data: any = {}): Promise<void> {
    const taskState: TaskState = {
      taskName,
      taskStatus,
      data
    };

    await this.setCurrentTask(taskState);
  }

  /**
   * Clears the current task (when moving to next step or resetting)
   */
  static async clearTask(): Promise<void> {
    try {
      const currentTask = await this.getCurrentTask();

      await chrome.storage.local.remove([this.STORAGE_KEY]);

      console.log('🗑️ Task state cleared:', currentTask?.taskName || 'none');
    } catch (error) {
      console.error('❌ Failed to clear task state:', error);
      throw error;
    }
  }
}