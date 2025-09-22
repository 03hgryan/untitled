<script lang="ts">
  let text: string = "";
  let missingInfo: any = null;
  let answers: { [key: string]: string } = {};
  let automationSteps: any[] = [];
  let requests: any[] = [];
  let showRequests: boolean = false;
  let loadingRequests: boolean = false;
  let submittingRequest: boolean = false;
  let submittingMissingInfo: boolean = false;
  let showSteps: boolean = false;
  let currentStatus: string = "";
  let showDebugInfo: boolean = false;
  let screenshotDebugInfo: any = null;
  

  // Storage keys
  const STORAGE_KEYS = {
    CURRENT_REQUEST: 'currentRequest',
    REQUEST_STATE: 'requestState'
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
        
        console.log("Restored request state:", currentRequest);
      }


      const requestState = result[STORAGE_KEYS.REQUEST_STATE];
      if (requestState) {
        // Handle ongoing requests
        if (requestState.status === 'analyzing') {
          submittingRequest = true;
          currentStatus = "Analyzing your request...";
        } else if (requestState.status === 'creating_plan') {
          submittingMissingInfo = true;
          currentStatus = "Creating automation plan...";
        } else if (requestState.status === 'executing') {
          currentStatus = "Executing automation steps...";
        } else if (requestState.status === 'ready') {
          currentStatus = "Automation plan ready!";
        }
        console.log("Restored request status:", requestState.status);
      }
    } catch (error) {
      console.error("Error restoring state:", error);
    }
  }

  // Save current state to storage
  async function saveState() {
    try {
      const currentRequest = {
        text,
        missingInfo,
        answers,
        automationSteps,
        showSteps,
        timestamp: Date.now()
      };
      
      await chrome.storage.local.set({
        [STORAGE_KEYS.CURRENT_REQUEST]: currentRequest
      });
    } catch (error) {
      console.error("Error saving state:", error);
    }
  }

  // Clear completed state
  async function clearState() {
    try {
      await chrome.storage.local.remove([STORAGE_KEYS.CURRENT_REQUEST, STORAGE_KEYS.REQUEST_STATE]);
    } catch (error) {
      console.error("Error clearing state:", error);
    }
  }

  // Initialize on component mount
  initializeComponent();

  async function toggleDebugInfo() {
    showDebugInfo = !showDebugInfo;
    if (showDebugInfo) {
      // Load latest screenshot debug info
      const keys = await chrome.storage.local.get(null);
      const screenshotKeys = Object.keys(keys).filter(key => key.startsWith('step_') && key.endsWith('_screenshot'));
      if (screenshotKeys.length > 0) {
        const latestKey = screenshotKeys[screenshotKeys.length - 1];
        screenshotDebugInfo = keys[latestKey];
      }
    }
  }

  // Listen for storage changes (when background script updates storage)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
      // Update debug info if screenshot data changes
      Object.keys(changes).forEach(key => {
        if (key.startsWith('step_') && key.endsWith('_screenshot') && showDebugInfo) {
          screenshotDebugInfo = changes[key].newValue;
        }
      });

      if (changes[STORAGE_KEYS.CURRENT_REQUEST]) {
        const newRequest = changes[STORAGE_KEYS.CURRENT_REQUEST].newValue;
        if (newRequest) {
          text = newRequest.text || text;
          missingInfo = newRequest.missingInfo || missingInfo;
          answers = newRequest.answers || answers;
          automationSteps = newRequest.automationSteps || automationSteps;
          showSteps = newRequest.showSteps || showSteps;
          console.log("Updated from storage change:", newRequest);
        }
      }
      
      if (changes[STORAGE_KEYS.REQUEST_STATE]) {
        const newState = changes[STORAGE_KEYS.REQUEST_STATE].newValue;
        if (newState) {
          if (newState.status === 'analyzing') {
            currentStatus = "Analyzing your request...";
            submittingRequest = true;
          } else if (newState.status === 'creating_plan') {
            currentStatus = "Creating automation plan...";
            submittingMissingInfo = true;
          } else if (newState.status === 'executing') {
            currentStatus = "Executing automation steps...";
          } else if (newState.status === 'ready') {
            currentStatus = "Automation plan ready!";
            submittingRequest = false;
            submittingMissingInfo = false;
          } else if (newState.status === 'needs_info') {
            currentStatus = "";
            submittingRequest = false;
          } else if (newState.status === 'error') {
            currentStatus = `Error: ${newState.error || 'Unknown error'}`;
            submittingRequest = false;
            submittingMissingInfo = false;
          }
        } else {
          // State was removed - request completed
          currentStatus = "";
          submittingRequest = false;
          submittingMissingInfo = false;
        }
      }
    }
  });

  async function sendTextRequest(operation: string, userRequest: string, additionalInfo?: { [key: string]: string }) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        {
          type: "TEXT_REQUEST",
          operation,
          userRequest,
          additionalInfo,
        },
        (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (response.success) {
            resolve(response.result);
          } else {
            reject(new Error(response.error));
          }
        }
      );
    });
  }

  async function fetchRequests() {
    loadingRequests = true;
    try {
      const result: any = await sendTextRequest("get-requests", "");
      requests = Array.isArray(result) ? result : [];
      showRequests = true;
    } catch (error) {
      console.error("Error fetching requests:", error);
      alert("Failed to fetch requests. Please try again.");
    } finally {
      loadingRequests = false;
    }
  }

  async function handleSubmit() {
    if (!text.trim()) {
      alert("Please enter a request.");
      return;
    }

    submittingRequest = true;
    
    // Save request status as analyzing
    await chrome.storage.local.set({
      [STORAGE_KEYS.REQUEST_STATE]: { status: 'analyzing', timestamp: Date.now() }
    });
    await saveState();
    
    try {
      const data: any = await sendTextRequest("analyze", text);
      console.log("Analysis result:", data);

      if (data.needs_more_info) {
        missingInfo = data;
        answers = {};
        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: 'needs_info', timestamp: Date.now() }
        });
        await saveState();
      } else {
        // No additional info needed, automatically proceed to generate automation steps
        console.log("No additional info needed, generating automation steps...");
        try {
          const planData: any = await sendTextRequest("plan-enhanced", text);
          console.log("Plan result:", planData);
          
          automationSteps = planData.steps || [];
          showSteps = true;
          
          await chrome.storage.local.set({
            [STORAGE_KEYS.REQUEST_STATE]: { status: 'ready', timestamp: Date.now() }
          });
          await saveState();
        } catch (planError) {
          console.error("Error generating automation steps:", planError);
          alert("Failed to generate automation steps. Please try again.");
          await chrome.storage.local.set({
            [STORAGE_KEYS.REQUEST_STATE]: { status: 'error', error: planError instanceof Error ? planError.message : String(planError), timestamp: Date.now() }
          });
        }
      }
    } catch (error) {
      console.error("Error analyzing request:", error);
      alert("Failed to analyze request. Please try again.");
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: { status: 'error', error: error instanceof Error ? error.message : String(error), timestamp: Date.now() }
      });
    } finally {
      submittingRequest = false;
      await chrome.storage.local.remove([STORAGE_KEYS.REQUEST_STATE]);
    }
  }

  async function handleMissingInfoSubmit() {
    // Validate required fields
    const requiredFields = missingInfo?.missing_information?.filter((field: any) => field.required) || [];
    for (const field of requiredFields) {
      if (!answers[field.field_name]?.trim()) {
        alert(`Please fill in the required field: ${field.question}`);
        return;
      }
    }

    submittingMissingInfo = true;
    
    // Save request status as creating plan
    await chrome.storage.local.set({
      [STORAGE_KEYS.REQUEST_STATE]: { status: 'creating_plan', timestamp: Date.now() }
    });
    await saveState();
    
    try {
      const data: any = await sendTextRequest("plan-enhanced", text, answers);
      console.log("Enhanced automation plan:", data);

      if (data.steps) {
        automationSteps = data.steps;
        showSteps = true;
        missingInfo = null;
        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: 'ready', timestamp: Date.now() }
        });
        await saveState();
        alert("Automation plan created! Ready to execute.");
      }
    } catch (error) {
      console.error("Error creating automation plan:", error);
      alert("Failed to create automation plan. Please try again.");
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: { status: 'error', error: error instanceof Error ? error.message : String(error), timestamp: Date.now() }
      });
    } finally {
      submittingMissingInfo = false;
      await chrome.storage.local.remove([STORAGE_KEYS.REQUEST_STATE]);
    }
  }



  // Listen for execution state changes from background script
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.executionState) {
      const newState = changes.executionState.newValue;
      if (newState) {
        currentStepIndex = newState.currentStep;
        
        if (newState.status === 'executing') {
          isExecuting = true;
          let phaseText = "📸 Capturing";
          
          if (newState.phase === 'vision_analysis') {
            phaseText = "🔍 Analyzing";
          } else if (newState.phase === 'executing_action') {
            phaseText = "🎯 Executing";
          }
          
          executionStatus = `${phaseText} step ${newState.currentStep + 1}`;
          if (newState.totalSteps) {
            executionStatus += `/${newState.totalSteps}`;
          }
          if (newState.currentStepDetails) {
            executionStatus += `: ${newState.currentStepDetails.action}`;
          }
          if (newState.coordinates) {
            executionStatus += ` at (${newState.coordinates.x}, ${newState.coordinates.y})`;
          }
          
          // Handle plan updates
          if (newState.planUpdated) {
            planUpdateNotification = `🔄 Plan updated: ${newState.planChanges} (Confidence: ${Math.round((newState.confidence || 0) * 100)}%)`;
            currentRemainingSteps = newState.remainingSteps || [];
            
            // Clear notification after 5 seconds
            setTimeout(() => {
              planUpdateNotification = "";
            }, 5000);
          }
          
        } else if (newState.status === 'completed') {
          executionStatus = newState.finalExecutedCount ? 
            `✅ Automation completed successfully! (${newState.finalExecutedCount} steps executed)` :
            "✅ Automation completed successfully!";
          currentStepIndex = newState.totalSteps - 1;
        } else if (newState.status === 'error') {
          executionStatus = `❌ Execution failed: ${newState.error}`;
          isExecuting = false;
          currentStepIndex = -1;
        }
      } else {
        // Execution state was cleared
        isExecuting = false;
        currentStepIndex = -1;
        executionStatus = "";
      }
    }
  });

  async function startNewRequest() {
    await clearState();
    text = "";
    missingInfo = null;
    answers = {};
    automationSteps = [];
    showSteps = false;
    showRequests = false;
    currentStatus = "";
  }

  // Action confirmation functions
  async function confirmAction() {
    try {
      await chrome.runtime.sendMessage({
        type: "CONFIRM_ACTION"
      });
      
      showActionConfirmation = false;
      pendingAction = null;
      initializeComponent(); // Refresh state
      
    } catch (error) {
      console.error("Error confirming action:", error);
      alert("Failed to confirm action. Please try again.");
    }
  }
  
  async function modifyAction() {
    if (!modificationText.trim()) {
      alert("Please enter your modification request.");
      return;
    }
    
    try {
      await chrome.runtime.sendMessage({
        type: "MODIFY_ACTION",
        modification: modificationText.trim(),
        originalGoal: text
      });
      
      showActionConfirmation = false;
      pendingAction = null;
      modificationText = "";
      initializeComponent(); // Refresh state
      
    } catch (error) {
      console.error("Error modifying action:", error);
      alert("Failed to modify action. Please try again.");
    }
  }

