import { StateManager } from "./lib/services/stateManager";

const API_CONFIG = {
  BASE_URL: "http://localhost:8000",
  ENDPOINTS: {
    ANALYZE: "/api/automation/analyze/",
    SAVE_REQUEST_WITH_ANSWERS: "/api/automation/save-answers/",
    FIND_INITIAL_URL: "/api/automation/find-initial-url/",
    GENERATE_STEP: "/api/clicker/generate-step/",
  },
};

chrome.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
  console.log(`Message received:`, message.type);

  if (message.type === "PING") {
    sendResponse({ success: true, message: "pong" });
    return true;
  } else if (message.type === "TEXT_REQUEST") {
    handleTextRequest(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Text request failed:", error);
      });
    return true;
  } else if (message.type === "PROCESS_USER_SUBMISSION") {
    handleUserSubmission(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("User submission failed:", error);
      });
    return true;
  } else if (message.type === "GET_CURRENT_STATE") {
    chrome.storage.local
      .get(["clicker_state"])
      .then((result) => {
        sendResponse({ success: true, state: result.clicker_state || null });
        console.log("Current state retrieved:", result.clicker_state);
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  } else if (message.type === "START_AUTOMATION") {
    handleStartAutomation(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Start automation failed:", error);
      });
    return true;
  } else if (message.type === "EXECUTE_NEXT_STEP") {
    handleExecuteNextStep()
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Execute next step failed:", error);
      });
    return true;
  }
});

// Done
async function handleTextRequest(message: any) {
  const { operation, userRequest } = message;

  try {
    // Process text request
    await StateManager.updateState({
      phase: "text-analysis",
      status: "loading",
      data: {
        userRequest,
      },
    });

    const response = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.ANALYZE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_request: userRequest }),
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    // Process completed
    await StateManager.updateState({
      phase: "text-analysis",
      status: "completed",
      data: {
        userRequest,
        analysisResult: result,
      },
    });

    return result;
  } catch (error) {
    // Error
    await StateManager.updateState({
      phase: "text-analysis",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Text analysis failed",
    });
    throw error;
  }
}

// Done
async function handleUserSubmission(message: any) {
  const { userRequest, answers } = message;

  try {
    // Find initial URL
    await StateManager.updateState({
      phase: "url-discovery",
      status: "loading",
      data: {
        userRequest,
        userAnswers: answers,
      },
    });

    const urlResult = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.FIND_INITIAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_request: userRequest,
        additional_info: answers,
      }),
    });

    if (!urlResult.ok) {
      throw new Error(`URL discovery failed: ${urlResult.status} ${urlResult.statusText}`);
    }

    const urlData = await urlResult.json();
    const initialUrl = urlData.initial_url;

    // Save data with answers/initial URL
    await StateManager.updateState({
      phase: "data-saving",
      status: "loading",
      data: {
        userRequest,
        userAnswers: answers,
        initialUrl,
      },
    });

    const saveResult = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.SAVE_REQUEST_WITH_ANSWERS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_request: userRequest,
        additional_info: {
          ...answers,
          initial_url: initialUrl,
        },
      }),
    });

    if (!saveResult.ok) {
      throw new Error(`Data saving failed: ${saveResult.status} ${saveResult.statusText}`);
    }

    const saveData = await saveResult.json();

    // Save completed, automation ready
    await StateManager.updateState({
      phase: "automation-ready",
      status: "completed",
      data: {
        userRequest,
        userAnswers: answers,
        initialUrl,
        saveResult: saveData,
      },
    });

    return {
      initialUrl,
      saveResult: saveData,
    };
  } catch (error) {
    // Error
    await StateManager.updateState({
      phase: "data-saving",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "User submission failed",
    });
    console.error("User submission error:", error);
    throw error;
  }
}

// Store automation tab ID / loading state
let automationTabId: number | null = null;
let isWaitingForPageLoad = false;
let isCapturingScreenshot = false; // Separate flag for screenshot capture

