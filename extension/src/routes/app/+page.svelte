<script lang="ts">
  import { onMount } from "svelte";

  let text: string = "";
  let missingInfo: any = null;
  let answers: { [key: string]: string } = {};
  let automationSteps: any[] = [];
  let requests: any[] = [];
  let showRequests: boolean = false;
  let loadingRequests: boolean = false;
  let loadingRequestSubmit: boolean = false;
  let loadingMissingInfoSubmit: boolean = false;
  let showSteps: boolean = false;
  let currentStatus: string = "";
  let selectedRequest: any = null;
  let loadingPlan: boolean = false;
  
  // Execution state management
  let executionMode: boolean = false;
  let currentStepIndex: number = 0;
  let originalSteps: any[] = [];
  let currentStepAnalysis: any = null;
  let isAnalyzingStep: boolean = false;
  let executionHistory: any[] = [];
  let additionalContext: any = {}; // Store additional info for validation

  // Storage keys
  const STORAGE_KEYS = {
    CURRENT_REQUEST: "currentRequest",
    REQUEST_STATE: "requestState",
  };

  // Initialize component - restore state from storage
  async function initializeComponent() {
    try {
      const result = await chrome.storage.local.get([STORAGE_KEYS.CURRENT_REQUEST, STORAGE_KEYS.REQUEST_STATE]);

      if (result[STORAGE_KEYS.CURRENT_REQUEST]) {
        const currentRequest = result[STORAGE_KEYS.CURRENT_REQUEST];
        text = currentRequest.text || "";
        missingInfo = currentRequest.missingInfo || null;
        answers = currentRequest.answers || {};
        automationSteps = currentRequest.automationSteps || [];
        showSteps = currentRequest.showSteps || false;
        showRequests = currentRequest.showRequests || false;
        selectedRequest = currentRequest.selectedRequest || null;
        currentStatus = currentRequest.currentStatus || "";
        loadingPlan = currentRequest.loadingPlan || false;

        // Restore execution state
        executionMode = currentRequest.executionMode || false;
        currentStepIndex = currentRequest.currentStepIndex || 0;
        originalSteps = currentRequest.originalSteps || [];
        currentStepAnalysis = currentRequest.currentStepAnalysis || null;
        isAnalyzingStep = currentRequest.isAnalyzingStep || false;
        executionHistory = currentRequest.executionHistory || [];
        additionalContext = currentRequest.additionalContext || {};

        console.log("Restored request state:", currentRequest);
        console.log("Restored execution state:", {
          executionMode,
          currentStepIndex,
          historyCount: executionHistory.length
        });

        // Handle interrupted loading state
        if (loadingPlan && selectedRequest) {
          // We were loading a plan but popup was closed, retry the operation
          console.log("Detected interrupted plan loading, retrying...");
          currentStatus = "Resuming plan generation...";
          retryPlanLoading(selectedRequest);
        }
      }

      const requestState = result[STORAGE_KEYS.REQUEST_STATE];
      if (requestState) {
        // Handle ongoing requests
        if (requestState.status === "analyzing") {
          loadingRequestSubmit = true;
          currentStatus = "Analyzing your request...";
        } else if (requestState.status === "planning") {
          loadingRequestSubmit = true;
          currentStatus = "Generating automation plan...";
        } else if (requestState.status === "needs_info") {
          currentStatus = "Additional information needed";
        } else if (requestState.status === "ready") {
          currentStatus = "Automation plan ready!";
        } else if (requestState.status === "completed") {
          currentStatus = "Request completed";
        } else if (requestState.status === "error") {
          currentStatus = `Error: ${requestState.error}`;
        }
      }
    } catch (error) {
      console.error("Error initializing component:", error);
    }
  }

  // Save current state to storage
  async function saveState() {
    try {
      await chrome.storage.local.set({
        [STORAGE_KEYS.CURRENT_REQUEST]: {
          text,
          missingInfo,
          answers,
          automationSteps,
          showSteps,
          showRequests,
          selectedRequest,
          currentStatus,
          loadingPlan,
          // Execution state
          executionMode,
          currentStepIndex,
          originalSteps,
          currentStepAnalysis,
          isAnalyzingStep,
          executionHistory,
          additionalContext,
          timestamp: Date.now(),
        },
      });
    } catch (error) {
      console.error("Error saving state:", error);
    }
  }

  // Initialize when component mounts
  onMount(async () => {
    // Save current route for persistence
    try {
      await chrome.storage.local.set({ lastVisitedRoute: "/app" });
    } catch (error) {
      console.error("Error saving route:", error);
    }

    // Initialize component state
    initializeComponent();
  });

  // Listen for storage changes to update UI
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local") {
      if (changes[STORAGE_KEYS.CURRENT_REQUEST]) {
        const newRequest = changes[STORAGE_KEYS.CURRENT_REQUEST].newValue;
        if (newRequest) {
          text = newRequest.text || text;
          missingInfo = newRequest.missingInfo || null;
          answers = newRequest.answers || {};
          automationSteps = newRequest.automationSteps || [];
          showSteps = newRequest.showSteps || false;
          showRequests = newRequest.showRequests || false;
          selectedRequest = newRequest.selectedRequest || null;
          currentStatus = newRequest.currentStatus || "";
          loadingPlan = newRequest.loadingPlan || false;

          // Update execution state if present
          if (newRequest.executionMode !== undefined) {
            executionMode = newRequest.executionMode;
            currentStepIndex = newRequest.currentStepIndex || 0;
            originalSteps = newRequest.originalSteps || [];
            currentStepAnalysis = newRequest.currentStepAnalysis || null;
            isAnalyzingStep = newRequest.isAnalyzingStep || false;
            executionHistory = newRequest.executionHistory || [];
            additionalContext = newRequest.additionalContext || {};
          }
        }
      }

      if (changes[STORAGE_KEYS.REQUEST_STATE]) {
        const newState = changes[STORAGE_KEYS.REQUEST_STATE].newValue;
        if (newState?.status === "completed") {
          loadingRequestSubmit = false;
          loadingMissingInfoSubmit = false;
          currentStatus = "Analysis completed!";
        } else if (newState?.status === "ready") {
          loadingRequestSubmit = false;
          loadingMissingInfoSubmit = false;
          currentStatus = "Plan ready!";
        } else if (newState?.status === "error") {
          loadingRequestSubmit = false;
          loadingMissingInfoSubmit = false;
          currentStatus = `Error: ${newState.error}`;
        }
      }
    }
  });

  async function handleSubmit() {
    if (!text.trim()) {
      alert("Please enter a request.");
      return;
    }

    loadingRequestSubmit = true;
    currentStatus = "Analyzing your request...";

    try {
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: { status: "analyzing", timestamp: Date.now() },
      });
      await saveState();

      // Step 1: Analyze the request to check for missing information
      const analysisResponse = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "analyze",
        userRequest: text,
      });

      if (!analysisResponse.success) {
        throw new Error(analysisResponse.error);
      }

      const analysisResult = analysisResponse.result;

      if (analysisResult.needs_more_info) {
        // Show missing information form
        missingInfo = analysisResult;
        currentStatus = "Additional information needed";

        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: "needs_info", timestamp: Date.now() },
        });
        await saveState();
      } else {
        // Proceed directly to plan generation
        currentStatus = "Generating automation plan...";

        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: "planning", timestamp: Date.now() },
        });

        const planResponse = await chrome.runtime.sendMessage({
          type: "TEXT_REQUEST",
          operation: "plan-enhanced",
          userRequest: text,
          additionalInfo: {},
        });

        if (!planResponse.success) {
          throw new Error(planResponse.error);
        }

        const planData = planResponse.result;
        automationSteps = planData.steps || [];
        showSteps = true;
        additionalContext = {}; // No additional context for direct plan generation

        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: "ready", timestamp: Date.now() },
        });
        await saveState();
      }
    } catch (error) {
      console.error("Error analyzing request:", error);
      alert("Failed to analyze request. Please try again.");
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: {
          status: "error",
          error: error instanceof Error ? error.message : String(error),
          timestamp: Date.now(),
        },
      });
    } finally {
      loadingRequestSubmit = false;
      await chrome.storage.local.remove([STORAGE_KEYS.REQUEST_STATE]);
    }
  }

  async function handleMissingInfoSubmit() {
    // Validate required fields
    const requiredFields = missingInfo?.missing_information?.filter((field: any) => field.required) || [];

    for (const field of requiredFields) {
      if (!answers[field.field_name] || !answers[field.field_name].trim()) {
        alert(`Please provide ${field.field_name}`);
        return;
      }
    }

    loadingMissingInfoSubmit = true;
    currentStatus = "Generating enhanced automation plan...";

    try {
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: { status: "planning", timestamp: Date.now() },
      });
      await saveState();

      const response = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "plan-enhanced",
        userRequest: text,
        additionalInfo: answers,
      });

      if (!response.success) {
        throw new Error(response.error);
      }

      const planData = response.result;
      automationSteps = planData.steps || [];
      showSteps = true;
      missingInfo = null;
      additionalContext = answers; // Store the additional context from missing info form

      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: { status: "ready", timestamp: Date.now() },
      });
      await saveState();
    } catch (error) {
      console.error("Error generating plan:", error);
      alert("Failed to generate automation plan. Please try again.");
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: {
          status: "error",
          error: error instanceof Error ? error.message : String(error),
          timestamp: Date.now(),
        },
      });
    } finally {
      loadingMissingInfoSubmit = false;
      await chrome.storage.local.remove([STORAGE_KEYS.REQUEST_STATE]);
    }
  }

  async function fetchRequests() {
    loadingRequests = true;
    try {
      const response = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "get-requests",
      });

      if (response.success) {
        requests = response.result || [];
        showRequests = true;
      } else {
        throw new Error(response.error);
      }
    } catch (error) {
      console.error("Error fetching requests:", error);
      alert("Failed to fetch requests. Please try again.");
    } finally {
      loadingRequests = false;
    }
  }

  async function retryPlanLoading(request: any) {
    // This is called when we detect an interrupted loading state
    console.log("Retrying plan loading for:", request);
    await viewRequestPlan(request);
  }

  async function viewRequestPlan(request: any) {
    console.log("ss");
    loadingPlan = true;
    selectedRequest = request;
    currentStatus = "Loading automation plan...";

    // Save state immediately so we can recover if popup closes
    await saveState();

    try {
      // Fetch complete request details with cached automation steps
      const requestResponse = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "get-request-by-id",
        requestId: request.id,
      });

      console.log("requestResponse:", requestResponse);

      if (!requestResponse.success) {
        throw new Error(requestResponse.error);
      }

      const requestData = requestResponse.result;

      // Set up the view to show this request's plan
      text = requestData.user_request;
      automationSteps = requestData.automation_steps || [];
      showSteps = true;
      showRequests = false;
      selectedRequest = requestData;
      currentStatus = "Plan loaded from previous request";
      additionalContext = requestData.additional_info || {}; // Load stored additional info

      // Save the state so it persists on refresh
      await saveState();
    } catch (error) {
      console.error("Error loading plan:", error);
      alert("Failed to load automation plan. Please try again.");
    } finally {
      loadingPlan = false;
      // Save state to clear the loading flag
      await saveState();
    }
  }

  async function backToRequests() {
    showSteps = false;
    showRequests = true;
    selectedRequest = null;
    currentStatus = "";

    // Save the state so it persists on refresh
    await saveState();
  }

  async function startNewRequest() {
    // Clear all state for a fresh start
    text = "";
    missingInfo = null;
    answers = {};
    automationSteps = [];
    showSteps = false;
    showRequests = false;
    currentStatus = "";
    selectedRequest = null;

    // Save the cleared state
    await saveState();
  }

  // Execution functions
  async function startExecution() {
    if (automationSteps.length === 0) {
      alert("No automation steps to execute");
      return;
    }

    try {
      // Initialize execution state
      executionMode = true;
      originalSteps = [...automationSteps];
      currentStepIndex = 0;
      executionHistory = [];
      currentStepAnalysis = null;

      currentStatus = "Execution started - analyzing first step";
      console.log("✅ Execution started");

      // Save execution state
      await saveState();

      // Start analyzing the first step
      await analyzeCurrentStep();
      
    } catch (error) {
      console.error("Error starting execution:", error);
      alert("Failed to start execution. Please try again.");
    }
  }

  async function analyzeCurrentStep() {
    if (currentStepIndex >= originalSteps.length) {
      currentStatus = "All steps completed!";
      executionMode = false;
      return;
    }

    isAnalyzingStep = true;
    currentStatus = `Analyzing step ${currentStepIndex + 1} of ${originalSteps.length}`;
    
    try {
      // Get current step
      const currentStep = originalSteps[currentStepIndex];
      
      // Capture real screenshot
      currentStatus = `Capturing screenshot for step ${currentStepIndex + 1}`;
      console.log("📸 Capturing screenshot...");
      
      const screenshotResponse = await chrome.runtime.sendMessage({
        type: "CAPTURE_SCREENSHOT"
      });

      if (!screenshotResponse.success) {
        throw new Error(`Screenshot capture failed: ${screenshotResponse.error}`);
      }

      const { screenshot_base64, page_context } = screenshotResponse.result;
      
      console.log("✅ Screenshot captured successfully");
      console.log(`📊 Screenshot size: ${Math.round(screenshot_base64.length / 1024)}KB`);
      console.log("📄 Page context:", page_context);

      currentStatus = `Analyzing step ${currentStepIndex + 1} with AI`;

      // Validate automation plan with AI using real screenshot
      const validationResponse = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "validate-plan",
        automationPlan: originalSteps,
        completedSteps: executionHistory,
        fullScreenshotBase64: screenshot_base64,
        pageContext: page_context,
        userRequest: text || "Complete the automation task", // Pass original user request
        additionalInfo: additionalContext, // Include user preferences and additional info
      });

      if (!validationResponse.success) {
        throw new Error(validationResponse.error);
      }

      const validation = validationResponse.result;
      currentStepAnalysis = validation;

      // Update the automation plan with AI's validated version
      const updatedPlan = validation.updated_plan;
      if (updatedPlan && updatedPlan.remaining_steps) {
        // Update remaining steps with AI's refined plan
        const newRemainingSteps = updatedPlan.remaining_steps;
        originalSteps.splice(executionHistory.length, originalSteps.length - executionHistory.length, ...newRemainingSteps);
      }

      const planStatus = validation.plan_status || "unknown";
      const confidence = validation.confidence || 0;
      
      currentStatus = `Plan ${planStatus} (${Math.round(confidence * 100)}% confidence)`;
      console.log("🤖 Plan validation:", validation);

      // Save state after analysis
      await saveState();

    } catch (error) {
      console.error("Error analyzing step:", error);
      currentStatus = `Error analyzing step ${currentStepIndex + 1}`;
      alert("Failed to analyze step. Please try again.");
    } finally {
      isAnalyzingStep = false;
      // Save state even if there was an error
      await saveState();
    }
  }

  async function markStepCompleted() {
    if (currentStepIndex >= originalSteps.length) return;

    try {
      const currentStep = originalSteps[currentStepIndex];
      
      // Mark step as completed
      const completionResponse = await chrome.runtime.sendMessage({
        type: "TEXT_REQUEST",
        operation: "mark-step-completed",
        stepNumber: currentStepIndex + 1,
        stepData: currentStep,
        executionNotes: `Step completed manually. AI validation: ${currentStepAnalysis?.plan_status || 'unknown'}`
      });

      if (!completionResponse.success) {
        throw new Error(completionResponse.error);
      }

      // Add current step to history
      executionHistory.push({
        stepIndex: currentStepIndex,
        originalStep: currentStep,
        analysis: currentStepAnalysis,
        timestamp: new Date().toISOString(),
        completionData: completionResponse.result
      });

      currentStepIndex++;

      if (currentStepIndex >= originalSteps.length) {
        currentStatus = "🎉 All steps completed!";
        executionMode = false;
        console.log("✅ Execution completed");
        // Save final state
        await saveState();
      } else {
        currentStatus = `Moving to step ${currentStepIndex + 1}`;
        // Save state before moving to next step
        await saveState();
        // Validate the next step
        await analyzeCurrentStep();
      }

    } catch (error) {
      console.error("Error marking step as completed:", error);
      alert("Failed to mark step as completed. Please try again.");
    }
  }

  async function autoExecuteStep() {
    if (!currentStepAnalysis) {
      alert("No step analysis available. Please validate the plan first.");
      return;
    }

    try {
      currentStatus = `Auto-executing step ${currentStepIndex + 1}`;
      console.log("🤖 Starting auto-execution...");

      const updatedPlan = currentStepAnalysis.updated_plan;
      const nextStep = updatedPlan?.remaining_steps?.[0];
      
      if (!nextStep) {
        alert("No next step available to execute.");
        return;
      }

      // Execute based on step action
      if (nextStep.action === "navigate") {
        // Auto-navigate to URL using the dedicated url field
        const navigationResponse = await chrome.runtime.sendMessage({
          type: "AUTO_NAVIGATE",
          url: nextStep.url || nextStep.target || nextStep.value
        });

        if (!navigationResponse.success) {
          throw new Error(navigationResponse.error);
        }

        console.log("✅ Auto-navigation completed:", navigationResponse.result);
        currentStatus = `Auto-executed: Navigate to ${nextStep.url || nextStep.target}`;
        
      } else if (nextStep.action === "click") {
        // Auto-click element
        const coordinates = nextStep.coordinates;
        
        if (!coordinates || !coordinates.x || !coordinates.y) {
          throw new Error("No valid coordinates provided by AI for clicking");
        }

        const clickResponse = await chrome.runtime.sendMessage({
          type: "AUTO_CLICK",
          coordinates: coordinates,
          target: nextStep.target
        });

        if (!clickResponse.success) {
          throw new Error(clickResponse.error);
        }

        console.log("✅ Auto-click completed:", clickResponse.result);
        currentStatus = `Auto-executed: Clicked ${nextStep.target}`;
        
      } else {
        throw new Error(`Auto-execution not supported for action: ${nextStep.action}`);
      }

      // Wait a moment then automatically mark as completed
      setTimeout(async () => {
        await markStepCompleted();
      }, 2000);

    } catch (error) {
      console.error("Error in auto-execution:", error);
      currentStatus = `Auto-execution failed: ${error.message}`;
      alert(`Auto-execution failed: ${error.message}`);
    }
  }

  async function previewClick() {
    if (!currentStepAnalysis) {
      alert("No step analysis available. Please validate the plan first.");
      return;
    }

    try {
      const updatedPlan = currentStepAnalysis.updated_plan;
      const nextStep = updatedPlan?.remaining_steps?.[0];
      
      if (!nextStep) {
        alert("No next step available to preview.");
        return;
      }

      if (nextStep.action !== "click") {
        alert(`Preview is only available for click actions. Current action is: ${nextStep.action}`);
        return;
      }

      const coordinates = nextStep.coordinates;
      
      if (!coordinates || !coordinates.x || !coordinates.y) {
        alert("No valid coordinates available for preview");
        return;
      }

      currentStatus = `Previewing click at (${coordinates.x}, ${coordinates.y})`;
      console.log("👁️ Starting click preview...");
      console.log("🎯 AI provided coordinates:", coordinates);
      console.log("🎯 Target element description:", nextStep.target);
      console.log("📝 Full step details:", nextStep);

      const previewResponse = await chrome.runtime.sendMessage({
        type: "PREVIEW_CLICK",
        coordinates: coordinates,
        target: nextStep.target
      });

      if (!previewResponse.success) {
        throw new Error(previewResponse.error);
      }

      console.log("✅ Click preview completed:", previewResponse.result);
      currentStatus = `Preview: ${previewResponse.result.message}`;

    } catch (error) {
      console.error("Error in click preview:", error);
      currentStatus = `Preview failed: ${error.message}`;
      alert(`Click preview failed: ${error.message}`);
    }
  }

  async function stopExecution() {
    executionMode = false;
    currentStepIndex = 0;
    currentStepAnalysis = null;
    isAnalyzingStep = false;
    currentStatus = "Execution stopped";
    
    // Save state after stopping execution
    await saveState();
  }
