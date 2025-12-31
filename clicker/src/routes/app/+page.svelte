<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { StateManager } from "../../lib/services/stateManager";
  import type { State } from "../../lib/services/stateManager";
  import { ScreenshotService } from "../../lib/services/screenshotService";

  let textInput = "";
  let answers: Record<string, string> = {};
  let analysisResult: any | null = null;
  let isAnalyzing = false;
  let isSaving = false;
  let isDataSaved = false;
  let error: string | null = null;
  let initialUrl: string | null = null;
  let screenshotDataUrl: string | null = null;
  let annotatedImageUrl: string | null = null;
  let currentState: any | null = null;

  // Section visibility
  let showTextRequestSection = true;
  let showMissingInfoSection = false;

  // Log box
  let showLogs = false;
  let logs: Array<{ timestamp: string; message: string; type: "info" | "success" | "error" | "warning" }> = [];

  // Cleanup function for state listener
  let unsubscribe: (() => void) | null = null;

  function addLog(message: string, type: "info" | "success" | "error" | "warning" = "info") {
    const timestamp = new Date().toLocaleTimeString();
    logs = [...logs, { timestamp, message, type }];
  }

  // Load state on mount and set up listener
  onMount(async () => {
    try {
      addLog("Component mounted", "info");

      // Load initial state
      addLog("Loading state from background...", "info");
      const response = await chrome.runtime.sendMessage({ type: "GET_CURRENT_STATE" });
      if (response.success && response.state) {
        addLog("Current state loaded successfully", "success");
        restoreState(response.state);
      } else {
        addLog("No saved state found, starting fresh", "info");
      }

      // Listen for state changes from background
      unsubscribe = StateManager.onStateChange((newState) => {
        if (newState) {
          addLog("State changed, updating UI", "info");
          restoreState(newState);
        }
      });
    } catch (err) {
      addLog(`Failed to load state: ${err}`, "error");
    }
  });

  // Cleanup listener on unmount
  onDestroy(() => {
    if (unsubscribe) {
      unsubscribe();
    }
  });

  function restoreState(state: State): void {
    if (!state || !state.data) return;

    // Store current state for checking automation status
    currentState = state;

    // Restore user request
    if (state.data.userRequest) {
      textInput = state.data.userRequest;
    }

    // Restore user answers
    if (state.data.userAnswers) {
      answers = { ...state.data.userAnswers };
    }

    // Restore analysis result
    if (state.data.analysisResult) {
      analysisResult = state.data.analysisResult;
    }

    // Restore initial URL
    if (state.data.initialUrl) {
      initialUrl = state.data.initialUrl;
    }

    // Restore screenshot
    if (state.data.currentScreenshot) {
      screenshotDataUrl = `data:image/png;base64,${state.data.currentScreenshot.data}`;
    }

    // Restore annotated image from server (shows AI detection)
    if (state.data.annotatedImage) {
      annotatedImageUrl = state.data.annotatedImage;
      addLog("Server-side annotated image loaded", "info");
    }

    // Restore UI state based on phase
    switch (state.phase) {
      case "idle":
        // Fresh start - show text request section
        showTextRequestSection = true;
        showMissingInfoSection = false;
        break;

      case "text-analysis":
        if (state.status === "loading") {
          // Still analyzing
          showTextRequestSection = true;
          showMissingInfoSection = false;
          isAnalyzing = true;
        } else if (state.status === "completed") {
          // Analysis complete, check if more info needed
          if (analysisResult?.needs_more_info && analysisResult?.missing_information?.length > 0) {
            showTextRequestSection = false;
            showMissingInfoSection = true;
          } else {
            showTextRequestSection = true;
            showMissingInfoSection = false;
          }
        } else if (state.status === "error") {
          // Show error
          error = state.errorMessage || "Analysis failed";
          showTextRequestSection = true;
          showMissingInfoSection = false;
        }
        break;

      case "url-discovery":
      case "data-saving":
        // User submitted answers, showing missing info section
        showTextRequestSection = false;
        showMissingInfoSection = true;
        if (state.status === "loading") {
          isSaving = true;
          isDataSaved = false;
        } else if (state.status === "completed") {
          isSaving = false;
          isDataSaved = true;
        } else if (state.status === "error") {
          isSaving = false;
          isDataSaved = false;
          error = state.errorMessage || "Data saving failed";
        }
        break;

      case "automation-ready":
        // Ready for automation - show start button
        showTextRequestSection = false;
        showMissingInfoSection = true;
        isSaving = false;
        isDataSaved = true;
        break;

      case "automation-running":
        // Automation running - show screenshot if available
        showTextRequestSection = false;
        showMissingInfoSection = true;
        isSaving = false;
        isDataSaved = true;
        break;

      default:
        addLog(`Unknown phase: ${state.phase}`, "warning");
        break;
    }

    addLog("State restored successfully", "success");
  }

  async function analyzeText(): Promise<void> {
    if (!textInput.trim()) {
      error = "Please enter a request";
      return;
    }

    try {
      isAnalyzing = true;
      error = null;

      addLog(`Sending analyze request: ${textInput}`, "info");

      const response = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "analyze",
        userRequest: textInput,
      });

      addLog("Received response from background", "info");

      if (!response.success) {
        throw new Error(response.error);
      }

      analysisResult = response.result;
      addLog("Analysis result received", "success");

      if (analysisResult.needs_more_info && analysisResult.missing_information?.length > 0) {
        showTextRequestSection = false;
        showMissingInfoSection = true;
        addLog("Additional information needed", "info");
      } else {
        addLog("No missing info needed", "info");
      }
    } catch (err: any) {
      error = err.message || "Failed to analyze request";
      addLog(`Analysis error: ${err.message}`, "error");
    } finally {
      isAnalyzing = false;
    }
  }

  async function saveDataAndPrepare(): Promise<void> {
    if (!analysisResult) return;

    try {
      isSaving = true;
      error = null;

      if (analysisResult?.needs_more_info && analysisResult?.missing_information?.length > 0) {
        const missingFields = analysisResult.missing_information
          .filter((field: any) => field.required && !answers[field.field_name]?.trim())
          .map((field: any) => field.field_name);

        if (missingFields.length > 0) {
          error = `Please fill in: ${missingFields.join(", ")}`;
          return;
        }

        const response = await chrome.runtime.sendMessage({
          type: "PROCESS_USER_SUBMISSION",
          userRequest: textInput,
          answers,
        });

        if (!response.success) {
          throw new Error(response.error);
        }

        isDataSaved = true;
        addLog("Data saved successfully", "success");
      }
    } catch (err: any) {
      error = err.message || "Failed to save data";
      addLog(`Save error: ${err.message}`, "error");
    } finally {
      isSaving = false;
    }
  }

  function resetForm(): void {
    textInput = "";
    answers = {};
    analysisResult = null;
    isAnalyzing = false;
    isSaving = false;
    isDataSaved = false;
    error = null;
    showTextRequestSection = true;
    showMissingInfoSection = false;
    addLog("Form reset", "info");
  }

  function toggleLogs(): void {
    showLogs = !showLogs;
  }

  function clearLogs(): void {
    logs = [];
    addLog("Logs cleared", "info");
  }

  async function startAutomation(): Promise<void> {
    try {
      if (!initialUrl) {
        throw new Error("Initial URL not found. Please complete the form first.");
      }

      addLog("Starting automation...", "info");

      // Get the active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab.id) {
        throw new Error("No active tab found");
      }

      // Initialize automation with tab ID - background will handle page load detection
      const initResponse = await chrome.runtime.sendMessage({
        type: "START_AUTOMATION",
        operation: "initialize",
        tabId: tab.id,
      });

      if (!initResponse.success) {
        throw new Error(initResponse.error || "Failed to initialize automation");
      }

      addLog("Automation initialized", "success");
      addLog(`Navigating to: ${initialUrl}`, "info");

      // Navigate to the initial URL - background will detect when it loads
      await chrome.tabs.update(tab.id, { url: initialUrl });
      addLog("Navigation started - page load will be detected automatically", "success");

      // Note: The popup will close after navigation, but background worker will continue
    } catch (err: any) {
      error = err.message || "Failed to start automation";
      addLog(`Automation start failed: ${err.message}`, "error");
    }
  }

  let testCaptureResult: string | null = null;

  async function testFrontendScreenCapture() {
    // Prevent concurrent captures
    if (ScreenshotService.isCapturingNow) {
      addLog("Frontend screenshot capture already in progress");
      return;
    }

    const captureDelay = 500; // ms

    let captureInfo: any | null = null;
    let debugInfo: any | null = null;
    let error: string | null = null;

    try {
      // Clear previous results
      testCaptureResult = null;
      captureInfo = null;
      debugInfo = null;
      error = null;

      addLog("🎯 Using frontend capture method");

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
        addLog // Pass our log function
      );

      // Store results
      testCaptureResult = ScreenshotService.toDataUrl(result.data, "png");
      captureInfo = result;

      // Create debug info if we have tab info
      if (tab.id) {
        debugInfo = ScreenshotService.createDebugInfo(tab, result);
      }
    } catch (err: any) {
      error = err.message;
      addLog(`❌ Frontend capture failed: ${error}`);
    }
  }