async function handleStartAutomation(message: any) {
  // Handle initialization of automation - manage initial URL loading state
  const { operation, tabId } = message;

  try {
    if (operation === "initialize") {
      // Start automation
      await StateManager.updateState({
        phase: "automation-running",
        status: "loading",
      });

      // Store the tab ID and set flag to wait for page load
      if (tabId) {
        automationTabId = tabId;
        isWaitingForPageLoad = true;
      }

      return { message: "Automation initialized" };
    } else {
      throw new Error(`Unknown operation: ${operation}`);
    }
  } catch (error) {
    // Error
    await StateManager.updateState({
      phase: "automation-running",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Automation initialization failed",
    });
    console.error("Automation initialization failed:", error);
    throw error;
  }
}

// Listen for tab updates to detect when the initial URL has loaded
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  // Case 1: Waiting for initial page load
  if (isWaitingForPageLoad && tabId === automationTabId && changeInfo.status === "complete") {
    console.log("Automation tab loaded:", tab.url);

    // Verify that the loaded URL matches the expected initial URL
    const currentState = await StateManager.getCurrentState();
    const expectedUrl = currentState?.data?.initialUrl;

    if (!expectedUrl) {
      console.error("No initial URL found in state");
      isWaitingForPageLoad = false;
      automationTabId = null;
      return;
    }

    // // Check if the loaded URL matches the expected initial URL
    // if (tab.url !== expectedUrl) {
    //   console.log(`URL mismatch - Expected: ${expectedUrl}, Got: ${tab.url}`);
    //   // Don't reset flags yet - wait for correct URL to load
    //   return;
    // }
    // not working *err: URL mismatch - Expected: https://google.com, Got: https://www.google.com/.

    // console.log("Correct URL loaded:", tab.url);

    // Reset page load flag - page is now ready
    isWaitingForPageLoad = false;

    // Update state to indicate initial URL is loaded
    await StateManager.updateState({
      phase: "automation-running",
      status: "loading",
      data: {
        initialUrlLoaded: true,
      },
    });

    // Now trigger screenshot capture separately
    isCapturingScreenshot = true;
    await captureAndStoreScreenshot(tabId);
  }
});

/**
 * Capture screenshot and store in state
 */
async function captureAndStoreScreenshot(tabId: number): Promise<void> {
  if (!isCapturingScreenshot) {
    console.log("Screenshot capture not enabled");
    return;
  }

  try {
    console.log("Starting screenshot capture...");

    // Verify the tab still exists before capturing
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) {
      throw new Error(`Tab ${tabId} no longer exists - automation tab may have been closed`);
    }

    // const screenshot = await captureScreenshot(tabId);
    const screenshot = await handleBackgroundScreenshotCapture();

    // console.log("Screenshot captured:", {
    //   width: screenshot.width,
    //   height: screenshot.height,
    //   size: `${Math.round((screenshot.base64Length * 0.75) / 1024)} KB`,
    // });

    // Update state with screenshot
    await StateManager.updateState({
      phase: "automation-running",
      status: "loading",
      data: {
        currentScreenshot: screenshot,
        screenshotCapturedAt: new Date().toISOString(),
      },
    });

    console.log("Screenshot saved to state");

    // Automatically generate and execute the first step
    console.log("🔄 Automatically generating and executing first step...");
    await generateAndExecuteNextStep();
  } catch (error) {
    console.error("Screenshot capture failed:", error);

    // Update state with error
    await StateManager.updateState({
      phase: "automation-running",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Screenshot capture failed",
    });
  } finally {
    // Reset screenshot flag and tab ID
    isCapturingScreenshot = false;
    automationTabId = null;
  }
}

