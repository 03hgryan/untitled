<script lang="ts">
  import { onMount } from "svelte";
  import { push } from "svelte-spa-router";

  let loading = true;
  onMount(() => {
    setTimeout(() => {
      loading = false;
    }, 1000);
  });

  function navigateTo() {
    push(`/missinginfo`);
  }

  let text = "";

  async function handleSubmit() {
    if (!text.trim()) {
      alert("Please enter a request.");
      return;
    }

    loading = true;

    try {
      // await chrome.storage.local.set({
      //   [STORAGE_KEYS.REQUEST_STATE]: { status: "analyzing", timestamp: Date.now() },
      // });
      // await saveState();
      alert(text);

      // Step 1: Analyze the request to check for missing information
      const analysisResponse = await chrome.runtime.sendMessage({
        type: "USER_TEXT_REQUEST",
        text: text,
      });

      if (!analysisResponse.success) {
        throw new Error(analysisResponse.error);
      }

      const analysisResult = analysisResponse.result;

      if (analysisResult.needs_more_info) {
        // Show missing information form
        missingInfo = analysisResult;
        currentStatus = "Additional information needed";

        await chrome.storage.local.set({
          [STORAGE_KEYS.REQUEST_STATE]: { status: "needs_info", timestamp: Date.now() },
        });
        await saveState();
      } else {
        // // Proceed directly to plan generation
        // currentStatus = "Generating automation plan...";
        // await chrome.storage.local.set({
        //   [STORAGE_KEYS.REQUEST_STATE]: { status: "planning", timestamp: Date.now() },
        // });
        // const planResponse = await chrome.runtime.sendMessage({
        //   type: "TEXT_REQUEST",
        //   operation: "plan-enhanced",
        //   userRequest: text,
        //   additionalInfo: {},
        // });
        // if (!planResponse.success) {
        //   throw new Error(planResponse.error);
        // }
        // const planData = planResponse.result;
        // automationSteps = planData.steps || [];
        // showSteps = true;
        // additionalContext = {}; // No additional context for direct plan generation
        // await chrome.storage.local.set({
        //   [STORAGE_KEYS.REQUEST_STATE]: { status: "ready", timestamp: Date.now() },
        // });
        // await saveState();
      }
    } catch (error) {
      console.error("Error analyzing request:", error);
      alert("Failed to analyze request. Please try again.");
      await chrome.storage.local.set({
        [STORAGE_KEYS.REQUEST_STATE]: {
          status: "error",
          error: error instanceof Error ? error.message : String(error),
          timestamp: Date.now(),
        },
      });
    } finally {
      loadingRequestSubmit = false;
      await chrome.storage.local.remove([STORAGE_KEYS.REQUEST_STATE]);
    }
  }
</script>

<div class="container">
  {#if loading}
    <p>Loading...</p>
  {:else}
    <input type="text" bind:value={text} placeholder="Type something..." />
    <button on:click={handleSubmit}>Go to Missing Info</button>
  {/if}
</div>

<style>
  .container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100vh;
    font-family: Arial, sans-serif;
    color: black;
  }

  input {
    padding: 10px;
    font-size: 16px;
    margin-bottom: 10px;
    width: 300px;
  }

  button {
    padding: 10px 20px;
    font-size: 16px;
    cursor: pointer;
  }
</style>
