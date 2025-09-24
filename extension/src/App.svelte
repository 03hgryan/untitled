<script lang="ts">
  import router, { location, push } from "svelte-spa-router";
  import { link } from "svelte-spa-router";
  import { onMount } from "svelte";
  import ArchivePage from "./routes/archieve/+page.svelte";
  import HomePage from "./routes/home/+page.svelte";
  import AppPage from "./routes/app/+page.svelte";
  import VisionPage from "./routes/vision/+page.svelte";
  import CoordinatePage from "./routes/coordinate/+page.svelte";
  import TestPage from "./routes/test/+page.svelte";
  import PlaygroundPage from "./routes/playground/+page.svelte";
  import LivePage from "./routes/live/+page.svelte";
  import MissingInfoPage from "./routes/missinginfo/+page.svelte";

  // New modular pages
  import NewMainPage from "./routes/new/+page.svelte";
  import NewPlanPage from "./routes/new/plan/+page.svelte";
  import NewRequestsPage from "./routes/new/requests/+page.svelte";
  import V2Page from "./routes/v2/+page.svelte";

  const routes = {
    "/": HomePage,
    "/archieve": ArchivePage,
    "/app": AppPage,
    "/vision": VisionPage,
    "/coordinate": CoordinatePage,
    "/test": TestPage,
    "/playground": PlaygroundPage,
    "/live": LivePage,
    "/missinginfo": MissingInfoPage,

    // New modular pages
    "/new": NewMainPage,
    "/new/plan": NewPlanPage,
    "/new/requests": NewRequestsPage,
    "/v2": V2Page,
  };

  const ROUTE_STORAGE_KEY = "lastVisitedRoute";

  // Restore the last visited route when the app initializes
  onMount(async () => {
    try {
      const result = await chrome.storage.local.get([ROUTE_STORAGE_KEY]);
      const lastRoute = result[ROUTE_STORAGE_KEY];

      if (lastRoute && lastRoute !== "/" && lastRoute !== $location) {
        console.log(`Restoring last visited route: ${lastRoute}`);
        push(lastRoute);
      }
    } catch (error) {
      console.error("Error restoring route:", error);
    }
  });
</script>

<div class="popup">
  <nav class="nav">
    <a href="/new" use:link class="nav-link">New</a>
    <a href="/v2" use:link class="nav-link">V2</a>
    <a href="/playground" use:link class="nav-link">Playground</a>
  </nav>
  <main class="content">
    <svelte:component this={router} {routes} />
  </main>
</div>

<style>
  .popup {
    max-width: 600px;
    max-height: 800px;
    display: flex;
    flex-direction: column;
    font-family:
      system-ui,
      -apple-system,
      sans-serif;
    background: #fff;
  }

  .nav {
    display: flex;
    gap: 1px;
    background: #f0f0f0;
    padding: 8px;
  }

  .nav-link {
    flex: 1;
    padding: 8px 16px;
    text-align: center;
    text-decoration: none;
    color: #333;
    background: #fff;
    border-radius: 4px;
    font-size: 14px;
  }

  .nav-link:hover {
    background: #e9e9e9;
  }

  .content {
    flex: 1;
    overflow: auto;
  }
</style>
