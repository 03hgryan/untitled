<script lang="ts">
  import { onMount } from 'svelte';
  import { TextAnalysisService, type AnalysisResult } from '../../lib/services/textAnalysisService';
  import { ErrorHandler } from '../../lib/utils/errorHandler';

  // Simple local state - will be replaced with new state management
  let textInput = '';
  let answers: Record<string, string> = {};
  let analysisResult: AnalysisResult | null = null;
  let isAnalyzing = false;
  let isDataSaved = false;
  let isSaving = false;
  let error: string | null = null;

  // Section visibility
  let showTextRequestSection = true;
  let showMissingInfoSection = false;


  /**
   * Loads current task state from background
   */
  async function loadTaskState() {
    try {
      console.log('🚀 Frontend requesting current task state from background service...');

      const response = await chrome.runtime.sendMessage({
        type: "GET_CURRENT_TASK_STATE"
      });

      console.log('📡 Background service response received:', {
        success: response.success,
        hasTaskState: !!response.taskState,
        error: response.error
      });

      if (response.success && response.taskState) {
        const taskState = response.taskState;
        console.log('📋 Task state successfully loaded:', {
          taskName: taskState.taskName,
          taskStatus: taskState.taskStatus,
          hasData: !!taskState.data
        });

        if (taskState.data) {
          console.log('📋 Task data:', taskState.data);
        }

        // Restore UI state based on task name and status
        console.log('🔄 Restoring UI for:', `${taskState.taskName} (${taskState.taskStatus})`);

        if (taskState.taskName === "TextAnalysis") {
          // Restore text analysis data
          textInput = taskState.data?.userRequest || '';

          if (taskState.taskStatus === "loading") {
            // Analysis in progress
            isAnalyzing = true;
            showTextRequestSection = true;
            showMissingInfoSection = false;
          } else if (taskState.taskStatus === "completed") {
            // Analysis completed - show missing info section if needed
            isAnalyzing = false;
            analysisResult = {
              request_id: '',
              needs_more_info: taskState.data?.needsMoreInfo || false,
              missing_information: taskState.data?.missingFields || [],
              confidence: 0.8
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
            error = taskState.data?.errorMessage || 'Analysis failed';
            showTextRequestSection = true;
            showMissingInfoSection = false;
          }

        } else if (taskState.taskName === "UrlDiscovery") {
          // Restore URL discovery data
          textInput = taskState.data?.userRequest || '';
          answers = taskState.data?.userAnswers || {};

          // Need to recreate analysisResult for the missing info form to work
          analysisResult = {
            request_id: '',
            needs_more_info: true,
            missing_information: Object.keys(answers).map(key => ({
              field_name: key,
              question: `${key}:`,
              required: true
            })),
            confidence: 0.8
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
            console.log('🎯 URL found:', taskState.data?.initialUrl, '- data saving continues in background');
          } else if (taskState.taskStatus === "error") {
            // URL discovery failed
            isSaving = false;
            error = taskState.data?.errorMessage || 'URL discovery failed';
            showTextRequestSection = false;
            showMissingInfoSection = true;
          }

        } else if (taskState.taskName === "DataSaving") {
          // Restore data saving state
          textInput = taskState.data?.userRequest || '';
          answers = taskState.data?.userAnswers || {};

          // Need to recreate analysisResult for the missing info form to work
          analysisResult = {
            request_id: '',
            needs_more_info: true,
            missing_information: Object.keys(answers).map(key => ({
              field_name: key,
              question: `${key}:`,
              required: true
            })),
            confidence: 0.8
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
            console.log('🚀 Ready for automation!');
          } else if (taskState.taskStatus === "error") {
            // Data saving failed
            isSaving = false;
            error = taskState.data?.errorMessage || 'Data saving failed';
            showTextRequestSection = false;
            showMissingInfoSection = true;
          }
        }
      } else if (response.success && !response.taskState) {
        console.log('ℹ️ No task state found in background service - starting fresh');
      } else {
        console.error('❌ Failed to load task state from background service:', response.error);
      }
    } catch (error) {
      console.error('❌ Error communicating with background service for task state:', error);
    }
  }

  /**
   * Component initialization
   */
  onMount(() => {
    // Listen for task state changes while popup is open
    const handleStorageChange = (changes: any, areaName: string) => {
      if (areaName === 'local' && changes['current_task_state']) {
        console.log('🔄 Task state changed while popup open - updating UI');
        loadTaskState();
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    // Initialize async operations
    const initialize = async () => {
      try {
        // Save current route for persistence
        await chrome.storage.local.set({ lastVisitedRoute: "/v2" });

        // Load current task state from background
        await loadTaskState();
      } catch (error) {
        console.error('Error on mount:', error);
      }
    };

    initialize();

    // Cleanup listener when component is destroyed
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  });

  /**
   * Analyzes text input
   */
  async function analyzeText(): Promise<void> {
    const validation = TextAnalysisService.validateTextInput(textInput);
    if (!validation.valid) {
      error = validation.error || 'Invalid input';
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
      error = ErrorHandler.logAndProcess(err, 'Text Analysis').userMessage;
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
          .filter(field => field.required && !answers[field.field_name]?.trim())
          .map(field => field.field_name);

        if (missingFields.length > 0) {
          error = `Please fill in: ${missingFields.join(', ')}`;
          return;
        }

        // Process complete submission: URL discovery + data saving
        await TextAnalysisService.processUserSubmission(textInput, answers);
        console.log('Complete submission processed in background');

        isDataSaved = true;
      }

      console.log('Data saved - ready for automation');

    } catch (err) {
      error = ErrorHandler.logAndProcess(err, 'Data Saving').userMessage;
    } finally {
      isSaving = false;
    }
  }

  /**
   * Starts automation execution (placeholder for now)
   */
  async function startAutomation(): Promise<void> {
    console.log('Starting automation execution...');
    // TODO: Implement automation execution
  }


  /**
   * Resets everything and clears saved task state
   */
  async function resetForm(): Promise<void> {
    console.log('🔄 Resetting form and clearing saved task state...');

    // Clear saved task state from background service
    try {
      const response = await chrome.runtime.sendMessage({
        type: "CLEAR_TASK_STATE"
      });

      if (response.success) {
        console.log('✅ Task state cleared from background service');
      } else {
        console.warn('⚠️ Failed to clear task state from background service:', response.error);
      }
    } catch (error) {
      console.error('❌ Error clearing task state:', error);
    }

    // Reset local state
    textInput = '';
    answers = {};
    analysisResult = null;
    isAnalyzing = false;
    isDataSaved = false;
    isSaving = false;
    error = null;

    // Reset sections
    showTextRequestSection = true;
    showMissingInfoSection = false;

    console.log('🔄 Form reset complete');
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
</style>