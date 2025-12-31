<script lang="ts">
  import { onMount } from "svelte";
  import { TextAnalysisService, type AnalysisResult } from "../../lib/services/textAnalysisService";
  import { AutomationService, type AutomationStatus } from "../../lib/services/automationService";
  import { ErrorHandler } from "../../lib/utils/errorHandler";
  import { NetworkDetectionService, type NetworkDetectionResults } from "../../lib/services/networkDetectionService";
  import {
    ScreenshotService,
    type ScreenshotResult,
    type ScreenshotDebugInfo,
  } from "../../lib/services/screenshotService";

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
  let showAutomationPage = false;

  // Screen capture testing
  let captureResult: string | null = null;
  let captureInfo: ScreenshotResult | null = null;
  let debugInfo: ScreenshotDebugInfo | null = null;
  let captureLogs: string[] = [];
  let captureDelay = 150; // Current delay setting
  let networkTestResults: NetworkDetectionResults | null = null;
  let isDetectingNetwork = false;
  let captureMethod: "frontend" | "background" = "frontend"; // Screenshot method
  let isCapturingBackground = false;

  // Automation state
  let automationStatus: AutomationStatus | null = null;
  let isAutomationRunning = false;

  /**
   * Loads current automation status from AutomationStateManager
   */
  async function loadAutomationStatus() {
    try {
      automationStatus = await AutomationService.getAutomationStatus();

      if (automationStatus) {
        isAutomationRunning = automationStatus.automationStatus === "running";

        console.log("📋 Automation status loaded:", {
          automationId: automationStatus.automationId,
          automationStatus: automationStatus.automationStatus,
          stepStatus: automationStatus.stepStatus,
          stepName: automationStatus.stepName,
          isRunning: isAutomationRunning,
          totalStepsCompleted: automationStatus.totalStepsCompleted
        });
      } else {
        console.log("📋 No active automation found");
      }
    } catch (error) {
      console.error("❌ Error loading automation status:", error);
    }
  }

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
          phase: taskState.phase,
          status: taskState.status,
          automationId: taskState.automationId
        });

        // Restore common data
        textInput = taskState.userRequest || "";
        answers = taskState.userAnswers || {};

        // Restore UI state based on workflow phase
        console.log("🔄 Restoring UI for:", `${taskState.phase} (${taskState.status})`);

        switch (taskState.phase) {
          case "text-analysis":
            if (taskState.status === "loading") {
              // Analysis in progress
              isAnalyzing = true;
              showTextRequestSection = true;
              showMissingInfoSection = false;
              showAutomationPage = false;
            } else if (taskState.status === "completed") {
              // Analysis completed - user needs to fill form
              // Note: analysisResult needs to be fetched from API or stored
              isAnalyzing = false;
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            } else if (taskState.status === "error") {
              // Analysis failed
              isAnalyzing = false;
              error = taskState.errorMessage || "Analysis failed";
              showTextRequestSection = true;
              showMissingInfoSection = false;
              showAutomationPage = false;
            }
            break;

          case "url-discovery":
            // Recreate analysisResult for form display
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

            if (taskState.status === "loading") {
              // URL discovery in progress
              isSaving = true;
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            } else if (taskState.status === "error") {
              // URL discovery failed
              isSaving = false;
              error = taskState.errorMessage || "URL discovery failed";
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            }
            break;

          case "data-saving":
            // Recreate analysisResult for form display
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

            if (taskState.status === "loading") {
              // Data saving in progress
              isSaving = true;
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            } else if (taskState.status === "error") {
              // Data saving failed
              isSaving = false;
              error = taskState.errorMessage || "Data saving failed";
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            }
            break;

          case "automation-ready":
            // Recreate analysisResult for form display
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

            if (taskState.status === "completed") {
              // Ready for automation - show "Start Automation" button
              isSaving = false;
              isDataSaved = true;
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
              console.log("🚀 Ready for automation!");
            } else if (taskState.status === "error") {
              // Preparation failed
              isSaving = false;
              error = taskState.errorMessage || "Automation preparation failed";
              showTextRequestSection = false;
              showMissingInfoSection = true;
              showAutomationPage = false;
            }
            break;

          case "automation-running":
            // Show automation dashboard
            showTextRequestSection = false;
            showMissingInfoSection = false;
            showAutomationPage = true;
            isDataSaved = true;

            if (taskState.status === "loading") {
              // Automation in progress
              isAutomationRunning = true;
              console.log("🚀 Automation in progress - UI restored");
            } else if (taskState.status === "completed") {
              // Automation completed
              isAutomationRunning = false;
              console.log("✅ Automation completed");
            } else if (taskState.status === "error") {
              // Automation failed
              isAutomationRunning = false;
              error = taskState.errorMessage || "Automation failed";
            }
            break;

          default:
            console.warn(`⚠️ Unknown workflow phase: ${taskState.phase}`);
            // Default to text input
            showTextRequestSection = true;
            showMissingInfoSection = false;
            showAutomationPage = false;
        }
      } else if (response.success && !response.taskState) {
        console.log("ℹ️ No task state found in background service - starting fresh");
        // Reset to initial state
        showTextRequestSection = true;
        showMissingInfoSection = false;
        showAutomationPage = false;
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

        // Load current automation status
        await loadAutomationStatus();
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
    try {
      // Validate automation can be started
      const validation = await AutomationService.validateAutomationStart();
      if (!validation.valid) {
        throw new Error(validation.error || "Cannot start automation");
      }

      // Start automation via service
      const result = await AutomationService.startAutomation();

      // Navigate to the initial URL
      await AutomationService.navigateToUrl(result.initialUrl);

      // Reload automation status to reflect changes
      await loadAutomationStatus();

      // Switch to automation page
      showTextRequestSection = false;
      showMissingInfoSection = false;
      showAutomationPage = true;

      console.log(`🚀 Automation started and navigated to: ${result.initialUrl}`);
    } catch (err: any) {
      console.error("❌ Automation start failed:", err.message);
      error = err.message;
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
    if (captureMethod === "frontend") {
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
          format: "png",
          quality: 90,
          captureBeyondViewport: true,
          delay: captureDelay,
        },
        logCapture // Pass our log function
      );

      // Store results
      captureResult = ScreenshotService.toDataUrl(result.data, "png");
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
          format: "png",
          quality: 90,
          delay: captureDelay,
        },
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
      ScreenshotService.downloadScreenshot(captureInfo.data, "png");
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
    showAutomationPage = false;

    // Reset automation state
    automationStatus = null;
    isAutomationRunning = false;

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
          <span class="method-label">Capture Method:</span>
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
              Fast systems {networkTestResults?.test5_combined
                ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)`
                : ""}
            {:else if captureDelay <= 600}
              Normal systems {networkTestResults?.test5_combined
                ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)`
                : ""}
            {:else}
              Slow systems/networks {networkTestResults?.test5_combined
                ? `(Auto: ${networkTestResults.test5_combined.weightedDelay}ms)`
                : ""}
            {/if}
          </span>
        </div>

        <button
          class="btn secondary"
          on:click={testScreenCapture}
          disabled={ScreenshotService.isCapturingNow || isCapturingBackground}
        >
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

  <!-- Automation Page -->
  {#if showAutomationPage}
    <div class="automation-page">
      <h3>🚀 Automation Dashboard</h3>

      {#if automationStatus}
        <div class="automation-status">
          <div class="status-header">
            <h4>Current Status</h4>
            <span class="status-badge status-{automationStatus.automationStatus}">
              {#if automationStatus.automationStatus === "running"}
                🔄 Running
              {:else if automationStatus.automationStatus === "completed"}
                ✅ Completed
              {:else if automationStatus.automationStatus === "error"}
                ❌ Error
              {:else if automationStatus.automationStatus === "paused"}
                ⏸️ Paused
              {/if}
            </span>
          </div>

          <!-- Current Step Display -->
          {#if automationStatus.currentStep}
            <div class="current-step">
              <h4>Current Step</h4>
              <div class="step-info">
                <div class="step-name">
                  <span class="step-icon">
                    {#if automationStatus.stepStatus === "loading"}
                      🔄
                    {:else if automationStatus.stepStatus === "completed"}
                      ✅
                    {:else if automationStatus.stepStatus === "error"}
                      ❌
                    {:else}
                      ⏳
                    {/if}
                  </span>
                  <span class="step-text">{automationStatus.stepName}</span>
                </div>
                <div class="step-type">
                  <span class="badge">{automationStatus.currentStep.actionType}</span>
                </div>
              </div>
            </div>
          {/if}

          <div class="automation-details">
            <div class="detail-item">
              <strong>Automation ID:</strong>
              <code>{automationStatus.automationId}</code>
            </div>
            <div class="detail-item">
              <strong>Request:</strong>
              {automationStatus.userRequest}
            </div>
            <div class="detail-item">
              <strong>Target URL:</strong>
              <a href={automationStatus.initialUrl} target="_blank" rel="noopener noreferrer">
                {automationStatus.initialUrl}
              </a>
            </div>
            <div class="detail-item">
              <strong>Steps Completed:</strong>
              {automationStatus.totalStepsCompleted}
            </div>
            <div class="detail-item">
              <strong>Started:</strong>
              {new Date(automationStatus.startedAt).toLocaleString()}
            </div>
            {#if automationStatus.completedAt}
              <div class="detail-item">
                <strong>Completed:</strong>
                {new Date(automationStatus.completedAt).toLocaleString()}
              </div>
            {/if}
          </div>

          <!-- Previous Steps Display -->
          {#if automationStatus.previousSteps && automationStatus.previousSteps.length > 0}
            <div class="previous-steps">
              <h4>Completed Steps</h4>
              <div class="steps-list">
                {#each automationStatus.previousSteps as step}
                  <div class="step-item">
                    <span class="step-number">{step.stepIndex + 1}</span>
                    <span class="step-name">{step.stepName}</span>
                    <span class="step-status status-{step.status}">
                      {#if step.status === "completed"}
                        ✅
                      {:else if step.status === "error"}
                        ❌
                      {/if}
                    </span>
                    {#if step.duration}
                      <span class="step-duration">{(step.duration / 1000).toFixed(2)}s</span>
                    {/if}
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </div>

        {#if automationStatus.automationStatus === "error" && automationStatus.errorMessage}
          <div class="automation-error">
            <h4>Error Details</h4>
            <p>{automationStatus.errorMessage}</p>
          </div>
        {/if}

        <div class="automation-actions">
          {#if automationStatus.automationStatus === "running"}
            <button
              class="btn secondary"
              on:click={() => AutomationService.stopAutomation().then(() => loadAutomationStatus())}
            >
              Stop Automation
            </button>
          {:else if automationStatus.automationStatus === "error"}
            <button class="btn primary" on:click={startAutomation}> Retry Automation </button>
          {:else if automationStatus.automationStatus === "completed"}
            <button class="btn secondary" on:click={resetForm}> Start New Request </button>
          {/if}

          <button class="btn secondary" on:click={resetForm}> Back to Form </button>
        </div>
      {:else}
        <div class="automation-loading">
          <p>Loading automation status...</p>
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
      <button class="btn secondary" on:click={downloadImage} disabled={!captureInfo}> Download Image </button>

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

  .method-control .method-label {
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

  .automation-page {
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 24px;
    background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  }

  .automation-page h3 {
    margin: 0 0 20px 0;
    font-size: 18px;
    color: #333;
    text-align: center;
  }

  .automation-status {
    background: #fff;
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 16px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .status-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid #eee;
  }

  .status-header h4 {
    margin: 0;
    font-size: 16px;
    color: #333;
  }

  .status-badge {
    padding: 6px 12px;
    border-radius: 20px;
    font-size: 14px;
    font-weight: 500;
  }

  .status-badge.status-loading {
    background: #fff3cd;
    color: #856404;
    border: 1px solid #ffeaa7;
  }

  .status-badge.status-completed {
    background: #d4edda;
    color: #155724;
    border: 1px solid #c3e6cb;
  }

  .status-badge.status-error {
    background: #f8d7da;
    color: #721c24;
    border: 1px solid #f5c6cb;
  }

  .automation-details {
    display: flex;
    flex-direction: column;
    gap: 12px;
    color: #333;
  }

  .detail-item {
    font-size: 14px;
    line-height: 1.4;
  }

  .detail-item strong {
    color: #495057;
    margin-right: 8px;
  }

  .detail-item a {
    color: #007bff;
    text-decoration: none;
    word-break: break-all;
  }

  .detail-item a:hover {
    text-decoration: underline;
  }

  .automation-error {
    background: #f8d7da;
    border: 1px solid #f5c6cb;
    border-radius: 6px;
    padding: 16px;
    margin-bottom: 16px;
  }

  .automation-error h4 {
    margin: 0 0 8px 0;
    color: #721c24;
    font-size: 14px;
  }

  .automation-error p {
    margin: 0;
    color: #721c24;
    font-size: 14px;
  }

  .automation-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .automation-loading {
    text-align: center;
    padding: 40px 20px;
    color: #6c757d;
    font-style: italic;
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
