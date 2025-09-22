<script lang="ts">
  import { onMount } from "svelte";
  import { push } from "svelte-spa-router";
  let loading = true;
  onMount(() => {
    setTimeout(() => {
      loading = false;
    }, 1000);
  });
</script>

<div class="container">
  {#if loading}
    <p>Loading...</p>
  {:else}
    <button on:click={() => push(`/live`)}>go to live page</button>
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
