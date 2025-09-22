<script lang="ts">
  import { onMount } from 'svelte';
  import { DataService } from '../../../lib/services/dataService';
  import { AppStore } from '../../../lib/stores/appStore';
  import { Navigation } from '../../../lib/utils/navigation';

  import StatusBar from '../../../lib/components/StatusBar.svelte';
  import Button from '../../../lib/components/Button.svelte';

  // State
  let requests: any[] = [];
  let loading = false;
  let error = "";

  // Initialize component
  onMount(async () => {
    await fetchRequests();
  });

  // Fetch requests
  async function fetchRequests() {
    loading = true;
    error = "";

    try {
      requests = await DataService.getRequests();
    } catch (err) {
      console.error("Error fetching requests:", err);
      error = "Failed to fetch requests. Please try again.";
    } finally {
      loading = false;
    }
  }

  // View request plan
  async function viewRequestPlan(request: any) {
    loading = true;

    try {
      const requestData = await DataService.getRequest(request.id);

      // Set up the view to show this request's plan
      await AppStore.saveState({
        text: requestData.user_request,
        steps: requestData.automation_steps || [],
        showSteps: true,
        showRequests: false,
        selectedRequest: requestData,
        currentStatus: "Plan loaded from previous request",
        additionalContext: requestData.additional_info || {}
      });

      Navigation.toPlan();
    } catch (err) {
      console.error("Error loading plan:", err);
      error = "Failed to load automation plan. Please try again.";
    } finally {
      loading = false;
    }
  }

  // Start new request
  function startNew() {
    Navigation.toHome();
  }
</script>

<div class="page">
  <StatusBar status={error} type="error" />

  <div class="header">
    <h3>Previous Requests</h3>
    <div class="header-actions">
      <Button size="small" disabled={loading} on:click={fetchRequests}>
        {loading ? "Loading..." : "Refresh"}
      </Button>
      <Button size="small" on:click={startNew}>
        New Request
      </Button>
    </div>
  </div>

  {#if loading && requests.length === 0}
    <div class="loading-state">
      <p>Loading requests...</p>
    </div>
  {:else if requests.length === 0}
    <div class="no-requests">
      <p>No requests found.</p>
      <p class="subtitle">Your automation requests will appear here.</p>
      <Button type="primary" on:click={startNew}>
        Create First Request
      </Button>
    </div>
  {:else}
    <div class="requests-list">
      {#each requests as request}
        <div class="request-item">
          <div class="request-content">
            <p class="request-text">{request.user_request}</p>
            <div class="request-meta">
              <span class="timestamp">
                {new Date(request.created_at).toLocaleDateString()}
              </span>
              <span class="type-badge">{request.request_type}</span>
              {#if request.needs_more_info}
                <span class="status-badge needs-info">Needs More Info</span>
              {:else}
                <span class="status-badge complete">Complete</span>
              {/if}
            </div>
            {#if request.additional_info}
              <div class="additional-info">
                <strong>Additional Info:</strong>
                {Object.entries(request.additional_info).map(([key, value]) => `${key}: ${value}`).join(', ')}
              </div>
            {/if}
          </div>
          <div class="request-actions">
            <Button
              size="small"
              type="primary"
              disabled={loading}
              on:click={() => viewRequestPlan(request)}
            >
              {loading ? "Loading..." : "View Plan"}
            </Button>
          </div>
        </div>
      {/each}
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

  .loading-state,
  .no-requests {
    text-align: center;
    padding: 40px 20px;
    color: #6c757d;
  }

  .no-requests {
    background: #f8f9fa;
    border: 2px dashed #ddd;
    border-radius: 8px;
  }

  .no-requests p {
    margin: 0 0 10px 0;
  }

  .subtitle {
    font-size: 13px !important;
    color: #888 !important;
    margin-bottom: 20px !important;
  }

  .requests-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .request-item {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }

  .request-content {
    flex: 1;
    min-width: 0;
  }

  .request-actions {
    flex-shrink: 0;
  }

  .request-text {
    font-weight: 500;
    color: #2c3e50;
    margin: 0 0 8px 0;
    word-wrap: break-word;
  }

  .request-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 12px;
    margin-bottom: 8px;
  }

  .timestamp {
    color: #6c757d;
  }

  .type-badge {
    background: #e3f2fd;
    color: #1565c0;
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 500;
  }

  .status-badge {
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 500;
  }

  .needs-info {
    background: #ffc107;
    color: #212529;
  }

  .complete {
    background: #28a745;
    color: white;
  }

  .additional-info {
    font-size: 11px;
    color: #6c757d;
    background: #f8f9fa;
    padding: 6px 8px;
    border-radius: 4px;
    border-left: 4px solid #007cba;
  }
</style>