<script lang="ts">
  import { onMount } from "svelte";
  let testLog: string[] = [];
  let targetElement: string = "Primary Button"; // Default test element
  let isProcessing: boolean = false;
  let annotatedImageDataUrl: string | null = null;
  let lastDetectionResult: any = null;
  let canAnnotate: boolean = false;
  let dpr = window.devicePixelRatio || 1;

  // Initialize when component mounts
  onMount(async () => {
    // Save current route for persistence
    try {
      await chrome.storage.local.set({ lastVisitedRoute: "/playground" });
      dpr = window.devicePixelRatio || 1;
      testLog = [...testLog, "🎮 Playground initialized"];

      // Check for existing annotations on current page
      await checkExistingAnnotations();

      // Load saved state
      await loadSavedState();
    } catch (error) {
      console.error("Error saving route:", error);
      testLog = [...testLog, `❌ Route save error: ${error.message}`];
    }
  });

  // Complete test function with backend integration
  async function runElementDetectionTest() {
    if (isProcessing) return;

    isProcessing = true;
    testLog = [...testLog, `🔍 Starting element detection test for: "${targetElement}"`];

    try {
      // Step 1: Capture screenshot
      testLog = [...testLog, "📸 Capturing screenshot..."];
      const screenshotDataUrl = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png",
        quality: 90,
      });

      const base64Data = screenshotDataUrl.replace(/^data:image\/png;base64,/, "");
      const screenshotDimensions = await getImageDimensions(screenshotDataUrl);
      testLog = [...testLog, `📐 Screenshot: ${screenshotDimensions.width}x${screenshotDimensions.height}`];

      // Step 2: Send to backend for element detection
      testLog = [...testLog, "🤖 Sending to AI for element detection..."];
      const result = await sendToBackend(base64Data, targetElement);

      // Step 3: Process results
      if (result.success && result.found) {
        testLog = [...testLog, `✅ Element found at: (${result.coordinates.center_x}, ${result.coordinates.center_y})`];
        testLog = [...testLog, `🎯 Confidence: ${result.confidence}`];
        testLog = [...testLog, `📝 AI Description: ${result.element_info?.description || "N/A"}`];

        // Display annotated image if available
        if (result.annotated_image) {
          testLog = [...testLog, `🖼️ Annotated image created with visual markers`];
          // Store the annotated image for display
          annotatedImageDataUrl = result.annotated_image;

          // Save detection result for manual annotation
          // Save dpr adjusted coordinates, add dpr_coordinates field to the lastDetectionResult
          lastDetectionResult = result;
          lastDetectionResult.dpr_coordinates = {
            center_x: result.coordinates.center_x / dpr,
            center_y: result.coordinates.center_y / dpr,
            bounding_box: result.coordinates.bounding_box
              ? {
                  x: result.coordinates.bounding_box.x / dpr,
                  y: result.coordinates.bounding_box.y / dpr,
                  width: result.coordinates.bounding_box.width / dpr,
                  height: result.coordinates.bounding_box.height / dpr,
                }
              : null,
          };
          testLog = [
            ...testLog,
            `🔧 Adjusted for DPR (${dpr}): (${lastDetectionResult.dpr_coordinates.center_x.toFixed(
              1
            )}, ${lastDetectionResult.dpr_coordinates.center_y.toFixed(1)})`,
          ];
          canAnnotate = true;
          await saveState();

          testLog = [...testLog, `🎯 Detection ready - click "Annotate Browser" to add markers`];
        }
      } else {
        testLog = [...testLog, `❌ Element not found: ${result.error || "Unknown error"}`];
        // Clear annotated image on failure
        annotatedImageDataUrl = null;
        lastDetectionResult = null;
        canAnnotate = false;
        await saveState();
      }
    } catch (error) {
      console.error("Error in test:", error);
      testLog = [...testLog, `💥 Test error: ${error.message}`];
    } finally {
      isProcessing = false;
      testLog = [...testLog, "🏁 Test completed"];
    }
  }

  function getImageDimensions(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = function () {
        resolve({ width: this.width, height: this.height });
      };
      img.onerror = function () {
        reject(new Error("Failed to load image for dimension calculation"));
      };
      img.src = dataUrl;
    });
  }

  async function sendToBackend(base64Data: string, text: string) {
    try {
      const response = await fetch("http://localhost:8000/api/test/playground/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image_base64: base64Data,
          text: text,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      console.log("✅ Backend response:", data);
      return data;
    } catch (error) {
      console.error("❌ Backend error:", error);
      throw error;
    }
  }

  async function annotateBrowser() {
    if (!lastDetectionResult || !canAnnotate) {
      testLog = [...testLog, "❌ No detection result available for annotation"];
      return;
    }

    try {
      testLog = [...testLog, "🎯 Adding browser annotation at detected coordinates..."];

      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab || !tab.id) {
        throw new Error("No active tab found");
      }

      // Inject annotation script into the page
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: createBrowserAnnotation,
        args: [lastDetectionResult.dpr_coordinates],
      });

      testLog = [
        ...testLog,
        `✅ Browser annotation added at (${lastDetectionResult.dpr_coordinates.center_x}, ${lastDetectionResult.dpr_coordinates.center_y})`,
      ];
    } catch (error) {
      console.error("Error adding browser annotation:", error);
      testLog = [...testLog, `❌ Browser annotation failed: ${error.message}`];
    }
  }

  // Function to be injected into the page
  function createBrowserAnnotation(coordinates) {
    // Remove any existing annotations
    const existingAnnotations = document.querySelectorAll(".ai-element-annotation");
    existingAnnotations.forEach((el) => el.remove());

    const centerX = coordinates.center_x;
    const centerY = coordinates.center_y;

    // Create main annotation container
    const annotation = document.createElement("div");
    annotation.className = "ai-element-annotation";
    annotation.style.cssText = `
      position: fixed;
      left: ${centerX}px;
      top: ${centerY}px;
      transform: translate(-50%, -50%);
      z-index: 999999;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
    `;

    // Create center point marker
    const centerPoint = document.createElement("div");
    centerPoint.style.cssText = `
      width: 16px;
      height: 16px;
      background: #FF0000;
      border: 3px solid #FFFFFF;
      border-radius: 50%;
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      box-shadow: 0 0 10px rgba(255, 0, 0, 0.6);
    `;

    // Create crosshairs
    const crosshairH = document.createElement("div");
    crosshairH.style.cssText = `
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 40px;
      height: 2px;
      background: #FF0000;
      box-shadow: 0 0 4px rgba(255, 0, 0, 0.6);
    `;

    const crosshairV = document.createElement("div");
    crosshairV.style.cssText = `
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 2px;
      height: 40px;
      background: #FF0000;
      box-shadow: 0 0 4px rgba(255, 0, 0, 0.6);
    `;

    // Create coordinate label
    const label = document.createElement("div");
    label.style.cssText = `
      position: absolute;
      left: 50%;
      top: -40px;
      transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.8);
      color: #FFFFFF;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      border: 1px solid #FF0000;
    `;
    label.textContent = `(${Math.round(centerX)}, ${Math.round(centerY)})`;

    // Create persistence indicator
    const persistentIndicator = document.createElement("div");
    persistentIndicator.style.cssText = `
      position: absolute;
      left: 50%;
      top: 25px;
      transform: translateX(-50%);
      background: rgba(0, 123, 255, 0.9);
      color: #FFFFFF;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
      border: 1px solid #007bff;
    `;
    persistentIndicator.textContent = "PERSISTENT";

    // Create bounding box if available
    if (coordinates.bounding_box) {
      const bbox = coordinates.bounding_box;
      const boundingBox = document.createElement("div");
      boundingBox.style.cssText = `
        position: fixed;
        left: ${bbox.x}px;
        top: ${bbox.y}px;
        width: ${bbox.width}px;
        height: ${bbox.height}px;
        border: 3px solid #00FF00;
        background: rgba(0, 255, 0, 0.1);
        z-index: 999998;
        pointer-events: none;
        box-shadow: 0 0 10px rgba(0, 255, 0, 0.4);
      `;
      document.body.appendChild(boundingBox);

      // Store reference for cleanup
      annotation.boundingBox = boundingBox;
    }

    // Assemble annotation
    annotation.appendChild(centerPoint);
    annotation.appendChild(crosshairH);
    annotation.appendChild(crosshairV);
    annotation.appendChild(label);
    annotation.appendChild(persistentIndicator);

    // Add to page
    document.body.appendChild(annotation);

    // Annotations persist until manually cleared - no auto-removal
    // This allows annotations to remain visible even after popup is closed

    // Add pulsing animation
    centerPoint.style.animation = "ai-annotation-pulse 1.5s ease-in-out infinite";

    // Inject CSS animation
    if (!document.getElementById("ai-annotation-styles")) {
      const style = document.createElement("style");
      style.id = "ai-annotation-styles";
      style.textContent = `
        @keyframes ai-annotation-pulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
          50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.8; }
        }
      `;
      document.head.appendChild(style);
    }

    console.log("🎯 AI Element annotation added at:", centerX, centerY);
  }

  async function clearBrowserAnnotations() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab || !tab.id) {
        return;
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          // Remove all AI annotations
          const annotations = document.querySelectorAll(".ai-element-annotation");
          annotations.forEach((el) => {
            if (el.boundingBox && el.boundingBox.parentNode) {
              el.boundingBox.parentNode.removeChild(el.boundingBox);
            }
            el.remove();
          });

          // Remove animation styles
          const styles = document.getElementById("ai-annotation-styles");
          if (styles) {
            styles.remove();
          }

          console.log("🧹 Browser annotations cleared");
        },
      });
    } catch (error) {
      console.error("Error clearing browser annotations:", error);
    }
  }

  async function checkExistingAnnotations() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab || !tab.id) {
        return;
      }

      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const annotations = document.querySelectorAll(".ai-element-annotation");
          return annotations.length;
        },
      });

      const annotationCount = result[0]?.result || 0;

      if (annotationCount > 0) {
        testLog = [...testLog, `📍 Found ${annotationCount} existing annotation(s) on this page`];
      }
    } catch (error) {
      // Silently ignore errors (might be a restricted page)
      console.log("Cannot check annotations on this page:", error.message);
    }
  }

  async function saveState() {
    try {
      const state = {
        testLog,
        targetElement,
        annotatedImageDataUrl,
        lastDetectionResult,
        canAnnotate,
        timestamp: Date.now(),
      };

      await chrome.storage.local.set({ playgroundState: state });
      console.log("🔄 Playground state saved");
    } catch (error) {
      console.error("Error saving state:", error);
    }
  }

  async function loadSavedState() {
    try {
      const result = await chrome.storage.local.get(["playgroundState"]);
      const state = result.playgroundState;

      if (state) {
        // Check if state is not too old (24 hours)
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
        if (Date.now() - state.timestamp < maxAge) {
          testLog = state.testLog || [];
          targetElement = state.targetElement || "Primary Button";
          annotatedImageDataUrl = state.annotatedImageDataUrl || null;
          lastDetectionResult = state.lastDetectionResult || null;
          canAnnotate = state.canAnnotate || false;

          testLog = [...testLog, "📂 Previous session restored"];

          if (canAnnotate && lastDetectionResult) {
            testLog = [
              ...testLog,
              `🎯 Previous detection available: ${lastDetectionResult.element_info?.description || "element"}`,
            ];
          }
        } else {
          testLog = [...testLog, "🗑️ Previous session expired (24h+), starting fresh"];
        }
      }
    } catch (error) {
      console.error("Error loading state:", error);
      testLog = [...testLog, "⚠️ Could not restore previous session"];
    }
  }
