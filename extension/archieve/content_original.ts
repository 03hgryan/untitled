// Content script - handles recording and replaying interactions

import { getSelectorUpdated } from "./selector";

interface Interaction {
  url: string;
  selector: string;
  description: string;
  type?: "click" | "input" | "radio";
  value?: string;
  element?: string;
  timestamp?: number;
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "startReplay") {
    replayInteractions(message.interactions)
      .then(() => {
        sendResponse({ success: true, message: "Replay completed" });
      })
      .catch((error: any) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  // NEW: Handle single interaction replay
  if (message.type === "replaySingleInteraction") {
    replaySingleInteraction(message.interaction)
      .then(() => {
        sendResponse({ success: true, message: "Interaction completed" });
      })
      .catch((error: any) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  // Handle viewport dimension requests for vision service
  if (message.type === "GET_VIEWPORT") {
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight
    };
    sendResponse(viewport);
    return true;
  }

  // Handle full page info requests for full page screenshots
  if (message.type === "GET_PAGE_INFO") {
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight
    };
    
    const fullPage = {
      width: Math.max(
        document.documentElement.scrollWidth,
        document.documentElement.offsetWidth,
        document.documentElement.clientWidth,
        document.body?.scrollWidth || 0,
        document.body?.offsetWidth || 0,
        document.body?.clientWidth || 0
      ),
      height: Math.max(
        document.documentElement.scrollHeight,
        document.documentElement.offsetHeight,
        document.documentElement.clientHeight,
        document.body?.scrollHeight || 0,
        document.body?.offsetHeight || 0,
        document.body?.clientHeight || 0
      )
    };
    
    sendResponse({ viewport, fullPage });
    return true;
  }

  // Handle coordinate-based clicks
  if (message.type === "CLICK_AT_COORDINATES") {
    const { x, y } = message.coordinates;
    console.log(`🖱️ Content script: Attempting to click at page coordinates (${x}, ${y})`);
    
    try {
      // Convert page coordinates to viewport coordinates
      const viewportX = x - window.pageXOffset;
      const viewportY = y - window.pageYOffset;
      console.log(`🔄 Converted to viewport coordinates: (${viewportX}, ${viewportY})`);
      
      const element = document.elementFromPoint(viewportX, viewportY);
      console.log("🎯 Element found at coordinates:", element);
      
      if (element) {
        // Highlight element briefly for debugging
        const htmlElement = element as HTMLElement;
        const originalBorder = htmlElement.style.border;
        htmlElement.style.border = '3px solid red';
        setTimeout(() => {
          htmlElement.style.border = originalBorder;
        }, 1000);
        
        // Simulate complete mouse event sequence using viewport coordinates
        const events = [
          new MouseEvent('mousedown', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: viewportX,
            clientY: viewportY,
            button: 0
          }),
          new MouseEvent('mouseup', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: viewportX,
            clientY: viewportY,
            button: 0
          }),
          new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: viewportX,
            clientY: viewportY,
            button: 0
          })
        ];
        
        // Dispatch events with small delays
        events.forEach((event, index) => {
          setTimeout(() => {
            element.dispatchEvent(event);
            console.log(`✅ ${event.type} event dispatched`);
          }, index * 20);
        });
        
        // Also try double click after a longer delay
        setTimeout(() => {
          const dblClickEvent = new MouseEvent('dblclick', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: viewportX,
            clientY: viewportY,
            button: 0
          });
          element.dispatchEvent(dblClickEvent);
          console.log("✅ Double-click event dispatched");
        }, 100);
        
        // Also try direct click method if element has one
        setTimeout(() => {
          const clickableElement = element as any;
          if (typeof clickableElement.click === 'function') {
            clickableElement.click();
            console.log("✅ Direct .click() method called");
          }
        }, 150);
        sendResponse({ success: true, message: `Clicked on ${element.tagName} ${element.className || element.id || ''}` });
      } else {
        console.log("❌ No element found at coordinates");
        sendResponse({ success: false, message: "No element found at coordinates" });
      }
    } catch (error) {
      console.error("💥 Error clicking at coordinates:", error);
      sendResponse({ 
        success: false, 
        message: error instanceof Error ? error.message : "Unknown error" 
      });
    }
    return true;
  }

  // Handle coordinate-based hover
  if (message.type === "HOVER_AT_COORDINATES") {
    const { x, y } = message.coordinates;
    console.log(`🖱️ Content script: Attempting to hover at page coordinates (${x}, ${y})`);
    
    try {
      // Convert page coordinates to viewport coordinates
      const viewportX = x - window.pageXOffset;
      const viewportY = y - window.pageYOffset;
      console.log(`🔄 Converted to viewport coordinates: (${viewportX}, ${viewportY})`);
      
      const element = document.elementFromPoint(viewportX, viewportY);
      console.log("🎯 Element found for hover:", element);
      
      if (element) {
        // Highlight element to show hover effect
        const htmlElement = element as HTMLElement;
        const originalBg = htmlElement.style.backgroundColor;
        const originalBorder = htmlElement.style.border;
        
        htmlElement.style.backgroundColor = 'yellow';
        htmlElement.style.border = '2px dashed blue';
        
        // Create hover events using viewport coordinates
        const mouseEnterEvent = new MouseEvent('mouseenter', {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: viewportX,
          clientY: viewportY
        });
        
        const mouseOverEvent = new MouseEvent('mouseover', {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: viewportX,
          clientY: viewportY
        });
        
        element.dispatchEvent(mouseEnterEvent);
        element.dispatchEvent(mouseOverEvent);
        
        // Remove highlight after 2 seconds
        setTimeout(() => {
          htmlElement.style.backgroundColor = originalBg;
          htmlElement.style.border = originalBorder;
        }, 2000);
        
        console.log("✅ Hover events dispatched successfully");
        sendResponse({ success: true, message: `Hovered over ${element.tagName} ${element.className || element.id || ''}` });
      } else {
        console.log("❌ No element found at coordinates for hover");
        sendResponse({ success: false, message: "No element found at coordinates" });
      }
    } catch (error) {
      console.error("💥 Error hovering at coordinates:", error);
      sendResponse({ 
        success: false, 
        message: error instanceof Error ? error.message : "Unknown error" 
      });
    }
    return true;
  }

  // Handle coordinate-based typing
  if (message.type === "TYPE_AT_COORDINATES") {
    const { x, y, text } = message;
    console.log(`Content script: Attempting to type "${text}" at page coordinates (${x}, ${y})`);
    
    try {
      // Convert page coordinates to viewport coordinates
      const viewportX = x - window.pageXOffset;
      const viewportY = y - window.pageYOffset;
      console.log(`🔄 Converted to viewport coordinates: (${viewportX}, ${viewportY})`);
      
      const element = document.elementFromPoint(viewportX, viewportY) as HTMLInputElement | HTMLTextAreaElement;
      console.log("Element found for typing:", element);
      
      if (element && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA')) {
        // Focus the element first
        element.focus();
        
        // Clear existing content and set new value
        element.value = text;
        
        // Trigger input events
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        
        console.log("Text typed successfully");
        sendResponse({ success: true, message: `Typed "${text}" in ${element.tagName}` });
      } else {
        sendResponse({ success: false, message: "No input element found at coordinates" });
      }
    } catch (error) {
      console.error("Error typing at coordinates:", error);
      sendResponse({ 
        success: false, 
        message: error instanceof Error ? error.message : "Unknown error" 
      });
    }
    return true;
  }

  // Handle click coordinate capture
  if (message.type === "START_CLICK_CAPTURE") {
    console.log("🎧 Content script: Starting click capture");
    startClickCapture();
    sendResponse({ success: true });
    return true;
  }

  if (message.type === "STOP_CLICK_CAPTURE") {
    console.log("⏹️ Content script: Stopping click capture");
    stopClickCapture();
    sendResponse({ success: true });
    return true;
  }
});

