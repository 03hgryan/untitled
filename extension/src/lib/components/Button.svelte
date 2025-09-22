<script lang="ts">
  export let type: "primary" | "secondary" | "success" | "danger" = "primary";
  export let size: "small" | "medium" | "large" = "medium";
  export let disabled: boolean = false;
  export let loading: boolean = false;
  export let fullWidth: boolean = false;
</script>

<button
  class="btn {type} {size}"
  class:full-width={fullWidth}
  {disabled}
  on:click
>
  {#if loading}
    <span class="spinner"></span>
  {/if}
  <slot />
</button>

<style>
  .btn {
    border: none;
    border-radius: 8px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .small {
    padding: 8px 16px;
    font-size: 12px;
  }

  .medium {
    padding: 12px 20px;
    font-size: 14px;
  }

  .large {
    padding: 16px 24px;
    font-size: 16px;
  }

  .primary {
    background: #2196f3;
    color: white;
  }

  .primary:hover:not(:disabled) {
    background: #1976d2;
  }

  .secondary {
    background: #f5f5f5;
    color: #424242;
    border: 1px solid #e0e0e0;
  }

  .secondary:hover:not(:disabled) {
    background: #eeeeee;
  }

  .success {
    background: #4caf50;
    color: white;
  }

  .success:hover:not(:disabled) {
    background: #45a049;
  }

  .danger {
    background: #dc3545;
    color: white;
  }

  .danger:hover:not(:disabled) {
    background: #c82333;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .full-width {
    width: 100%;
  }

  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid transparent;
    border-top: 2px solid currentColor;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
</style>