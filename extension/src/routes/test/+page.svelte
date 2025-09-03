<script lang="ts">
  import { onMount } from "svelte";

  let lastClickCoordinates: {x: number, y: number} | null = null;
  let clickLog: string[] = [];
  let isListening = false;

  // Add click listener to capture coordinates
  function startListening() {
    isListening = true;
    clickLog.push("🎧 Started listening for clicks...");
    
    // Listen for clicks on the current tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, { 
          type: "START_CLICK_CAPTURE" 
        });
      }
    });
  }

  function stopListening() {
    isListening = false;
    clickLog.push("⏹️ Stopped listening for clicks");
    
    // Stop listening for clicks
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, { 
          type: "STOP_CLICK_CAPTURE" 
        });
      }
    });
  }

  async function testClickAtSaved() {
    if (!lastClickCoordinates) {
      clickLog.push("❌ No coordinates saved yet");
      return;
    }

    clickLog.push(`🎯 Testing click at (${lastClickCoordinates.x}, ${lastClickCoordinates.y})`);
    
    // Close popup first
    setTimeout(() => {
      window.close();
    }, 200);

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        throw new Error('No active tab');
      }

      const response = await chrome.runtime.sendMessage({
        type: 'VISION_ACTION',
        action: 'click',
        coordinates: lastClickCoordinates,
        tabId: tab.id
      });

      if (response.success) {
        clickLog.push(`✅ Click successful: ${response.result || 'OK'}`);
      } else {
        clickLog.push(`❌ Click failed: ${response.error}`);
      }
    } catch (error) {
      clickLog.push(`💥 Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  function clearLog() {
    clickLog = [];
    lastClickCoordinates = null;
    
    // Clear from storage
    if (chrome.storage) {
      chrome.storage.local.remove(["testClickCoordinates", "testClickLog", "testIsListening"]);
    }
  }

  // Load saved state on mount and poll for changes
  onMount(() => {
    let lastCoordinates: {x: number, y: number} | null = null;
    
    // Load initial state
    if (chrome.storage) {
      chrome.storage.local.get(["testClickCoordinates", "testClickLog", "testIsListening", "testLastCapturedElement"], (data) => {
        if (data.testClickCoordinates) {
          lastClickCoordinates = data.testClickCoordinates;
          lastCoordinates = data.testClickCoordinates;
        }
        if (data.testClickLog) {
          clickLog = data.testClickLog;
        }
        if (data.testIsListening !== undefined) {
          isListening = data.testIsListening;
        }
      });
    }

    // Poll for storage changes every 500ms when listening
    const pollInterval = setInterval(() => {
      if (chrome.storage) {
        chrome.storage.local.get(["testClickCoordinates", "testIsListening", "testLastCapturedElement"], (data) => {
          // Check if new coordinates were captured
          if (data.testClickCoordinates && 
              (!lastCoordinates || 
               data.testClickCoordinates.x !== lastCoordinates.x || 
               data.testClickCoordinates.y !== lastCoordinates.y)) {
            
            lastClickCoordinates = data.testClickCoordinates;
            lastCoordinates = data.testClickCoordinates;
            
            const element = data.testLastCapturedElement || "unknown element";
            clickLog.push(`📍 Captured click at (${data.testClickCoordinates.x}, ${data.testClickCoordinates.y}) on ${element}`);
            clickLog = [...clickLog];
            
            // Save log
            chrome.storage.local.set({ testClickLog: clickLog });
            
            console.log("Detected new coordinates:", lastClickCoordinates);
          }
          
          // Check if listening state changed
          if (data.testIsListening !== undefined && data.testIsListening !== isListening) {
            const wasListening = isListening;
            isListening = data.testIsListening;
            
            if (wasListening && !isListening) {
              clickLog.push("⏹️ Click capture stopped automatically");
              clickLog = [...clickLog];
              chrome.storage.local.set({ testClickLog: clickLog });
            }
          }
        });
      }
    }, 200); // Poll every 200ms

    return () => {
      clearInterval(pollInterval);
    };
  });

  // Save state whenever clickLog changes
  $: if (chrome.storage && clickLog.length > 0) {
    chrome.storage.local.set({ testClickLog: clickLog });
  }

  // Save listening state
  $: if (chrome.storage && isListening !== undefined) {
    chrome.storage.local.set({ testIsListening: isListening });
  }
</script>

<main>
  <h1>Click Coordinate Test</h1>
  <p style="color: #2c2c2c;">Test coordinate-based clicking without vision API</p>

  <div class="section">
    <h2>Step 1: Capture Click</h2>
    <p>Click a button to capture coordinates from the active tab:</p>
    
    <div class="button-group">
      {#if !isListening}
        <button on:click={startListening} class="primary">
          🎧 Start Listening
        </button>
      {:else}
        <button on:click={stopListening} class="danger">
          ⏹️ Stop Listening
        </button>
      {/if}
    </div>

    {#if lastClickCoordinates}
      <div class="coordinates">
        <strong>Last Captured:</strong> ({lastClickCoordinates.x}, {lastClickCoordinates.y})
      </div>
    {/if}
  </div>

  <div class="section">
    <h2>Step 2: Test Click</h2>
    <p>Click the captured coordinates:</p>
    
    <button 
      on:click={testClickAtSaved} 
      disabled={!lastClickCoordinates}
      class="test-button"
    >
      🎯 Click at Saved Coordinates
    </button>
  </div>

  <div class="section">
    <h2>Click Log</h2>
    <div class="log">
      {#each clickLog as entry}
        <div class="log-entry">{entry}</div>
      {/each}
      
      {#if clickLog.length === 0}
        <div class="log-entry empty">No activity yet...</div>
      {/if}
    </div>
    
    <button on:click={clearLog} class="small">Clear Log</button>
  </div>

  <div class="instructions">
    <h3>How to use:</h3>
    <ol>
      <li><strong>Start Listening</strong> - Enables click capture on the current tab</li>
      <li><strong>Click something</strong> on the webpage (button, link, etc.)</li>
      <li><strong>Stop Listening</strong> - Disables click capture</li>
      <li><strong>Test Click</strong> - Attempts to click at the captured coordinates</li>
    </ol>
  </div>
</main>

<style>
  main {
    padding: 20px;
    max-width: 500px;
  }

  h1 {
    color: #1a1a1a;
    margin-bottom: 5px;
  }

  .section {
    margin: 25px 0;
    padding: 15px;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    background: #fafafa;
  }

  .section h2 {
    margin: 0 0 10px 0;
    color: #333;
    font-size: 18px;
  }

  .button-group {
    margin: 15px 0;
  }

  button {
    padding: 10px 16px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 14px;
    margin-right: 8px;
  }

  button:hover:not(:disabled) {
    background: #f0f0f0;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .primary {
    background: #007bff !important;
    color: white !important;
    border-color: #007bff !important;
  }

  .primary:hover:not(:disabled) {
    background: #0056b3 !important;
  }

  .danger {
    background: #dc3545 !important;
    color: white !important;
    border-color: #dc3545 !important;
  }

  .danger:hover:not(:disabled) {
    background: #c82333 !important;
  }

  .test-button {
    background: #28a745 !important;
    color: white !important;
    border-color: #28a745 !important;
    font-size: 16px !important;
    padding: 12px 20px !important;
  }

  .test-button:hover:not(:disabled) {
    background: #218838 !important;
  }

  .small {
    font-size: 12px !important;
    padding: 6px 12px !important;
  }

  .coordinates {
    background: #fff;
    border: 1px solid #ccc;
    padding: 8px 12px;
    font-family: monospace;
    border-radius: 3px;
    margin: 10px 0;
  }

  .log {
    background: #fff;
    border: 1px solid #ccc;
    border-radius: 4px;
    padding: 10px;
    max-height: 200px;
    overflow-y: auto;
    margin-bottom: 10px;
  }

  .log-entry {
    font-family: monospace;
    font-size: 12px;
    margin: 2px 0;
    padding: 2px 0;
  }

  .log-entry.empty {
    color: #666;
    font-style: italic;
  }

  .instructions {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 4px;
    padding: 15px;
    margin-top: 20px;
  }

  .instructions h3 {
    margin: 0 0 10px 0;
    color: #495057;
  }

  .instructions ol {
    margin: 0;
    padding-left: 20px;
  }

  .instructions li {
    margin: 5px 0;
    color: #495057;
  }
</style>