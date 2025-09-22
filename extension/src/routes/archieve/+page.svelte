<script lang="ts">
  import { onMount } from "svelte";

  interface Interaction {
    url: string;
    selector: string;
    description: string;
  }

  let isRecording = false;
  let isReplaying = false;
  let interactions: Interaction[] = [];
  let replayedInteractions: Interaction[] = [];

  onMount(async () => {
    // Save current route for persistence
    try {
      await chrome.storage.local.set({ lastVisitedRoute: '/archieve' });
    } catch (error) {
      console.error("Error saving route:", error);
    }

    if (chrome.storage) {
      chrome.storage.local.get(["isRecording", "interactions"], (data) => {
        isRecording = data.isRecording;
        interactions = data.interactions || [];
      });
    }
  });

  // Also update the storage structure to include initialUrl
  let initialUrlGot: string = "";

  async function startRecording() {
    try {
      // Store the initial URL when recording starts
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const initialUrl = tab.url;

      // await chrome.storage.local.set({
      //   isRecording: true,
      //   interactions: [], // Clear previous interactions
      //   initialUrl: tab.url,
      // });
      // save initialUrl to chrome storage
      await chrome.storage.local.set({ initialUrl: tab.url });
      // get initialUrl from chrome storage
      chrome.storage.local.get("initialUrl", (data) => {
        initialUrlGot = data.initialUrl;
      });
      console.log("Initial URL is:", initialUrlGot);

      console.log("Recording started from:", tab.url);
      isRecording = true;
      chrome.storage.local.set({ isRecording });
      // await updateUI();
    } catch (error) {
      console.error("Error starting recording:", error);
      alert("Error starting recording");
    }
  }

  async function startReplaying() {
    try {
      isReplaying = true;
      chrome.storage.local.set({ isReplaying });
      // Get stored interactions
      const data = await chrome.storage.local.get(["interactions", "initialUrl"]);
      const interactions = data.interactions || [];
      const initialUrl = data.initialUrl || window.location.href;

      if (interactions.length === 0) {
        alert("No interactions recorded to replay!");
        return;
      }

      // Send to background script for coordination
      const response = await chrome.runtime.sendMessage({
        type: "replay",
        data: {
          interactions: interactions,
          initialUrl: initialUrl,
        },
      });

      if (response.status === "completed") {
        console.log("Replay completed successfully");
      } else {
        console.error("Replay failed:", response.error);
        alert("Replay failed: " + response.error);
      }
    } catch (error) {
      console.error("Error starting replay:", error);
      alert("Error starting replay: " + error);
    } finally {
      isReplaying = false;
      chrome.storage.local.set({ isReplaying });
    }
  }

  async function stopRecording() {
    try {
      isRecording = false;
      await chrome.storage.local.set({ isRecording });
    } catch (error) {
      console.error("Error stopping recording:", error);
      alert("Error stopping recording: " + error);
    }
  }

  async function stopReplaying() {
    try {
      isReplaying = false;
      await chrome.storage.local.set({ isReplaying });
    } catch (error) {
      console.error("Error stopping replaying:", error);
      alert("Error stopping replaying: " + error);
    }
  }

  function clear() {
    interactions = [];
    chrome.storage.local.set({ interactions });
  }

  let isSelecting = false;
  async function startSelecting() {
    try {
      // set isSelecting to true in chrome storage
      await chrome.storage.local.set({ isSelecting: true });
      isSelecting = true;
    } catch (error) {
      console.error("Error selecting element:", error);
      alert("Error selecting element: " + error);
    }
  }

  async function stopSelecting() {
    try {
      // set isSelecting to false in chrome storage
      await chrome.storage.local.set({ isSelecting: false });
      isSelecting = false;
    } catch (error) {
      console.error("Error stopping element selection:", error);
      alert("Error stopping element selection: " + error);
    }
  }

  // Listen for changes in storage to update interactions
  if (chrome.storage) {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (changes.interactions) {
        console.log("Interactions updated:", changes.interactions.newValue);
        interactions = changes.interactions.newValue;
      }
    });
  }
</script>

<!-- top bar -->
<div style="border-bottom: 1px solid #ccc;">
  <div style="display: flex; justify-content: space-between; margin: 10px;">
    <button on:click={startRecording} disabled={isRecording || isReplaying}>Start</button>
    <button on:click={stopRecording} disabled={!isRecording || isReplaying}>Stop</button>
    <button on:click={clear} disabled={isReplaying || interactions.length === 0}>Clear</button>

    <!-- if is replaying show replaying and stop replaying button -->
    {#if isReplaying}
      Replaying... <button on:click={stopReplaying}>Stop Replaying</button>
    {:else}
      <button on:click={startReplaying} disabled={isReplaying || interactions.length === 0}> Replay </button>
    {/if}

    <div>
      <!-- if selecting deactivate button -->
      <button on:click={startSelecting} disabled={isSelecting}>Select Element</button>
      <button on:click={stopSelecting} disabled={!isSelecting}>Stop Selecting</button>
    </div>
  </div>
</div>

<p style="font-size: 25px; font-weight: bold;">Current Status</p>
<p>{isRecording ? "Recording..." : "Not recording"}</p>
<ul>
  {#each interactions as interaction}
    <li>{interaction.description}</li>
  {/each}
</ul>

<style>
  ul {
    list-style-type: none;
    padding: 0;
  }
</style>
