/**
 * Error Handler - Consistent error handling and user-friendly messages
 */

export interface AppError {
  message: string;
  code: string;
  userMessage: string;
}

export class ErrorHandler {

  /**
   * Converts technical errors to user-friendly messages
   */
  static handleError(error: unknown): AppError {
    if (error instanceof Error) {
      return this.processError(error.message);
    }

    if (typeof error === 'string') {
      return this.processError(error);
    }

    return {
      message: "Unknown error occurred",
      code: "UNKNOWN_ERROR",
      userMessage: "Something went wrong. Please try again."
    };
  }

  private static processError(message: string): AppError {
    // Network errors
    if (message.includes('fetch') || message.includes('network')) {
      return {
        message,
        code: "NETWORK_ERROR",
        userMessage: "Connection failed. Please check your internet."
      };
    }

    // Analysis errors
    if (message.includes('Analysis failed')) {
      return {
        message,
        code: "ANALYSIS_ERROR",
        userMessage: "Could not analyze your request. Please try rephrasing."
      };
    }

    // Validation errors
    if (message.includes('validation') || message.includes('required')) {
      return {
        message,
        code: "VALIDATION_ERROR",
        userMessage: "Please fill in all required fields."
      };
    }

    // Default
    return {
      message,
      code: "GENERAL_ERROR",
      userMessage: "An error occurred. Please try again."
    };
  }

  /**
   * Logs error for debugging while showing user-friendly message
   */
  static logAndProcess(error: unknown, context: string): AppError {
    console.error(`[${context}]`, error);
    return this.handleError(error);
  }
}