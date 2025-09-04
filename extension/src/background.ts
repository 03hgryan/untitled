// Background script - Fixed version

interface Interaction {
  url: string;
  selector: string;
  description: string;
  type?: "click" | "input" | "radio";
  value?: string;
  element?: string;
  timestamp?: number;
}

interface ReplayMessage {
  type: "replay";
  data: {
    interactions: Interaction[];
    initialUrl: string;
  };
}

chrome.runtime.onMessage.addListener((message: any, sender, sendResponse) => {
  if (message.type === "ping") {
    console.log("Background script received ping");
    sendResponse({ status: "pong", timestamp: Date.now() });
    return true;
  }
  
  // Forward messages from content script to popup
  if (message.type === "CLICK_CAPTURED" || message.type === "CLICK_CAPTURE_STOPPED") {
    console.log("Background: Forwarding message to popup:", message);
    
    // Store in background script state for popup to retrieve
    if (message.type === "CLICK_CAPTURED") {
      // Store the captured coordinates
      chrome.storage.local.set({
        testClickCoordinates: { x: message.x, y: message.y },
        testLastCapturedElement: message.element
      });
    }
    
    if (message.type === "CLICK_CAPTURE_STOPPED") {
      chrome.storage.local.set({ testIsListening: false });
    }
    
    sendResponse({ success: true });
    return true;
  }
  if (message.type === "replay") {
    console.log("Received replay message:", message.data);
    handleReplay(message.data)
      .then((result) => {
        sendResponse({ status: "completed", result });
        console.log("Replay completed:", message.data);
      })
      .catch((error) => {
        sendResponse({ status: "error", error: error.message });
        console.error("Error handling replay:", error);
      });
    return true; // Keep message channel open for async response
  }
  if (message.type === "select") {
    console.log("Element selected:", message.data);
    // Handle the selected element as needed
    return true;
  }
  if (message.type === "VISION_ACTION") {
    console.log("Vision action requested:", message);
    handleVisionAction(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Vision action failed:", error);
      });
    return true; // Keep message channel open for async response
  }
  if (message.type === "VISION_API_REQUEST") {
    console.log("Vision API request:", message);
    handleVisionApiRequest(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Vision API request failed:", error);
      });
    return true; // Keep message channel open for async response
  }

  if (message.type === "TEXT_REQUEST") {
    console.log("Text request received:", message);
    handleTextRequest(message)
      .then((result) => {
        sendResponse({ success: true, result });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
        console.error("Text request failed:", error);
      });
    return true; // Keep message channel open for async response
  }
});

async function handleReplay(data: { interactions: Interaction[]; initialUrl: string }) {
  console.log("Handling replay for:", data);
  const { interactions, initialUrl } = data;

  if (!interactions || interactions.length === 0) {
    throw new Error("No interactions to replay");
  }

  try {
    // Get current active tab
    let currentTab = await getCurrentActiveTab();
    let currentTabId = currentTab.id!;
    console.log("Current active tab:", currentTab);

    // Navigate to initial URL if different from current
    if (currentTab.url !== initialUrl) {
      console.log(`Navigating to initial URL: ${initialUrl}`);
      await chrome.tabs.update(currentTabId, { url: initialUrl });
      await waitForTabLoad(currentTabId);
    }

    // Start replay with improved tab tracking
    const response = await replayWithSmartTabTracking(currentTabId, interactions);

    console.log("Replay completed:", response);
    return response;
  } catch (error) {
    console.error("Error in replay:", error);
    throw error;
  }
}

