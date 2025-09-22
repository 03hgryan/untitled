<script lang="ts">
  import Button from './Button.svelte';

  export let value: string = "";
  export let loading: boolean = false;
  export let disabled: boolean = false;
  export let placeholder: string = "Describe what you want to do on the web...";

  let textarea: HTMLTextAreaElement;

  function handleSubmit() {
    if (!value.trim()) return;
    dispatch('submit', { text: value });
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      handleSubmit();
    }
  }

  import { createEventDispatcher } from 'svelte';
  const dispatch = createEventDispatcher();

  // Auto-resize textarea
  function autoResize() {
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = textarea.scrollHeight + 'px';
    }
  }

  $: if (textarea && value !== undefined) {
    autoResize();
  }
</script>

<form on:submit|preventDefault={handleSubmit} class="request-form">
  <div class="input-group">
    <textarea
      bind:this={textarea}
      bind:value
      {placeholder}
      {disabled}
      rows="3"
      on:input={autoResize}
      on:keydown={handleKeydown}
    ></textarea>
    <div class="hint">
      Tip: Press Ctrl/Cmd + Enter to submit
    </div>
  </div>

  <div class="form-actions">
    <Button
      type="primary"
      {loading}
      disabled={disabled || !value.trim()}
      fullWidth
    >
      {loading ? 'Analyzing...' : 'Analyze Request'}
    </Button>
  </div>
</form>

<style>
  .request-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .input-group {
    position: relative;
  }

  textarea {
    width: 100%;
    min-height: 80px;
    max-height: 200px;
    padding: 12px;
    border: 2px solid #e0e0e0;
    border-radius: 8px;
    font-size: 14px;
    font-family: inherit;
    resize: none;
    box-sizing: border-box;
    transition: border-color 0.2s;
  }

  textarea:focus {
    border-color: #2196f3;
    outline: none;
    box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
  }

  textarea:disabled {
    background-color: #f5f5f5;
    color: #666;
    cursor: not-allowed;
  }

  .hint {
    font-size: 11px;
    color: #6c757d;
    margin-top: 4px;
    text-align: right;
  }

  .form-actions {
    display: flex;
    flex-direction: column;
  }
</style>