async function handleBackgroundScreenshotCapture(options: any = {}): Promise<any> {
  // Delay causes image to be change in dimension compared to viewport size as debugger bar appears. Set to 0 cause repetitions of viewport screenshot images for full page.
  // Maybe execute steps when debugger is not detached and bar is present?
  const { format = "png", quality = 90, delay = 150 } = options;
  let tabId: number | undefined;
  const logs: string[] = [];

  const log = (message: string, data?: any) => {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = data ? `[${timestamp}] ${message}: ${JSON.stringify(data)}` : `[${timestamp}] ${message}`;
    console.log(logMessage);
    logs.push(logMessage);
  };

  try {
    log("Starting background screenshot capture");

    // Get the current active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      throw new Error("No active tab found - all tabs may be closed");
    }

    if (!tab.id) {
      throw new Error("Active tab has no ID");
    }
    tabId = tab.id;

    log(`Target tab: ${tab.url}`);

    // Check if debugger is already attached
    const targets = await chrome.debugger.getTargets();
    const existingTarget = targets.find((target) => target.tabId === tabId && target.attached);

    if (existingTarget) {
      log("Debugger already attached, reusing connection");
    } else {
      log("Attempting debugger attachment");

      try {
        await chrome.debugger.attach({ tabId }, "1.0");
        log("Debugger attached successfully");
      } catch (error: any) {
        throw new Error(`Failed to attach debugger: ${error.message}`);
      }
    }

    // Verify debugger is actually attached
    const verifyTargets = await chrome.debugger.getTargets();
    const attachedTarget = verifyTargets.find((target) => target.tabId === tabId && target.attached);

    if (!attachedTarget) {
      throw new Error("Debugger not properly attached");
    }
    log("Debugger attachment verified");

    // Enable Page domain (required for screenshot)
    try {
      await chrome.debugger.sendCommand({ tabId }, "Page.enable", {});
      log("Page domain enabled");
    } catch (error: any) {
      throw new Error(`Failed to enable Page domain: ${error.message}`);
    }

    // User-configurable delay to allow domains to stabilize
    if (delay > 0) {
      log(`Waiting ${delay}ms for domains to stabilize`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    // Capture full page screenshot
    const result: any = await chrome.debugger.sendCommand({ tabId }, "Page.captureScreenshot", {
      format,
      captureBeyondViewport: true,
      quality,
    });

    if (!result || !result.data) {
      throw new Error("Screenshot capture returned no data");
    }

    // DON'T detach debugger - keep it attached for consistent viewport dimensions
    // The debugger bar will be present, but at least it's consistent across all screenshots
    log("Debugger kept attached for automation session");

    // Get page info for dimensions
    const pageInfo = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({
        url: window.location.href,
        title: document.title,
        pageWidth: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
        pageHeight: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
      }),
    });

    if (!pageInfo[0]?.result) {
      throw new Error("Failed to get page dimensions - executeScript returned no result");
    }

    const info = pageInfo[0].result;

    log(`Capture complete: ${info.pageWidth}×${info.pageHeight}px`);
    console.log("SCREENSHOT DIMENSION DEBUG:");
    console.log(`DOM Page dimensions: ${info.pageWidth}x${info.pageHeight}`);
    console.log(`Viewport dimensions: ${info.viewportWidth}x${info.viewportHeight}`);
    console.log(`Device Pixel Ratio: ${info.devicePixelRatio}`);
    console.log(
      `Expected PNG size: ${info.pageWidth * info.devicePixelRatio}x${
        info.pageHeight * info.devicePixelRatio
      } (with DPR)`
    );

    // Create debug info
    const debugInfo = {
      tabId: tab.id,
      tabStatus: tab.status,
      tabUrl: info.url,
      hasResultData: !!result.data,
      resultDataLength: result.data.length,
      imageWidth: info.pageWidth,
      imageHeight: info.pageHeight,
      timestamp: new Date().toISOString(),
    };

    return {
      data: result.data,
      width: info.pageWidth,
      height: info.pageHeight,
      devicePixelRatio: info.devicePixelRatio,
      base64Length: result.data.length,
      logs,
      debugInfo,
      captureMethod: "background",
    };
  } catch (error: any) {
    log(`Background capture failed: ${error.message}`);

    // Screenshot failed - detach debugger and stop automation
    if (tabId) {
      try {
        await chrome.debugger.detach({ tabId });
        log("Debugger detached after screenshot error - automation stopped");
      } catch (detachErr) {
        console.error("Failed to detach debugger:", detachErr);
      }
    }

    // Throw error to stop automation
    throw {
      message: error.message,
      logs,
    };
  }
}

