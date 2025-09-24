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

<div class="new-page">
  <StatusBar status={currentStatus} />

  {#if !missingInfo}
    <div class="form-section">
      <RequestForm
        bind:value={text}
        {loading}
        disabled={loading}
        on:submit={handleSubmit}
      />
    </div>

    <div class="button-section">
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
    <div class="info-section">
      <h3>Additional Information Needed</h3>
      <p>Please provide the following details:</p>

      <form on:submit|preventDefault={handleMissingInfoSubmit}>
        {#each missingInfo.missing_information as field}
          <div class="field">
            <label for={field.field_name}>
              {field.question}
              {#if field.required}<span class="required">*</span>{/if}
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

        <div class="actions">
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
  {/if}
</div>

<style>
  .new-page {
    padding: 20px;
  }

  .form-section,
  .button-section {
    margin-bottom: 20px;
  }

  .info-section {
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 20px;
  }

  .info-section h3 {
    margin: 0 0 8px 0;
    font-size: 16px;
    color: #333;
  }

  .info-section p {
    margin: 0 0 20px 0;
    color: #666;
    font-size: 14px;
  }

  .field {
    margin-bottom: 16px;
  }

  .field label {
    display: block;
    margin-bottom: 4px;
    font-weight: 500;
    color: #333;
    font-size: 14px;
  }

  .required {
    color: #dc3545;
  }

  .field input {
    width: 100%;
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    box-sizing: border-box;
  }

  .field input:focus {
    border-color: #007bff;
    outline: none;
  }

  .field input:disabled {
    background: #f8f9fa;
    color: #6c757d;
  }

  .actions {
    margin-top: 20px;
  }

  .actions :global(button) {
    margin-bottom: 8px;
  }
</style>