async function replayWithSmartTabTracking(initialTabId: number, interactions: Interaction[]) {
  let currentTabId: number = initialTabId;

  // Process interactions one by one with tab tracking
  for (let i = 0; i < interactions.length; i++) {
    const interaction = interactions[i];
    console.log(`Processing interaction ${i + 1}/${interactions.length}:`, interaction);

    try {
      // Check if we need to switch to a different tab based on URL
      if (interaction.url) {
        const targetTab = await findTabByUrl(interaction.url);
        if (targetTab && targetTab.id !== currentTabId) {
          console.log(`Switching to tab ${targetTab.id} for URL: ${interaction.url}`);
          if (targetTab.id) {
            currentTabId = targetTab.id;
          } else {
            throw new Error(`Target tab not found for URL: ${interaction.url}`);
          }
          await chrome.tabs.update(currentTabId, { active: true });
          await delay(500); // Wait for tab to become active
        }
      }

      // Send single interaction to the correct tab
      const response = await chrome.tabs.sendMessage(currentTabId, {
        type: "replaySingleInteraction",
        interaction: interaction,
      });

      if (!response.success) {
        console.error(`Failed to replay interaction ${i + 1}:`, response.error);
        // Continue with next interaction
      }

      // Check if this interaction might have opened a new tab
      if (interaction.type === "click") {
        await handlePotentialNewTab(interaction);
        // Update current tab to the newly active one
        const activeTab = await getCurrentActiveTab();
        currentTabId = activeTab.id!;
      }

      // Wait between interactions
      await delay(800);
    } catch (error) {
      console.error(`Error processing interaction ${i + 1}:`, error);
      // Continue with next interaction
    }
  }

  return { success: true, message: "Replay completed" };
}

async function findTabByUrl(targetUrl: string) {
  const tabs = await chrome.tabs.query({});

  // First try exact match
  let matchingTab = tabs.find((tab) => tab.url === targetUrl);

  // If no exact match, try to match by origin and pathname
  if (!matchingTab) {
    try {
      const targetUrlObj = new URL(targetUrl);
      matchingTab = tabs.find((tab) => {
        if (!tab.url) return false;
        try {
          const tabUrlObj = new URL(tab.url);
          return tabUrlObj.origin === targetUrlObj.origin && tabUrlObj.pathname === targetUrlObj.pathname;
        } catch {
          return false;
        }
      });
    } catch {
      // Invalid URL, continue
    }
  }

  return matchingTab;
}

async function handlePotentialNewTab(interaction: Interaction) {
  // Wait a bit for potential new tab to open
  await delay(1000);

  // Check if a new tab was opened
  const tabs = await chrome.tabs.query({});
  const newTab = tabs.find((tab) => tab.active && tab.url && tab.url !== interaction.url);

  if (newTab) {
    console.log("New tab detected:", newTab);
    // Wait for the new tab to fully load
    await waitForTabLoad(newTab.id!);
  }
}

