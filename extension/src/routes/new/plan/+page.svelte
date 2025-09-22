<script lang="ts">
  import { onMount } from 'svelte';
  import { AIService, type Step } from '../../../lib/services/aiService';
  import { ActionService } from '../../../lib/services/actionService';
  import { AppStore } from '../../../lib/stores/appStore';
  import { Status, getStepStatus } from '../../../lib/utils/status';
  import { Navigation } from '../../../lib/utils/navigation';

  import StatusBar from '../../../lib/components/StatusBar.svelte';
  import Button from '../../../lib/components/Button.svelte';
  import StepCard from '../../../lib/components/StepCard.svelte';
  import ExecutionDisplay from '../../../lib/components/ExecutionDisplay.svelte';

  // State
  let text = "";
  let steps: Step[] = [];
  let currentStatus = "";
  let executionMode = false;
  let currentStepIndex = 0;
  let originalSteps: Step[] = [];
  let currentAnalysis: any = null;
  let isAnalyzing = false;
  let executionHistory: any[] = [];
  let additionalContext: Record<string, string> = {};

  // Initialize component
  onMount(async () => {
    const state = await AppStore.getState();
    text = state.text;
    steps = state.steps;
    currentStatus = state.currentStatus;
    executionMode = state.executionMode;
    currentStepIndex = state.currentStepIndex;
    originalSteps = state.originalSteps;
    currentAnalysis = state.currentAnalysis;
    isAnalyzing = state.isAnalyzing;
    executionHistory = state.executionHistory;
    additionalContext = state.additionalContext;

    // If no steps, navigate back to home
    if (steps.length === 0) {
      Navigation.toHome();
    }
  });

  // Start execution
  async function startExecution() {
    if (steps.length === 0) {
      alert("No automation steps to execute");
      return;
    }

    try {
      executionMode = true;
      originalSteps = [...steps];
      currentStepIndex = 0;
      executionHistory = [];
      currentAnalysis = null;
      currentStatus = Status.EXECUTION_STARTED;

      await AppStore.saveState({
        executionMode,
        originalSteps,
        currentStepIndex,
        executionHistory,
        currentAnalysis,
        currentStatus
      });

      console.log("✅ Execution started");
      await analyzeCurrentStep();
    } catch (error) {
      console.error("Error starting execution:", error);
      alert("Failed to start execution. Please try again.");
    }
  }

  // Analyze current step
  async function analyzeCurrentStep() {
    if (currentStepIndex >= originalSteps.length) {
      currentStatus = Status.ALL_COMPLETED;
      executionMode = false;
      await AppStore.saveState({ currentStatus, executionMode });
      return;
    }

    isAnalyzing = true;
    currentStatus = getStepStatus(currentStepIndex, originalSteps.length, true);

    await AppStore.saveState({ isAnalyzing, currentStatus });

    try {
      console.log("🔍 Validating plan with AI...");

      const validation = await AIService.validate(
        originalSteps,
        executionHistory,
        text,
        additionalContext
      );

      currentAnalysis = validation;

      // Update the automation plan with AI's validated version
      const updatedPlan = validation.updated_plan;
      if (updatedPlan?.remaining_steps) {
        const newRemainingSteps = updatedPlan.remaining_steps;
        originalSteps.splice(
          executionHistory.length,
          originalSteps.length - executionHistory.length,
          ...newRemainingSteps
        );
      }

      const planStatus = validation.status || "unknown";
      const confidence = validation.confidence || 0;

      currentStatus = Status.PLAN_VALIDATED(planStatus, confidence);
      console.log("🤖 Plan validation:", validation);

      await AppStore.saveState({
        currentAnalysis,
        originalSteps,
        currentStatus
      });
    } catch (error) {
      console.error("Error analyzing step:", error);
      currentStatus = Status.ERROR_ANALYZING(currentStepIndex + 1);
      alert("Failed to analyze step. Please try again.");
      await AppStore.saveState({ currentStatus });
    } finally {
      isAnalyzing = false;
      await AppStore.saveState({ isAnalyzing });
    }
  }

  // Preview click
  async function previewStep() {
    if (!currentAnalysis) {
      alert("No step analysis available. Please validate the plan first.");
      return;
    }

    try {
      const updatedPlan = currentAnalysis.updated_plan;
      const nextStep = updatedPlan?.remaining_steps?.[0];

      if (!nextStep || nextStep.action !== "click") {
        alert(`Preview is only available for click actions. Current action is: ${nextStep?.action}`);
        return;
      }

      const coordinates = nextStep.coordinates;

      if (!coordinates?.x || !coordinates?.y) {
        alert("No valid coordinates available for preview");
        return;
      }

      currentStatus = `Previewing click at (${coordinates.x}, ${coordinates.y})`;
      await AppStore.saveState({ currentStatus });

      const result = await ActionService.preview(coordinates, nextStep.target);

      currentStatus = `Preview: ${result.message}`;
      await AppStore.saveState({ currentStatus });

      console.log("✅ Click preview completed:", result);
    } catch (error) {
      console.error("Error in click preview:", error);
      currentStatus = `Preview failed: ${error.message}`;
      await AppStore.saveState({ currentStatus });
      alert(`Click preview failed: ${error.message}`);
    }
  }

  // Auto-execute step
  async function autoExecuteStep() {
    if (!currentAnalysis) {
      alert("No step analysis available. Please validate the plan first.");
      return;
    }

    try {
      currentStatus = `Auto-executing step ${currentStepIndex + 1}`;
      await AppStore.saveState({ currentStatus });

      const updatedPlan = currentAnalysis.updated_plan;
      const nextStep = updatedPlan?.remaining_steps?.[0];

      if (!nextStep) {
        alert("No next step available to execute.");
        return;
      }

      // Execute based on step action
      if (nextStep.action === "navigate") {
        const result = await ActionService.navigate(nextStep.url || nextStep.target || nextStep.value);
        console.log("✅ Auto-navigation completed:", result);
        currentStatus = `Auto-executed: Navigate to ${nextStep.url || nextStep.target}`;
      } else if (nextStep.action === "click") {
        const coordinates = nextStep.coordinates;

        if (!coordinates?.x || !coordinates?.y) {
          throw new Error("No valid coordinates provided by AI for clicking");
        }

        const result = await ActionService.click(coordinates, nextStep.target);
        console.log("✅ Auto-click completed:", result);
        currentStatus = `Auto-executed: Clicked ${nextStep.target}`;
      } else {
        throw new Error(`Auto-execution not supported for action: ${nextStep.action}`);
      }

      await AppStore.saveState({ currentStatus });

      // Wait a moment then automatically mark as completed
      setTimeout(async () => {
        await markStepCompleted();
      }, 2000);
    } catch (error) {
      console.error("Error in auto-execution:", error);
      currentStatus = `Auto-execution failed: ${error.message}`;
      await AppStore.saveState({ currentStatus });
      alert(`Auto-execution failed: ${error.message}`);
    }
  }

  // Mark step as completed
  async function markStepCompleted() {
    if (currentStepIndex >= originalSteps.length) return;

    try {
      const currentStep = originalSteps[currentStepIndex];

      // Mark step as completed
      const result = await ActionService.complete(
        currentStepIndex + 1,
        currentStep,
        `Step completed. AI validation: ${currentAnalysis?.status || 'unknown'}`
      );

      // Add current step to history
      executionHistory.push({
        stepIndex: currentStepIndex,
        originalStep: currentStep,
        analysis: currentAnalysis,
        timestamp: new Date().toISOString(),
        completionData: result
      });

      currentStepIndex++;

      if (currentStepIndex >= originalSteps.length) {
        currentStatus = Status.ALL_COMPLETED;
        executionMode = false;
        console.log("✅ Execution completed");
      } else {
        currentStatus = Status.STEP_COMPLETED(currentStepIndex);
        // Validate the next step
        await analyzeCurrentStep();
      }

      await AppStore.saveState({
        executionHistory,
        currentStepIndex,
        currentStatus,
        executionMode
      });
    } catch (error) {
      console.error("Error marking step as completed:", error);
      alert("Failed to mark step as completed. Please try again.");
    }
  }

  // Stop execution
  async function stopExecution() {
    executionMode = false;
    currentStepIndex = 0;
    currentAnalysis = null;
    isAnalyzing = false;
    currentStatus = Status.EXECUTION_STOPPED;

    await AppStore.saveState({
      executionMode,
      currentStepIndex,
      currentAnalysis,
      isAnalyzing,
      currentStatus
    });
  }

  // Navigate back
  function goBack() {
    Navigation.toHome();
  }

  // Start new request
  async function startNew() {
    await AppStore.reset();
    Navigation.toHome();
  }