</script>

<div class="container">
  <h2>Web Automation Assistant</h2>
  
  {#if currentStatus}
    <div class="status-indicator">
      <span class="status-text">{currentStatus}</span>
    </div>
  {/if}

  <!-- Action Confirmation Modal -->
  {#if showActionConfirmation && pendingAction}
    <div class="confirmation-modal">
      <div class="modal-header">
        <h3>🔍 Confirm Action</h3>
      </div>
      
      <div class="action-preview">
        <div class="action-info">
          <strong>Action:</strong> {pendingAction.action}<br>
          <strong>Target:</strong> {pendingAction.target}<br>
          {#if pendingAction.text}
            <strong>Text:</strong> {pendingAction.text}<br>
          {/if}
          <strong>Description:</strong> {pendingAction.description}
        </div>
        
        {#if pendingAction.action === 'navigate'}
          <div class="preview-note">
            🌐 This will navigate to a new page
          </div>
        {:else}
          <div class="preview-note">
            🔴 The target element is highlighted with a red border on the page
          </div>
        {/if}
      </div>
      
      <div class="confirmation-actions">
        <button type="button" class="proceed-btn" on:click={confirmAction}>
          ✅ Proceed
        </button>
        
        <div class="modify-section">
          <textarea
            bind:value={modificationText}
            placeholder="Or describe how you want to modify this action..."
            rows="2"
          ></textarea>
          <button type="button" class="modify-btn" on:click={modifyAction} disabled={!modificationText.trim()}>
            🔄 Modify Action
          </button>
        </div>
      </div>
    </div>
  {/if}

  {#if !missingInfo && !showRequests && !showSteps && !showActionConfirmation}
    <div class="main-actions">
      <form on:submit|preventDefault={handleSubmit}>
        <textarea
          bind:value={text}
          placeholder="Describe what you want to do on the web (e.g., 'Find and book a flight from NYC to LA for next week')"
          disabled={submittingRequest}
          rows="3"
        ></textarea>
        <button type="submit" disabled={submittingRequest || !text.trim()}>
          {submittingRequest ? "Analyzing..." : "Analyze Request"}
        </button>
      </form>
      <button type="button" class="secondary-btn" on:click={fetchRequests} disabled={submittingRequest}>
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
          <button type="button" on:click={startNewRequest} disabled={loadingRequests}>
            New Request
          </button>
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
            <div class="request-card">
              <div class="request-header">
                <h4>Request #{request.id}</h4>
                <span class="request-type">{request.request_type}</span>
              </div>
              <p class="request-text"><strong>Request:</strong> {request.user_request}</p>
              {#if request.additional_info}
                <div class="additional-info">
                  <strong>Additional Info:</strong>
                  <pre>{JSON.stringify(request.additional_info, null, 2)}</pre>
                </div>
              {/if}
              <div class="request-meta">
                <span class="needs-info">
                  {request.needs_more_info ? "Needs More Info" : "Complete"}
                </span>
                <span class="dates">
                  Created: {new Date(request.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {:else if showSteps}
    <div class="steps-container">
      <h3>Automation Plan</h3>
      <p><strong>Original Request:</strong> {text}</p>

      <div class="steps-list">
        {#each automationSteps as step, index}
          <div class="step-card" class:executing={currentStepIndex === index} class:completed={currentStepIndex > index}>
            <div class="step-header">
              <span class="step-number">Step {index + 1}</span>
              <span class="step-action">{step.action}</span>
              {#if currentStepIndex === index}
                <span class="step-status executing">⏳ Executing</span>
              {:else if currentStepIndex > index}
                <span class="step-status completed">✅ Done</span>
              {/if}
            </div>
            <p class="step-description">{step.description}</p>
            {#if step.target_description}
              <p class="step-target"><strong>Target:</strong> {step.target_description}</p>
            {/if}
            {#if step.text}
              <p class="step-text"><strong>Text:</strong> {step.text}</p>
            {/if}
          </div>
        {/each}
      </div>

      {#if isExecuting}
        <div class="execution-status">
          <div class="status-text">{executionStatus}</div>
          
          {#if planUpdateNotification}
            <div class="plan-update-notification">
              {planUpdateNotification}
            </div>
          {/if}
          
          {#if currentStepIndex >= 0}
            <div class="current-step">
              <strong>Current Step:</strong> {automationSteps[currentStepIndex]?.description}
            </div>
            <div class="step-progress">
              Step {currentStepIndex + 1} of {automationSteps.length}
            </div>
          {/if}
          
          {#if currentRemainingSteps.length > 0}
            <div class="remaining-steps">
              <strong>Upcoming Steps:</strong>
              <ul class="remaining-steps-list">
                {#each currentRemainingSteps.slice(0, 3) as step}
                  <li>{step.action} on "{step.target}" {step.reason ? `(${step.reason})` : ''}</li>
                {/each}
                {#if currentRemainingSteps.length > 3}
                  <li class="more-steps">... and {currentRemainingSteps.length - 3} more steps</li>
                {/if}
              </ul>
            </div>
          {/if}
        </div>
      {/if}

      <div class="button-group">
        <button 
          type="button" 
          class="primary-btn" 
          on:click={executeAutomation}
          disabled={isExecuting}
        > 
          {isExecuting ? "Executing..." : "Execute Automation"} 
        </button>
        <button
          type="button"
          class="secondary-btn"
          on:click={startNewRequest}
          disabled={isExecuting}
        >
          Back to New Request
        </button>
      </div>

      <div class="debug-section">
        <button 
          type="button" 
          class="debug-btn" 
          on:click={toggleDebugInfo}
        >
          {showDebugInfo ? "🔍 Hide Debug" : "🔍 Show Screenshot Debug"}
        </button>
        
        {#if showDebugInfo && screenshotDebugInfo}
          <div class="debug-info">
            <h4>Latest Screenshot Info:</h4>
            <p><strong>Dimensions:</strong> {screenshotDebugInfo.dimensions.width}x{screenshotDebugInfo.dimensions.height}</p>
            <p><strong>Step:</strong> {screenshotDebugInfo.step.action} - {screenshotDebugInfo.step.description}</p>
            <p><strong>Target:</strong> {screenshotDebugInfo.step.target_description}</p>
            <p><strong>Screenshot:</strong> {screenshotDebugInfo.screenshot}</p>
            <p><strong>Timestamp:</strong> {new Date(screenshotDebugInfo.timestamp).toLocaleTimeString()}</p>
          </div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="missing-info-container">
      <h3>Additional Information Required</h3>
      <p><strong>Original Request:</strong> {missingInfo.original_request}</p>

      <form on:submit|preventDefault={handleMissingInfoSubmit}>
        {#each missingInfo.missing_information as field}
          <div class="field-group">
            <label for={field.field_name}>
              {field.question}
              {#if !field.required}<span class="optional">(Optional)</span>{/if}
            </label>

            <input
              id={field.field_name}
              type="text"
              bind:value={answers[field.field_name]}
              required={field.required}
              placeholder="Enter your response"
            />
          </div>
        {/each}

        <div class="button-group">
          <button type="submit" disabled={submittingMissingInfo}>
            {submittingMissingInfo ? "Creating Plan..." : "Create Automation Plan"}
          </button>
          <button type="button" on:click={startNewRequest} disabled={submittingMissingInfo}> Cancel </button>
        </div>
      </form>
    </div>
  {/if}
</div>

<style>
  .container {
    width: 400px;
    padding: 20px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  h2 {
    margin: 0 0 20px 0;
    color: #333;
    text-align: center;
  }

  h3 {
    margin-top: 0;
    color: #333;
  }

  .status-indicator {
    background-color: #e3f2fd;
    border: 1px solid #2196f3;
    border-radius: 4px;
    padding: 8px 12px;
    margin-bottom: 15px;
    text-align: center;
  }

  .status-text {
    color: #1976d2;
    font-size: 14px;
    font-weight: 500;
  }

  textarea {
    width: 100%;
    padding: 12px;
    margin: 8px 0;
    box-sizing: border-box;
    border: 2px solid #ccc;
    border-radius: 4px;
    resize: vertical;
    font-family: inherit;
  }

  input {
    width: 100%;
    padding: 12px;
    margin: 8px 0;
    box-sizing: border-box;
    border: 2px solid #ccc;
    border-radius: 4px;
  }

  input:disabled,
  textarea:disabled {
    background-color: #f5f5f5;
    color: #666;
    cursor: not-allowed;
  }

  button {
    padding: 12px 20px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
    margin: 4px 0;
  }

  button[type="submit"],
  .primary-btn {
    background-color: #007cba;
    color: white;
    width: 100%;
  }

  .secondary-btn,
  button[type="button"] {
    background-color: #6c757d;
    color: white;
    width: 100%;
  }

  button:hover {
    opacity: 0.9;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .main-actions {
    margin-bottom: 20px;
  }

  .additional-info {
    color: #555;
  }

  .button-group {
    display: flex;
    gap: 10px;
    margin-top: 20px;
  }

  .button-group button {
    width: auto;
    flex: 1;
  }

  .missing-info-container {
    margin-top: 20px;
    padding: 20px;
    background-color: #f9f9f9;
    border-radius: 8px;
    border: 1px solid #ddd;
  }

  .field-group {
    margin-bottom: 20px;
  }

  .field-group label {
    display: block;
    margin-bottom: 5px;
    font-weight: bold;
    color: #333;
  }

  .optional {
    font-weight: normal;
    color: #666;
    font-size: 0.9em;
  }

  .requests-container {
    max-width: 100%;
  }

  .requests-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }

  .requests-list {
    display: flex;
    flex-direction: column;
    gap: 15px;
    max-height: 400px;
    overflow-y: auto;
  }

  .request-card {
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 15px;
    background-color: #fff;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .request-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }

  .request-header h4 {
    margin: 0;
    color: #333;
    font-size: 14px;
  }

  .request-type {
    background-color: #007cba;
    color: white;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.7em;
    text-transform: uppercase;
  }

  .request-text {
    margin: 10px 0;
    color: #444;
    line-height: 1.4;
    font-size: 13px;
  }

  .request-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 15px;
    padding-top: 10px;
    border-top: 1px solid #eee;
    font-size: 0.8em;
  }

  .needs-info {
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: bold;
    background-color: #ffc107;
    color: #212529;
  }

  .dates {
    color: #666;
  }

  .no-requests {
    text-align: center;
    color: #666;
    margin: 40px 0;
    padding: 40px 20px;
    background-color: #f8f9fa;
    border-radius: 8px;
    border: 2px dashed #ddd;
  }

  .subtitle {
    font-size: 0.9em;
    color: #888;
  }

  .loading-state {
    text-align: center;
    margin: 40px 0;
    padding: 40px 20px;
  }

  .steps-container {
    max-width: 100%;
  }

  .steps-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-height: 300px;
    overflow-y: auto;
    margin: 20px 0;
  }

  .step-card {
    border: 1px solid #ddd;
    border-radius: 6px;
    padding: 12px;
    background-color: #fff;
    transition: all 0.3s ease;
  }

  .step-card.executing {
    border-color: #ffc107;
    background-color: #fffbf0;
    box-shadow: 0 0 8px rgba(255, 193, 7, 0.3);
  }

  .step-card.completed {
    border-color: #28a745;
    background-color: #f8fff9;
  }

  .step-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    flex-wrap: wrap;
    gap: 8px;
  }

  .step-number {
    background-color: #007cba;
    color: white;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 0.8em;
    font-weight: bold;
  }

  .step-action {
    background-color: #28a745;
    color: white;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.7em;
    text-transform: uppercase;
  }

  .step-status {
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.7em;
    font-weight: bold;
  }

  .step-status.executing {
    background-color: #ffc107;
    color: #856404;
  }

  .step-status.completed {
    background-color: #28a745;
    color: white;
  }

  .step-description {
    margin: 8px 0;
    color: #444;
    font-size: 13px;
  }

  .step-target,
  .step-text {
    margin: 4px 0;
    color: #666;
    font-size: 12px;
  }

  .execution-status {
    background-color: #fff3cd;
    border: 1px solid #ffeaa7;
    border-radius: 6px;
    padding: 15px;
    margin: 15px 0;
    text-align: center;
  }

  .status-text {
    font-size: 14px;
    font-weight: 500;
    color: #856404;
    margin-bottom: 10px;
  }

  .plan-update-notification {
    background-color: #d1ecf1;
    border: 1px solid #bee5eb;
    border-radius: 4px;
    padding: 10px;
    margin: 8px 0;
    color: #0c5460;
    font-size: 12px;
    animation: fadeIn 0.3s ease-in;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(-5px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .remaining-steps {
    text-align: left;
    margin-top: 10px;
    padding: 8px;
    background-color: rgba(255, 255, 255, 0.7);
    border-radius: 4px;
    border: 1px dashed #ddd;
  }

  .remaining-steps strong {
    font-size: 12px;
    color: #666;
    display: block;
    margin-bottom: 5px;
  }

  .remaining-steps-list {
    margin: 0;
    padding-left: 15px;
    font-size: 11px;
    color: #555;
  }

  .remaining-steps-list li {
    margin: 3px 0;
    line-height: 1.3;
  }

  .more-steps {
    font-style: italic;
    color: #888;
  }

  .current-step {
    font-size: 13px;
    color: #495057;
    margin-bottom: 8px;
  }

  .step-progress {
    font-size: 12px;
    color: #6c757d;
    background-color: #f8f9fa;
    padding: 4px 8px;
    border-radius: 12px;
    display: inline-block;
  }

  .debug-section {
    margin-top: 15px;
    padding-top: 15px;
    border-top: 1px solid #eee;
  }

  .debug-btn {
    background-color: #6c757d;
    color: white;
    font-size: 12px;
    padding: 6px 12px;
    width: 100%;
  }

  .debug-info {
    background-color: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 4px;
    padding: 10px;
    margin-top: 10px;
    font-size: 11px;
  }

  .debug-info h4 {
    margin: 0 0 8px 0;
    color: #495057;
    font-size: 12px;
  }

  .debug-info p {
    margin: 4px 0;
    color: #6c757d;
    word-break: break-all;
  }

  /* Action Confirmation Modal */
  .confirmation-modal {
    background: linear-gradient(135deg, #fff5f5 0%, #fef5e7 100%);
    border: 2px solid #ff6b6b;
    border-radius: 12px;
    padding: 20px;
    margin: 20px 0;
    box-shadow: 0 4px 12px rgba(255, 107, 107, 0.1);
  }

  .modal-header h3 {
    margin: 0 0 15px 0;
    color: #c53030;
    font-size: 18px;
  }

  .action-preview {
    background: white;
    border: 1px solid #fed7d7;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 20px;
  }

  .action-info {
    color: #2d3748;
    line-height: 1.5;
    margin-bottom: 12px;
  }

  .action-info strong {
    color: #1a202c;
  }

  .preview-note {
    background: #fed7d7;
    color: #c53030;
    padding: 8px 12px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 500;
  }

  .confirmation-actions {
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  .proceed-btn {
    background: #48bb78;
    color: white;
    border: none;
    border-radius: 8px;
    padding: 12px 20px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .proceed-btn:hover {
    background: #38a169;
  }

  .modify-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 15px;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
  }

  .modify-section textarea {
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 10px;
    font-size: 14px;
    resize: vertical;
    min-height: 60px;
  }

  .modify-section textarea:focus {
    border-color: #4299e1;
    outline: none;
    box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.1);
  }

  .modify-btn {
    background: #4299e1;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 10px 16px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  .modify-btn:hover:not(:disabled) {
    background: #3182ce;
  }

  .modify-btn:disabled {
    background: #cbd5e0;
    cursor: not-allowed;
  }
</style>
