<script lang="ts">
  // Simple landing page - no complex state management needed
  import { push } from "svelte-spa-router";
  import { onMount } from "svelte";

  function navigateToApp() {
    push("/app");
  }

  function navigateToArchive() {
    push("/archieve");
  }

  function navigateToVision() {
    push("/vision");
  }

  // Clear route preference when users explicitly visit home
  onMount(async () => {
    try {
      await chrome.storage.local.remove('lastVisitedRoute');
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

  <div class="features-section">
    <div class="feature-grid">
      <div class="feature-card">
        <div class="feature-icon">🤖</div>
        <h3>Smart Planning</h3>
        <p>Describe what you want to do and get detailed automation steps</p>
      </div>

      <div class="feature-card">
        <div class="feature-icon">📋</div>
        <h3>Step-by-Step Guide</h3>
        <p>Clear, actionable steps that you can follow to complete your tasks</p>
      </div>

      <div class="feature-card">
        <div class="feature-icon">💾</div>
        <h3>Save & Review</h3>
        <p>Keep track of your automation plans and reuse them anytime</p>
      </div>
    </div>
  </div>

  <div class="navigation-section">
    <h2>Get Started</h2>
    <div class="nav-buttons">
      <button class="primary-btn" on:click={navigateToApp}>
        <span class="btn-icon">✨</span>
        Create Automation Plan
      </button>

      <button class="secondary-btn" on:click={navigateToArchive}>
        <span class="btn-icon">📁</span>
        View Previous Plans
      </button>

      <button class="secondary-btn" on:click={navigateToVision}>
        <span class="btn-icon">👁️</span>
        Vision Tools
      </button>
    </div>
  </div>

  <div class="info-section">
    <div class="info-card">
      <h4>How it works</h4>
      <ol>
        <li>Describe your web task in plain English</li>
        <li>Get AI-generated automation steps</li>
        <li>Follow the steps to complete your task</li>
        <li>Save and reuse your automation plans</li>
      </ol>
    </div>
  </div>
</div>

<style>
  .landing-container {
    width: 400px;
    max-width: 400px;
    padding: 24px;
    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
    min-height: 600px;
    color: #2c3e50;
  }

  .hero-section {
    text-align: center;
    margin-bottom: 32px;
  }

  h1 {
    font-size: 28px;
    font-weight: 700;
    margin: 0 0 12px 0;
    color: #1a365d;
  }

  .hero-subtitle {
    font-size: 16px;
    color: #4a5568;
    line-height: 1.5;
    margin: 0;
  }

  .features-section {
    margin-bottom: 32px;
  }

  .feature-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .feature-card {
    background: white;
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    text-align: center;
  }

  .feature-icon {
    font-size: 32px;
    margin-bottom: 12px;
  }

  .feature-card h3 {
    font-size: 18px;
    font-weight: 600;
    margin: 0 0 8px 0;
    color: #2d3748;
  }

  .feature-card p {
    font-size: 14px;
    color: #718096;
    line-height: 1.4;
    margin: 0;
  }

  .navigation-section {
    margin-bottom: 32px;
  }

  .navigation-section h2 {
    text-align: center;
    font-size: 22px;
    font-weight: 600;
    margin: 0 0 24px 0;
    color: #1a365d;
  }

  .nav-buttons {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 14px 20px;
    border: none;
    border-radius: 8px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
    text-align: center;
  }

  .primary-btn {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
  }

  .primary-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(102, 126, 234, 0.6);
  }

  .secondary-btn {
    background: white;
    color: #4a5568;
    border: 1px solid #e2e8f0;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .secondary-btn:hover {
    background: #f7fafc;
    border-color: #cbd5e0;
    transform: translateY(-1px);
  }

  .btn-icon {
    font-size: 18px;
  }

  .info-section {
    background: white;
    border-radius: 12px;
    padding: 20px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .info-card h4 {
    font-size: 18px;
    font-weight: 600;
    margin: 0 0 16px 0;
    color: #2d3748;
  }

  .info-card ol {
    margin: 0;
    padding-left: 20px;
  }

  .info-card li {
    font-size: 14px;
    color: #4a5568;
    line-height: 1.6;
    margin-bottom: 8px;
  }

  .info-card li:last-child {
    margin-bottom: 0;
  }
</style>
