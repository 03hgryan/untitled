<script lang="ts">
  let clickResults: string[] = [];
  
  function handleClick(elementName: string) {
    const timestamp = new Date().toLocaleTimeString();
    clickResults = [...clickResults, `${timestamp}: Clicked ${elementName}`];
    console.log(`✅ Test click registered: ${elementName}`);
  }
  
  function clearResults() {
    clickResults = [];
  }
</script>

<div class="test-page">
  <h1>Auto-Click Test Page</h1>
  <p>Use this page to test the auto-clicking functionality with various elements.</p>
  
  <!-- Basic Buttons -->
  <section class="test-section">
    <h2>Basic Buttons</h2>
    <button class="btn-primary" on:click={() => handleClick('Primary Button')}>
      Primary Button
    </button>
    <button class="btn-secondary" on:click={() => handleClick('Secondary Button')}>
      Secondary Button
    </button>
    <button class="btn-small" on:click={() => handleClick('Small Button')}>
      Small
    </button>
  </section>
  
  <!-- Different Sizes -->
  <section class="test-section">
    <h2>Different Sizes</h2>
    <button class="btn-large" on:click={() => handleClick('Large Button')}>
      Large Button
    </button>
    <button class="btn-medium" on:click={() => handleClick('Medium Button')}>
      Medium Button
    </button>
    <button class="btn-tiny" on:click={() => handleClick('Tiny Button')}>
      Tiny
    </button>
  </section>
  
  <!-- Links -->
  <section class="test-section">
    <h2>Links</h2>
    <a href="#" class="test-link" on:click|preventDefault={() => handleClick('Text Link')}>
      Click this text link
    </a>
    <br><br>
    <a href="#" class="button-link" on:click|preventDefault={() => handleClick('Button-style Link')}>
      Button-style Link
    </a>
  </section>
  
  <!-- Input Elements -->
  <section class="test-section">
    <h2>Input Elements</h2>
    <input type="text" placeholder="Click to focus" on:focus={() => handleClick('Text Input')} />
    <br><br>
    <input type="checkbox" id="test-checkbox" on:change={() => handleClick('Checkbox')} />
    <label for="test-checkbox">Test Checkbox</label>
    <br><br>
    <select on:change={() => handleClick('Select Dropdown')}>
      <option>Select an option</option>
      <option>Option 1</option>
      <option>Option 2</option>
    </select>
  </section>
  
  <!-- Positioned Elements -->
  <section class="test-section">
    <h2>Positioned Elements</h2>
    <div class="positioned-container">
      <button class="positioned-btn top-left" on:click={() => handleClick('Top-Left Button')}>
        Top Left
      </button>
      <button class="positioned-btn top-right" on:click={() => handleClick('Top-Right Button')}>
        Top Right
      </button>
      <button class="positioned-btn center" on:click={() => handleClick('Center Button')}>
        Center
      </button>
      <button class="positioned-btn bottom-left" on:click={() => handleClick('Bottom-Left Button')}>
        Bottom Left
      </button>
      <button class="positioned-btn bottom-right" on:click={() => handleClick('Bottom-Right Button')}>
        Bottom Right
      </button>
    </div>
  </section>
  
  <!-- Complex Elements -->
  <section class="test-section">
    <h2>Complex Elements</h2>
    <div class="card" on:click={() => handleClick('Card Container')}>
      <h3>Clickable Card</h3>
      <p>This entire card is clickable</p>
      <button class="nested-btn" on:click|stopPropagation={() => handleClick('Nested Button')}>
        Nested Button
      </button>
    </div>
  </section>
  
  <!-- Results Display -->
  <section class="test-section results-section">
    <h2>Click Results</h2>
    <button class="btn-clear" on:click={clearResults}>Clear Results</button>
    <div class="results-box">
      {#each clickResults as result}
        <div class="result-item">{result}</div>
      {/each}
      {#if clickResults.length === 0}
        <div class="no-results">No clicks recorded yet</div>
      {/if}
    </div>
  </section>
</div>

<style>
  .test-page {
    max-width: 800px;
    margin: 0 auto;
    padding: 20px;
    font-family: Arial, sans-serif;
  }
  
  .test-section {
    margin-bottom: 40px;
    padding: 20px;
    border: 2px solid #e0e0e0;
    border-radius: 8px;
  }
  
  h1 {
    color: #333;
    text-align: center;
  }
  
  h2 {
    color: #555;
    border-bottom: 2px solid #ddd;
    padding-bottom: 10px;
  }
  
  /* Button Styles */
  button {
    margin: 5px;
    padding: 10px 20px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
    transition: all 0.2s;
  }
  
  .btn-primary {
    background-color: #007bff;
    color: white;
  }
  
  .btn-primary:hover {
    background-color: #0056b3;
  }
  
  .btn-secondary {
    background-color: #6c757d;
    color: white;
  }
  
  .btn-secondary:hover {
    background-color: #545b62;
  }
  
  .btn-small {
    padding: 5px 10px;
    font-size: 12px;
  }
  
  .btn-large {
    padding: 20px 40px;
    font-size: 18px;
  }
  
  .btn-medium {
    padding: 12px 24px;
    font-size: 16px;
  }
  
  .btn-tiny {
    padding: 3px 6px;
    font-size: 10px;
  }
  
  .btn-clear {
    background-color: #dc3545;
    color: white;
  }
  
  .btn-clear:hover {
    background-color: #c82333;
  }
  
  /* Link Styles */
  .test-link {
    color: #007bff;
    text-decoration: underline;
    cursor: pointer;
  }
  
  .test-link:hover {
    color: #0056b3;
  }
  
  .button-link {
    display: inline-block;
    padding: 10px 20px;
    background-color: #28a745;
    color: white;
    text-decoration: none;
    border-radius: 4px;
    cursor: pointer;
  }
  
  .button-link:hover {
    background-color: #218838;
  }
  
  /* Input Styles */
  input, select {
    margin: 5px;
    padding: 8px;
    border: 2px solid #ddd;
    border-radius: 4px;
  }
  
  input:focus, select:focus {
    border-color: #007bff;
    outline: none;
  }
  
  /* Positioned Elements */
  .positioned-container {
    position: relative;
    height: 200px;
    background-color: #f8f9fa;
    border: 2px dashed #dee2e6;
    border-radius: 8px;
  }
  
  .positioned-btn {
    position: absolute;
    padding: 8px 12px;
    background-color: #17a2b8;
    color: white;
    font-size: 12px;
  }
  
  .positioned-btn:hover {
    background-color: #138496;
  }
  
  .top-left {
    top: 10px;
    left: 10px;
  }
  
  .top-right {
    top: 10px;
    right: 10px;
  }
  
  .center {
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }
  
  .bottom-left {
    bottom: 10px;
    left: 10px;
  }
  
  .bottom-right {
    bottom: 10px;
    right: 10px;
  }
  
  /* Complex Elements */
  .card {
    background-color: #fff;
    border: 2px solid #dee2e6;
    border-radius: 8px;
    padding: 20px;
    cursor: pointer;
    transition: all 0.2s;
  }
  
  .card:hover {
    border-color: #007bff;
    box-shadow: 0 4px 8px rgba(0,0,0,0.1);
  }
  
  .nested-btn {
    background-color: #ffc107;
    color: #212529;
  }
  
  .nested-btn:hover {
    background-color: #e0a800;
  }
  
  /* Results Section */
  .results-section {
    background-color: #f8f9fa;
  }
  
  .results-box {
    max-height: 200px;
    overflow-y: auto;
    border: 2px solid #dee2e6;
    border-radius: 4px;
    padding: 10px;
    background-color: white;
    margin-top: 10px;
  }
  
  .result-item {
    padding: 5px 0;
    border-bottom: 1px solid #eee;
    color: #28a745;
    font-family: monospace;
  }
  
  .result-item:last-child {
    border-bottom: none;
  }
  
  .no-results {
    color: #6c757d;
    font-style: italic;
    text-align: center;
    padding: 20px;
  }
</style>
