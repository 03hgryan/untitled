/**
 * Background Script - Clean architecture with factored configuration
 *
 * This is the main entry point for the Chrome extension background script.
 * Configuration is factored out to background/config.ts for better organization.
 * All functionality remains in this file for Chrome extension compatibility.
 */

// Import only the configuration to keep it organized
import { API_CONFIG, CHROME_CONFIG } from "./background/config";
import { TaskStateManager } from "./lib/services/taskStateManager";
import { AutomationStateManager } from "./lib/services/automationStateManager";

// Message handler with all functionality inline for Chrome extension compatibility
chrome.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
  console.log(`📨 Message received:`, message.type);

  if (message.type === "TEXT_REQUEST") {
    handleTextRequest(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Text request failed:", error);
      });
    return true;
  } else if (message.type === "CAPTURE_SCREENSHOT") {
    captureFullPageScreenshot()
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Screenshot capture failed:", error);
      });
    return true;
  } else if (message.type === "AUTO_NAVIGATE") {
    handleAutoNavigation(message.url)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Auto navigation failed:", error);
      });
    return true;
  } else if (message.type === "AUTO_CLICK") {
    handleAutoClick(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Auto click failed:", error);
      });
    return true;
  } else if (message.type === "PREVIEW_CLICK") {
    handlePreviewClick(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Preview click failed:", error);
      });
    return true;
  } else if (message.type === "USER_TEXT_REQUEST") {
    handleUserTextRequest(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("User text request failed:", error);
      });
    return true;
  } else if (message.type === "PROCESS_USER_SUBMISSION") {
    handleProcessUserSubmission(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Process user submission failed:", error);
      });
    return true;
  } else if (message.type === "GET_CURRENT_TASK_STATE") {
    console.log("🔍 GET_CURRENT_TASK_STATE requested - retrieving stored task data");
    TaskStateManager.getCurrentTask()
      .then((taskState) => {
        console.log("📊 Retrieved task state from background service:", {
          hasTaskState: !!taskState,
          phase: taskState?.phase,
          status: taskState?.status,
          automationId: taskState?.automationId
        });

        sendResponse({ success: true, taskState });
      })
      .catch((error) => {
        console.error("❌ Failed to retrieve task state from background service:", error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  } else if (message.type === "GET_AUTOMATION_STATUS") {
    console.log("🔍 GET_AUTOMATION_STATUS requested");
    AutomationStateManager.getCurrentAutomation()
      .then((automation) => {
        if (automation) {
          console.log(`📊 Retrieved automation: ${automation.automationId} (${automation.automationStatus})`);
        } else {
          console.log("📊 No active automation found");
        }
        sendResponse({ success: true, automation });
      })
      .catch((error) => {
        console.error("❌ Failed to retrieve automation status:", error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  } else if (message.type === "CLEAR_TASK_STATE") {
    console.log("🗑️ CLEAR_TASK_STATE requested - clearing stored task data");
    TaskStateManager.clearTask()
      .then(() => {
        console.log("✅ Task state successfully cleared from background service");
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error("❌ Failed to clear task state from background service:", error);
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
  } else if (message.type === "COMPLETE_AUTOMATION") {
    handleCompleteAutomation(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Complete automation failed:", error);
      });
    return true;
  } else if (message.type === "STOP_AUTOMATION") {
    handleStopAutomation(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Stop automation failed:", error);
      });
    return true;
  } else if (message.type === "COMPLETE_NAVIGATION_STEP") {
    handleCompleteNavigationStep(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Complete navigation step failed:", error);
      });
    return true;
  } else if (message.type === "CAPTURE_SCREENSHOT_BACKGROUND") {
    console.log("📸 CAPTURE_SCREENSHOT_BACKGROUND requested with options:", message.options);
    handleBackgroundScreenshotCapture(message.options)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        console.error("❌ Background screenshot capture failed:", error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
});

// Note: Step management is now handled by AutomationStateManager
// Use AutomationStateManager.startStep(), updateCurrentStep(), completeCurrentStep(), failCurrentStep()

// Background Screenshot Service functionality
async function handleBackgroundScreenshotCapture(options: any = {}): Promise<any> {
  console.log("📸 Background: Starting screenshot capture with options:", options);

  const { format = "png", quality = 90, delay = 0 } = options;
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

    if (!tab.id) {
      throw new Error("No active tab found");
    }
    tabId = tab.id;

    log(`Target tab: ${tab.url}`);

    // Check if debugger is already attached
    const targets = await chrome.debugger.getTargets();
    const existingTarget = targets.find(target =>
      target.tabId === tabId && target.attached
    );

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
    const attachedTarget = verifyTargets.find(target =>
      target.tabId === tabId && target.attached
    );

    if (!attachedTarget) {
      throw new Error("Debugger not properly attached");
    }
    log("✅ Debugger attachment verified");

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

    // Detach debugger
    await chrome.debugger.detach({ tabId });
    log("Debugger detached");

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

    const info = pageInfo[0]?.result || {
      pageWidth: 1920,
      pageHeight: 1080,
      devicePixelRatio: 1,
      url: tab.url || "",
      title: tab.title || "",
    };

    log(`✅ Capture complete: ${info.pageWidth}×${info.pageHeight}px`);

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
    log(`❌ Background capture failed: ${error.message}`);

    // Make sure to detach debugger even if there's an error
    if (tabId) {
      try {
        await chrome.debugger.detach({ tabId });
        log("Debugger detached after error");
      } catch (detachErr) {
        console.error("Failed to detach debugger:", detachErr);
      }
    }

    throw {
      message: error.message,
      logs,
    };
  }
}

// API Service functionality
async function handleProcessUserSubmission(message: any) {
  const { userRequest, answers } = message;

  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 STARTING USER SUBMISSION PROCESS`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Request: ${userRequest}`);
    console.log(`Answers:`, answers);
    console.log(`${'='.repeat(60)}\n`);

    // Step 1: Start URL discovery
    await TaskStateManager.setTask("url-discovery", "loading", {
      userRequest,
      userAnswers: answers
    });

    console.log("🔍 Starting URL discovery for:", userRequest);
    const urlResult = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.FIND_INITIAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_request: userRequest,
        additional_info: answers
      }),
    });

    if (!urlResult.ok) {
      throw new Error(`URL discovery failed: ${urlResult.status} ${urlResult.statusText}`);
    }

    const urlData = await urlResult.json();
    const initialUrl = urlData.initial_url;
    console.log(`🎯 URL discovered: ${initialUrl}`);

    // Step 2: Complete URL discovery and start data saving
    await TaskStateManager.setTask("url-discovery", "completed", {
      userRequest,
      userAnswers: answers
    });

    await TaskStateManager.setTask("data-saving", "loading", {
      userRequest,
      userAnswers: answers
    });

    // Step 3: Save the complete data
    console.log("💾 Starting data saving with URL:", initialUrl);
    const saveResult = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.SAVE_REQUEST_WITH_ANSWERS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_request: userRequest,
        additional_info: {
          ...answers,
          initial_url: initialUrl
        }
      }),
    });

    if (!saveResult.ok) {
      throw new Error(`Data saving failed: ${saveResult.status} ${saveResult.statusText}`);
    }

    const saveData = await saveResult.json();

    // Step 4: Complete data saving - automation ready
    await TaskStateManager.setTask("automation-ready", "completed", {
      userRequest,
      userAnswers: answers
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log(`✅ USER SUBMISSION PROCESS COMPLETED`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Initial URL: ${initialUrl}`);
    console.log(`Status: Ready for automation`);
    console.log(`${'='.repeat(60)}\n`);

    return {
      initialUrl,
      saveResult: saveData
    };

  } catch (error) {
    console.error("❌ Process user submission failed:", error);

    // Set appropriate error state
    const currentTask = await TaskStateManager.getCurrentTask();
    if (currentTask?.phase === "url-discovery") {
      await TaskStateManager.setTask("url-discovery", "error", {
        userRequest,
        userAnswers: answers,
        errorMessage: error instanceof Error ? error.message : 'URL discovery failed'
      });
    } else {
      await TaskStateManager.setTask("data-saving", "error", {
        userRequest,
        userAnswers: answers,
        errorMessage: error instanceof Error ? error.message : 'Data saving failed'
      });
    }

    throw error;
  }
}

async function handleUserTextRequest(message: any) {
  const { text } = message;
  const endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.GEMINI_ANALYZE;
  console.log("Sending user text request to endpoint:", endpoint, "with text:", text);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  console.log(`Text request analyze completed successfully`);
  return result;
}

async function handleTextRequest(message: any) {
  const { operation, userRequest, additionalInfo, requestId } = message;

  // Start task state tracking for analyze operation
  if (operation === "analyze") {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🔍 STARTING TEXT ANALYSIS`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Request: ${userRequest}`);
    console.log(`Operation: ${operation}`);
    console.log(`${'='.repeat(60)}\n`);

    await TaskStateManager.setTask("text-analysis", "loading", {
      userRequest
    });
  }

  try {

  let endpoint = "";
  let payload: any = {};

  switch (operation) {
    case "analyze":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.ANALYZE;
      payload = { user_request: userRequest };
      break;
    case "plan":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.PLAN;
      payload = { user_request: userRequest };
      break;
    case "plan-enhanced":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.PLAN_ENHANCED;
      payload = { user_request: userRequest, additional_info: additionalInfo || {} };
      break;
    case "get-requests":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.REQUESTS;
      const getResponse = await fetch(endpoint, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (!getResponse.ok) {
        throw new Error(`API request failed: ${getResponse.status} ${getResponse.statusText}`);
      }
      const getResult = await getResponse.json();
      console.log(`Get requests completed successfully`);
      return getResult;
    case "get-request-by-id":
      if (!requestId) {
        throw new Error(`Request ID is required for get-request-by-id operation`);
      }
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.REQUEST_BY_ID.replace("{id}", requestId);
      const getByIdResponse = await fetch(endpoint, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (!getByIdResponse.ok) {
        throw new Error(`API request failed: ${getByIdResponse.status} ${getByIdResponse.statusText}`);
      }
      const getByIdResult = await getByIdResponse.json();
      console.log(`Get request by ID ${requestId} completed successfully`);
      return getByIdResult;
    case "validate-plan":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.VALIDATE_PLAN;
      payload = {
        automation_plan: message.automationPlan || [],
        completed_steps: message.completedSteps || [],
        full_screenshot_base64: message.fullScreenshotBase64,
        page_context: message.pageContext || {},
        user_request: message.userRequest || "Complete the automation task",
        additional_info: message.additionalInfo || {},
      };
      break;
    case "mark-step-completed":
      endpoint = API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.MARK_STEP_COMPLETED;
      payload = {
        step_number: message.stepNumber,
        step_data: message.stepData || {},
        execution_notes: message.executionNotes || "",
      };
      break;
    default:
      throw new Error(`Unknown text request operation: ${operation}`);
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

    const result = await response.json();

    // Complete task state tracking for analyze operation
    if (operation === "analyze") {
      await TaskStateManager.setTask("text-analysis", "completed", {
        userRequest
      });

      console.log(`\n${'='.repeat(60)}`);
      console.log(`✅ TEXT ANALYSIS COMPLETED`);
      console.log(`${'='.repeat(60)}`);
      console.log(`Request: ${userRequest}`);
      console.log(`Missing fields count: ${result.missing_fields?.length || 0}`);
      console.log(`${'='.repeat(60)}\n`);
    } else {
      console.log(`✅ Text request ${operation} completed successfully`);
    }

    return result;

  } catch (error) {
    // Handle task failure for analyze operation
    if (operation === "analyze") {
      await TaskStateManager.setTask("text-analysis", "error", {
        userRequest,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      });
    }
    throw error;
  }
}



// Screenshot Service functionality
async function captureFullPageWithCDP(tabId: number): Promise<string> {
  try {
    console.log("📸 Starting CDP full page screenshot");
    await chrome.debugger.attach({ tabId }, CHROME_CONFIG.DEBUGGER.VERSION);
    console.log("🔌 Debugger attached to tab");

    await chrome.debugger.sendCommand({ tabId }, "Page.enable");

    const result = (await chrome.debugger.sendCommand({ tabId }, "Page.captureScreenshot", {
      format: CHROME_CONFIG.SCREENSHOT.FORMAT,
      quality: CHROME_CONFIG.SCREENSHOT.QUALITY,
      captureBeyondViewport: CHROME_CONFIG.SCREENSHOT.CAPTURE_BEYOND_VIEWPORT,
      optimizeForSpeed: CHROME_CONFIG.SCREENSHOT.OPTIMIZE_FOR_SPEED,
    })) as { data: string };

    await chrome.debugger.detach({ tabId });
    console.log("🔌 Debugger detached from tab");
    console.log("✅ CDP full page screenshot captured successfully");
    return result.data;
  } catch (error) {
    console.error("❌ CDP screenshot failed:", error);
    try {
      await chrome.debugger.detach({ tabId });
    } catch (detachError) {
      console.error("❌ Failed to detach debugger:", detachError);
    }
    console.log("🔄 Falling back to viewport screenshot");
    const screenshotDataUrl = await chrome.tabs.captureVisibleTab({
      format: CHROME_CONFIG.SCREENSHOT.FORMAT,
      quality: CHROME_CONFIG.SCREENSHOT.QUALITY,
    });
    return screenshotDataUrl.replace(/^data:image\/png;base64,/, "");
  }
}

async function captureFullPageScreenshot() {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !activeTab.id) {
    throw new Error("No active tab found");
  }

  console.log("📸 Capturing screenshot for tab:", activeTab.url);

  const pageInfo = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: () => ({
      url: window.location.href,
      title: document.title,
      pageWidth: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
      pageHeight: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      scrollX: window.pageXOffset || document.documentElement.scrollLeft,
      scrollY: window.pageYOffset || document.documentElement.scrollTop,
      devicePixelRatio: window.devicePixelRatio || 1,
    }),
  });

  if (!pageInfo || pageInfo.length === 0 || !pageInfo[0].result) {
    throw new Error("Failed to get page information");
  }

  const info = pageInfo[0].result;
  console.log("📏 Page info:", info);

  const base64Screenshot = await captureFullPageWithCDP(activeTab.id);

  const result = {
    screenshot_base64: base64Screenshot,
    page_context: {
      url: info.url,
      title: info.title,
      page_width: info.pageWidth,
      page_height: info.pageHeight,
      viewport_width: info.viewportWidth,
      viewport_height: info.viewportHeight,
      scroll_x: info.scrollX,
      scroll_y: info.scrollY,
      device_pixel_ratio: info.devicePixelRatio,
      capture_timestamp: new Date().toISOString(),
    },
  };

  console.log("✅ Screenshot captured successfully");
  return result;
}

// Navigation Service functionality
async function handleAutoNavigation(url: string) {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !activeTab.id) {
    throw new Error("No active tab found");
  }

  console.log(`🌐 Navigating to: ${url}`);
  await chrome.tabs.update(activeTab.id, { url });

  await new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error("Navigation timeout"));
    }, CHROME_CONFIG.NAVIGATION.TIMEOUT_MS);

    chrome.tabs.onUpdated.addListener(function listener(tabId, changeInfo) {
      if (tabId === activeTab.id && changeInfo.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        clearTimeout(timeoutId);
        resolve(void 0);
      }
    });
  });

  console.log("✅ Navigation completed successfully");
  return {
    success: true,
    url,
    message: `Successfully navigated to ${url}`,
    timestamp: new Date().toISOString(),
  };
}

// Click Service functionality
async function handleAutoClick(message: any) {
  const { coordinates, target } = message;
  if (!coordinates || typeof coordinates.x !== "number" || typeof coordinates.y !== "number") {
    throw new Error("Valid coordinates are required for auto-click");
  }

  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !activeTab.id) {
    throw new Error("No active tab found");
  }

  console.log(`🖱️ Auto-clicking at coordinates (${coordinates.x}, ${coordinates.y}) for target: ${target}`);

  const clickResult = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: performClick,
    args: [coordinates.x, coordinates.y, target],
  });

  if (!clickResult || clickResult.length === 0 || !clickResult[0].result) {
    throw new Error("Click execution failed");
  }

  const result = clickResult[0].result;
  if (!result.success) {
    throw new Error(result.error || "Click failed");
  }

  console.log("✅ Auto-click completed successfully");
  return {
    success: true,
    coordinates,
    target,
    element_found: result.element_found,
    element_description: result.element_description,
    message: result.message,
    timestamp: new Date().toISOString(),
  };
}

async function handlePreviewClick(message: any) {
  const { coordinates, target } = message;
  if (!coordinates || typeof coordinates.x !== "number" || typeof coordinates.y !== "number") {
    throw new Error("Valid coordinates are required for preview-click");
  }

  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !activeTab.id) {
    throw new Error("No active tab found");
  }

  console.log(`👁️ Previewing click at coordinates (${coordinates.x}, ${coordinates.y}) for target: ${target}`);

  const previewResult = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: previewClickElement,
    args: [coordinates.x, coordinates.y, target],
  });

  if (!previewResult || previewResult.length === 0 || !previewResult[0].result) {
    throw new Error("Preview execution failed");
  }

  const result = previewResult[0].result;
  console.log("✅ Click preview completed successfully");
  return {
    success: true,
    coordinates,
    target,
    element_found: result.element_found,
    element_description: result.element_description,
    clickable: result.clickable,
    message: result.message,
    timestamp: new Date().toISOString(),
  };
}

// DOM utility functions for injection
function previewClickElement(x: number, y: number, _targetDescription: string) {
  try {
    const element = document.elementFromPoint(x, y);
    if (!element) {
      return {
        success: false,
        element_found: false,
        clickable: false,
        message: `No element found at coordinates (${x}, ${y})`,
        element_description: "No element found",
      };
    }

    console.log(`👁️ Preview: Showing coordinate marker at (${x}, ${y})`);

    const existingMarkers = document.querySelectorAll(".auto-extension-coordinate-marker");
    existingMarkers.forEach((el) => el.remove());

    const marker = document.createElement("div");
    marker.className = "auto-extension-coordinate-marker";
    marker.style.cssText = `
      position: fixed; width: 8px; height: 8px; background: yellow;
      border: 2px solid white; border-radius: 50%; pointer-events: none;
      z-index: 1000000; box-shadow: 0 0 8px rgba(255,0,0,0.8);
    `;
    marker.style.top = y + window.scrollY - 4 + "px";
    marker.style.left = x + window.scrollX - 4 + "px";
    document.body.appendChild(marker);

    setTimeout(() => marker.remove(), 30000);

    return {
      success: true,
      element_found: true,
      clickable: true,
      element_description: `Coordinate marker at (${x}, ${y})`,
      message: `📍 Coordinate marker shown at (${x}, ${y})`,
    };
  } catch (error) {
    return {
      success: false,
      element_found: false,
      clickable: false,
      message: `Preview error: ${error}`,
      element_description: "Error occurred",
    };
  }
}

function performClick(x: number, y: number, _targetDescription: string) {
  try {
    function getElementDescription(element: Element): string {
      const tagName = element.tagName.toLowerCase();
      const id = element.id ? `#${element.id}` : "";
      const className = element.className ? `.${element.className.replace(/\s+/g, ".")}` : "";
      const text = element.textContent?.trim().substring(0, 50) || "";
      const href = (element as HTMLAnchorElement).href || "";
      return `${tagName}${id}${className} ${text ? `"${text}"` : ""} ${href ? `(${href})` : ""}`.trim();
    }

    function isClickableElement(element: Element): boolean {
      const tagName = element.tagName.toLowerCase();
      const clickableTags = ["a", "button", "input", "select", "textarea", "label"];
      if (clickableTags.includes(tagName)) return true;

      const style = window.getComputedStyle(element);
      if (style.cursor === "pointer") return true;

      if ((element as HTMLElement).onclick || element.getAttribute("onclick")) return true;
      if (element.getAttribute("role") === "button") return true;

      return false;
    }

    const element = document.elementFromPoint(x, y);
    if (!element) {
      return {
        success: false,
        error: `No element found at coordinates (${x}, ${y})`,
        element_found: false,
      };
    }

    const elementDescription = getElementDescription(element);
    console.log(`🎯 Found element at (${x}, ${y}):`, elementDescription);

    if (!isClickableElement(element)) {
      return {
        success: false,
        error: `Element at (${x}, ${y}) is not clickable: ${elementDescription}`,
        element_found: true,
        element_description: elementDescription,
      };
    }

    const clickEvent = new MouseEvent("click", {
      view: window,
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
    });

    element.dispatchEvent(clickEvent);
    if (element instanceof HTMLElement) {
      element.click();
    }

    return {
      success: true,
      element_found: true,
      element_description: elementDescription,
      message: `Successfully clicked ${elementDescription} at (${x}, ${y})`,
    };
  } catch (error) {
    return {
      success: false,
      error: `Click execution error: ${error}`,
      element_found: false,
    };
  }
}

