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

<div class="app">
  <nav class="navbar">
    <div class="nav-section main-nav">
      <a href="/" use:link class="nav-item">🏠 Home</a>
      <a href="/new" use:link class="nav-item featured">✨ New</a>
      <a href="/app" use:link class="nav-item">🚀 App</a>
    </div>
    <div class="nav-section tools-nav">
      <a href="/vision" use:link class="nav-item">👁️ Vision</a>
      <a href="/coordinate" use:link class="nav-item">🎯 Coordinate</a>
      <a href="/playground" use:link class="nav-item">🎮 Playground</a>
      <a href="/live" use:link class="nav-item">📡 Live</a>
    </div>
    <div class="nav-section utility-nav">
      <a href="/test" use:link class="nav-item">🧪 Test</a>
      <a href="/archieve" use:link class="nav-item">📁 Archive</a>
      <a href="/missinginfo" use:link class="nav-item">❓ Missing Info</a>
    </div>
  </nav>
  <main class="main-content">
    <svelte:component this={router} {routes} />
  </main>
</div>

<style>
  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    background: #f8f9fa;
  }

  .navbar {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    padding: 12px 16px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    display: flex;
    flex-direction: column;
    gap: 8px;
    border-bottom: 1px solid #e0e0e0;
  }

  .nav-section {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
  }

  .main-nav {
    border-bottom: 1px solid rgba(255, 255, 255, 0.2);
    padding-bottom: 8px;
  }

  .nav-item {
    text-decoration: none;
    color: rgba(255, 255, 255, 0.9);
    font-size: 13px;
    font-weight: 500;
    padding: 6px 12px;
    border-radius: 20px;
    transition: all 0.2s ease;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    white-space: nowrap;
  }

  .nav-item:hover {
    background: rgba(255, 255, 255, 0.2);
    color: white;
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .nav-item.featured {
    background: linear-gradient(135deg, #28a745, #20c997);
    color: white;
    font-weight: 600;
    border: 1px solid rgba(255, 255, 255, 0.3);
    box-shadow: 0 2px 8px rgba(40, 167, 69, 0.3);
  }

  .nav-item.featured:hover {
    background: linear-gradient(135deg, #20c997, #28a745);
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(40, 167, 69, 0.4);
  }

  .main-content {
    flex: 1;
    overflow: auto;
  }

  /* Responsive design */
  @media (min-width: 600px) {
    .navbar {
      flex-direction: row;
      justify-content: space-between;
      align-items: center;
    }

    .nav-section {
      justify-content: flex-start;
    }

    .main-nav {
      border-bottom: none;
      border-right: 1px solid rgba(255, 255, 255, 0.2);
      padding-right: 16px;
      padding-bottom: 0;
    }

    .utility-nav {
      margin-left: auto;
    }
  }

  /* Active route styling */
  .nav-item:global(.active) {
    background: rgba(255, 255, 255, 0.3);
    color: white;
    font-weight: 600;
  }

  /* Hover animations */
  .nav-item {
    position: relative;
    overflow: hidden;
  }

  .nav-item::before {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 100%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
    transition: left 0.5s;
  }

  .nav-item:hover::before {
    left: 100%;
  }
</style>