</script>

<div class="page">
  <div class="header">
    <div>
      <h1>Web Automation Request</h1>
      <p>Describe what you want to automate</p>
    </div>
    <button class="btn-log-toggle" on:click={toggleLogs}>
      {showLogs ? "Hide Logs" : "Show Logs"}
    </button>
    <button class="btn-log-toggle" on:click={testFrontendScreenCapture}> Test Frontend Screenshot </button>
  </div>

  <!-- testCaptureResult Display -->
  {#if testCaptureResult}
    <div class="screenshot-section">
      <h4>Current Page testCaptureResult</h4>
      <div class="screenshot-container">
        <img src={testCaptureResult} alt="Page screenshot" class="screenshot-image" />
      </div>
    </div>
  {/if}

  {#if showLogs}
    <div class="log-box">
      <div class="log-header">
        <span class="log-title">Activity Logs</span>
        <button class="btn-clear-logs" on:click={clearLogs}>Clear</button>
      </div>
      <div class="log-content">
        {#if logs.length === 0}
          <div class="log-empty">No logs yet</div>
        {:else}
          {#each logs as log}
            <div class="log-entry log-{log.type}">
              <span class="log-time">{log.timestamp}</span>
              <span class="log-message">{log.message}</span>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  {/if}

  {#if error}
    <div class="error">{error}</div>
  {/if}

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
    </div>
  {/if}

  {#if showMissingInfoSection}
    <div class="missing-info-section">
      <div class="missing-info-header">
        <h3>Additional Information Needed</h3>
        <p>Please provide these details:</p>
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

          <button type="button" class="btn secondary" on:click={resetForm}>Go Back</button>
        </div>
      </form>

      <!-- Screenshot Display -->
      {#if screenshotDataUrl}
        <div class="screenshot-section">
          <h4>Current Page Screenshot</h4>
          <div class="screenshot-container">
            <img src={screenshotDataUrl} alt="Page screenshot" class="screenshot-image" />
          </div>

          <!-- Server-Side Annotated Image (AI Detection Visualization) -->
          {#if annotatedImageUrl}
            <div class="annotated-section">
              <h4>🎯 AI Detection Preview (Server-Side)</h4>
              <p class="annotation-description">
                This shows where the AI detected the element on the server. Compare with browser annotations to verify coordinate accuracy.
              </p>
              <div class="screenshot-container annotated-container">
                <img src={annotatedImageUrl} alt="AI annotated detection" class="screenshot-image" />
              </div>

              {#if currentState?.data?.currentStep}
                <div class="step-details">
                  <strong>Planned Action:</strong> {currentState.data.currentStep.action.toUpperCase()}
                  {#if currentState.data.currentStep.element_description}
                    <br /><strong>Target:</strong> {currentState.data.currentStep.element_description}
                  {/if}
                  {#if currentState.data.currentStep.coordinates}
                    <br /><strong>Server Coordinates:</strong> ({currentState.data.currentStep.coordinates.x}, {currentState.data.currentStep.coordinates.y})
                  {/if}
                  {#if currentState.data.currentStep.reasoning}
                    <br /><strong>Reasoning:</strong> {currentState.data.currentStep.reasoning}
                  {/if}
                  <br /><strong>Confidence:</strong> {currentState.data.currentStep.confidence}
                </div>
              {/if}
            </div>
          {/if}

          <!-- Automation Status (shown when automation is running) -->
          {#if currentState?.phase === "automation-running" && !currentState?.data?.goalReached}
            <div class="automation-status-section">
              <p class="status-info">
                🤖 Automation running automatically...
                {#if currentState?.data?.automationSteps}
                  <br />Steps completed: {currentState.data.automationSteps.length}
                {/if}
              </p>
            </div>
          {/if}

          <!-- Goal Reached Message -->
          {#if currentState?.data?.goalReached}
            <div class="goal-reached">
              🎉 Goal Reached! Automation completed successfully.
            </div>
          {/if}

          <!-- Step History with Annotated Screenshots -->
          {#if currentState?.data?.automationSteps && currentState.data.automationSteps.length > 0}
            <div class="step-history-section">
              <h4>📜 Step History</h4>
              <p class="history-description">View all completed automation steps with their annotated screenshots</p>

              <div class="steps-list">
                {#each currentState.data.automationSteps as step, index}
                  <div class="step-card">
                    <div class="step-header">
                      <span class="step-number">Step {step.step_number}</span>
                      <span class="step-action {step.action}">{step.action.toUpperCase()}</span>
                      {#if step.status}
                        <span class="step-status {step.status}">{step.status}</span>
                      {/if}
                    </div>

                    <div class="step-content">
                      {#if step.element_description}
                        <div class="step-row">
                          <strong>Target:</strong> {step.element_description}
                        </div>
                      {/if}

                      {#if step.input_text}
                        <div class="step-row">
                          <strong>Text:</strong> "{step.input_text}"
                        </div>
                      {/if}

                      {#if step.coordinates}
                        <div class="step-row">
                          <strong>Coordinates:</strong> ({Math.round(step.coordinates.x)}, {Math.round(step.coordinates.y)})
                        </div>
                      {/if}

                      <div class="step-row">
                        <strong>Reasoning:</strong> {step.reasoning}
                      </div>

                      <div class="step-row">
                        <strong>Confidence:</strong> {step.confidence}
                      </div>

                      {#if step.executedAt}
                        <div class="step-row step-time">
                          <strong>Executed:</strong> {new Date(step.executedAt).toLocaleString()}
                        </div>
                      {/if}

                      <!-- Annotated Screenshot for this step -->
                      {#if step.annotatedImage}
                        <div class="step-screenshot">
                          <h5>Annotated Screenshot</h5>
                          <div class="screenshot-container">
                            <img src={step.annotatedImage} alt="Step {step.step_number} screenshot" class="screenshot-image" />
                          </div>
                        </div>
                      {/if}
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .page {
    padding: 20px;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    margin-bottom: 12px;
  }

  h1 {
    margin: 0 0 8px 0;
    font-size: 20px;
    color: #333;
  }

  p {
    margin: 0;
    color: #666;
    font-size: 14px;
  }

  .btn-log-toggle {
    padding: 6px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    font-size: 12px;
    cursor: pointer;
  }

  .log-box {
    background: #f5f5f5;
    border: 1px solid #ddd;
    border-radius: 4px;
    margin-bottom: 12px;
  }

  .log-header {
    display: flex;
    justify-content: space-between;
    padding: 8px 12px;
    border-bottom: 1px solid #ddd;
    background: #e9ecef;
  }

  .log-title {
    font-weight: 600;
    font-size: 13px;
  }

  .btn-clear-logs {
    padding: 2px 8px;
    border: 1px solid #ccc;
    border-radius: 3px;
    background: white;
    font-size: 11px;
    cursor: pointer;
  }

  .log-content {
    max-height: 150px;
    overflow-y: auto;
    padding: 8px;
    font-family: monospace;
    font-size: 11px;
  }

  .log-empty {
    text-align: center;
    color: #999;
    padding: 20px;
  }

  .log-entry {
    padding: 4px;
    margin-bottom: 2px;
  }

  .log-time {
    color: #666;
    margin-right: 8px;
  }

  .log-info {
    background: #e7f3ff;
  }
  .log-success {
    background: #d4edda;
  }
  .log-error {
    background: #f8d7da;
  }
  .log-warning {
    background: #fff3cd;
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
    margin: 0 0 16px 0;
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

  .screenshot-section {
    margin-top: 20px;
    padding-top: 20px;
    border-top: 1px solid #ddd;
  }

  .screenshot-section h4 {
    margin: 0 0 12px 0;
    font-size: 14px;
    color: #333;
    font-weight: 500;
  }

  .screenshot-container {
    border: 1px solid #ddd;
    border-radius: 4px;
    overflow: hidden;
    background: #f8f9fa;
    max-height: 400px;
    overflow-y: auto;
  }

  .screenshot-image {
    width: 100%;
    height: auto;
    display: block;
  }

  .automation-status-section {
    margin-top: 16px;
    padding: 16px;
    background: #e7f3ff;
    border: 2px solid #007bff;
    border-radius: 4px;
    text-align: center;
  }

  .status-info {
    margin: 0;
    font-size: 14px;
    color: #004085;
    font-weight: 500;
    line-height: 1.6;
  }

  .goal-reached {
    margin-top: 16px;
    padding: 16px;
    background: #d4edda;
    border: 1px solid #c3e6cb;
    border-radius: 4px;
    color: #155724;
    font-weight: 500;
    text-align: center;
  }

  .annotated-section {
    margin-top: 20px;
    padding: 16px;
    background: #fff3cd;
    border: 2px solid #ffc107;
    border-radius: 4px;
  }

  .annotated-section h4 {
    margin: 0 0 8px 0;
    color: #856404;
    font-size: 15px;
  }

  .annotation-description {
    margin: 0 0 12px 0;
    font-size: 13px;
    color: #856404;
    line-height: 1.4;
  }

  .annotated-container {
    border: 2px solid #ffc107;
  }

  .step-details {
    margin-top: 12px;
    padding: 12px;
    background: white;
    border: 1px solid #ffc107;
    border-radius: 4px;
    font-size: 13px;
    line-height: 1.8;
  }

  .step-details strong {
    color: #856404;
  }

  /* Step History Styles */
  .step-history-section {
    margin-top: 24px;
    padding: 20px;
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 8px;
  }

  .step-history-section h4 {
    margin: 0 0 8px 0;
    font-size: 16px;
    color: #212529;
    font-weight: 600;
  }

  .history-description {
    margin: 0 0 16px 0;
    font-size: 13px;
    color: #6c757d;
  }

  .steps-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .step-card {
    background: white;
    border: 1px solid #dee2e6;
    border-radius: 6px;
    overflow: hidden;
  }

  .step-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    background: #e9ecef;
    border-bottom: 1px solid #dee2e6;
  }

  .step-number {
    font-weight: 600;
    font-size: 14px;
    color: #495057;
  }

  .step-action {
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
  }

  .step-action.click {
    background: #d4edda;
    color: #155724;
  }

  .step-action.type {
    background: #fff3cd;
    color: #856404;
  }

  .step-action.scroll {
    background: #d1ecf1;
    color: #0c5460;
  }

  .step-action.wait {
    background: #e2e3e5;
    color: #383d41;
  }

  .step-action.done {
    background: #c3e6cb;
    color: #155724;
  }

  .step-status {
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    margin-left: auto;
  }

  .step-status.completed {
    background: #d4edda;
    color: #155724;
  }

  .step-status.failed {
    background: #f8d7da;
    color: #721c24;
  }

  .step-content {
    padding: 16px;
  }

  .step-row {
    margin-bottom: 8px;
    font-size: 13px;
    line-height: 1.6;
  }

  .step-row strong {
    color: #495057;
    margin-right: 4px;
  }

  .step-time {
    color: #6c757d;
    font-size: 12px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #e9ecef;
  }

  .step-screenshot {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #e9ecef;
  }

  .step-screenshot h5 {
    margin: 0 0 8px 0;
    font-size: 13px;
    font-weight: 600;
    color: #495057;
  }
</style>