async function handleExecuteNextStep() {
  try {
    console.log("User triggered: Execute next step");

    // Get current state
    const currentState = await StateManager.getCurrentState();
    if (!currentState) {
      throw new Error("No current state found");
    }

    const currentStep = currentState.data.currentStep;

    // If we already have a generated step, execute it
    if (currentStep) {
      console.log(`Executing existing step ${currentStep.step_number}...`);

      // Get current tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        throw new Error("No active tab found");
      }

      // Execute the step
      await executeStep(currentStep, tab.id);

      // Clear the current step from state after execution
      await StateManager.updateState({
        data: {
          currentStep: null,
        },
      });

      console.log(`Step ${currentStep.step_number} executed successfully`);
    } else {
      // No existing step, generate a new one
      console.log("No existing step found, generating new step...");
      await generateAndExecuteNextStep();
    }

    return { message: "Step executed successfully" };
  } catch (error) {
    console.error("Execute next step failed:", error);
    throw error;
  }
}

/**
 * Execute an automation step on a specific tab
 */
async function executeStep(step: any, tabId: number): Promise<void> {
  console.log(`Executing step ${step.step_number}: ${step.action}`);

  const action = step.action;
  const coordinates = step.coordinates;
  const inputText = step.input_text;

  try {
    // Clear all preview annotations before executing
    await clearAnnotations(tabId);

    switch (action) {
      case "click":
        if (!coordinates || coordinates.x === undefined || coordinates.y === undefined) {
          throw new Error("Click action requires coordinates");
        }
        console.log("COORDINATE DEBUG - EXECUTING CLICK:");
        console.log(`Coordinates: (${coordinates.x}, ${coordinates.y})`);
        console.log(`Element: ${step.element_description}`);
        // Show execution annotation (different from preview)
        await annotateCoordinates(tabId, coordinates.x, coordinates.y, "CLICKING...", "#00FF00");
        await new Promise((resolve) => setTimeout(resolve, 300)); // Brief flash
        // Perform the click
        await performClick(tabId, coordinates.x, coordinates.y);
        console.log(`Clicked at (${coordinates.x}, ${coordinates.y})`);
        break;

      case "type":
        if (!coordinates || coordinates.x === undefined || coordinates.y === undefined) {
          throw new Error("Type action requires coordinates");
        }
        if (!inputText) {
          throw new Error("Type action requires input text");
        }
        // Show execution annotation
        await annotateCoordinates(tabId, coordinates.x, coordinates.y, `TYPING...`, "#FFD700");
        await new Promise((resolve) => setTimeout(resolve, 300)); // Brief flash
        // Click to focus the input field first
        await performClick(tabId, coordinates.x, coordinates.y);
        await new Promise((resolve) => setTimeout(resolve, 200)); // Wait for focus
        // Type the text
        await performType(tabId, inputText);
        console.log(`Typed "${inputText}" at (${coordinates.x}, ${coordinates.y})`);
        break;

      case "scroll":
        const scrollDirection = step.element_description?.toLowerCase().includes("down") ? "down" : "up";
        // Show execution indicator
        await chrome.scripting.executeScript({
          target: { tabId },
          func: (direction: string) => {
            // Remove preview indicator if exists
            document.querySelectorAll("div").forEach((el) => {
              if (el.textContent?.includes("WILL SCROLL")) {
                el.remove();
              }
            });

            // Show execution indicator
            const indicator = document.createElement("div");
            indicator.textContent = `SCROLLING ${direction.toUpperCase()}...`;
            indicator.style.cssText = `
              position: fixed;
              left: 50%;
              top: 50%;
              transform: translate(-50%, -50%);
              background: #FF6B00;
              color: white;
              padding: 20px 40px;
              border-radius: 8px;
              font-family: Arial, sans-serif;
              font-size: 24px;
              font-weight: bold;
              z-index: 999999;
              box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
              animation: fadeInOut 1s ease-in-out;
            `;
            const style = document.createElement("style");
            style.textContent = `
              @keyframes fadeInOut {
                0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
                20% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                100% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
              }
            `;
            document.head.appendChild(style);
            document.body.appendChild(indicator);
            setTimeout(() => indicator.remove(), 1000);
          },
          args: [scrollDirection],
        });
        await new Promise((resolve) => setTimeout(resolve, 500));
        await performScroll(tabId, scrollDirection);
        console.log(`Scrolled ${scrollDirection}`);
        break;

      case "wait":
        const waitTime = parseInt(inputText || "2") * 1000; // Default 2 seconds
        console.log(`Waiting ${waitTime}ms...`);
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        console.log(`Wait completed`);
        break;

      case "done":
        console.log(`Automation complete - done action`);
        break;

      default:
        throw new Error(`Unknown action type: ${action}`);
    }

    // Mark step as completed
    await updateStepStatus(step.step_number, "completed");

    // Wait a bit after each action before taking next screenshot
    await new Promise((resolve) => setTimeout(resolve, 500));

    // After executing the step, capture a new screenshot and continue automatically
    if (action !== "done") {
      console.log("📸 Capturing screenshot after step execution...");
      isCapturingScreenshot = true;
      automationTabId = tabId; // Keep track of the tab
      await captureAndStoreScreenshot(tabId);

      // Automatically generate and execute the next step
      console.log("🔄 Automatically generating and executing next step...");
      await generateAndExecuteNextStep();
    }
  } catch (error) {
    console.error(`❌ Step execution failed:`, error);
    await updateStepStatus(step.step_number, "failed");

    // Update state to show error
    await StateManager.updateState({
      phase: "automation-running",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Step execution failed",
    });

    throw error;
  }
}