async function handleStartAutomation(message: any) {
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 STARTING AUTOMATION`);
    console.log(`${'='.repeat(60)}\n`);

    // Get current task state to retrieve user data
    const currentTask = await TaskStateManager.getCurrentTask();

    if (!currentTask || currentTask.phase !== "automation-ready" || currentTask.status !== "completed") {
      throw new Error("No completed data saving task found - please complete the request form first");
    }

    const { userRequest, userAnswers } = currentTask;

    if (!userRequest || !userAnswers) {
      throw new Error("Missing user request or answers");
    }

    // Get initial URL from the latest data saving API response
    // For now, we'll need to call the find-initial-url endpoint again
    // TODO: Consider caching this in the task state if needed
    console.log("🔍 Retrieving initial URL for automation...");
    const urlResult = await fetch(API_CONFIG.BASE_URL + API_CONFIG.ENDPOINTS.FIND_INITIAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_request: userRequest,
        additional_info: userAnswers
      }),
    });

    if (!urlResult.ok) {
      throw new Error(`Failed to get initial URL: ${urlResult.status}`);
    }

    const urlData = await urlResult.json();
    const initialUrl = urlData.initial_url;
    console.log(`🎯 Initial URL for automation: ${initialUrl}`);

    // Create automation state with new AutomationStateManager
    const automationId = await AutomationStateManager.createAutomation(
      initialUrl,
      userRequest,
      userAnswers
    );

    // Update task state to automation-running with reference to automation
    await TaskStateManager.setTask("automation-running", "loading", {
      userRequest,
      userAnswers,
      automationId
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log(`✅ AUTOMATION STARTED SUCCESSFULLY`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Automation ID: ${automationId}`);
    console.log(`Target URL: ${initialUrl}`);
    console.log(`Status: Running`);
    console.log(`${'='.repeat(60)}\n`);

    // Return automation details for frontend
    return {
      automationId,
      initialUrl,
      userRequest,
      userAnswers
    };

  } catch (error) {
    // Set automation error state
    await TaskStateManager.setTask("automation-running", "error", {
      errorMessage: error instanceof Error ? error.message : 'Unknown automation error'
    });
    throw error;
  }
}

