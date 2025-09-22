<script lang="ts">
  import { onMount } from 'svelte';
  import { AppStore } from '../../lib/stores/appStore';

  // Save current route for persistence
  onMount(async () => {
    try {
      await chrome.storage.local.set({ lastVisitedRoute: "/new" });
    } catch (error) {
      console.error("Error saving route:", error);
    }
  });
</script>

<div class="layout">
  <header class="header">
    <h1>Web Automation Assistant</h1>
  </header>

  <main class="main">
    <slot />
  </main>
</div>

<style>
  .layout {
    width: 400px;
    max-width: 400px;
    min-height: 500px;
    background: #f8f9fa;
    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    display: flex;
    flex-direction: column;
  }

  .header {
    padding: 16px 20px;
    background: white;
    border-bottom: 1px solid #e0e0e0;
  }

  .header h1 {
    margin: 0;
    font-size: 20px;
    color: #2c3e50;
    text-align: center;
  }

  .main {
    flex: 1;
    padding: 20px;
    overflow-y: auto;
  }
</style>