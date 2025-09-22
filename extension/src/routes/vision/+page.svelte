<script lang="ts">
  import { onMount } from "svelte";
  import { visionService } from "../../visionService";

  let targetDescription = "";
  let textInput = "";
  let isLoading = false;
  let lastResult = "";
  let resultType: "success" | "error" | "info" = "info";
  let lastFoundCoordinates: {x: number, y: number} | null = null;

  // Load saved state on mount
  onMount(async () => {
    // Save current route for persistence
    try {
      await chrome.storage.local.set({ lastVisitedRoute: '/vision' });
    } catch (error) {
      console.error("Error saving route:", error);
    }

    if (chrome.storage) {
      chrome.storage.local.get(["visionTargetDescription", "visionTextInput", "visionLastResult", "visionResultType"], (data) => {
        if (data.visionTargetDescription) {
          targetDescription = data.visionTargetDescription;
        }
        if (data.visionTextInput) {
          textInput = data.visionTextInput;
        }
        if (data.visionLastResult) {
          lastResult = data.visionLastResult;
          resultType = data.visionResultType || "info";
        }
      });
    }
  });

  // Save state whenever inputs change
  $: if (chrome.storage && targetDescription !== undefined) {
    chrome.storage.local.set({ visionTargetDescription: targetDescription });
  }

  $: if (chrome.storage && textInput !== undefined) {
    chrome.storage.local.set({ visionTextInput: textInput });
  }

  async function findElement() {
    if (!targetDescription.trim()) {
      showResult("Please enter a target description", "error");
      return;
    }

    isLoading = true;
    showResult("Processing in background - you can close the popup safely...", "info");
    try {
      const result = await visionService.findElement(targetDescription);

      if (result.found && result.coordinates) {
        lastFoundCoordinates = result.coordinates;
        showResult(
          `Found: ${result.element_description} at (${result.coordinates.x}, ${result.coordinates.y}) - Confidence: ${(result.confidence || 0 * 100).toFixed(1)}%`,
          "success"
        );
      } else {
        showResult(result.error || "Element not found. " + (result.suggestions?.join(", ") || ""), "error");
      }
    } catch (error) {
      showResult(`Error: ${error instanceof Error ? error.message : "Unknown error"}`, "error");
    } finally {
      isLoading = false;
    }
  }

  async function clickElement() {
    if (!targetDescription.trim()) {
      showResult("Please enter a target description", "error");
      return;
    }

    isLoading = true;
    showResult("Click will happen in 0.5s - popup will close automatically...", "info");
    
    // Close popup after a short delay to let user see the message
    setTimeout(() => {
      window.close();
    }, 200);
    
    try {
      const result = await visionService.clickElement(targetDescription);

      if (result.success) {
        showResult(`Successfully clicked: ${result.message}`, "success");
      } else {
        showResult(`Click failed: ${result.message}`, "error");
      }
    } catch (error) {
      showResult(`Error: ${error instanceof Error ? error.message : "Unknown error"}`, "error");
    } finally {
      isLoading = false;
    }
  }

  async function typeText() {
    if (!targetDescription.trim() || !textInput.trim()) {
      showResult("Please enter both target description and text to type", "error");
      return;
    }

    isLoading = true;
    showResult("Processing type action in background - you can close the popup safely...", "info");
    try {
      const result = await visionService.typeText(targetDescription, textInput);

      if (result.success) {
        showResult(`Successfully typed "${textInput}": ${result.message}`, "success");
      } else {
        showResult(`Type failed: ${result.message}`, "error");
      }
    } catch (error) {
      showResult(`Error: ${error instanceof Error ? error.message : "Unknown error"}`, "error");
    } finally {
      isLoading = false;
    }
  }

  async function hoverElement() {
    if (!targetDescription.trim()) {
      showResult("Please enter a target description", "error");
      return;
    }

    isLoading = true;
    showResult("Processing hover in background - you can close the popup safely...", "info");
    try {
      const result = await visionService.hoverElement(targetDescription);

      if (result.success) {
        showResult(`Successfully hovered: ${result.message}`, "success");
      } else {
        showResult(`Hover failed: ${result.message}`, "error");
      }
    } catch (error) {
      showResult(`Error: ${error instanceof Error ? error.message : "Unknown error"}`, "error");
    } finally {
      isLoading = false;
    }
  }

  function showResult(message: string, type: "success" | "error" | "info") {
    lastResult = message;
    resultType = type;

    // Save result to storage
    if (chrome.storage) {
      chrome.storage.local.set({ 
        visionLastResult: message, 
        visionResultType: type 
      });
    }

    // Auto-clear after 8 seconds for success messages
    if (type === "success") {
      setTimeout(() => {
        lastResult = "";
        if (chrome.storage) {
          chrome.storage.local.remove(["visionLastResult", "visionResultType"]);
        }
      }, 8000);
    }
  }

  function clearResult() {
    lastResult = "";
    if (chrome.storage) {
      chrome.storage.local.remove(["visionLastResult", "visionResultType"]);
    }
  }

  // Test function to click at center of screen
  async function testClick() {
    isLoading = true;
    showResult("Test click at (500,400) in 0.5s - closing popup...", "info");
    
    // Close popup to avoid interference
    setTimeout(() => {
      window.close();
    }, 200);
    
    try {
      // First test if background script responds
      console.log("Testing background script connection...");
      const response = await chrome.runtime.sendMessage({ type: 'ping' });
      console.log("Background response:", response);
      
      // Click at center of typical screen (adjust as needed)
      const result = await visionService.clickAtCoordinates(500, 400);
      
      if (result.success) {
        showResult(`Test click successful: ${result.message}`, "success");
      } else {
        showResult(`Test click failed: ${result.message}`, "error");
      }
    } catch (error) {
      console.error("Full error:", error);
      showResult(`Test click error: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
    } finally {
      isLoading = false;
    }
  }

  // Test full page screenshot capture
  async function testFullPageCapture() {
    isLoading = true;
    showResult("Capturing full page screenshot - this may take a moment...", "info");
    
    try {
      // Test the full page capture by finding an element
      const result = await visionService.findElement(targetDescription || "any button");
      
      if (result.found && result.coordinates) {
        showResult(
          `Full page capture successful! Found element at (${result.coordinates.x}, ${result.coordinates.y}) - Full page analyzed`,
          "success"
        );
      } else {
        showResult("Full page captured but element not found. Screenshot analysis completed.", "info");
      }
    } catch (error) {
      showResult(`Full page capture error: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
    } finally {
      isLoading = false;
    }
  }

  // Test click at last found coordinates
  async function testClickAtFound() {
    if (!lastFoundCoordinates) {
      showResult("No coordinates found yet. Use 'Find Element' first.", "error");
      return;
    }

    isLoading = true;
    showResult(`Click at (${lastFoundCoordinates.x}, ${lastFoundCoordinates.y}) in 0.5s - closing popup...`, "info");
    
    // Close popup to avoid interference
    setTimeout(() => {
      window.close();
    }, 200);
    
    try {
      const result = await visionService.clickAtCoordinates(lastFoundCoordinates.x, lastFoundCoordinates.y);
      
      if (result.success) {
        showResult(`Click at found coordinates successful: ${result.message}`, "success");
      } else {
        showResult(`Click at found coordinates failed: ${result.message}`, "error");
      }
    } catch (error) {
      showResult(`Click error: ${error instanceof Error ? error.message : 'Unknown error'}`, "error");
    } finally {
      isLoading = false;
    }
  }
</script>

<main>
  <h1>Vision Automation</h1>
  <p style="color: #2c2c2c;">Use AI vision to interact with web pages</p>

  <div class="form-section">
    <label for="target">Target Description:</label>
    <input
      id="target"
      type="text"
      bind:value={targetDescription}
      placeholder="e.g., 'Sign In button', 'Username field', 'Search box'"
      disabled={isLoading}
    />

    <label for="text">Text to Type (for type action):</label>
    <input id="text" type="text" bind:value={textInput} placeholder="Text to enter in the field" disabled={isLoading} />
  </div>

  <div class="actions">
    <button style="color: black;" on:click={findElement} disabled={isLoading}>
      {isLoading ? "Finding..." : "Find Element"}
    </button>

    <button style="color: black;" on:click={clickElement} disabled={isLoading} class="primary">
      {isLoading ? "Clicking..." : "Click"}
    </button>

    <button style="color: black;" on:click={typeText} disabled={isLoading}>
      {isLoading ? "Typing..." : "Type Text"}
    </button>

    <button style="color: black;" on:click={hoverElement} disabled={isLoading}>
      {isLoading ? "Hovering..." : "Hover"}
    </button>
  </div>

  <div class="test-section">
    <button style="color: blue; border-color: blue;" on:click={testFullPageCapture} disabled={isLoading}>
      {isLoading ? "Capturing..." : "📸 Test Full Page Capture"}
    </button>
    
    <button style="color: red; border-color: red; margin-top: 5px;" on:click={testClick} disabled={isLoading}>
      {isLoading ? "Testing..." : "🧪 Test Click (500,400)"}
    </button>
    
    {#if lastFoundCoordinates}
      <button style="color: orange; border-color: orange; margin-top: 5px;" on:click={testClickAtFound} disabled={isLoading}>
        {isLoading ? "Testing..." : `🎯 Click Found (${lastFoundCoordinates.x},${lastFoundCoordinates.y})`}
      </button>
    {/if}
  </div>

  {#if lastResult}
    <div class="result {resultType}">
      <p>{lastResult}</p>
      <button class="close-btn" on:click={clearResult}>×</button>
    </div>
  {/if}

  <div class="info">
    <h3>How to use:</h3>
    <ul>
      <li style="color: black;"><strong>Find:</strong> Locate an element without interacting with it</li>
      <li style="color: black;"><strong>Click:</strong> Find and click an element</li>
      <li style="color: black;"><strong>Type:</strong> Find a text field and type text into it</li>
      <li style="color: black;"><strong>Hover:</strong> Move mouse over an element</li>
    </ul>
    <p><em>Make sure your FastAPI backend is running at http://localhost:8000</em></p>
  </div>
</main>

<style>
  main {
    padding: 20px;
    max-width: 400px;
  }

  h1 {
    color: #1a1a1a;
    margin-bottom: 5px;
  }

  .form-section {
    margin: 20px 0;
  }

  label {
    display: block;
    font-weight: bold;
    margin: 10px 0 5px 0;
    color: #2c2c2c;
  }

  input {
    width: 100%;
    padding: 8px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    box-sizing: border-box;
  }

  input:disabled {
    background: #f5f5f5;
    cursor: not-allowed;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 20px 0;
  }

  button {
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 13px;
    flex: 1;
    min-width: 70px;
  }

  button:hover:not(:disabled) {
    background: #f0f0f0;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  button.primary {
    background: #007bff;
    color: white;
    border-color: #007bff;
  }

  button.primary:hover:not(:disabled) {
    background: #0056b3;
  }

  .result {
    padding: 12px;
    border-radius: 4px;
    margin: 15px 0;
    position: relative;
    word-wrap: break-word;
  }

  .result.success {
    background: #d4edda;
    color: #155724;
    border: 1px solid #c3e6cb;
  }

  .result.error {
    background: #f8d7da;
    color: #721c24;
    border: 1px solid #f5c6cb;
  }

  .result.info {
    background: #d1ecf1;
    color: #0c5460;
    border: 1px solid #bee5eb;
  }

  .close-btn {
    position: absolute;
    top: 5px;
    right: 8px;
    border: none;
    background: none;
    font-size: 16px;
    cursor: pointer;
    padding: 2px 6px;
    min-width: auto;
    flex: none;
  }

  .info {
    background: #f8f9fa;
    padding: 15px;
    border-radius: 4px;
    border: 1px solid #e9ecef;
    margin-top: 20px;
  }

  .info h3 {
    margin: 0 0 10px 0;
    color: #1a1a1a;
  }

  .info ul {
    margin: 10px 0;
    padding-left: 20px;
  }

  .info li {
    margin: 5px 0;
  }

  .info em {
    color: #4a4a4a;
    font-size: 12px;
  }

  .test-section {
    margin: 15px 0;
    padding: 10px;
    border: 1px dashed #ccc;
    border-radius: 4px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
