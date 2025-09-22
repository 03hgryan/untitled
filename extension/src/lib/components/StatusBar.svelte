<script lang="ts">
  export let status: string = "";
  export let type: "info" | "success" | "warning" | "error" = "info";
</script>

{#if status}
  <div class="status-bar {type}">
    <span class="status-text">{status}</span>
  </div>
{/if}

<style>
  .status-bar {
    padding: 12px 16px;
    border-radius: 8px;
    margin-bottom: 16px;
    text-align: center;
    border: 1px solid;
  }

  .info {
    background: #e3f2fd;
    border-color: #90caf9;
    color: #1565c0;
  }

  .success {
    background: #e8f5e8;
    border-color: #c8e6c9;
    color: #2e7d32;
  }

  .warning {
    background: #fff3e0;
    border-color: #ffcc02;
    color: #f57c00;
  }

  .error {
    background: #ffebee;
    border-color: #ef5350;
    color: #c62828;
  }

  .status-text {
    font-weight: 500;
    font-size: 14px;
  }
</style>