// Click capture functionality
let isCapturingClicks = false;
let clickCaptureListener: ((event: MouseEvent) => void) | null = null;

function startClickCapture() {
  if (isCapturingClicks) return;
  
  isCapturingClicks = true;
  
  clickCaptureListener = (event: MouseEvent) => {
    // Prevent the actual click from happening
    event.preventDefault();
    event.stopPropagation();
    
    // Use page coordinates (includes scroll offset)
    const x = event.pageX;
    const y = event.pageY;
    const target = event.target as HTMLElement;
    
    console.log(`📍 Captured click at page coordinates (${x}, ${y}) on`, target);
    
    // Send coordinates back to extension
    chrome.runtime.sendMessage({
      type: "CLICK_CAPTURED",
      x: x,
      y: y,
      element: `${target.tagName}${target.className ? '.' + target.className : ''}${target.id ? '#' + target.id : ''}`
    });
    
    // Visual feedback
    const htmlElement = target as HTMLElement;
    const originalBorder = htmlElement.style.border;
    htmlElement.style.border = '3px solid orange';
    setTimeout(() => {
      htmlElement.style.border = originalBorder;
    }, 1000);
    
    // Stop capturing after first click
    stopClickCapture();
    
    // Notify extension that capture stopped
    chrome.runtime.sendMessage({
      type: "CLICK_CAPTURE_STOPPED"
    });
  };
  
  // Add listener with high priority
  document.addEventListener('click', clickCaptureListener, true);
  
  // Visual indication that we're capturing
  document.body.style.cursor = 'crosshair';
  
  console.log("✅ Click capture started - cursor changed to crosshair");
}