</script>

<div class="page">
  <StatusBar status={currentStatus} />

  <div class="header">
    <h3>Automation Plan</h3>
    <div class="header-actions">
      <Button size="small" type="secondary" on:click={goBack}>
        ← Back
      </Button>
      <Button size="small" on:click={startNew}>
        New Request
      </Button>
    </div>
  </div>

  <div class="original-request">
    <h4>Original Request:</h4>
    <p>"{text}"</p>
  </div>

  <div class="steps-section">
    <h4>Steps ({steps.length}):</h4>

    {#each steps as step, index}
      <StepCard
        {step}
        stepNumber={index + 1}
        isActive={executionMode && index === currentStepIndex}
        isCompleted={executionMode && index < currentStepIndex}
        confidence={executionMode && index === currentStepIndex ? currentAnalysis?.confidence : null}
        onPreview={executionMode && index === currentStepIndex && !isAnalyzing ? previewStep : null}
        onExecute={executionMode && index === currentStepIndex && !isAnalyzing ? autoExecuteStep : null}
        onComplete={executionMode && index === currentStepIndex && !isAnalyzing ? markStepCompleted : null}
      />
    {/each}
  </div>

  {#if !executionMode}
    <div class="plan-notice">
      <p>✨ Your automation plan is ready!</p>
      <Button type="success" fullWidth on:click={startExecution}>
        🚀 Start Execution
      </Button>
    </div>
  {:else}
    <div class="execution-container">
      <div class="execution-header">
        <h4>Executing Step {currentStepIndex + 1} of {originalSteps.length}</h4>
        <div class="execution-controls">
          <Button type="danger" size="small" on:click={stopExecution}>
            ⏹️ Stop Execution
          </Button>
        </div>
      </div>

      <ExecutionDisplay
        originalStep={originalSteps[currentStepIndex]}
        {currentAnalysis}
        {executionHistory}
        {isAnalyzing}
        onPreview={!isAnalyzing ? previewStep : null}
        onExecute={!isAnalyzing ? autoExecuteStep : null}
        onComplete={!isAnalyzing ? markStepCompleted : null}
        onReanalyze={!isAnalyzing ? analyzeCurrentStep : null}
      />
    </div>
  {/if}
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .header h3 {
    margin: 0;
    color: #333;
  }

  .header-actions {
    display: flex;
    gap: 8px;
  }

  .original-request {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 16px;
  }

  .original-request h4 {
    margin: 0 0 8px 0;
    color: #495057;
  }

  .original-request p {
    margin: 0;
    color: #2c3e50;
    font-style: italic;
  }

  .steps-section h4 {
    margin: 0 0 16px 0;
    color: #333;
  }

  .plan-notice {
    background: linear-gradient(135deg, #e8f5e8 0%, #f0f8f0 100%);
    border: 1px solid #c8e6c9;
    border-radius: 8px;
    padding: 16px;
    text-align: center;
  }

  .plan-notice p {
    margin: 0 0 12px 0;
    color: #2e7d32;
    font-weight: 500;
  }

  .execution-container {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .execution-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 16px;
  }

  .execution-header h4 {
    margin: 0;
    color: #2c3e50;
    font-size: 16px;
  }

  .execution-controls {
    display: flex;
    gap: 8px;
  }
</style>