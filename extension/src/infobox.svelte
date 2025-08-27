<!-- src/InfoBox.svelte -->
<script>
  export let elementInfo = {};
</script>

<div class="info-box">
  <h3>Element Information</h3>
  <p><strong>Tag:</strong> {elementInfo.tagName}</p>
  <p><strong>ID:</strong> {elementInfo.id || "N/A"}</p>
  <p><strong>Class:</strong> {elementInfo.className || "N/A"}</p>
</div>

<style>
  .info-box {
    position: fixed;
    top: 10px;
    right: 10px;
    background-color: white;
    border: 1px solid #ccc;
    padding: 10px;
    z-index: 9999;
    font-family: sans-serif;
    font-size: 14px;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
  }
</style>