function stopClickCapture() {
  if (!isCapturingClicks || !clickCaptureListener) return;
  
  isCapturingClicks = false;
  document.removeEventListener('click', clickCaptureListener, true);
  clickCaptureListener = null;
  
  // Restore normal cursor
  document.body.style.cursor = '';
  
  console.log("⏹️ Click capture stopped - cursor restored");
}

// NEW: Replay single interaction
async function replaySingleInteraction(interaction: Interaction) {
  console.log("Replaying single interaction:", interaction);

  try {
    await replayInteraction(interaction);
    console.log("Single interaction completed");
  } catch (error) {
    console.error("Error replaying single interaction:", error);
    throw error;
  }
}

// Keep original batch replay for backward compatibility
async function replayInteractions(interactions: Interaction[]) {
  console.log("Starting replay of", interactions.length, "interactions");

  for (let i = 0; i < interactions.length; i++) {
    const interaction = interactions[i];
    console.log(`Replaying interaction ${i + 1}/${interactions.length}:`, interaction);

    try {
      await replayInteraction(interaction);
      await delay(800);
    } catch (error) {
      console.error("Error replaying interaction:", error, interaction);
    }
  }

  console.log("Replay completed");
}

async function replayInteraction(interaction: Interaction) {
  console.log("Element to replay:", interaction.element);
  const element = await waitForElement(interaction.selector);

  if (!element) {
    throw new Error(`Element not found: ${interaction.selector}`);
  }

  switch (interaction.type) {
    case "click":
      // Scroll element into view
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      await delay(300);

      // Highlight element briefly
      highlightElement(element);

      // Click the element
      (element as HTMLElement).click();

      // console.log("Clicked description:", interaction.description);
      // console.log("Clicked selector:", interaction.selector);
      break;

    case "input":
      // Handle input elements
      const inputElement = element as HTMLInputElement;
      inputElement.focus();
      await delay(100);

      // Clear existing value
      inputElement.value = "";

      // Type the value if provided
      if (interaction.value) {
        for (let char of interaction.value) {
          inputElement.value += char;
          inputElement.dispatchEvent(new Event("input", { bubbles: true }));
          await delay(50); // Simulate typing speed
        }
      }

      // Trigger change event
      inputElement.dispatchEvent(new Event("change", { bubbles: true }));
      console.log("Input filled:", interaction.description);
      break;

    case "radio":
      // Handle radio buttons and checkboxes
      const radioElement = element as HTMLInputElement;
      radioElement.checked = true;
      radioElement.dispatchEvent(new Event("change", { bubbles: true }));
      console.log("Radio/checkbox selected:", interaction.description);
      break;

    default:
      // Default to click for unknown types
      (element as HTMLElement).click();
      console.log("Default click:", interaction.description);
      break;
  }
}

function waitForElement(selector: string, timeout = 5000): Promise<Element | null> {
  return new Promise((resolve) => {
    const element = document.querySelector(selector);
    if (element) {
      // console.log passed selector
      console.log("Element selector to replay:", selector);
      // console.log element
      console.log("Element found:", element);
      // console.log found element selector
      console.log("Found element selector:", getSelectorUpdated(element));
      resolve(element);
      return;
    }
    console.log("Element not found, waiting for it...");

    const observer = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Timeout fallback
    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeout);
  });
}

let isRecording = false;
let isSelecting = false;

