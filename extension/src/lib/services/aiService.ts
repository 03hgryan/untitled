/**
 * AI Service - Handles all AI-powered operations
 */

export interface Step {
  action: string;
  target: string;
  value?: string;
  description: string;
  url?: string;
  coordinates?: { x: number; y: number };
}

export interface MissingInfo {
  field_name: string;
  question: string;
  required: boolean;
}

export interface Analysis {
  request_id: string;
  original_request: string;
  needs_more_info: boolean;
  missing_information: MissingInfo[];
  suggested_websites: string[];
}

export interface Plan {
  request_id: string;
  original_request: string;
  steps: Step[];
}

export interface Validation {
  status: string;
  confidence: number;
  changes: string;
  guidance: string;
  nextSteps: Step[];
}

export class AIService {
  /**
   * Analyze user request with AI
   */
  static async analyze(request: string, info?: Record<string, string>): Promise<Analysis> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "analyze",
      userRequest: request,
      additionalInfo: info,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }

  /**
   * Generate plan with AI
   */
  static async plan(request: string, info?: Record<string, string>): Promise<Plan> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "plan-enhanced",
      userRequest: request,
      additionalInfo: info,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }

  /**
   * Validate plan with AI vision
   */
  static async validate(
    plan: Step[],
    completed: any[],
    request: string,
    info?: Record<string, string>
  ): Promise<Validation> {
    // Get screenshot
    const screenshot = await chrome.runtime.sendMessage({ type: "CAPTURE_SCREENSHOT" });
    if (!screenshot.success) throw new Error(`Screenshot failed: ${screenshot.error}`);

    const { screenshot_base64, page_context } = screenshot.result;

    // Validate with AI
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "validate-plan",
      automationPlan: plan,
      completedSteps: completed,
      fullScreenshotBase64: screenshot_base64,
      pageContext: page_context,
      userRequest: request,
      additionalInfo: info,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }
}