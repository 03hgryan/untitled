interface AnalyzeScreenshotRequest {
  screenshot_base64: string;
  target_description: string;
  viewport_width: number;
  viewport_height: number;
}

interface AnalyzeScreenshotResponse {
  found: boolean;
  coordinates?: { x: number; y: number };
  confidence?: number;
  element_description?: string;
  suggestions?: string[];
  error?: string;
}

interface ExecuteStepRequest {
  step_type: 'click' | 'type' | 'hover';
  target_description: string;
  screenshot_base64: string;
  viewport_width: number;
  viewport_height: number;
  text?: string;
}

interface ExecuteStepResponse {
  success: boolean;
  message: string;
  coordinates?: { x: number; y: number };
  error?: string;
}

export class VisionService {
  async analyzeScreenshot(targetDescription: string): Promise<AnalyzeScreenshotResponse> {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'VISION_API_REQUEST',
        operation: 'analyze',
        targetDescription
      });

      if (response.success) {
        return response.result;
      } else {
        return {
          found: false,
          error: response.error || 'Unknown error occurred'
        };
      }
    } catch (error) {
      console.error('Screenshot analysis failed:', error);
      return {
        found: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  async executeStep(
    stepType: 'click' | 'type' | 'hover',
    targetDescription: string,
    text?: string
  ): Promise<ExecuteStepResponse> {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'VISION_API_REQUEST',
        operation: 'execute',
        targetDescription,
        actionType: stepType,
        text
      });

      if (response.success) {
        return response.result;
      } else {
        return {
          success: false,
          message: response.error || 'Unknown error occurred'
        };
      }
    } catch (error) {
      console.error('Step execution failed:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  async clickElement(targetDescription: string): Promise<ExecuteStepResponse> {
    return this.executeStep('click', targetDescription);
  }

  async typeText(targetDescription: string, text: string): Promise<ExecuteStepResponse> {
    return this.executeStep('type', targetDescription, text);
  }

  async hoverElement(targetDescription: string): Promise<ExecuteStepResponse> {
    return this.executeStep('hover', targetDescription);
  }

  async findElement(targetDescription: string): Promise<AnalyzeScreenshotResponse> {
    return this.analyzeScreenshot(targetDescription);
  }

  // Direct coordinate click without API call (for testing)
  async clickAtCoordinates(x: number, y: number): Promise<{ success: boolean; message: string }> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        throw new Error('No active tab found');
      }

      const response = await chrome.runtime.sendMessage({
        type: 'VISION_ACTION',
        action: 'click',
        coordinates: { x, y },
        tabId: tab.id
      });

      return {
        success: response.success,
        message: response.success ? `Clicked at (${x}, ${y})` : response.error
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export const visionService = new VisionService();