/**
 * Annotate the webpage at given coordinates with a visual marker
 */
async function annotateCoordinates(
  tabId: number,
  x: number,
  y: number,
  label: string,
  color: string = "#00FF00"
): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (annotateX: number, annotateY: number, annotateLabel: string, annotateColor: string) => {
      // Create overlay container if it doesn't exist
      let overlay = document.getElementById("clicker-automation-overlay");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "clicker-automation-overlay";
        overlay.style.cssText = `
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 999999;
        `;
        document.body.appendChild(overlay);
      }

      // Create marker element
      const marker = document.createElement("div");
      marker.className = "clicker-marker";
      marker.style.cssText = `
        position: absolute;
        left: ${annotateX}px;
        top: ${annotateY}px;
        transform: translate(-50%, -50%);
        pointer-events: none;
      `;

      // Create center dot
      const dot = document.createElement("div");
      dot.style.cssText = `
        width: 16px;
        height: 16px;
        background: ${annotateColor};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        animation: pulse 1s ease-in-out infinite;
      `;

      // Create crosshair
      const crosshairH = document.createElement("div");
      crosshairH.style.cssText = `
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 40px;
        height: 2px;
        background: ${annotateColor};
        box-shadow: 0 0 5px rgba(0, 0, 0, 0.5);
      `;

      const crosshairV = document.createElement("div");
      crosshairV.style.cssText = `
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 2px;
        height: 40px;
        background: ${annotateColor};
        box-shadow: 0 0 5px rgba(0, 0, 0, 0.5);
      `;

      // Create label
      const labelEl = document.createElement("div");
      labelEl.textContent = annotateLabel;
      labelEl.style.cssText = `
        position: absolute;
        left: 50%;
        top: -35px;
        transform: translateX(-50%);
        background: ${annotateColor};
        color: #000;
        padding: 4px 8px;
        border-radius: 4px;
        font-family: Arial, sans-serif;
        font-size: 12px;
        font-weight: bold;
        white-space: nowrap;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      `;

      // Add pulse animation
      const style = document.createElement("style");
      style.textContent = `
        @keyframes pulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
          50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.8; }
        }
      `;
      if (!document.getElementById("clicker-animation-styles")) {
        style.id = "clicker-animation-styles";
        document.head.appendChild(style);
      }

      // Assemble marker
      marker.appendChild(dot);
      marker.appendChild(crosshairH);
      marker.appendChild(crosshairV);
      marker.appendChild(labelEl);
      overlay.appendChild(marker);

      // Auto-remove after 3 seconds
      setTimeout(() => {
        marker.style.transition = "opacity 0.5s";
        marker.style.opacity = "0";
        setTimeout(() => marker.remove(), 500);
      }, 3000);
    },
    args: [x, y, label, color],
  });
}

