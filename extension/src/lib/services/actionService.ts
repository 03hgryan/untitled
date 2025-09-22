/**
 * Action Service - Handles execution actions (click, navigate, preview)
 */

import type { Step } from './aiService';

export class ActionService {
  /**
   * Mark step as completed
   */
  static async complete(stepNum: number, step: Step, notes?: string): Promise<any> {
    const response = await chrome.runtime.sendMessage({
      type: "TEXT_REQUEST",
      operation: "mark-step-completed",
      stepNumber: stepNum,
      stepData: step,
      executionNotes: notes,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }

  /**
   * Auto-navigate to URL
   */
  static async navigate(url: string): Promise<any> {
    const response = await chrome.runtime.sendMessage({
      type: "AUTO_NAVIGATE",
      url,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }

  /**
   * Auto-click at coordinates
   */
  static async click(coordinates: { x: number; y: number }, target: string): Promise<any> {
    const response = await chrome.runtime.sendMessage({
      type: "AUTO_CLICK",
      coordinates,
      target,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }

  /**
   * Preview click (highlight without clicking)
   */
  static async preview(coordinates: { x: number; y: number }, target: string): Promise<any> {
    const response = await chrome.runtime.sendMessage({
      type: "PREVIEW_CLICK",
      coordinates,
      target,
    });

    if (!response.success) throw new Error(response.error);
    return response.result;
  }
}