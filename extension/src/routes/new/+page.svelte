<script lang="ts">
  import { onMount } from 'svelte';
  import { AIService } from '../../lib/services/aiService';
  import { DataService } from '../../lib/services/dataService';
  import { AppStore } from '../../lib/stores/appStore';
  import { Status } from '../../lib/utils/status';
  import { Navigation, Routes } from '../../lib/utils/navigation';

  import StatusBar from '../../lib/components/StatusBar.svelte';
  import Button from '../../lib/components/Button.svelte';
  import RequestForm from '../../lib/components/RequestForm.svelte';

  // State
  let text = "";
  let currentStatus = "";
  let loading = false;
  let missingInfo: any = null;
  let answers: Record<string, string> = {};

  // Initialize component
  onMount(async () => {
    const state = await AppStore.getState();
    text = state.text;
    currentStatus = state.currentStatus;
    missingInfo = state.missingInfo;
    answers = state.answers;
  });

  // Handle initial request submission
  async function handleSubmit(event: CustomEvent) {
    const { text: requestText } = event.detail;

    try {
      loading = true;
      currentStatus = Status.ANALYZING;
      text = requestText;

      await AppStore.saveState({ text, currentStatus });

      // Analyze request with AI
      const analysis = await AIService.analyze(requestText);

      if (analysis.needs_more_info) {
        // Show missing information form
        missingInfo = analysis;
        currentStatus = Status.NEEDS_INFO;
        await AppStore.saveState({ missingInfo, currentStatus });
      } else {
        // Generate plan directly
        currentStatus = Status.PLANNING;
        await AppStore.saveState({ currentStatus });

        const plan = await AIService.plan(requestText);

        // Navigate to plan view
        await AppStore.saveState({
          steps: plan.steps,
          showSteps: true,
          currentStatus: Status.READY
        });

        Navigation.toPlan();
      }
    } catch (error) {
      console.error("Error analyzing request:", error);
      currentStatus = `Error: ${error.message}`;
      await AppStore.saveState({ currentStatus });
    } finally {
      loading = false;
    }
  }

  // Handle missing information form submission
  async function handleMissingInfoSubmit() {
    // Validate required fields
    const requiredFields = missingInfo?.missing_information?.filter((field: any) => field.required) || [];

    for (const field of requiredFields) {
      if (!answers[field.field_name]?.trim()) {
        alert(`Please provide ${field.field_name}`);
        return;
      }
    }

    try {
      loading = true;
      currentStatus = Status.PLANNING;
      await AppStore.saveState({ answers, currentStatus });

      // Generate enhanced plan with additional info
      const plan = await AIService.plan(text, answers);

      // Navigate to plan view
      await AppStore.saveState({
        steps: plan.steps,
        showSteps: true,
        currentStatus: Status.READY,
        additionalContext: answers,
        missingInfo: null
      });

      Navigation.toPlan();
    } catch (error) {
      console.error("Error generating plan:", error);
      currentStatus = `Error: ${error.message}`;
      await AppStore.saveState({ currentStatus });
    } finally {
      loading = false;
    }
  }

  // View previous requests
  async function viewRequests() {
    Navigation.toRequests();
  }

  // Start new request
  async function startNew() {
    await AppStore.reset();
    text = "";
    currentStatus = "";
    missingInfo = null;
    answers = {};
  }
</script>

<div class="page">
  <StatusBar status={currentStatus} />

  {#if !missingInfo}
    <!-- Main request form -->
    <div class="section">
      <RequestForm
        bind:value={text}
        {loading}
        disabled={loading}
        on:submit={handleSubmit}
      />
    </div>

    <div class="section">
      <Button
        type="secondary"
        fullWidth
        disabled={loading}
        on:click={viewRequests}
      >
        View Previous Requests
      </Button>
    </div>
  {:else}
    <!-- Missing information form -->
    <div class="section">
      <div class="missing-info">
        <h3>Additional Information Needed</h3>
        <p class="subtitle">Please provide the following details:</p>

        <form on:submit|preventDefault={handleMissingInfoSubmit} class="info-form">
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
                disabled={loading}
                required={field.required}
                placeholder="Enter your response"
              />
            </div>
          {/each}

          <div class="form-actions">
            <Button
              type="primary"
              {loading}
              disabled={loading}
              fullWidth
            >
              {loading ? 'Creating Plan...' : 'Generate Automation Plan'}
            </Button>

            <Button
              type="secondary"
              disabled={loading}
              fullWidth
              on:click={startNew}
            >
              Start Over
            </Button>
          </div>
        </form>
      </div>
    </div>
  {/if}
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .section {
    display: flex;
    flex-direction: column;
  }

  .missing-info {
    background: #f9f9f9;
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 20px;
  }

  .missing-info h3 {
    margin: 0 0 8px 0;
    color: #333;
  }

  .subtitle {
    color: #6c757d;
    font-size: 14px;
    margin: 0 0 20px 0;
  }

  .info-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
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
    transition: border-color 0.2s;
  }

  input:focus {
    border-color: #2196f3;
    outline: none;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
  }

  input:disabled {
    background-color: #f5f5f5;
    color: #666;
    cursor: not-allowed;
  }

  .form-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 8px;
  }
</style>