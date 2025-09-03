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

chrome.runtime.onMessage.addListener((message: ReplayMessage, sender, sendResponse) => {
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
