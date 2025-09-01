// Content script - handles recording and replaying interactions

interface Interaction {
  url: string;
  selector: string;
  description: string;
  type?: "click" | "input" | "radio";
  value?: string;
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
});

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

      console.log("Clicked description:", interaction.description);
      console.log("Clicked selector:", interaction.selector);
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

function checkIfOpensNewTab(element: Element): boolean {
  // Check for target="_blank"
  if (element.getAttribute("target") === "_blank") return true;

  // Check for links that might open new tabs
  if (element.tagName === "A") {
    const href = (element as HTMLAnchorElement).href;
    return !!(href && href !== window.location.href);
  }

  return false;
}

async function waitForPossibleNavigation(timeout = 3000) {
  return new Promise<void>((resolve) => {
    const originalUrl = window.location.href;
    const startTime = Date.now();

    const checkNavigation = () => {
      if (window.location.href !== originalUrl || Date.now() - startTime > timeout) {
        resolve();
      } else {
        setTimeout(checkNavigation, 100);
      }
    };

    setTimeout(checkNavigation, 100);
  });
}

// function getSelectorFromElement(element: Element): string {
//   // Implement your logic to generate a unique selector for the element
//   return element.tagName.toLowerCase();
// }

function waitForElement(selector: string, timeout = 5000): Promise<Element | null> {
  return new Promise((resolve) => {
    const element = document.querySelector(selector);
    if (element) {
      // console.log passed selector
      console.log("Element to replay:", selector);
      // console.log element
      console.log("Element found:", element);
      // console.log found element selector
      console.log("Found element selector:", getSelectorFromElementFound(element));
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
    selector: getSelector(target),
    description: `Clicked on ${getDescription(target)}`,
    type: "click",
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

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (changes.isRecording) {
    isRecording = changes.isRecording.newValue;
  }
});

chrome.storage.local.get("isSelecting", (data) => {
  isSelecting = data.isSelecting;
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (changes.isSelecting) {
    isSelecting = changes.isSelecting.newValue;
  }
});

async function typeText(element: HTMLInputElement, text: string) {
  for (const char of text) {
    element.value += char;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    await delay(50); // Small delay between keystrokes
  }
}

function getSelector(elm: HTMLElement): string {
  // Prefer ID if available
  if (elm.id) return `#${elm.id}`;

  // For form elements, try name attribute
  if (elm.getAttribute("name")) {
    return `[name="${elm.getAttribute("name")}"]`;
  }

  // Handle body tag
  if (elm.tagName === "BODY") return "BODY";

  const parent = elm.parentElement;
  if (!parent) return elm.tagName;

  const siblings = Array.from(parent.children);
  const sameTagSiblings = siblings.filter((e) => e.tagName === elm.tagName);
  const index = sameTagSiblings.indexOf(elm);

  if (sameTagSiblings.length > 1) {
    return `${getSelector(parent)} > ${elm.tagName}:nth-of-type(${index + 1})`;
  } else {
    return `${getSelector(parent)} > ${elm.tagName}`;
  }
}

function getSelectorFromElementFound(elm: any) {
  console.log("Generating selector for found element:", elm);
  // Prefer ID if available
  if (elm.id) return `#${elm.id}`;

  // For form elements, try name attribute
  if (elm.getAttribute("name")) {
    return `[name="${elm.getAttribute("name")}"]`;
  }

  // Handle body tag
  if (elm.tagName === "BODY") return "BODY";

  const parent = elm.parentElement;
  if (!parent) return elm.tagName;

  const siblings = Array.from(parent.children);
  const sameTagSiblings = siblings.filter((e) => e.tagName === elm.tagName);
  const index = sameTagSiblings.indexOf(elm);

  if (sameTagSiblings.length > 1) {
    return `${getSelector(parent)} > ${elm.tagName}:nth-of-type(${index + 1})`;
  } else {
    return `${getSelector(parent)} > ${elm.tagName}`;
  }
}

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