</script>

<main>
  <h1>🎮 Element Detection Playground</h1>
  <p>Test AI-powered element detection with visual annotations</p>

  <div class="controls">
    <div class="input-group">
      <label for="target-element">Target Element:</label>
      <input
        id="target-element"
        type="text"
        bind:value={targetElement}
        on:input={saveState}
        placeholder="e.g. 'Primary Button', 'Search box', 'Login link'"
        disabled={isProcessing}
      />
    </div>

    <button class="test-button" on:click={runElementDetectionTest} disabled={isProcessing || !targetElement.trim()}>
      {#if isProcessing}
        🔄 Processing...
      {:else}
        🔍 Run Detection Test
      {/if}
    </button>

    <button class="annotate-button" on:click={annotateBrowser} disabled={isProcessing || !canAnnotate}>
      {#if canAnnotate}
        🎯 Annotate Browser
      {:else}
        🎯 No Detection Available
      {/if}
    </button>

    <button
      class="clear-button"
      on:click={() => {
        testLog = [];
        annotatedImageDataUrl = null;
        lastDetectionResult = null;
        canAnnotate = false;
        clearBrowserAnnotations();
        saveState();
      }}
      disabled={isProcessing}
    >
      🗑️ Clear All
    </button>

    <button class="clear-button" on:click={clearBrowserAnnotations} disabled={isProcessing}>
      🎯 Clear Browser Annotations
    </button>
  </div>

  <div class="log-section">
    <h2>Test Log</h2>
    <div class="log-container">
      {#each testLog as log}
        <div class="log-entry">{log}</div>
      {/each}
      {#if testLog.length === 0}
        <div class="log-entry empty">No tests run yet...</div>
      {/if}
    </div>
  </div>

  {#if annotatedImageDataUrl}
    <div class="result-section">
      <h2>🎯 Detection Result</h2>
      <div class="image-container">
        <img src={annotatedImageDataUrl} alt="Element detection result with annotations" class="annotated-image" />
        <p class="image-caption">
          Screenshot with detected element highlighted, bounding box, and center point markers
        </p>
      </div>
    </div>
  {/if}
</main>

<style>
  main {
    padding: 20px;
    max-width: 700px;
    background: #ffffff;
    color: #333333;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  }

  h1 {
    color: #1a1a1a;
    margin-bottom: 5px;
    font-size: 24px;
  }

  p {
    color: #2c2c2c;
    margin-bottom: 20px;
  }

  .controls {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 20px;
  }

  .input-group {
    margin-bottom: 15px;
  }

  .input-group label {
    display: block;
    margin-bottom: 5px;
    font-weight: 500;
    color: #495057;
  }

  .input-group input {
    width: 100%;
    padding: 10px 12px;
    border: 2px solid #ced4da;
    border-radius: 6px;
    font-size: 14px;
    transition: border-color 0.2s;
  }

  .input-group input:focus {
    outline: none;
    border-color: #007bff;
  }

  .input-group input:disabled {
    background: #e9ecef;
    opacity: 0.7;
  }

  .test-button {
    background: #007bff;
    color: white;
    border: none;
    padding: 12px 20px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    margin-right: 10px;
    transition: background-color 0.2s;
  }

  .test-button:hover:not(:disabled) {
    background: #0056b3;
  }

  .test-button:disabled {
    background: #6c757d;
    cursor: not-allowed;
  }

  .annotate-button {
    background: #28a745;
    color: white;
    border: none;
    padding: 12px 20px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    margin-right: 10px;
    margin-top: 10px;
    transition: background-color 0.2s;
  }

  .annotate-button:hover:not(:disabled) {
    background: #218838;
  }

  .annotate-button:disabled {
    background: #6c757d;
    cursor: not-allowed;
    opacity: 0.7;
  }

  .clear-button {
    background: #6c757d;
    color: white;
    border: none;
    padding: 12px 16px;
    border-radius: 6px;
    font-size: 14px;
    cursor: pointer;
    transition: background-color 0.2s;
    margin-right: 10px;
    margin-top: 10px;
  }

  .clear-button:hover:not(:disabled) {
    background: #5a6268;
  }

  .clear-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .log-section {
    background: #ffffff;
  }

  .log-section h2 {
    margin-bottom: 10px;
    color: #495057;
    font-size: 18px;
  }

  .log-container {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    padding: 15px;
    max-height: 400px;
    overflow-y: auto;
  }

  .log-entry {
    margin-bottom: 8px;
    padding: 6px 0;
    font-family: "Monaco", "Consolas", monospace;
    font-size: 13px;
    line-height: 1.4;
  }

  .log-entry:last-child {
    margin-bottom: 0;
  }

  .log-entry.empty {
    color: #6c757d;
    font-style: italic;
    text-align: center;
    padding: 20px 0;
  }

  .result-section {
    background: #ffffff;
    margin-top: 20px;
  }

  .result-section h2 {
    margin-bottom: 15px;
    color: #495057;
    font-size: 18px;
  }

  .image-container {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    padding: 15px;
    text-align: center;
  }

  .annotated-image {
    max-width: 100%;
    height: auto;
    border: 2px solid #007bff;
    border-radius: 4px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .image-caption {
    margin-top: 10px;
    color: #6c757d;
    font-size: 13px;
    font-style: italic;
    line-height: 1.4;
  }
</style>