function handleClick(event: MouseEvent) {
  if (isSelecting) {
    // send selected element to background.ts
    const target = event.target as HTMLElement;
    console.log("Selected element:", target);
    chrome.runtime.sendMessage({ type: "select", data: target });
  }

  if (!isRecording) return;

  const target = event.target as HTMLElement;

  const interaction: Interaction = {
    url: window.location.href,
    selector: getSelectorUpdated(target),
    description: `Clicked on ${getDescription(target)}`,
    type: "click",
    element: target.toString(),
    timestamp: Date.now(),
  };

  // Handle special cases
  if (target.tagName === "INPUT") {
    const inputElement = target as HTMLInputElement;
    if (inputElement.type === "radio" || inputElement.type === "checkbox") {
      interaction.type = "radio";
      interaction.value = inputElement.value;
    }
  }

  saveInteraction(interaction);
}

function saveInteraction(interaction: Interaction) {
  chrome.storage.local.get("interactions", (data) => {
    const interactions = data.interactions || [];
    interactions.push(interaction);
    chrome.storage.local.set({ interactions });
    console.log("Interaction saved:", interaction);
  });
}

document.addEventListener("click", handleClick);

chrome.storage.local.get("isRecording", (data) => {
  isRecording = data.isRecording;
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.isRecording) {
    isRecording = changes.isRecording.newValue;
  }
});

chrome.storage.local.get("isSelecting", (data) => {
  isSelecting = data.isSelecting;
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.isSelecting) {
    isSelecting = changes.isSelecting.newValue;
  }
});

function getDescription(elm: HTMLElement): string {
  // Try different ways to get meaningful description
  if (elm.ariaLabel) return elm.ariaLabel;
  if (elm.getAttribute("placeholder")) return elm.getAttribute("placeholder")!;
  if (elm.getAttribute("title")) return elm.getAttribute("title")!;
  if (elm.textContent) return elm.textContent.trim().substring(0, 30);
  if (elm.id) return elm.id;
  if (elm.className) return `.${elm.className.split(" ")[0]}`;
  return elm.tagName.toLowerCase();
}

function highlightElement(element: Element) {
  const originalStyle = (element as HTMLElement).style.outline;
  (element as HTMLElement).style.outline = "3px solid #ff6b6b";
  (element as HTMLElement).style.outlineOffset = "2px";

  setTimeout(() => {
    (element as HTMLElement).style.outline = originalStyle;
  }, 1000);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Element preview functionality for action confirmation
let currentPreviewElement: HTMLElement | null = null;
let originalElementStyle: { border: string; outline: string } | null = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "PREVIEW_ELEMENT") {
    const { x, y } = message;
    console.log(`🔍 Preview requested at coordinates: (${x}, ${y})`);
    
    try {
      // Convert page coordinates to viewport coordinates
      const viewportX = x - window.pageXOffset;
      const viewportY = y - window.pageYOffset;
      
      const element = document.elementFromPoint(viewportX, viewportY) as HTMLElement;
      
      if (element) {
        // Clear any existing preview
        clearElementPreview();
        
        // Store original styles
        currentPreviewElement = element;
        originalElementStyle = {
          border: element.style.border,
          outline: element.style.outline
        };
        
        // Apply red border preview
        element.style.border = "3px solid #ff0000";
        element.style.outline = "2px solid rgba(255, 0, 0, 0.5)";
        element.style.outlineOffset = "2px";
        
        console.log("✅ Element preview applied");
        sendResponse({ success: true, message: "Preview applied" });
      } else {
        console.log("❌ No element found for preview");
        sendResponse({ success: false, message: "No element found at coordinates" });
      }
    } catch (error) {
      console.error("Error applying preview:", error);
      sendResponse({ success: false, message: error instanceof Error ? error.message : "Unknown error" });
    }
    return true;
  }
  
  if (message.type === "CLEAR_PREVIEW") {
    clearElementPreview();
    sendResponse({ success: true, message: "Preview cleared" });
    return true;
  }
});

function clearElementPreview() {
  if (currentPreviewElement && originalElementStyle) {
    // Restore original styles
    currentPreviewElement.style.border = originalElementStyle.border;
    currentPreviewElement.style.outline = originalElementStyle.outline;
    currentPreviewElement.style.outlineOffset = "";
    
    currentPreviewElement = null;
    originalElementStyle = null;
    console.log("🔄 Element preview cleared");
  }
}