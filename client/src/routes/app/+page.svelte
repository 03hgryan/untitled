<script lang="ts">
  let text: string = "";
  let missingInfo: any = null;
  let answers: { [key: string]: string } = {};
  let requests: any[] = [];
  let showRequests: boolean = false;
  let loadingRequests: boolean = false;
  let submittingRequest: boolean = false;
  let submittingMissingInfo: boolean = false;

  async function fetchRequests() {
    loadingRequests = true;
    try {
      const response = await fetch("http://localhost:8000/api/automation/requests/");
      if (response.ok) {
        const data = await response.json();
        requests = Array.isArray(data) ? data : [];
        showRequests = true;
      } else if (response.status === 404) {
        requests = [];
        showRequests = true;
      } else {
        const errorText = await response.text();
        console.error("API Error:", errorText);
        alert(`Failed to fetch requests: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("Network error fetching requests:", error);
      if (error instanceof TypeError && error.message.includes('fetch')) {
        alert("Cannot connect to server. Please check if the server is running.");
      } else {
        alert("An error occurred while fetching requests. Please try again.");
      }
    } finally {
      loadingRequests = false;
    }
  }

  async function handleSubmit() {
    if (!text.trim()) {
      alert("Please enter a request.");
      return;
    }

    submittingRequest = true;
    try {
      const response = await fetch("http://localhost:8000/api/automation/analyze/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ user_request: text }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log(data);

        if (data.needs_more_info) {
          missingInfo = data;
          answers = {};
        } else {
          alert("Request submitted successfully!");
          text = "";
        }
      } else {
        const errorText = await response.text();
        console.error("API Error:", errorText);
        alert(`Failed to submit request: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("Network error submitting request:", error);
      if (error instanceof TypeError && error.message.includes('fetch')) {
        alert("Cannot connect to server. Please check if the server is running.");
      } else {
        alert("An error occurred while submitting your request. Please try again.");
      }
    } finally {
      submittingRequest = false;
    }
  }

  async function handleMissingInfoSubmit() {
    // Validate required fields
    const requiredFields = missingInfo?.missing_information?.filter(field => field.required) || [];
    for (const field of requiredFields) {
      if (!answers[field.field_name]?.trim()) {
        alert(`Please fill in the required field: ${field.question}`);
        return;
      }
    }

    submittingMissingInfo = true;
    try {
      const payload = {
        user_request: text,
        additional_info: answers,
      };
      console.log("Missing information submitted:", payload);
      const response = await fetch("http://localhost:8000/api/automation/plan-enhanced/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = await response.json();
        console.log(data);
        alert("Request completed successfully!");
        missingInfo = null;
        text = "";
        answers = {};
      } else {
        const errorText = await response.text();
        console.error("API Error:", errorText);
        alert(`Failed to submit additional information: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("Network error submitting missing info:", error);
      if (error instanceof TypeError && error.message.includes('fetch')) {
        alert("Cannot connect to server. Please check if the server is running.");
      } else {
        alert("An error occurred while submitting additional information. Please try again.");
      }
    } finally {
      submittingMissingInfo = false;
    }
  }
</script>

<svelte:head>
  <title>App</title>
  <meta name="description" content="Main app" />
</svelte:head>

<div>
  {#if !missingInfo && !showRequests}
    <div class="main-actions">
      <form on:submit|preventDefault={handleSubmit}>
        <input 
          type="text" 
          bind:value={text} 
          placeholder="Enter your request" 
          disabled={submittingRequest}
        />
        <button type="submit" disabled={submittingRequest || !text.trim()}>
          {submittingRequest ? 'Submitting...' : 'Send'}
        </button>
      </form>
      <button type="button" class="view-requests-btn" on:click={fetchRequests} disabled={submittingRequest}>
        View Previous Requests
      </button>
    </div>
  {:else if showRequests}
    <div class="requests-container">
      <div class="requests-header">
        <h2>Previous Requests</h2>
        <div class="button-group">
          <button type="button" on:click={fetchRequests} disabled={loadingRequests}>
            {loadingRequests ? 'Loading...' : 'Refresh'}
          </button>
          <button type="button" on:click={() => showRequests = false} disabled={loadingRequests}>New Request</button>
        </div>
      </div>
      
      {#if loadingRequests}
        <div class="loading-state">
          <p>Loading requests...</p>
        </div>
      {:else if requests.length === 0}
        <div class="no-requests">
          <p>No requests found.</p>
          <p class="no-requests-subtitle">Your submitted requests will appear here.</p>
        </div>
      {:else}
        <div class="requests-list">
          {#each requests as request}
            <div class="request-card">
              <div class="request-header">
                <h4>Request #{request.id}</h4>
                <span class="request-type">{request.request_type}</span>
              </div>
              <p class="request-text"><strong>Request:</strong> {request.user_request}</p>
              {#if request.additional_info}
                <div class="additional-info">
                  <strong>Additional Info:</strong>
                  <pre>{JSON.stringify(request.additional_info, null, 2)}</pre>
                </div>
              {/if}
              <div class="request-meta">
                <span class="needs-info">
                  {request.needs_more_info ? 'Needs More Info' : 'Complete'}
                </span>
                <span class="dates">
                  Created: {new Date(request.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {:else}
    <div class="missing-info-container">
      <h3>Additional Information Required</h3>
      <p><strong>Original Request:</strong> {missingInfo.original_request}</p>

      <form on:submit|preventDefault={handleMissingInfoSubmit}>
        {#each missingInfo.missing_information as field}
          <div class="field-group">
            <label for={field.field_name}>
              {field.question}
              {#if !field.required}<span class="optional">(Optional)</span>{/if}
            </label>

            <input
              id={field.field_name}
              type="text"
              bind:value={answers[field.field_name]}
              required={field.required}
              placeholder="Enter your response"
            />
          </div>
        {/each}

        <div class="button-group">
          <button type="submit" disabled={submittingMissingInfo}>
            {submittingMissingInfo ? 'Submitting...' : 'Submit Additional Information'}
          </button>
          <button type="button" on:click={() => (missingInfo = null)} disabled={submittingMissingInfo}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  {/if}
</div>

<style>
  input {
    width: 100%;
    padding: 12px 20px;
    margin: 8px 0;
    box-sizing: border-box;
    border: 2px solid #ccc;
    border-radius: 4px;
  }

  input:disabled {
    background-color: #f5f5f5;
    color: #666;
    cursor: not-allowed;
  }

  .missing-info-container {
    margin-top: 20px;
    padding: 20px;
    background-color: #f9f9f9;
    border-radius: 8px;
    border: 1px solid #ddd;
  }

  .field-group {
    margin-bottom: 20px;
  }

  .field-group label {
    display: block;
    margin-bottom: 5px;
    font-weight: bold;
    color: #333;
  }

  .optional {
    font-weight: normal;
    color: #666;
    font-size: 0.9em;
  }

  .button-group {
    display: flex;
    gap: 10px;
    margin-top: 20px;
  }

  button {
    padding: 12px 20px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
  }

  button[type="submit"] {
    background-color: #007cba;
    color: white;
  }

  button[type="button"] {
    background-color: #6c757d;
    color: white;
  }

  button:hover {
    opacity: 0.9;
  }

  h3 {
    margin-top: 0;
    color: #333;
  }

  .main-actions {
    margin-bottom: 20px;
  }

  .view-requests-btn {
    background-color: #28a745;
    color: white;
    margin-top: 10px;
    width: 100%;
  }

  .requests-container {
    max-width: 100%;
  }

  .requests-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }

  .requests-header h2 {
    margin: 0;
    color: #333;
  }

  .requests-list {
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  .request-card {
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 20px;
    background-color: #fff;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }

  .request-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }

  .request-header h4 {
    margin: 0;
    color: #333;
  }

  .request-type {
    background-color: #007cba;
    color: white;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 0.8em;
    text-transform: uppercase;
  }

  .request-text {
    margin: 10px 0;
    color: #444;
    line-height: 1.4;
  }

  .additional-info {
    margin: 15px 0;
    padding: 10px;
    background-color: #f8f9fa;
    border-radius: 4px;
    border-left: 4px solid #007cba;
  }

  .additional-info pre {
    margin: 5px 0 0 0;
    font-size: 0.9em;
    color: #495057;
    overflow-x: auto;
  }

  .request-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 15px;
    padding-top: 10px;
    border-top: 1px solid #eee;
    font-size: 0.9em;
  }

  .needs-info {
    padding: 4px 8px;
    border-radius: 4px;
    font-weight: bold;
  }

  .needs-info {
    background-color: #ffc107;
    color: #212529;
  }

  .dates {
    color: #666;
  }

  .no-requests {
    text-align: center;
    color: #666;
    margin: 40px 0;
    padding: 40px 20px;
    background-color: #f8f9fa;
    border-radius: 8px;
    border: 2px dashed #ddd;
  }

  .no-requests p {
    margin: 0 0 10px 0;
    font-size: 1.1em;
  }

  .no-requests-subtitle {
    font-size: 0.9em !important;
    color: #888 !important;
  }

  .loading-state {
    text-align: center;
    margin: 40px 0;
    padding: 40px 20px;
  }

  .loading-state p {
    color: #666;
    font-size: 1.1em;
    margin: 0;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  @media (max-width: 768px) {
    .requests-header {
      flex-direction: column;
      align-items: stretch;
    }

    .button-group {
      margin-top: 10px;
    }

    .request-meta {
      flex-direction: column;
      align-items: flex-start;
      gap: 5px;
    }
  }
</style>
