/**
 * Automation State Manager - Persistent automation logs and state management
 */

export interface AutomationLog {
  timestamp: string;
  message: string;
}

export interface AutomationSession {
  id: string;
  initialUrl: string;
  userRequest: string;
  userAnswers: Record<string, string>;
  status: 'running' | 'completed' | 'error' | 'ready';
  logs: AutomationLog[];
  screenshot?: string;
  createdAt: string;
  updatedAt: string;
}

export class AutomationStateManager {
  private static readonly STORAGE_KEY = 'automation_sessions';
  private static readonly CURRENT_SESSION_KEY = 'current_automation_session';

  /**
   * Creates a new automation session
   */
  static async createSession(
    initialUrl: string,
    userRequest: string,
    userAnswers: Record<string, string>
  ): Promise<string> {
    const sessionId = `automation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const session: AutomationSession = {
      id: sessionId,
      initialUrl,
      userRequest,
      userAnswers,
      status: 'running',
      logs: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      // Get existing sessions
      const existingSessions = await this.getAllSessions();

      // Add new session
      existingSessions[sessionId] = session;

      // Save sessions
      await chrome.storage.local.set({ [this.STORAGE_KEY]: existingSessions });

      // Set as current session
      await chrome.storage.local.set({ [this.CURRENT_SESSION_KEY]: sessionId });

      console.log(`🚀 Created automation session: ${sessionId}`);
      return sessionId;
    } catch (error) {
      console.error('❌ Failed to create automation session:', error);
      throw error;
    }
  }

  /**
   * Gets the current active session
   */
  static async getCurrentSession(): Promise<AutomationSession | null> {
    try {
      const result = await chrome.storage.local.get([this.CURRENT_SESSION_KEY]);
      const currentSessionId = result[this.CURRENT_SESSION_KEY];

      if (!currentSessionId) {
        console.log('🔍 No current automation session');
        return null;
      }

      return await this.getSession(currentSessionId);
    } catch (error) {
      console.error('❌ Failed to get current automation session:', error);
      return null;
    }
  }

  /**
   * Gets a specific session by ID
   */
  static async getSession(sessionId: string): Promise<AutomationSession | null> {
    try {
      const sessions = await this.getAllSessions();
      const session = sessions[sessionId] || null;

      if (session) {
        console.log(`🔍 Retrieved automation session: ${sessionId} (${session.status})`);
      } else {
        console.log(`🔍 Automation session not found: ${sessionId}`);
      }

      return session;
    } catch (error) {
      console.error('❌ Failed to get automation session:', error);
      return null;
    }
  }

  /**
   * Gets all automation sessions
   */
  static async getAllSessions(): Promise<Record<string, AutomationSession>> {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      return result[this.STORAGE_KEY] || {};
    } catch (error) {
      console.error('❌ Failed to get automation sessions:', error);
      return {};
    }
  }

  /**
   * Adds a log entry to the current session
   */
  static async addLog(message: string, sessionId?: string): Promise<void> {
    try {
      const targetSessionId = sessionId || await this.getCurrentSessionId();
      if (!targetSessionId) {
        console.warn('⚠️ No current session to add log to');
        return;
      }

      const sessions = await this.getAllSessions();
      const session = sessions[targetSessionId];

      if (!session) {
        console.warn(`⚠️ Session not found: ${targetSessionId}`);
        return;
      }

      const log: AutomationLog = {
        timestamp: new Date().toISOString(),
        message
      };

      session.logs.push(log);
      session.updatedAt = new Date().toISOString();

      sessions[targetSessionId] = session;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: sessions });

      console.log(`📝 Added log to session ${targetSessionId}: ${message}`);
    } catch (error) {
      console.error('❌ Failed to add log to automation session:', error);
    }
  }

  /**
   * Updates session status
   */
  static async updateStatus(
    status: 'running' | 'completed' | 'error' | 'ready',
    sessionId?: string
  ): Promise<void> {
    try {
      const targetSessionId = sessionId || await this.getCurrentSessionId();
      if (!targetSessionId) {
        console.warn('⚠️ No current session to update status');
        return;
      }

      const sessions = await this.getAllSessions();
      const session = sessions[targetSessionId];

      if (!session) {
        console.warn(`⚠️ Session not found: ${targetSessionId}`);
        return;
      }

      session.status = status;
      session.updatedAt = new Date().toISOString();

      sessions[targetSessionId] = session;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: sessions });

      console.log(`📋 Updated session ${targetSessionId} status: ${status}`);
    } catch (error) {
      console.error('❌ Failed to update automation session status:', error);
    }
  }

  /**
   * Updates session screenshot
   */
  static async updateScreenshot(screenshot: string, sessionId?: string): Promise<void> {
    try {
      const targetSessionId = sessionId || await this.getCurrentSessionId();
      if (!targetSessionId) {
        console.warn('⚠️ No current session to update screenshot');
        return;
      }

      const sessions = await this.getAllSessions();
      const session = sessions[targetSessionId];

      if (!session) {
        console.warn(`⚠️ Session not found: ${targetSessionId}`);
        return;
      }

      session.screenshot = screenshot;
      session.updatedAt = new Date().toISOString();

      sessions[targetSessionId] = session;
      await chrome.storage.local.set({ [this.STORAGE_KEY]: sessions });

      console.log(`📸 Updated session ${targetSessionId} screenshot`);
    } catch (error) {
      console.error('❌ Failed to update automation session screenshot:', error);
    }
  }

  /**
   * Gets the current session ID
   */
  static async getCurrentSessionId(): Promise<string | null> {
    try {
      const result = await chrome.storage.local.get([this.CURRENT_SESSION_KEY]);
      return result[this.CURRENT_SESSION_KEY] || null;
    } catch (error) {
      console.error('❌ Failed to get current session ID:', error);
      return null;
    }
  }

  /**
   * Sets the current session ID
   */
  static async setCurrentSessionId(sessionId: string): Promise<void> {
    try {
      await chrome.storage.local.set({ [this.CURRENT_SESSION_KEY]: sessionId });
      console.log(`🎯 Set current automation session: ${sessionId}`);
    } catch (error) {
      console.error('❌ Failed to set current session ID:', error);
    }
  }

  /**
   * Clears the current session reference (doesn't delete the session)
   */
  static async clearCurrentSession(): Promise<void> {
    try {
      await chrome.storage.local.remove([this.CURRENT_SESSION_KEY]);
      console.log('🗑️ Cleared current automation session reference');
    } catch (error) {
      console.error('❌ Failed to clear current session:', error);
    }
  }

  /**
   * Deletes a specific session
   */
  static async deleteSession(sessionId: string): Promise<void> {
    try {
      const sessions = await this.getAllSessions();

      if (sessions[sessionId]) {
        delete sessions[sessionId];
        await chrome.storage.local.set({ [this.STORAGE_KEY]: sessions });

        // If this was the current session, clear the reference
        const currentSessionId = await this.getCurrentSessionId();
        if (currentSessionId === sessionId) {
          await this.clearCurrentSession();
        }

        console.log(`🗑️ Deleted automation session: ${sessionId}`);
      } else {
        console.warn(`⚠️ Session not found for deletion: ${sessionId}`);
      }
    } catch (error) {
      console.error('❌ Failed to delete automation session:', error);
    }
  }

  /**
   * Gets recent sessions (last 10)
   */
  static async getRecentSessions(): Promise<AutomationSession[]> {
    try {
      const sessions = await this.getAllSessions();
      const sessionArray = Object.values(sessions);

      // Sort by creation date (newest first) and take last 10
      return sessionArray
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 10);
    } catch (error) {
      console.error('❌ Failed to get recent automation sessions:', error);
      return [];
    }
  }

  /**
   * Clears all automation sessions (for cleanup)
   */
  static async clearAllSessions(): Promise<void> {
    try {
      await chrome.storage.local.remove([this.STORAGE_KEY, this.CURRENT_SESSION_KEY]);
      console.log('🗑️ Cleared all automation sessions');
    } catch (error) {
      console.error('❌ Failed to clear all automation sessions:', error);
    }
  }
}