/**
 * Clear all automation annotations from the page
 */
async function clearAnnotations(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const overlay = document.getElementById("clicker-automation-overlay");
      if (overlay) {
        overlay.remove();
      }
    },
  });
}

/**
 * Perform a click action at the given coordinates (without annotation)
 */
async function performClick(tabId: number, x: number, y: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (clickX: number, clickY: number) => {
      const element = document.elementFromPoint(clickX, clickY);
      if (element) {
        (element as HTMLElement).click();
      } else {
        // Fallback: dispatch a mouse click event at the coordinates
        const event = new MouseEvent("click", {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: clickX,
          clientY: clickY,
        });
        document.dispatchEvent(event);
      }
    },
    args: [x, y],
  });
}

/**
 * Perform a type action
 */
async function performType(tabId: number, text: string): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (textToType: string) => {
      const activeElement = document.activeElement;
      if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
        activeElement.value = textToType;
        // Trigger input event to notify the page
        activeElement.dispatchEvent(new Event("input", { bubbles: true }));
        activeElement.dispatchEvent(new Event("change", { bubbles: true }));
      }
    },
    args: [text],
  });
}

/**
 * Perform a scroll action
 */
async function performScroll(tabId: number, direction: "up" | "down"): Promise<void> {
  const scrollAmount = direction === "down" ? 500 : -500;
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (amount: number) => {
      window.scrollBy({ top: amount, behavior: "smooth" });
    },
    args: [scrollAmount],
  });
}

/**
 * Update the status of a step in state
 */
async function updateStepStatus(stepNumber: number, status: "completed" | "failed"): Promise<void> {
  const currentState = await StateManager.getCurrentState();
  if (!currentState) return;

  const steps = currentState.data.automationSteps || [];
  const updatedSteps = steps.map((s: any) => (s.step_number === stepNumber ? { ...s, status } : s));

  await StateManager.updateState({
    data: {
      automationSteps: updatedSteps,
    },
  });
}

/**
 * Generate and execute the next automation step
 */