</script>

<div class="container">
  <h2>Web Automation Assistant</h2>

  {#if currentStatus}
    <div class="status-indicator">
      <span class="status-text">{currentStatus}</span>
    </div>
  {/if}

  {#if !missingInfo && !showRequests && !showSteps}
    <div class="main-actions">
      <form on:submit|preventDefault={handleSubmit}>
        <textarea
          bind:value={text}
          placeholder="Describe what you want to do on the web (e.g., 'Find and book a flight from NYC to LA for next week')"
          disabled={loadingRequestSubmit}
          rows="3"
        ></textarea>
        <button type="submit" disabled={loadingRequestSubmit || !text.trim()}>
          {loadingRequestSubmit ? "Analyzing..." : "Analyze Request"}
        </button>
      </form>
      <button type="button" class="secondary-btn" on:click={fetchRequests} disabled={loadingRequestSubmit}>
        View Previous Requests
      </button>
    </div>
  {:else if showRequests}
    <div class="requests-container">
      <div class="requests-header">
        <h3>Previous Requests</h3>
        <div class="button-group">
          <button type="button" on:click={fetchRequests} disabled={loadingRequests}>
            {loadingRequests ? "Loading..." : "Refresh"}
          </button>
          <button type="button" on:click={startNewRequest} disabled={loadingRequests}> New Request </button>
        </div>
      </div>

      {#if loadingRequests}
        <div class="loading-state">
          <p>Loading requests...</p>
        </div>
      {:else if requests.length === 0}
        <div class="no-requests">
          <p>No requests found.</p>
          <p class="subtitle">Your automation requests will appear here.</p>
        </div>
      {:else}
        <div class="requests-list">
          {#each requests as request}
            <div class="request-item">
              <div class="request-content">
                <p class="request-text">{request.user_request}</p>
                <div class="request-meta">
                  <span class="timestamp">{new Date(request.created_at).toLocaleDateString()}</span>
                  <span class="type-badge">{request.request_type}</span>
                </div>
              </div>
              <div class="request-actions">
                <button
                  type="button"
                  class="view-plan-btn"
                  on:click={() => viewRequestPlan(request)}
                  disabled={loadingPlan}
                >
                  {loadingPlan ? "Loading..." : "View Plan"}
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {:else if missingInfo && missingInfo.needs_more_info}
    <div class="missing-info-container">
      <div class="missing-info-header">
        <h3>Additional Information Needed</h3>
        <p class="subtitle">Please provide the following details to create your automation:</p>
      </div>

      <form on:submit|preventDefault={handleMissingInfoSubmit}>
        <div class="info-fields">
          {#each missingInfo.missing_information as field}
            <div class="field-group">
              <label for={field.field_name}>
                {field.question}
                {#if field.required}
                  <span class="required">*</span>
                {/if}
              </label>
              <input
                id={field.field_name}
                type="text"
                bind:value={answers[field.field_name]}
                disabled={loadingMissingInfoSubmit}
                required={field.required}
              />
            </div>
          {/each}
        </div>

        <div class="button-group">
          <button type="submit" disabled={loadingMissingInfoSubmit}>
            {loadingMissingInfoSubmit ? "Creating Plan..." : "Generate Automation Plan"}
          </button>
          <button type="button" on:click={startNewRequest} disabled={loadingMissingInfoSubmit}> Start Over </button>
        </div>
      </form>
    </div>
  {:else if showSteps}
    <div class="steps-container">
      <div class="steps-header">
        <h3>Automation Plan</h3>
        <div class="button-group">
          {#if selectedRequest}
            <button type="button" on:click={backToRequests} class="secondary-btn"> Back to Requests </button>
          {/if}
          <button type="button" on:click={startNewRequest}> New Request </button>
        </div>
      </div>

      <div class="original-request">
        <h4>Original Request:</h4>
        <p>"{text}"</p>
      </div>

      <div class="steps-list">
        <h4>Steps:</h4>
        {#each automationSteps as step, index}
          <div class="step-item">
            <div class="step-number">{index + 1}</div>
            <div class="step-content">
              <div class="step-action">{step.action}</div>
              <div class="step-target">Target: {step.target}</div>
              {#if step.value}
                <div class="step-value">Value: {step.value}</div>
              {/if}
              <div class="step-description">{step.description}</div>
            </div>
          </div>
        {/each}
      </div>

      {#if !executionMode}
        <div class="plan-notice">
          <p>✨ Your automation plan is ready! This shows the steps that would be executed to complete your request.</p>
          <button type="button" class="execute-btn" on:click={startExecution}>
            🚀 Start Execution
          </button>
        </div>
      {:else}
        <div class="execution-container">
          <div class="execution-header">
            <h4>Executing Step {currentStepIndex + 1} of {originalSteps.length}</h4>
            <div class="execution-controls">
              <button type="button" class="stop-btn" on:click={stopExecution}>
                ⏹️ Stop
              </button>
            </div>
          </div>

          <div class="current-step-analysis">
            <div class="step-comparison">
              <div class="original-step">
                <h5>Original Step:</h5>
                <div class="step-detail">
                  <strong>{originalSteps[currentStepIndex]?.action}</strong>
                  <p>Target: {originalSteps[currentStepIndex]?.target}</p>
                  <p>{originalSteps[currentStepIndex]?.description}</p>
                </div>
              </div>

              {#if currentStepAnalysis}
                <div class="refined-step">
                  <h5>AI-Validated Next Step:</h5>
                  <div class="step-detail">
                    {#if currentStepAnalysis.updated_plan?.remaining_steps?.[0]}
                      {@const nextStep = currentStepAnalysis.updated_plan.remaining_steps[0]}
                      <strong>{nextStep.action}</strong>
                      <p>Target: {nextStep.target}</p>
                      <p>{nextStep.description}</p>
                      {#if nextStep.coordinates && nextStep.coordinates.x > 0}
                        <p>Coordinates: ({nextStep.coordinates.x}, {nextStep.coordinates.y})</p>
                      {/if}
                    {:else}
                      <strong>No next step available</strong>
                      <p>Plan validation in progress or completed</p>
                    {/if}
                    {#if currentStepAnalysis.confidence}
                      <div class="confidence-bar">
                        <span>Confidence: {Math.round(currentStepAnalysis.confidence * 100)}%</span>
                        <div class="bar">
                          <div class="fill" style="width: {currentStepAnalysis.confidence * 100}%"></div>
                        </div>
                      </div>
                    {/if}
                  </div>
                </div>
              {/if}
            </div>

            {#if isAnalyzingStep}
              <div class="analyzing-status">
                <p>🔍 Analyzing current page state...</p>
              </div>
            {:else if currentStepAnalysis}
              <div class="analysis-results">
                <div class="plan-validation">
                  <h6>AI Plan Validation:</h6>
                  <div class="validation-item">
                    <strong>Status:</strong> <span class="validation-value">{currentStepAnalysis.plan_status}</span>
                  </div>
                  <div class="validation-item">
                    <strong>Changes:</strong> <span class="validation-value">{currentStepAnalysis.plan_changes}</span>
                  </div>
                  <div class="validation-item">
                    <strong>Next Action:</strong> <span class="validation-value">{currentStepAnalysis.next_action_guidance}</span>
                  </div>
                </div>
                
                <div class="execution-actions">
                  <button type="button" class="preview-btn" on:click={previewClick}>
                    👁️ Preview Click
                  </button>
                  <button type="button" class="auto-execute-btn" on:click={autoExecuteStep}>
                    🤖 Auto Execute
                  </button>
                  <button type="button" class="next-btn" on:click={markStepCompleted}>
                    ✅ Mark as Completed
                  </button>
                  <button type="button" class="reanalyze-btn" on:click={analyzeCurrentStep}>
                    🔄 Re-validate Plan
                  </button>
                </div>
              </div>
            {/if}
          </div>

          {#if executionHistory.length > 0}
            <div class="execution-history">
              <h5>Completed Steps ({executionHistory.length}):</h5>
              <div class="history-list">
                {#each executionHistory as historyItem, index}
                  <div class="history-item">
                    <span class="step-number">{historyItem.stepIndex + 1}</span>
                    <span class="step-summary">{historyItem.originalStep.action} - {historyItem.originalStep.target}</span>
                    <span class="confidence-mini">{Math.round(historyItem.analysis.confidence * 100)}%</span>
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
  .container {
    width: 400px;
    max-width: 400px;
    padding: 20px;
    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    background: #f8f9fa;
    min-height: 500px;
  }

  h2 {
    text-align: center;
    color: #2c3e50;
    margin-bottom: 20px;
    font-size: 24px;
  }

  .status-indicator {
    background: #e3f2fd;
    border: 1px solid #90caf9;
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 20px;
    text-align: center;
  }

  .status-text {
    color: #1565c0;
    font-weight: 500;
  }

  .main-actions {
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  textarea {
    width: 100%;
    min-height: 80px;
    padding: 12px;
    border: 2px solid #e0e0e0;
    border-radius: 8px;
    font-size: 14px;
    font-family: inherit;
    resize: vertical;
    box-sizing: border-box;
  }

  textarea:focus {
    border-color: #2196f3;
    outline: none;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
  }

  button {
    padding: 12px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
  }

  button[type="submit"] {
    background: #2196f3;
    color: white;
  }

  button[type="submit"]:hover:not(:disabled) {
    background: #1976d2;
  }

  button[type="submit"]:disabled {
    background: #bdbdbd;
    cursor: not-allowed;
  }

  .secondary-btn {
    background: #f5f5f5;
    color: #424242;
    border: 1px solid #e0e0e0;
  }

  .secondary-btn:hover:not(:disabled) {
    background: #eeeeee;
  }

  .requests-container,
  .missing-info-container,
  .steps-container {
    max-width: 100%;
  }

  .requests-header,
  .steps-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
  }

  h3,
  h4 {
    margin: 0;
    color: #2c3e50;
  }

  .button-group {
    display: flex;
    gap: 10px;
  }

  .loading-state,
  .no-requests {
    text-align: center;
    padding: 40px 20px;
    color: #6c757d;
  }

  .requests-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .request-item {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }

  .request-content {
    flex: 1;
    min-width: 0;
  }

  .request-actions {
    flex-shrink: 0;
  }

  .request-text {
    font-weight: 500;
    color: #2c3e50;
    margin-bottom: 8px;
  }

  .request-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
  }

  .timestamp {
    color: #6c757d;
  }

  .type-badge {
    background: #e3f2fd;
    color: #1565c0;
    padding: 4px 8px;
    border-radius: 4px;
    font-weight: 500;
  }

  .missing-info-header {
    margin-bottom: 20px;
  }

  .subtitle {
    color: #6c757d;
    font-size: 14px;
    margin-top: 8px;
  }

  .info-fields {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: 20px;
  }

  .field-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  label {
    font-weight: 500;
    color: #2c3e50;
    font-size: 14px;
  }

  .required {
    color: #f44336;
  }

  input {
    padding: 10px;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 14px;
  }

  input:focus {
    border-color: #2196f3;
    outline: none;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
  }

  .original-request {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 20px;
  }

  .original-request h4 {
    margin-bottom: 8px;
    color: #495057;
  }

  .original-request p {
    margin: 0;
    color: #2c3e50;
    font-style: italic;
  }

  .steps-list {
    margin-bottom: 20px;
  }

  .steps-list h4 {
    margin-bottom: 16px;
  }

  .step-item {
    display: flex;
    gap: 12px;
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 12px;
  }

  .step-number {
    background: #2196f3;
    color: white;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 600;
    flex-shrink: 0;
  }

  .step-content {
    flex: 1;
  }

  .step-action {
    font-weight: 600;
    color: #2c3e50;
    margin-bottom: 4px;
    text-transform: uppercase;
    font-size: 12px;
    letter-spacing: 0.5px;
  }

  .step-target,
  .step-value {
    color: #495057;
    font-size: 13px;
    margin-bottom: 2px;
  }

  .step-description {
    color: #6c757d;
    font-size: 13px;
    font-style: italic;
  }

  .plan-notice {
    background: linear-gradient(135deg, #e8f5e8 0%, #f0f8f0 100%);
    border: 1px solid #c8e6c9;
    border-radius: 8px;
    padding: 16px;
    text-align: center;
  }

  .plan-notice p {
    margin: 0 0 12px 0;
    color: #2e7d32;
    font-weight: 500;
  }

  .execute-btn {
    background: #4caf50;
    color: white;
    padding: 12px 24px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
  }

  .execute-btn:hover:not(:disabled) {
    background: #45a049;
  }

  .execution-container {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 16px;
    margin-top: 20px;
  }

  .execution-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    padding-bottom: 12px;
    border-bottom: 1px solid #e9ecef;
  }

  .execution-header h4 {
    margin: 0;
    color: #495057;
  }

  .stop-btn {
    background: #dc3545;
    color: white;
    padding: 6px 12px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
  }

  .stop-btn:hover:not(:disabled) {
    background: #c82333;
  }

  .step-comparison {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 16px;
  }

  .original-step,
  .refined-step {
    background: white;
    border: 1px solid #e9ecef;
    border-radius: 6px;
    padding: 12px;
  }

  .refined-step {
    background: #f0f8f0;
    border-color: #c8e6c9;
  }

  .step-comparison h5 {
    margin: 0 0 8px 0;
    font-size: 12px;
    text-transform: uppercase;
    color: #6c757d;
  }

  .step-detail strong {
    color: #2c3e50;
    font-size: 14px;
  }

  .step-detail p {
    margin: 4px 0;
    font-size: 12px;
    color: #495057;
  }

  .confidence-bar {
    margin-top: 8px;
  }

  .confidence-bar span {
    font-size: 11px;
    color: #495057;
  }

  .bar {
    background: #e9ecef;
    height: 6px;
    border-radius: 3px;
    margin-top: 4px;
    overflow: hidden;
  }

  .fill {
    background: linear-gradient(90deg, #dc3545 0%, #ffc107 50%, #28a745 100%);
    height: 100%;
    transition: width 0.3s ease;
  }

  .analyzing-status {
    background: #e3f2fd;
    border: 1px solid #90caf9;
    border-radius: 6px;
    padding: 12px;
    text-align: center;
    color: #1565c0;
  }

  .analysis-results {
    background: white;
    border: 1px solid #e9ecef;
    border-radius: 6px;
    padding: 12px;
  }

  .plan-validation {
    background: #e8f5e8;
    border: 1px solid #c8e6c9;
    border-radius: 6px;
    padding: 12px;
    margin-bottom: 12px;
  }

  .plan-validation h6 {
    margin: 0 0 8px 0;
    font-size: 13px;
    color: #2e7d32;
    font-weight: 600;
  }

  .validation-item {
    margin: 6px 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .validation-item strong {
    color: #2e7d32;
    font-size: 12px;
    font-weight: 600;
  }

  .validation-value {
    background: #ffffff;
    color: #2c3e50;
    padding: 6px 8px;
    border: 1px solid #c8e6c9;
    border-radius: 4px;
    font-size: 12px;
    line-height: 1.4;
    margin-top: 2px;
  }


  .execution-actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .preview-btn {
    background: #9c27b0;
    color: white;
    padding: 8px 12px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    font-weight: 600;
  }

  .preview-btn:hover:not(:disabled) {
    background: #7b1fa2;
  }

  .auto-execute-btn {
    background: #ff9800;
    color: white;
    padding: 8px 16px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    flex: 1;
    font-weight: 600;
  }

  .auto-execute-btn:hover:not(:disabled) {
    background: #f57c00;
  }

  .next-btn {
    background: #007bff;
    color: white;
    padding: 8px 16px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    flex: 1;
  }

  .next-btn:hover:not(:disabled) {
    background: #0056b3;
  }

  .reanalyze-btn {
    background: #6c757d;
    color: white;
    padding: 8px 12px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
  }

  .reanalyze-btn:hover:not(:disabled) {
    background: #545b62;
  }

  .execution-history {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #e9ecef;
  }

  .execution-history h5 {
    margin: 0 0 12px 0;
    font-size: 14px;
    color: #495057;
  }

  .history-list {
    max-height: 120px;
    overflow-y: auto;
  }

  .history-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    background: white;
    border: 1px solid #e9ecef;
    border-radius: 4px;
    margin-bottom: 4px;
    font-size: 12px;
  }

  .step-number {
    background: #28a745;
    color: white;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    flex-shrink: 0;
  }

  .step-summary {
    flex: 1;
    color: #495057;
  }

  .confidence-mini {
    background: #f8f9fa;
    color: #6c757d;
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 10px;
  }

  .view-plan-btn {
    background: #2196f3;
    color: white;
    padding: 8px 16px;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    white-space: nowrap;
  }

  .view-plan-btn:hover:not(:disabled) {
    background: #1976d2;
  }

  .view-plan-btn:disabled {
    background: #bdbdbd;
    cursor: not-allowed;
  }
</style>
