/**
 * State Manager - UI Workflow State Management
 */

const STATE_STORAGE_KEY = "clicker_state";

export interface StateData {
  userRequest?: string;
  userAnswers?: Record<string, string>;
  analysisResult?: any;
  initialUrl?: string;
  saveResult?: any;
  initialUrlLoaded?: boolean;
  currentScreenshot?: {
    data: string;
    width: number;
    height: number;
    devicePixelRatio: number;
    base64Length: number;
  };
  screenshotCapturedAt?: string;
  automationSteps?: Array<{
    step_number: number;
    action: string;
    element_description?: string;
    coordinates?: any;
    input_text?: string;
    reasoning: string;
    confidence: string;
    status?: string;
    annotatedImage?: string; // Base64 annotated screenshot for this step
    executedAt?: string; // Timestamp when step was executed
  }>;
  currentStep?: any;
  annotatedImage?: string;
  goalReached?: boolean;
}

export interface State {
  phase: "idle" | "text-analysis" | "url-discovery" | "data-saving" | "automation-ready" | "automation-running";
  status: "idle" | "loading" | "completed" | "error";
  timestamp: string;
  data: StateData;
  errorMessage?: string;
}

export class StateManager {
  static async updateState(stateUpdate: Partial<State>): Promise<void> {
    try {
      const currentState = await chrome.storage.local.get([STATE_STORAGE_KEY]);
      const existingState: State = currentState[STATE_STORAGE_KEY] || {
        phase: "idle",
        status: "idle",
        timestamp: new Date().toISOString(),
        data: {},
      };

      const newState: State = {
        ...existingState,
        ...stateUpdate,
        data: {
          ...existingState.data,
          ...stateUpdate.data,
        },
        timestamp: new Date().toISOString(),
      };

      await chrome.storage.local.set({ [STATE_STORAGE_KEY]: newState });
      console.log("📊 State updated:", newState);
    } catch (error) {
      console.error("❌ Failed to update state:", error);
    }
  }

  static async getCurrentState(): Promise<State | null> {
    try {
      const result = await chrome.storage.local.get([STATE_STORAGE_KEY]);
      return result[STATE_STORAGE_KEY] || null;
    } catch (error) {
      console.error("❌ Failed to get state:", error);
      return null;
    }
  }

  static async clearState(): Promise<void> {
    try {
      await chrome.storage.local.remove([STATE_STORAGE_KEY]);
      console.log("🗑️ State cleared");
    } catch (error) {
      console.error("❌ Failed to clear state:", error);
    }
  }

  static onStateChange(callback: (newState: State | null) => void): () => void {
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === "local" && changes[STATE_STORAGE_KEY]) {
        const newState = changes[STATE_STORAGE_KEY].newValue as State | undefined;
        console.log("🔄 State changed:", newState);
        callback(newState || null);
      }
    };

    chrome.storage.onChanged.addListener(listener);

    // Return cleanup function
    return () => {
      chrome.storage.onChanged.removeListener(listener);
    };
  }
}
