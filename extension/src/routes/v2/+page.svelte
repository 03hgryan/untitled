<script lang="ts">
  import { onMount } from "svelte";
  import { TextAnalysisService, type AnalysisResult } from "../../lib/services/textAnalysisService";
  import { ErrorHandler } from "../../lib/utils/errorHandler";
  import { NetworkDetectionService, type NetworkDetectionResults } from "../../lib/services/networkDetectionService";
  import { ScreenshotService, type ScreenshotResult, type ScreenshotDebugInfo } from "../../lib/services/screenshotService";

  // Simple local state - will be replaced with new state management
  let textInput = "";
  let answers: Record<string, string> = {};
  let analysisResult: AnalysisResult | null = null;
  let isAnalyzing = false;
  let isDataSaved = false;
  let isSaving = false;
  let error: string | null = null;

  // Section visibility
  let showTextRequestSection = true;
  let showMissingInfoSection = false;

  // Screen capture testing
  let captureResult: string | null = null;
  let captureInfo: ScreenshotResult | null = null;
  let debugInfo: ScreenshotDebugInfo | null = null;
  let captureLogs: string[] = [];
  let captureDelay = 150; // Current delay setting
  let networkTestResults: NetworkDetectionResults | null = null;
  let isDetectingNetwork = false;
  let captureMethod: 'frontend' | 'background' = 'frontend'; // Screenshot method
  let isCapturingBackground = false;

  // Automation execution state
  let automationInitialUrl = "";
  let isExecutingAutomation = false;
  let automationSteps: any[] = [];
  let currentStepIndex = 0;
  let automationLogs: string[] = [];
  let automationScreenshot: string | null = null;

  /**
   * Loads current task state from background
   */
  async function loadTaskState() {
    try {
      console.log("🚀 Frontend requesting current task state from background service...");

      const response = await chrome.runtime.sendMessage({
        type: "GET_CURRENT_TASK_STATE",
      });

      console.log("📡 Background service response received:", {
        success: response.success,
        hasTaskState: !!response.taskState,
        error: response.error,
      });

      if (response.success && response.taskState) {
        const taskState = response.taskState;
        console.log("📋 Task state successfully loaded:", {
          taskName: taskState.taskName,
          taskStatus: taskState.taskStatus,
          hasData: !!taskState.data,
        });

        if (taskState.data) {
          console.log("📋 Task data:", taskState.data);
        }

        // Restore UI state based on task name and status
        console.log("🔄 Restoring UI for:", `${taskState.taskName} (${taskState.taskStatus})`);

        if (taskState.taskName === "TextAnalysis") {
          // Restore text analysis data
          textInput = taskState.data?.userRequest || "";

          if (taskState.taskStatus === "loading") {
            // Analysis in progress
            isAnalyzing = true;
            showTextRequestSection = true;
            showMissingInfoSection = false;
          } else if (taskState.taskStatus === "completed") {
            // Analysis completed - show missing info section if needed
            isAnalyzing = false;
            analysisResult = {
              request_id: "",
              needs_more_info: taskState.data?.needsMoreInfo || false,
              missing_information: taskState.data?.missingFields || [],
              confidence: 0.8,
            };

            if (taskState.data?.needsMoreInfo && taskState.data?.missingFields?.length > 0) {
              showTextRequestSection = false;
              showMissingInfoSection = true;
            } else {
              showTextRequestSection = false;
              showMissingInfoSection = false;
              isDataSaved = true;
            }
          } else if (taskState.taskStatus === "error") {
            // Analysis failed
            isAnalyzing = false;
            error = taskState.data?.errorMessage || "Analysis failed";
            showTextRequestSection = true;
            showMissingInfoSection = false;
          }
        } else if (taskState.taskName === "UrlDiscovery") {
          // Restore URL discovery data
          textInput = taskState.data?.userRequest || "";
          answers = taskState.data?.userAnswers || {};

          // Need to recreate analysisResult for the missing info form to work
          analysisResult = {
            request_id: "",
            needs_more_info: true,
            missing_information: Object.keys(answers).map((key) => ({
              field_name: key,
              question: `${key}:`,
              required: true,
            })),
            confidence: 0.8,
          };

          if (taskState.taskStatus === "loading") {
            // URL discovery in progress
            isSaving = true;
            showTextRequestSection = false;
            showMissingInfoSection = true;
          } else if (taskState.taskStatus === "completed") {
            // URL found - data saving continues automatically in background
            isSaving = true;
            showTextRequestSection = false;
            showMissingInfoSection = true;
            console.log("🎯 URL found:", taskState.data?.initialUrl, "- data saving continues in background");
          } else if (taskState.taskStatus === "error") {
            // URL discovery failed
            isSaving = false;
            error = taskState.data?.errorMessage || "URL discovery failed";
            showTextRequestSection = false;
            showMissingInfoSection = true;
          }
        } else if (taskState.taskName === "DataSaving") {
          // Restore data saving state
          textInput = taskState.data?.userRequest || "";
          answers = taskState.data?.userAnswers || {};

          // Need to recreate analysisResult for the missing info form to work
          analysisResult = {
            request_id: "",
            needs_more_info: true,
            missing_information: Object.keys(answers).map((key) => ({
              field_name: key,
              question: `${key}:`,
              required: true,
            })),
            confidence: 0.8,
          };

          if (taskState.taskStatus === "loading") {
            // Data saving in progress
            isSaving = true;
            showTextRequestSection = false;
            showMissingInfoSection = true;
          } else if (taskState.taskStatus === "completed") {
            // Everything complete - ready for automation
            isSaving = false;
            isDataSaved = true;
            showTextRequestSection = false;
            showMissingInfoSection = true;
            console.log("🚀 Ready for automation!");
          } else if (taskState.taskStatus === "error") {
            // Data saving failed
            isSaving = false;
            error = taskState.data?.errorMessage || "Data saving failed";
            showTextRequestSection = false;
            showMissingInfoSection = true;
          }
        }
      } else if (response.success && !response.taskState) {
        console.log("ℹ️ No task state found in background service - starting fresh");
      } else {
        console.error("❌ Failed to load task state from background service:", response.error);
      }
    } catch (error) {
      console.error("❌ Error communicating with background service for task state:", error);
    }
  }

  /**
   * Initialize network detection and load delay setting
   */
  async function initializeNetworkDetection() {
    try {
      // Load user's current delay setting
      captureDelay = await NetworkDetectionService.getRecommendedDelay();

      // Get optimal delay (runs detection if needed)
      const { delay, isFromCache } = await NetworkDetectionService.getOptimalDelay();

      if (!isFromCache) {
        logCapture("🔍 Network detection completed automatically", { recommendedDelay: delay });
        captureDelay = delay; // Auto-apply if fresh detection
      } else {
        logCapture("📦 Using cached network detection", { currentDelay: captureDelay });
      }

      // Load stored results for display
      networkTestResults = await NetworkDetectionService.getStoredResults();
    } catch (error) {
      console.error("Network detection initialization failed:", error);
      logCapture("❌ Network detection failed, using default delay");
    }
  }

  /**
   * Run network detection manually
   */
  async function runNetworkDetection() {
    if (isDetectingNetwork) return;

    try {
      isDetectingNetwork = true;
      logCapture("🔍 Running network detection tests...");

      networkTestResults = await NetworkDetectionService.runAllNetworkTests();
      logCapture("✅ Network tests completed", networkTestResults);

      // Auto-apply recommended delay
      captureDelay = networkTestResults.test5_combined.weightedDelay;
      await NetworkDetectionService.storeRecommendedDelay(captureDelay);

    } catch (error) {
      console.error("Network detection failed:", error);
      logCapture("❌ Network detection failed");
    } finally {
      isDetectingNetwork = false;
    }
  }

  /**
   * Update delay setting
   */
  async function updateDelaySettings(newDelay: number) {
    captureDelay = newDelay;
    await NetworkDetectionService.storeRecommendedDelay(captureDelay);
    logCapture(`⚙️ Delay updated to ${captureDelay}ms`);
  }

  /**
   * Component initialization
   */
  onMount(() => {
    // Listen for task state changes while popup is open
    const handleStorageChange = (changes: any, areaName: string) => {
      if (areaName === "local" && changes["current_task_state"]) {
        console.log("🔄 Task state changed while popup open - updating UI");
        loadTaskState();
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    // Initialize async operations
    const initialize = async () => {
      try {
        // Save current route for persistence
        await chrome.storage.local.set({ lastVisitedRoute: "/v2" });

        // Initialize network detection
        await initializeNetworkDetection();

        // Load current task state from background
        await loadTaskState();
      } catch (error) {
        console.error("Error on mount:", error);
      }
    };

    initialize();

    // Cleanup listener when component is destroyed
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);

      // Ensure debugger is detached when component unmounts
      ScreenshotService.forceDetachDebugger().catch(console.error);
    };
  });

  /**
   * Analyzes text input
   */
  async function analyzeText(): Promise<void> {
    const validation = TextAnalysisService.validateTextInput(textInput);
    if (!validation.valid) {
      error = validation.error || "Invalid input";
      return;
    }

    try {
      isAnalyzing = true;
      error = null;

      const result = await TextAnalysisService.analyzeRequest(textInput);
      analysisResult = result;

      if (result.needs_more_info && result.missing_information?.length > 0) {
        // Show missing info section
        showTextRequestSection = false;
        showMissingInfoSection = true;
      } else {
        // No missing info needed, proceed directly
        await saveDataAndPrepare();
      }
    } catch (err) {
      error = ErrorHandler.logAndProcess(err, "Text Analysis").userMessage;
    } finally {
      isAnalyzing = false;
    }
  }

  /**
   * Saves data and prepares for automation
   */
  async function saveDataAndPrepare(): Promise<void> {
    if (!analysisResult) return;

    try {
      isSaving = true;
      error = null;

      if (analysisResult?.needs_more_info && analysisResult?.missing_information?.length > 0) {
        // Simple validation - check if required fields are filled
        const missingFields = analysisResult.missing_information
          .filter((field) => field.required && !answers[field.field_name]?.trim())
          .map((field) => field.field_name);

        if (missingFields.length > 0) {
          error = `Please fill in: ${missingFields.join(", ")}`;
          return;
        }

        // Process complete submission: URL discovery + data saving
        await TextAnalysisService.processUserSubmission(textInput, answers);
        console.log("Complete submission processed in background");

        isDataSaved = true;
      }

      console.log("Data saved - ready for automation");
    } catch (err) {
      error = ErrorHandler.logAndProcess(err, "Data Saving").userMessage;
    } finally {
      isSaving = false;
    }
  }

  /**
   * Starts automation execution
   */
  async function startAutomation(): Promise<void> {
    if (isExecutingAutomation) {
      console.log("Automation already in progress");
      return;
    }

    try {
      isExecutingAutomation = true;
      automationLogs = [];
      automationScreenshot = null;
      error = null;

      // Log start
      const startLog = "🚀 Starting automation execution...";
      console.log(startLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${startLog}`];

      // Step 1: Load task state to get initial URL
      const loadLog = "📋 Loading task state to get initial URL...";
      console.log(loadLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${loadLog}`];

      const taskStateResponse = await chrome.runtime.sendMessage({
        type: "GET_CURRENT_TASK_STATE",
      });

      if (!taskStateResponse.success || !taskStateResponse.taskState) {
        throw new Error("No task state found - please complete the request form first");
      }

      // Extract initial URL from task state
      const taskState = taskStateResponse.taskState;
      const initialUrl = taskState.data?.initialUrl;

      if (!initialUrl) {
        throw new Error("No initial URL found in task state");
      }

      automationInitialUrl = initialUrl;
      const urlLog = `🎯 Found initial URL: ${initialUrl}`;
      console.log(urlLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${urlLog}`];

      // Step 2: Navigate to the URL
      const navLog = `🌐 Navigating to: ${initialUrl}`;
      console.log(navLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${navLog}`];

      const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!currentTab.id) {
        throw new Error("No active tab found");
      }

      // Navigate to the URL
      await chrome.tabs.update(currentTab.id, { url: initialUrl });

      // Wait for page to load
      const waitLog = "⏳ Waiting for page to load...";
      console.log(waitLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${waitLog}`];

      // Wait for navigation to complete
      await new Promise((resolve) => {
        const checkComplete = () => {
          chrome.tabs.get(currentTab.id!, (tab) => {
            if (tab.status === 'complete') {
              resolve(undefined);
            } else {
              setTimeout(checkComplete, 100);
            }
          });
        };
        checkComplete();
      });

      const loadedLog = "✅ Page loaded successfully";
      console.log(loadedLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${loadedLog}`];

      // Step 3: Capture background screenshot
      const screenshotLog = "📸 Capturing background screenshot...";
      console.log(screenshotLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${screenshotLog}`];

      const screenshotResponse = await chrome.runtime.sendMessage({
        type: "CAPTURE_SCREENSHOT_BACKGROUND",
        options: {
          format: 'png',
          quality: 90,
          delay: captureDelay
        }
      });

      if (!screenshotResponse.success) {
        throw new Error(screenshotResponse.error?.message || "Screenshot capture failed");
      }

      // Store screenshot
      automationScreenshot = `data:image/png;base64,${screenshotResponse.result.data}`;

      const captureCompleteLog = "✅ Screenshot captured successfully";
      console.log(captureCompleteLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${captureCompleteLog}`];

      // Step 4: Prepare automation context
      const contextLog = "⚙️ Preparing automation context...";
      console.log(contextLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${contextLog}`];

      const automationContext = {
        initialUrl: automationInitialUrl,
        userRequest: textInput,
        userAnswers: answers,
        screenshot: automationScreenshot,
        timestamp: new Date().toISOString()
      };

      // Log context prepared
      const contextCompleteLog = "✅ Automation context prepared - ready for step generation";
      console.log(contextCompleteLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${contextCompleteLog}`];

      console.log("🎯 Automation setup complete:", automationContext);

    } catch (err: any) {
      const errorLog = `❌ Automation failed: ${err.message}`;
      console.error(errorLog);
      automationLogs = [...automationLogs, `[${new Date().toLocaleTimeString()}] ${errorLog}`];
      error = err.message;
    } finally {
      isExecutingAutomation = false;
    }
  }


  /**
   * Helper function to log messages both to console and frontend
   */
  function logCapture(message: string, data?: any) {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = data ? `[${timestamp}] ${message}: ${JSON.stringify(data)}` : `[${timestamp}] ${message}`;
    console.log(logMessage);
    captureLogs = [...captureLogs, logMessage];
  }


  /**
   * Captures full page screenshot using selected method
   */
  async function testScreenCapture() {
    if (captureMethod === 'frontend') {
      await testFrontendScreenCapture();
    } else {
      await testBackgroundScreenCapture();
    }
  }

  /**
   * Captures full page screenshot using frontend ScreenshotService
   */
  async function testFrontendScreenCapture() {
    // Prevent concurrent captures
    if (ScreenshotService.isCapturingNow) {
      logCapture("Frontend screenshot capture already in progress");
      return;
    }

    try {
      // Clear previous results
      captureResult = null;
      captureInfo = null;
      debugInfo = null;
      error = null;
      captureLogs = []; // Clear previous logs

      logCapture("🎯 Using frontend capture method");

      // Get current tab for debug info
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Capture screenshot using service
      const result = await ScreenshotService.captureFullPage(
        {
          format: 'png',
          quality: 90,
          captureBeyondViewport: true,
          delay: captureDelay
        },
        logCapture // Pass our log function
      );

      // Store results
      captureResult = ScreenshotService.toDataUrl(result.data, 'png');
      captureInfo = result;

      // Create debug info if we have tab info
      if (tab.id) {
        debugInfo = ScreenshotService.createDebugInfo(tab, result);
      }

    } catch (err: any) {
      error = err.message;
      logCapture(`❌ Frontend capture failed: ${error}`);
    }
  }

  /**
   * Captures full page screenshot using background service
   */
  async function testBackgroundScreenCapture() {
    if (isCapturingBackground) {
      logCapture("Background screenshot capture already in progress");
      return;
    }

    try {
      isCapturingBackground = true;

      // Clear previous results
      captureResult = null;
      captureInfo = null;
      debugInfo = null;
      error = null;
      captureLogs = []; // Clear previous logs

      logCapture("🚀 Using background capture method");

      // Send screenshot request to background service
      const response = await chrome.runtime.sendMessage({
        type: "CAPTURE_SCREENSHOT_BACKGROUND",
        options: {
          format: 'png',
          quality: 90,
          delay: captureDelay
        }
      });

      if (!response.success) {
        throw new Error(response.error?.message || response.error || "Background screenshot capture failed");
      }

      const result = response.result;

      // Store results
      captureResult = `data:image/png;base64,${result.data}`;
      captureInfo = result;
      debugInfo = result.debugInfo;

      // Add logs from background service
      if (result.logs) {
        captureLogs = [...captureLogs, ...result.logs];
      }

      logCapture(`✅ Background capture completed (${result.captureMethod})`);

    } catch (err: any) {
      error = err.message;
      logCapture(`❌ Background capture failed: ${error}`);

      // Add error logs if available
      if (err.logs) {
        captureLogs = [...captureLogs, ...err.logs];
      }
    } finally {
      isCapturingBackground = false;
    }
  }

  /**
   * Downloads the captured image
   */
  function downloadImage() {
    if (captureInfo) {
      ScreenshotService.downloadScreenshot(captureInfo.data, 'png');
    }
  }

  /**
   * Resets everything and clears saved task state
   */
  async function resetForm(): Promise<void> {
    console.log("🔄 Resetting form and clearing saved task state...");

    // Clear saved task state from background service
    try {
      const response = await chrome.runtime.sendMessage({
        type: "CLEAR_TASK_STATE",
      });

      if (response.success) {
        console.log("✅ Task state cleared from background service");
      } else {
        console.warn("⚠️ Failed to clear task state from background service:", response.error);
      }
    } catch (error) {
      console.error("❌ Error clearing task state:", error);
    }

    // Reset local state
    textInput = "";
    answers = {};
    analysisResult = null;
    isAnalyzing = false;
    isDataSaved = false;
    isSaving = false;
    error = null;

    // Reset sections
    showTextRequestSection = true;
    showMissingInfoSection = false;

    console.log("🔄 Form reset complete");
  }