async function getCurrentActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function waitForTabLoad(tabId: number): Promise<void> {
  return new Promise((resolve) => {
    chrome.tabs.get(tabId, (tab) => {
      if (tab.status === "complete") {
        setTimeout(resolve, 500); // Small delay for DOM
        return;
      }

      const listener = (updatedTabId: number, changeInfo: any) => {
        if (updatedTabId === tabId && changeInfo.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          setTimeout(resolve, 500);
        }
      };

      chrome.tabs.onUpdated.addListener(listener);

      // Fallback timeout
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, 10000);
    });
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Vision-based automation handlers
interface VisionActionMessage {
  type: "VISION_ACTION";
  action: "click" | "type" | "hover";
  coordinates: { x: number; y: number };
  text?: string;
  tabId: number;
}

async function handleVisionAction(message: VisionActionMessage) {
  const { action, coordinates, text, tabId } = message;
  
  try {
    console.log(`Performing ${action} action via content script`);
    
    // Add delay to ensure popup has time to close
    console.log("Waiting for popup to close...");
    await delay(500);
    
    let result;
    switch (action) {
      case "click":
        result = await chrome.tabs.sendMessage(tabId, {
          type: "CLICK_AT_COORDINATES",
          coordinates: { x: coordinates.x, y: coordinates.y }
        });
        break;
      case "type":
        if (!text) {
          throw new Error("Text is required for type action");
        }
        result = await chrome.tabs.sendMessage(tabId, {
          type: "TYPE_AT_COORDINATES",
          x: coordinates.x,
          y: coordinates.y,
          text: text
        });
        break;
      case "hover":
        result = await chrome.tabs.sendMessage(tabId, {
          type: "HOVER_AT_COORDINATES",
          coordinates: { x: coordinates.x, y: coordinates.y }
        });
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }
    
    if (!result.success) {
      throw new Error(result.message);
    }
    
    return { success: true, message: `${action} performed successfully: ${result.message}` };
  } catch (error) {
    console.error(`Vision action ${action} failed:`, error);
    throw error;
  }
}


// Vision API handlers
interface VisionApiRequest {
  type: "VISION_API_REQUEST";
  operation: "analyze" | "execute";
  targetDescription: string;
  text?: string;
  actionType?: "click" | "type" | "hover";
}

// Text request handlers
interface TextRequest {
  type: "TEXT_REQUEST";
  operation: "analyze" | "plan" | "plan-enhanced" | "get-requests";
  userRequest: string;
  additionalInfo?: { [key: string]: string };
}

async function handleVisionApiRequest(message: VisionApiRequest) {
  const { operation, targetDescription, text, actionType } = message;
  
  try {
    // Get current active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error('No active tab found');
    }

    // Capture screenshot and get viewport
    const { screenshot, viewport } = await captureScreenshotAndViewport(tab.id);

    if (operation === "analyze") {
      return await analyzeScreenshot(screenshot, targetDescription, viewport);
    } else if (operation === "execute" && actionType) {
      return await executeVisionStep(screenshot, targetDescription, viewport, actionType, text);
    } else {
      throw new Error("Invalid operation or missing parameters");
    }
  } catch (error) {
    console.error("Vision API request failed:", error);
    throw error;
  }
}

async function captureScreenshotAndViewport(tabId: number) {
  // Get viewport dimensions from content script
  const viewport = await chrome.tabs.sendMessage(tabId, { type: 'GET_VIEWPORT' });
  
  // Capture screenshot
  const screenshot = await new Promise<string>((resolve, reject) => {
    chrome.tabs.captureVisibleTab({
      format: 'png',
      quality: 100
    }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(dataUrl);
      }
    });
  });

  // Convert data URL to base64 (remove data:image/png;base64, prefix)
  const base64 = screenshot.split(',')[1];

  return {
    screenshot: base64,
    viewport: viewport || { width: 1920, height: 1080 }
  };
}

