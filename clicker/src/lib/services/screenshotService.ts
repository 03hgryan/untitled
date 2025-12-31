/**
 * Screenshot Service
 * Handles full-page screenshot capture using Chrome Debugger API
 */

export interface ScreenshotOptions {
  format?: "png" | "jpeg";
  quality?: number;
  captureBeyondViewport?: boolean;
  delay?: number;
}

export interface ScreenshotResult {
  data: string; // Base64 encoded image data
  width: number;
  height: number;
  devicePixelRatio: number;
  base64Length: number;
}

export interface ScreenshotDebugInfo {
  tabId: number;
  tabStatus: string | undefined;
  tabUrl: string | undefined;
  hasResultData: boolean;
  resultDataLength: number;
  imageWidth: number;
  imageHeight: number;
  timestamp: string;
}

export interface ScreenshotError {
  message: string;
  step: "tab_query" | "debugger_attach" | "debugger_verify" | "page_enable" | "capture" | "detach";
}

export type LogFunction = (message: string, data?: any) => void;

export class ScreenshotService {
  private static isCapturing = false;
  private static isDebuggerAttached = false;

  /**
   * Capture a full-page screenshot of the current active tab
   */
  static async captureFullPage(options: ScreenshotOptions = {}, logFn?: LogFunction): Promise<ScreenshotResult> {
    // Prevent concurrent captures
    if (this.isCapturing) {
      throw new Error("Screenshot capture already in progress");
    }

    const { format = "png", quality = 90, captureBeyondViewport = true, delay = 0 } = options;

    let tabId: number | undefined;
    const log = logFn || (() => {}); // No-op if no logger provided
    log(`delay: ${delay}ms`);

    try {
      this.isCapturing = true;
      log("Starting screenshot capture");

      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.id) {
        throw this.createError("No active tab found", "tab_query");
      }
      tabId = tab.id;

      // Check if debugger is already attached
      const targets = await chrome.debugger.getTargets();
      const existingTarget = targets.find((target) => target.tabId === tabId && target.attached);

      if (existingTarget) {
        log("Debugger already attached, reusing connection");
        this.isDebuggerAttached = true;
      } else {
        log("Attempting debugger attachment");

        // Attach debugger to the tab using Promise API
        try {
          await chrome.debugger.attach({ tabId: tabId! }, "1.0");
          log("Debugger attached successfully");
          this.isDebuggerAttached = true;
        } catch (error: any) {
          throw this.createError(`Failed to attach debugger: ${error.message}`, "debugger_attach");
        }
      }

      // Verify debugger is actually attached by checking targets again
      const verifyTargets = await chrome.debugger.getTargets();
      const attachedTarget = verifyTargets.find((target) => target.tabId === tabId && target.attached);

      if (attachedTarget) {
        log("✅ Debugger attachment verified");
      } else {
        throw this.createError("Debugger not properly attached", "debugger_verify");
      }

      // Enable Page domain (required for screenshot)
      try {
        await chrome.debugger.sendCommand({ tabId: tabId! }, "Page.enable", {});
        log("Page domain enabled");
      } catch (error: any) {
        throw this.createError(`Failed to enable Page domain: ${error.message}`, "page_enable");
      }

      // User-configurable delay to allow domains to stabilize
      if (delay > 0) {
        log(`Waiting ${delay}ms for domains to stabilize`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      // Capture full page screenshot
      const result: any = await chrome.debugger.sendCommand({ tabId: tabId! }, "Page.captureScreenshot", {
        format,
        captureBeyondViewport,
        quality,
      });

      if (!result || !result.data) {
        throw this.createError("Screenshot capture returned no data", "capture");
      }

      // Detach debugger
      await chrome.debugger.detach({ tabId: tabId! });
      this.isDebuggerAttached = false;
      log("Debugger detached");

      // Convert base64 to data URL and get dimensions
      const screenshotDataUrl = `data:image/${format};base64,${result.data}`;
      const dimensions = await this.getImageDimensions(screenshotDataUrl);

      log(`✅ Capture complete: ${dimensions.width}×${dimensions.height}px`);

      return {
        data: result.data,
        width: dimensions.width,
        height: dimensions.height,
        devicePixelRatio: window.devicePixelRatio || 1,
        base64Length: result.data.length,
      };
    } catch (error: any) {
      log(`❌ Capture failed: ${error.message}`);

      // Make sure to detach debugger even if there's an error
      if (tabId && this.isDebuggerAttached) {
        try {
          await chrome.debugger.detach({ tabId });
          this.isDebuggerAttached = false;
          log("Debugger detached after error");
        } catch (detachErr) {
          console.error("Failed to detach debugger:", detachErr);
        }
      }

      throw error;
    } finally {
      this.isCapturing = false;
    }
  }

  /**
   * Create debug info for the screenshot
   */
  static createDebugInfo(tab: chrome.tabs.Tab, result: ScreenshotResult): ScreenshotDebugInfo {
    return {
      tabId: tab.id!,
      tabStatus: tab.status,
      tabUrl: tab.url,
      hasResultData: !!result.data,
      resultDataLength: result.base64Length,
      imageWidth: result.width,
      imageHeight: result.height,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Download screenshot as file
   */
  static downloadScreenshot(base64Data: string, format: string = "png"): void {
    const link = document.createElement("a");
    link.href = `data:image/${format};base64,${base64Data}`;
    link.download = `fullpage-screenshot-${Date.now()}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Convert base64 screenshot to data URL
   */
  static toDataUrl(base64Data: string, format: string = "png"): string {
    return `data:image/${format};base64,${base64Data}`;
  }

  /**
   * Get image dimensions from data URL
   */
  private static getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = dataUrl;
    });
  }

  /**
   * Create a structured error
   */
  private static createError(message: string, step: ScreenshotError["step"]): ScreenshotError & Error {
    const error = new Error(message) as ScreenshotError & Error;
    error.step = step;
    return error;
  }

  /**
   * Check if screenshot capture is currently in progress
   */
  static get isCapturingNow(): boolean {
    return this.isCapturing;
  }

  /**
   * Check if debugger is currently attached
   */
  static get isDebuggerAttachedNow(): boolean {
    return this.isDebuggerAttached;
  }

  /**
   * Force detach debugger (cleanup method)
   */
  static async forceDetachDebugger(): Promise<void> {
    if (this.isDebuggerAttached) {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab.id) {
          await chrome.debugger.detach({ tabId: tab.id });
          this.isDebuggerAttached = false;
        }
      } catch (error) {
        console.error("Failed to force detach debugger:", error);
      }
    }
  }

  /**
   * Get current debugger status
   */
  static async getDebuggerStatus(): Promise<{
    isAttached: boolean;
    targetInfo?: chrome.debugger.TargetInfo;
  }> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab.id) {
        return { isAttached: false };
      }

      const targets = await chrome.debugger.getTargets();
      const target = targets.find((target) => target.tabId === tab.id && target.attached);

      return {
        isAttached: !!target,
        targetInfo: target,
      };
    } catch (error) {
      console.error("Failed to get debugger status:", error);
      return { isAttached: false };
    }
  }
}