async function generateAndExecuteNextStep(): Promise<void> {
  try {
    console.log("Generating next automation step...");

    // Get current state
    const currentState = await StateManager.getCurrentState();
    if (!currentState) {
      throw new Error("No current state found");
    }

    const screenshot = currentState.data.currentScreenshot;
    const userRequest = currentState.data.userRequest;
    const userAnswers = currentState.data.userAnswers || {};
    const previousSteps = currentState.data.automationSteps || [];

    if (!screenshot) {
      throw new Error("No screenshot available");
    }

    if (!userRequest) {
      throw new Error("No user request found");
    }

    // Get current tab URL
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      throw new Error("No active tab found - tab may have been closed");
    }

    if (!tab.id) {
      throw new Error("Active tab has no ID - cannot execute automation");
    }

    const currentUrl = tab.url || "";

    console.log(`User request: ${userRequest}`);
    console.log(`Current URL: ${currentUrl}`);
    console.log(`Previous steps: ${previousSteps.length}`);

    // Call API to generate step
    const response = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.GENERATE_STEP, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        screenshot_base64: screenshot.data,
        user_request: userRequest,
        user_info: userAnswers,
        previous_steps: previousSteps,
        current_url: currentUrl,
      }),
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || "Failed to generate step");
    }

    const step = result.step;
    console.log(`Generated step ${step.step_number}: ${step.action} on "${step.element_description}"`);
    console.log(`Reasoning: ${step.reasoning}`);

    // Check if goal is reached
    if (result.is_goal_reached || step.action === "done") {
      console.log("🎉 Goal reached! Automation complete.");

      await StateManager.updateState({
        phase: "automation-running",
        status: "completed",
        data: {
          automationSteps: [...previousSteps, step],
          goalReached: true,
        },
      });

      return;
    }

    // Server provides coordinates in IMAGE PIXELS (for the actual PNG dimensions)
    // We need to convert to DOM PIXELS by dividing by devicePixelRatio
    console.log(`Server coordinates (IMAGE PIXELS): (${step.coordinates?.x}, ${step.coordinates?.y})`);
    console.log(`Screenshot DOM dimensions: ${screenshot.width}x${screenshot.height}`);
    console.log(`Device Pixel Ratio: ${screenshot.devicePixelRatio}`);

    // Transform coordinates: IMAGE PIXELS → DOM PIXELS
    if ((step.action === "click" || step.action === "type") && step.coordinates) {
      const dpr = screenshot.devicePixelRatio || 1;

      // Store original for debugging
      const originalX = step.coordinates.x;
      const originalY = step.coordinates.y;

      // Divide by DPR to convert from image pixels to DOM pixels
      step.coordinates.x = originalX / dpr;
      step.coordinates.y = originalY / dpr;
      step.coordinates.center_x = step.coordinates.x;
      step.coordinates.center_y = step.coordinates.y;

      console.log(`Coordinates transformed for DPR ${dpr}:`);
      console.log(`IMAGE PIXELS: (${originalX}, ${originalY})`);
      console.log(`DOM PIXELS: (${step.coordinates.x}, ${step.coordinates.y})`);
    }

    // Attach the annotated image to the step before saving to history
    step.annotatedImage = result.annotated_image;
    step.executedAt = new Date().toISOString();

    // Save the step to state
    const updatedSteps = [...previousSteps, step];
    await StateManager.updateState({
      phase: "automation-running",
      status: "loading",
      data: {
        automationSteps: updatedSteps,
        currentStep: step,
        annotatedImage: result.annotated_image,
      },
    });

    console.log(`📊 Step saved to state. Total steps: ${updatedSteps.length}`);

    // Show annotation preview of what will be executed (before execution)
    if (step.action === "click" || step.action === "type") {
      const coords = step.coordinates;
      if (coords && coords.x !== undefined && coords.y !== undefined) {
        const color = step.action === "click" ? "#00FF00" : "#FFD700";
        const label = step.action === "click" ? "WILL CLICK" : `WILL TYPE: "${step.input_text}"`;

        console.log("COORDINATE DEBUG - PREVIEW ANNOTATION:");
        console.log(`Server coordinates: (${coords.x}, ${coords.y})`);
        console.log(`Screenshot dimensions: ${screenshot.width}x${screenshot.height}`);
        console.log(`Action: ${label}`);
        await annotateCoordinates(tab.id!, coords.x, coords.y, label, color);
      }
    } else if (step.action === "scroll") {
      const scrollDirection = step.element_description?.toLowerCase().includes("down") ? "down" : "up";
      await chrome.scripting.executeScript({
        target: { tabId: tab.id! },
        func: (direction: string) => {
          const indicator = document.createElement("div");
          indicator.textContent = `WILL SCROLL ${direction.toUpperCase()}`;
          indicator.style.cssText = `
            position: fixed;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            background: #FF6B00;
            color: white;
            padding: 20px 40px;
            border-radius: 8px;
            font-family: Arial, sans-serif;
            font-size: 24px;
            font-weight: bold;
            z-index: 999999;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
            opacity: 0.9;
          `;
          document.body.appendChild(indicator);
        },
        args: [scrollDirection],
      });
    }

    console.log(`Step ${step.step_number} generated and annotated.`);

    // Wait a moment to show the annotation, then execute
    await new Promise((resolve) => setTimeout(resolve, 800));

    // Automatically execute the step
    console.log(`🚀 Automatically executing step ${step.step_number}...`);
    await executeStep(step, tab.id!);
  } catch (error) {
    console.error("❌ Step generation failed:", error);

    await StateManager.updateState({
      phase: "automation-running",
      status: "error",
      errorMessage: error instanceof Error ? error.message : "Step generation failed",
    });

    // Re-throw to stop automation loop
    throw error;
  }
}

console.log("Background script initialized");
