/**
 * Status Utilities - Helper functions for status management
 */

export const Status = {
  // Analysis statuses
  ANALYZING: "Analyzing your request...",
  PLANNING: "Generating automation plan...",
  NEEDS_INFO: "Additional information needed",
  READY: "Automation plan ready!",

  // Execution statuses
  EXECUTION_STARTED: "Execution started - analyzing first step",
  ANALYZING_STEP: (stepNum: number, total: number) => `Analyzing step ${stepNum} of ${total}`,
  CAPTURING_SCREENSHOT: (stepNum: number) => `Capturing screenshot for step ${stepNum}`,
  AI_ANALYZING: (stepNum: number) => `Analyzing step ${stepNum} with AI`,
  PLAN_VALIDATED: (status: string, confidence: number) => `Plan ${status} (${Math.round(confidence * 100)}% confidence)`,
  STEP_COMPLETED: (stepNum: number) => `Step ${stepNum} completed`,
  ALL_COMPLETED: "🎉 All steps completed!",

  // Error statuses
  ERROR_ANALYZING: (stepNum: number) => `Error analyzing step ${stepNum}`,
  EXECUTION_STOPPED: "Execution stopped",

  // Loading statuses
  LOADING_REQUESTS: "Loading requests...",
  LOADING_PLAN: "Loading automation plan...",
  SUBMITTING: "Submitting...",
  CREATING_PLAN: "Creating Plan...",
} as const;

export function getStepStatus(stepIndex: number, totalSteps: number, isAnalyzing: boolean): string {
  if (isAnalyzing) {
    return Status.ANALYZING_STEP(stepIndex + 1, totalSteps);
  }
  return `Step ${stepIndex + 1} of ${totalSteps}`;
}