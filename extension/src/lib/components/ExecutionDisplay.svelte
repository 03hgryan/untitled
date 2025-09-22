<script lang="ts">
  import Button from './Button.svelte';

  export let originalStep: any;
  export let currentAnalysis: any;
  export let executionHistory: any[] = [];
  export let isAnalyzing: boolean = false;
  export let onPreview: (() => void) | null = null;
  export let onExecute: (() => void) | null = null;
  export let onComplete: (() => void) | null = null;
  export let onReanalyze: (() => void) | null = null;

  $: nextStep = currentAnalysis?.updated_plan?.remaining_steps?.[0];
</script>

<div class="execution-display">
  <div class="step-comparison">
    <div class="original-step">
      <h5>Original Step:</h5>
      <div class="step-detail">
        <strong>{originalStep?.action || 'N/A'}</strong>
        <p>Target: {originalStep?.target || 'N/A'}</p>
        <p>{originalStep?.description || 'N/A'}</p>
      </div>
    </div>

    <div class="refined-step">
      <h5>AI-Validated Next Step:</h5>
      <div class="step-detail">
        {#if nextStep}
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
        {#if currentAnalysis?.confidence}
          <div class="confidence-bar">
            <span>Confidence: {Math.round(currentAnalysis.confidence * 100)}%</span>
            <div class="bar">
              <div class="fill" style="width: {currentAnalysis.confidence * 100}%"></div>
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>

  {#if isAnalyzing}
    <div class="analyzing-status">
      <p>🔍 Analyzing current page state...</p>
    </div>
  {:else if currentAnalysis}
    <div class="analysis-results">
      <div class="plan-validation">
        <h6>AI Plan Validation:</h6>
        <div class="validation-item">
          <strong>Status:</strong> <span class="validation-value">{currentAnalysis.status || 'unknown'}</span>
        </div>
        <div class="validation-item">
          <strong>Changes:</strong> <span class="validation-value">{currentAnalysis.changes || 'none'}</span>
        </div>
        <div class="validation-item">
          <strong>Guidance:</strong> <span class="validation-value">{currentAnalysis.guidance || 'none'}</span>
        </div>
      </div>

      <div class="execution-actions">
        {#if onPreview}
          <Button size="small" type="secondary" on:click={onPreview}>
            👁️ Preview Click
          </Button>
        {/if}
        {#if onExecute}
          <Button size="small" type="primary" on:click={onExecute}>
            🤖 Auto Execute
          </Button>
        {/if}
        {#if onComplete}
          <Button size="small" type="success" on:click={onComplete}>
            ✅ Mark as Completed
          </Button>
        {/if}
        {#if onReanalyze}
          <Button size="small" type="secondary" on:click={onReanalyze}>
            🔄 Re-validate Plan
          </Button>
        {/if}
      </div>
    </div>
  {/if}

  {#if executionHistory.length > 0}
    <div class="execution-history">
      <h5>Completed Steps ({executionHistory.length}):</h5>
      <div class="history-list">
        {#each executionHistory as historyItem}
          <div class="history-item">
            <span class="step-number">{historyItem.stepIndex + 1}</span>
            <span class="step-summary">{historyItem.originalStep.action} - {historyItem.originalStep.target}</span>
            <span class="confidence-mini">{Math.round((historyItem.analysis?.confidence || 0) * 100)}%</span>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .execution-display {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .step-comparison {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-bottom: 16px;
  }

  @media (max-width: 600px) {
    .step-comparison {
      grid-template-columns: 1fr;
    }
  }

  .original-step,
  .refined-step {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 6px;
    padding: 12px;
  }

  .original-step h5,
  .refined-step h5 {
    margin: 0 0 8px 0;
    color: #495057;
    font-size: 13px;
    font-weight: 600;
  }

  .step-detail strong {
    color: #2c3e50;
    display: block;
    margin-bottom: 4px;
  }

  .step-detail p {
    margin: 2px 0;
    font-size: 12px;
    color: #6c757d;
  }

  .confidence-bar {
    margin-top: 8px;
  }

  .confidence-bar span {
    font-size: 11px;
    color: #495057;
    font-weight: 500;
  }

  .bar {
    width: 100%;
    height: 4px;
    background: #e9ecef;
    border-radius: 2px;
    margin-top: 4px;
    overflow: hidden;
  }

  .fill {
    height: 100%;
    background: linear-gradient(90deg, #28a745, #20c997);
    transition: width 0.3s ease;
  }

  .analyzing-status {
    text-align: center;
    color: #6c757d;
    font-style: italic;
    padding: 12px;
    background: #f8f9fa;
    border-radius: 6px;
  }

  .analysis-results {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .plan-validation {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 6px;
    padding: 12px;
  }

  .plan-validation h6 {
    margin: 0 0 8px 0;
    color: #495057;
    font-size: 13px;
    font-weight: 600;
  }

  .validation-item {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
    font-size: 12px;
  }

  .validation-item strong {
    color: #2c3e50;
  }

  .validation-value {
    color: #6c757d;
    text-align: right;
    max-width: 60%;
  }

  .execution-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .execution-history {
    border-top: 1px solid #e9ecef;
    padding-top: 16px;
  }

  .execution-history h5 {
    margin: 0 0 8px 0;
    color: #495057;
    font-size: 13px;
    font-weight: 600;
  }

  .history-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .history-item {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #f8f9fa;
    border-radius: 4px;
    padding: 6px 8px;
    font-size: 12px;
  }

  .step-number {
    background: #28a745;
    color: white;
    border-radius: 50%;
    width: 18px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 600;
    font-size: 10px;
    flex-shrink: 0;
  }

  .step-summary {
    flex: 1;
    color: #2c3e50;
  }

  .confidence-mini {
    color: #28a745;
    font-weight: 500;
    flex-shrink: 0;
  }
</style>