async function handleCompleteAutomation(message: any) {
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🏁 COMPLETING AUTOMATION`);
    console.log(`${'='.repeat(60)}\n`);

    // Get automation ID from task state
    const automationId = await TaskStateManager.getAutomationId();

    if (!automationId) {
      throw new Error("No active automation found");
    }

    // Update automation state to completed
    await AutomationStateManager.updateAutomationStatus(automationId, "completed");

    // Update task state to completed
    await TaskStateManager.setTask("automation-running", "completed", {
      automationId
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log(`✅ AUTOMATION COMPLETED SUCCESSFULLY`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Automation ID: ${automationId}`);
    console.log(`Final Status: Completed`);
    console.log(`${'='.repeat(60)}\n`);

    return { success: true, automationId };

  } catch (error) {
    console.error("❌ Failed to complete automation:", error);
    throw error;
  }
}

async function handleStopAutomation(message: any) {
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🛑 STOPPING AUTOMATION`);
    console.log(`${'='.repeat(60)}\n`);

    // Get automation ID from task state
    const automationId = await TaskStateManager.getAutomationId();

    if (!automationId) {
      throw new Error("No active automation found");
    }

    const errorMessage = message.errorMessage || "Automation stopped by user";

    // Update automation state to error
    await AutomationStateManager.updateAutomationStatus(automationId, "error", errorMessage);

    // Update task state to error
    await TaskStateManager.setTask("automation-running", "error", {
      automationId,
      errorMessage
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log(`🛑 AUTOMATION STOPPED`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Automation ID: ${automationId}`);
    console.log(`Reason: ${errorMessage}`);
    console.log(`Final Status: Error`);
    console.log(`${'='.repeat(60)}\n`);

    return { success: true, automationId };

  } catch (error) {
    console.error("❌ Failed to stop automation:", error);
    throw error;
  }
}

console.log("🚀 Background script initialized with modular architecture");