async function analyzeScreenshot(screenshot: string, targetDescription: string, viewport: { width: number; height: number }) {
  const payload = {
    screenshot_base64: screenshot,
    target_description: targetDescription,
    viewport_width: viewport.width,
    viewport_height: viewport.height
  };

  const response = await fetch('http://localhost:8000/api/automation/analyze-screenshot/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  return await response.json();
}

async function executeVisionStep(
  screenshot: string, 
  targetDescription: string, 
  viewport: { width: number; height: number },
  actionType: "click" | "type" | "hover",
  text?: string
) {
  const payload = {
    step_type: actionType,
    target_description: targetDescription,
    screenshot_base64: screenshot,
    viewport_width: viewport.width,
    viewport_height: viewport.height,
    text
  };

  const response = await fetch('http://localhost:8000/api/automation/execute-step/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();

  // If we got coordinates, perform the actual browser action
  if (result.success && result.coordinates) {
    console.log("API returned coordinates, performing browser action...", result.coordinates);
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      try {
        await performVisionAction(tab.id, actionType, result.coordinates, text);
        console.log("Browser action completed successfully");
      } catch (actionError) {
        console.error("Failed to perform browser action:", actionError);
        // Still return the API result, but note the action failed
        result.message = `API found element but browser action failed: ${actionError instanceof Error ? actionError.message : 'Unknown error'}`;
        result.success = false;
      }
    } else {
      console.error("No active tab found for browser action");
      result.message = "API found element but no active tab available for action";
      result.success = false;
    }
  }

  return result;
}

async function performVisionAction(
  tabId: number,
  action: "click" | "type" | "hover",
  coordinates: { x: number; y: number },
  text?: string
) {
  console.log(`Starting performVisionAction: ${action} at (${coordinates.x}, ${coordinates.y}) on tab ${tabId}`);
  
  try {
    // Check if tab exists and is accessible
    const tab = await chrome.tabs.get(tabId);
    console.log("Tab details:", { url: tab.url, status: tab.status });

    switch (action) {
      case "click":
        console.log("Performing content script click...");
        
        // Add delay to ensure popup has time to close
        console.log("Waiting for popup to close...");
        await delay(500); // Give popup time to close
        
        const clickResult = await chrome.tabs.sendMessage(tabId, {
          type: "CLICK_AT_COORDINATES",
          coordinates: { x: coordinates.x, y: coordinates.y }
        });
        if (!clickResult.success) {
          throw new Error(`Click failed: ${clickResult.message}`);
        }
        console.log("Click successful:", clickResult.message);
        break;
        
      case "type":
        if (!text) throw new Error("Text is required for type action");
        console.log("Performing content script type...");
        const typeResult = await chrome.tabs.sendMessage(tabId, {
          type: "TYPE_AT_COORDINATES",
          x: coordinates.x,
          y: coordinates.y,
          text: text
        });
        if (!typeResult.success) {
          throw new Error(`Type failed: ${typeResult.message}`);
        }
        console.log("Type successful:", typeResult.message);
        break;
        
      case "hover":
        console.log("Performing content script hover...");
        
        // Add delay to ensure popup has time to close
        console.log("Waiting for popup to close...");
        await delay(500);
        
        const hoverResult = await chrome.tabs.sendMessage(tabId, {
          type: "HOVER_AT_COORDINATES",
          coordinates: { x: coordinates.x, y: coordinates.y }
        });
        if (!hoverResult.success) {
          throw new Error(`Hover failed: ${hoverResult.message}`);
        }
        console.log("Hover successful:", hoverResult.message);
        break;
    }

    console.log("Action completed successfully");
  } catch (error) {
    console.error("Error in performVisionAction:", error);
    throw error;
  }
}

// Text request handler
async function handleTextRequest(message: TextRequest) {
  const { operation, userRequest, additionalInfo } = message;
  
  try {
    console.log(`Handling ${operation} text request: ${userRequest}`);
    
    let endpoint: string;
    let payload: any;
    
    switch (operation) {
      case "analyze":
        endpoint = "http://localhost:8000/api/automation/analyze/";
        payload = { 
          user_request: userRequest,
          additional_info: additionalInfo || {}
        };
        break;
      case "plan":
        endpoint = "http://localhost:8000/api/automation/plan/";
        payload = { user_request: userRequest };
        break;
      case "plan-enhanced":
        endpoint = "http://localhost:8000/api/automation/plan-enhanced/";
        payload = { 
          user_request: userRequest,
          additional_info: additionalInfo || {}
        };
        break;
      case "get-requests":
        endpoint = "http://localhost:8000/api/automation/requests/";
        const getResponse = await fetch(endpoint, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        if (!getResponse.ok) {
          throw new Error(`API request failed: ${getResponse.status} ${getResponse.statusText}`);
        }
        
        const getResult = await getResponse.json();
        console.log(`Get requests completed successfully`);
        return getResult;
      default:
        throw new Error(`Unknown text request operation: ${operation}`);
    }
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    const result = await response.json();
    console.log(`Text request ${operation} completed successfully`);
    
    // Save result to storage for popup to access
    try {
      if (operation === 'analyze') {
        const currentRequest = await chrome.storage.local.get(['currentRequest']);
        const updatedRequest = {
          ...(currentRequest.currentRequest || {}),
          text: userRequest,
          missingInfo: result.needs_more_info ? result : null,
          timestamp: Date.now()
        };
        
        await chrome.storage.local.set({
          currentRequest: updatedRequest,
          requestState: result.needs_more_info ? 
            { status: 'needs_info', timestamp: Date.now() } : 
            { status: 'completed', timestamp: Date.now() }
        });
      } else if (operation === 'plan-enhanced') {
        const currentRequest = await chrome.storage.local.get(['currentRequest']);
        const updatedRequest = {
          ...(currentRequest.currentRequest || {}),
          automationSteps: result.steps || [],
          showSteps: true,
          missingInfo: null,
          timestamp: Date.now()
        };
        
        await chrome.storage.local.set({
          currentRequest: updatedRequest,
          requestState: { status: 'ready', timestamp: Date.now() }
        });
      }
    } catch (storageError) {
      console.error('Error saving to storage:', storageError);
    }
    
    return result;
  } catch (error) {
    console.error("Text request failed:", error);
    throw error;
  }
}