</script>

<div class="v2-page">
  <h1>Web Automation Request</h1>
  <p>Describe what you want to automate and we'll guide you through it step by step.</p>

  <!-- Error Display -->
  {#if error}
    <div class="error">{error}</div>
  {/if}

  <!-- Text Request Section -->
  {#if showTextRequestSection}
    <div class="text-request-section">
      <label for="request-input">What would you like to automate?</label>
      <textarea
        id="request-input"
        bind:value={textInput}
        placeholder="e.g. 'Search for wireless headphones under $100 on Amazon'"
        disabled={isAnalyzing}
        rows="4"
      ></textarea>

      <button class="btn primary" on:click={analyzeText} disabled={textInput.trim().length === 0 || isAnalyzing}>
        {#if isAnalyzing}
          Analyzing Request...
        {:else}
          Analyze Request
        {/if}
      </button>

      <div class="capture-controls">
        <div class="method-control">
          <label>Capture Method:</label>
          <div class="method-options">
            <label class="method-option">
              <input type="radio" bind:group={captureMethod} value="frontend" />
              Frontend (Popup)
            </label>
            <label class="method-option">
              <input type="radio" bind:group={captureMethod} value="background" />
              Background (Service Worker)
            </label>
          </div>
        </div>

        <div class="delay-control">
          <label for="capture-delay">Stabilization Delay (ms):</label>
          <div class="delay-input-group">
            <input
              id="capture-delay"
              type="number"
              bind:value={captureDelay}
              min="0"
              max="2000"
              step="50"
              disabled={ScreenshotService.isCapturingNow || isCapturingBackground}
              on:change={() => updateDelaySettings(captureDelay)}
            />
            <button
              class="btn test-btn detect-btn"
              on:click={runNetworkDetection}
              disabled={isDetectingNetwork || ScreenshotService.isCapturingNow || isCapturingBackground}
              title="Run network detection to find optimal delay"
            >
              {#if isDetectingNetwork}
                🔄
              {:else}
                🔍
              {/if}
            </button>
          </div>
          <span class="delay-hint">
            {#if captureDelay === 0}
              No delay - fastest capture
            {:else if captureDelay <= 200}
              Fast systems {networkTestResults?.test5_combined ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)` : ''}
            {:else if captureDelay <= 600}
              Normal systems {networkTestResults?.test5_combined ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)` : ''}
            {:else}
              Slow systems/networks {networkTestResults?.test5_combined ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)` : ''}
            {/if}
          </span>
        </div>

        <button class="btn secondary" on:click={testScreenCapture} disabled={ScreenshotService.isCapturingNow || isCapturingBackground}>
          {#if ScreenshotService.isCapturingNow}
            Capturing Full Page (Frontend)...
          {:else if isCapturingBackground}
            Capturing Full Page (Background)...
          {:else}
            Capture Full Page ({captureMethod})
          {/if}
        </button>
      </div>
    </div>
  {/if}

  <!-- Missing Info Section -->
  {#if showMissingInfoSection}
    <div class="missing-info-section">
      <div class="missing-info-header">
        <h3>Additional Information Needed</h3>
        <p>Please provide these details to create your automation plan:</p>
        <div class="confidence">
          Analysis Confidence: {Math.round((analysisResult?.confidence || 0) * 100)}%
        </div>
      </div>

      <form on:submit|preventDefault={saveDataAndPrepare}>
        {#each analysisResult?.missing_information || [] as field}
          <div class="info-field">
            <label for={field.field_name}>
              {field.question}
              {#if field.required}<span class="required">*</span>{/if}
            </label>
            <input
              id={field.field_name}
              type="text"
              bind:value={answers[field.field_name]}
              placeholder={field.example || "Enter your answer"}
              required={field.required}
            />
          </div>
        {/each}

        <div class="actions">
          {#if !isDataSaved}
            <button type="submit" class="btn primary" disabled={isSaving}>
              {#if isSaving}
                Processing...
              {:else}
                Submit
              {/if}
            </button>
          {:else}
            <button type="button" class="btn primary" on:click={startAutomation}> Start Automation </button>
          {/if}

          <button type="button" class="btn secondary" on:click={resetForm}> Go Back </button>
        </div>
      </form>
    </div>
  {/if}

  <!-- Automation Execution Section -->
  {#if isExecutingAutomation || automationLogs.length > 0 || automationScreenshot}
    <div class="automation-section">
      <h3>Automation Execution</h3>

      {#if automationInitialUrl}
        <div class="automation-info">
          <p><strong>Target URL:</strong> {automationInitialUrl}</p>
          <p><strong>Status:</strong>
            {#if isExecutingAutomation}
              <span class="status-running">🔄 Running...</span>
            {:else if automationScreenshot}
              <span class="status-ready">✅ Ready for step generation</span>
            {:else}
              <span class="status-idle">⏸️ Idle</span>
            {/if}
          </p>
        </div>
      {/if}

      {#if automationLogs.length > 0}
        <div class="automation-logs">
          <h4>Execution Logs</h4>
          <div class="logs-container">
            {#each automationLogs as log}
              <div class="log-entry">{log}</div>
            {/each}
          </div>
        </div>
      {/if}

      {#if automationScreenshot}
        <div class="automation-screenshot">
          <h4>Current Page Screenshot</h4>
          <img src={automationScreenshot} alt="Automation page screenshot" />
        </div>
      {/if}
    </div>
  {/if}

  <!-- Capture Logs -->
  {#if captureLogs.length > 0}
    <div class="capture-logs-section">
      <h3>Capture Process Logs</h3>
      <div class="logs-container">
        {#each captureLogs as log}
          <div class="log-entry">{log}</div>
        {/each}
      </div>
    </div>
  {/if}

  <!-- Screen Capture Results -->
  {#if captureResult && captureInfo}
    <div class="capture-test-section">
      <h3>Full Page Screenshot</h3>
      <div class="capture-info">
        <p><strong>Dimensions:</strong> {captureInfo.width} × {captureInfo.height} px</p>
        <p><strong>Device pixel ratio:</strong> {captureInfo.devicePixelRatio}</p>
        <p><strong>File size:</strong> ~{Math.round((captureInfo.base64Length * 0.75) / 1024)} KB</p>
      </div>
      <!-- download image -->
      <button class="btn secondary" on:click={downloadImage} disabled={!captureInfo}>
        Download Image
      </button>

      <!-- Debug info -->
      {#if debugInfo}
        <div class="debug-info">
          <h4>Debug Info</h4>
          <pre>{JSON.stringify(debugInfo, null, 2)}</pre>
        </div>
      {/if}

      <img src={captureResult} alt="Full page screenshot" />
    </div>
  {/if}
</div>

<style>
  .v2-page {
    padding: 20px;
  }

  h1 {
    margin: 0 0 8px 0;
    font-size: 20px;
    color: #333;
  }

  p {
    margin: 0 0 20px 0;
    color: #666;
    font-size: 14px;
  }

  .error {
    background: #fee;
    border: 1px solid #fcc;
    border-radius: 4px;
    padding: 12px;
    margin-bottom: 16px;
    color: #c33;
    font-size: 14px;
  }

  .text-request-section label {
    display: block;
    margin-bottom: 8px;
    font-weight: 500;
    color: #333;
  }

  textarea {
    width: 100%;
    padding: 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    font-family: inherit;
    resize: vertical;
    margin-bottom: 12px;
    box-sizing: border-box;
  }

  textarea:focus {
    border-color: #007bff;
    outline: none;
  }

  textarea:disabled {
    background: #f8f9fa;
    color: #6c757d;
  }

  .missing-info-section {
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 20px;
  }

  .missing-info-header h3 {
    margin: 0 0 8px 0;
    font-size: 16px;
    color: #333;
  }

  .missing-info-header p {
    margin: 0 0 12px 0;
  }

  .confidence {
    background: #e3f2fd;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    color: #1976d2;
    display: inline-block;
    margin-bottom: 16px;
  }

  .info-field {
    margin-bottom: 16px;
  }

  .info-field label {
    display: block;
    margin-bottom: 4px;
    font-weight: 500;
    color: #333;
    font-size: 14px;
  }

  .required {
    color: #dc3545;
  }

  .info-field input {
    width: 100%;
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    box-sizing: border-box;
  }

  .info-field input:focus {
    border-color: #007bff;
    outline: none;
  }

  .actions {
    margin-top: 20px;
    display: flex;
    gap: 8px;
  }

  .btn {
    padding: 10px 20px;
    border: none;
    border-radius: 4px;
    font-size: 14px;
    cursor: pointer;
    font-weight: 500;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .btn.primary {
    background: #007bff;
    color: white;
  }

  .btn.primary:hover:not(:disabled) {
    background: #0056b3;
  }

  .btn.secondary {
    background: #6c757d;
    color: white;
  }

  .btn.secondary:hover:not(:disabled) {
    background: #5a6268;
  }

  .capture-controls {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 12px;
  }

  .method-control {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .method-control label {
    font-weight: 500;
    font-size: 14px;
    color: #333;
  }

  .method-options {
    display: flex;
    gap: 16px;
  }

  .method-option {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: #555;
    cursor: pointer;
  }

  .method-option input[type="radio"] {
    margin: 0;
  }

  .delay-control {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .delay-control label {
    font-weight: 500;
    font-size: 14px;
    color: #333;
  }

  .delay-input-group {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .delay-control input {
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    width: 120px;
    box-sizing: border-box;
  }

  .detect-btn {
    padding: 8px 12px !important;
    min-width: auto !important;
    width: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
  }

  .delay-control input:focus {
    border-color: #007bff;
    outline: none;
  }

  .delay-control input:disabled {
    background: #f8f9fa;
    color: #6c757d;
  }

  .delay-hint {
    font-size: 12px;
    color: #6c757d;
    font-style: italic;
  }

  .automation-section {
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 20px;
    margin-top: 20px;
    background: #f9f9f9;
  }

  .automation-section h3 {
    margin: 0 0 16px 0;
    font-size: 16px;
    color: #333;
  }

  .automation-info {
    background: #fff;
    border-radius: 4px;
    padding: 12px;
    margin-bottom: 16px;
    border: 1px solid #e0e0e0;
  }

  .automation-info p {
    margin: 4px 0;
    font-size: 14px;
    color: #555;
  }

  .status-running {
    color: #ff9800;
    font-weight: 500;
  }

  .status-ready {
    color: #4caf50;
    font-weight: 500;
  }

  .status-idle {
    color: #6c757d;
    font-weight: 500;
  }

  .automation-logs {
    margin-bottom: 16px;
  }

  .automation-logs h4 {
    margin: 0 0 8px 0;
    font-size: 14px;
    color: #333;
  }

  .automation-screenshot {
    margin-top: 16px;
  }

  .automation-screenshot h4 {
    margin: 0 0 12px 0;
    font-size: 14px;
    color: #333;
  }

  .automation-screenshot img {
    max-width: 100%;
    height: auto;
    border: 1px solid #ccc;
    border-radius: 4px;
    display: block;
    margin: 0 auto;
  }

  .capture-logs-section {
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 16px;
    margin-top: 20px;
    background: #f8f9fa;
  }

  .capture-logs-section h3 {
    margin: 0 0 12px 0;
    font-size: 16px;
    color: #333;
  }

  .logs-container {
    max-height: 200px;
    overflow-y: auto;
    background: #fff;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 8px;
  }

  .log-entry {
    font-family: "Monaco", "Menlo", "Ubuntu Mono", monospace;
    font-size: 12px;
    padding: 2px 0;
    border-bottom: 1px solid #eee;
    color: #333;
  }

  .log-entry:last-child {
    border-bottom: none;
  }

  .capture-test-section {
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 16px;
    margin-top: 20px;
    overflow-y: scroll;
  }

  .capture-test-section h3 {
    margin: 0 0 12px 0;
    font-size: 16px;
    color: #333;
  }

  .capture-info {
    background: #f8f9fa;
    border-radius: 4px;
    padding: 12px;
    margin-bottom: 16px;
    font-size: 13px;
  }

  .capture-info p {
    margin: 4px 0;
    color: #555;
  }

  .capture-test-section img {
    max-width: 100%;
    height: auto;
    border: 1px solid #ccc;
    border-radius: 4px;
    display: block;
    margin: 0 auto;
  }

  .debug-info {
    background: #f5f5f5;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 12px;
    margin: 16px 0;
    font-size: 12px;
    overflow-x: auto;
  }

  .debug-info h4 {
    margin: 0 0 8px 0;
    font-size: 14px;
    color: #333;
  }

  .debug-info pre {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-all;
  }
</style>
