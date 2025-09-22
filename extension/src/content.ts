// Content script - Enhanced version with web automation capabilities

// Handle page info requests for screenshots during plan generation
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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

  // Handle viewport dimension requests 
  if (message.type === "GET_VIEWPORT") {
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight
    };
    sendResponse(viewport);
    return true;
  }

  // Handle element highlighting for debugging
  if (message.type === "HIGHLIGHT_ELEMENT") {
    const { coordinates } = message;
    highlightElementAtCoordinates(coordinates.x, coordinates.y);
    sendResponse({ success: true });
    return true;
  }

  // Handle page ready check
  if (message.type === "CHECK_PAGE_READY") {
    const isReady = document.readyState === 'complete';
    sendResponse({ ready: isReady, readyState: document.readyState });
    return true;
  }
});

// Function to highlight element at coordinates (for debugging)
function highlightElementAtCoordinates(x: number, y: number) {
  // Remove any existing highlights
  const existingHighlights = document.querySelectorAll('.auto-extension-highlight');
  existingHighlights.forEach(el => el.remove());

  const element = document.elementFromPoint(x, y);
  if (element) {
    // Create highlight overlay
    const highlight = document.createElement('div');
    highlight.className = 'auto-extension-highlight';
    highlight.style.cssText = `
      position: absolute;
      border: 3px solid #ff0000;
      background: rgba(255, 0, 0, 0.1);
      pointer-events: none;
      z-index: 999999;
      border-radius: 4px;
    `;

    const rect = element.getBoundingClientRect();
    highlight.style.top = (rect.top + window.scrollY) + 'px';
    highlight.style.left = (rect.left + window.scrollX) + 'px';
    highlight.style.width = rect.width + 'px';
    highlight.style.height = rect.height + 'px';

    document.body.appendChild(highlight);

    // Remove highlight after 3 seconds
    setTimeout(() => {
      highlight.remove();
    }, 3000);

    console.log(`🎯 Highlighted element at (${x}, ${y}):`, element);
  }
}

// Visual feedback for successful actions
function showActionFeedback(action: string, element: Element, success: boolean) {
  const feedback = document.createElement('div');
  feedback.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 16px;
    background: ${success ? '#4caf50' : '#f44336'};
    color: white;
    border-radius: 8px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    z-index: 999999;
    pointer-events: none;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;
  
  const elementDesc = element.tagName.toLowerCase() + 
    (element.id ? `#${element.id}` : '') +
    (element.textContent?.trim().substring(0, 20) || '');
  
  feedback.textContent = `${success ? '✅' : '❌'} ${action}: ${elementDesc}`;
  
  document.body.appendChild(feedback);
  
  // Remove after 3 seconds
  setTimeout(() => {
    feedback.remove();
  }, 3000);
}

// Listen for page navigation events
let lastUrl = location.href;
new MutationObserver(() => {
  const currentUrl = location.href;
  if (currentUrl !== lastUrl) {
    lastUrl = currentUrl;
    console.log('🌐 Page navigation detected:', currentUrl);
  }
}).observe(document, { subtree: true, childList: true });

console.log("Content script loaded - Web automation enabled");