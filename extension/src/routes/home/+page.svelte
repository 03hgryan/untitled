<script lang="ts">
  // Simple landing page - no complex state management needed
  import { push } from "svelte-spa-router";
  import { onMount } from "svelte";

  // Clear route preference when users explicitly visit home
  onMount(async () => {
    try {
      await chrome.storage.local.remove("lastVisitedRoute");
    } catch (error) {
      console.error("Error clearing route preference:", error);
    }
  });
</script>

<div class="landing-container">
  <div class="hero-section">
    <h1>Web Automation Assistant</h1>
    <p class="hero-subtitle">Transform your web tasks into automated workflows with AI-powered planning</p>
  </div>
</div>

<style>
</style>
