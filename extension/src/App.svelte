<script lang="ts">
  import router from "svelte-spa-router";
  import { link } from "svelte-spa-router";
  import ArchivePage from "./routes/archieve/+page.svelte";
  import AppPage from "./routes/app/+page.svelte";
  import VisionPage from "./routes/vision/+page.svelte";
  import TestPage from "./routes/test/+page.svelte";

  const routes = {
    "/": VisionPage,
    "/archieve": ArchivePage,
    "/app": AppPage,
    "/vision": VisionPage,
    "/test": TestPage,
  };
</script>

<div>
  <div style="display: flex; gap: 10px; justify-content: center;">
    <a href="/archieve" use:link>Archive</a>
    <a href="/app" use:link>App</a>
    <a href="/vision" use:link>Vision</a>
    <a href="/test" use:link>Test</a>
  </div>
  <svelte:component this={router} {routes} />
</div>

<style>
  a {
    text-decoration: none;
    color: #007bff;
    font-size: 15px;
  }
  a:hover {
    text-decoration: underline;
  }
</style>
