<script lang="ts">
  import type { Step } from '../services/aiService';
  import Button from './Button.svelte';

  export let step: Step;
  export let stepNumber: number;
  export let isActive: boolean = false;
  export let isCompleted: boolean = false;
  export let confidence: number | null = null;

  export let onPreview: (() => void) | null = null;
  export let onExecute: (() => void) | null = null;
  export let onComplete: (() => void) | null = null;
</script>

<div class="step-card" class:active={isActive} class:completed={isCompleted}>
  <div class="step-header">
    <div class="step-number" class:completed={isCompleted}>
      {#if isCompleted}
        ✓
      {:else}
        {stepNumber}
      {/if}
    </div>
    <div class="step-info">
      <div class="step-action">{step.action}</div>
      <div class="step-target">Target: {step.target}</div>
      {#if step.value}
        <div class="step-value">Value: {step.value}</div>
      {/if}
      {#if step.coordinates}
        <div class="step-coords">
          Coordinates: ({step.coordinates.x}, {step.coordinates.y})
        </div>
      {/if}
    </div>
    {#if confidence !== null}
      <div class="confidence">
        <span>Confidence: {Math.round(confidence * 100)}%</span>
        <div class="confidence-bar">
          <div class="confidence-fill" style="width: {confidence * 100}%"></div>
        </div>
      </div>
    {/if}
  </div>

  <div class="step-description">{step.description}</div>

  {#if isActive && !isCompleted}
    <div class="step-actions">
      {#if onPreview}
        <Button size="small" type="secondary" on:click={onPreview}>
          👁️ Preview
        </Button>
      {/if}
      {#if onExecute}
        <Button size="small" type="primary" on:click={onExecute}>
          🤖 Execute
        </Button>
      {/if}
      {#if onComplete}
        <Button size="small" type="success" on:click={onComplete}>
          ✅ Complete
        </Button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .step-card {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 12px;
    transition: all 0.2s;
  }

  .step-card.active {
    border-color: #2196f3;
    box-shadow: 0 2px 8px rgba(33, 150, 243, 0.1);
  }

  .step-card.completed {
    border-color: #4caf50;
    background: #f8fff8;
  }

  .step-header {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    margin-bottom: 12px;
  }

  .step-number {
    background: #2196f3;
    color: white;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 600;
    flex-shrink: 0;
  }

  .step-number.completed {
    background: #4caf50;
  }

  .step-info {
    flex: 1;
    min-width: 0;
  }

  .step-action {
    font-weight: 600;
    color: #2c3e50;
    text-transform: uppercase;
    font-size: 12px;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }

  .step-target,
  .step-value,
  .step-coords {
    color: #495057;
    font-size: 13px;
    margin-bottom: 2px;
  }

  .step-description {
    color: #6c757d;
    font-size: 13px;
    font-style: italic;
    margin-bottom: 12px;
  }

  .confidence {
    text-align: right;
    flex-shrink: 0;
  }

  .confidence span {
    font-size: 11px;
    color: #495057;
    display: block;
    margin-bottom: 4px;
  }

  .confidence-bar {
    width: 60px;
    height: 6px;
    background: #e9ecef;
    border-radius: 3px;
    overflow: hidden;
  }

  .confidence-fill {
    height: 100%;
    background: linear-gradient(90deg, #dc3545 0%, #ffc107 50%, #28a745 100%);
    transition: width 0.3s ease;
  }

  .step-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
</style>