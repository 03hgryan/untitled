/**
 * Text Analysis Service - Single purpose functions for text analysis
 */

export interface MissingInfoField {
  field_name: string;
  question: string;
  required: boolean;
  example?: string;
}

export interface AnalysisResult {
  request_id: string;
  needs_more_info: boolean;
  missing_information: MissingInfoField[];
  confidence: number;
}

export interface AnalysisError {
  message: string;
  code: string;
}

export class TextAnalysisService {

  /**
   * Analyzes text request to determine if additional info is needed
   */
  static async analyzeRequest(text: string): Promise<AnalysisResult> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "analyze",
      userRequest: text
    });

    if (!response.success) {
      throw new Error(`Analysis failed: ${response.error}`);
    }

    return {
      request_id: response.result.request_id,
      needs_more_info: response.result.needs_more_info,
      missing_information: response.result.missing_information || [],
      confidence: response.result.confidence || 0.5
    };
  }

  /**
   * Validates that text is not empty and meets minimum requirements
   */
  static validateTextInput(text: string): { valid: boolean; error?: string } {
    if (!text?.trim()) {
      return { valid: false, error: "Please enter a request" };
    }

    if (text.trim().length < 3) {
      return { valid: false, error: "Request too short" };
    }

    return { valid: true };
  }

  /**
   * Validates required answers are provided
   */
  static validateAnswers(
    missingInfo: MissingInfoField[],
    answers: Record<string, string>
  ): { valid: boolean; missingFields?: string[] } {
    const requiredFields = missingInfo.filter(field => field.required);
    const missingFields = requiredFields
      .filter(field => !answers[field.field_name]?.trim())
      .map(field => field.field_name);

    return {
      valid: missingFields.length === 0,
      missingFields: missingFields.length > 0 ? missingFields : undefined
    };
  }

  /**
   * Saves user request with answers to backend
   */
  static async saveRequestWithAnswers(userRequest: string, answers: Record<string, string>): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: "SAVE_REQUEST_WITH_ANSWERS",
      userRequest,
      answers
    });

    if (!response.success) {
      throw new Error(`Failed to save request: ${response.error}`);
    }
  }

  /**
   * Finds the optimal initial URL based on user request and answers
   */
  static async findInitialUrl(userRequest: string, answers: Record<string, string>): Promise<string> {
    const response = await chrome.runtime.sendMessage({
      type: "FIND_INITIAL_URL",
      userRequest,
      answers
    });

    if (!response.success) {
      throw new Error(`Failed to find initial URL: ${response.error}`);
    }

    return response.result.initial_url;
  }
}