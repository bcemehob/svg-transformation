<script>
  export let generating;
  export let status;
  export let onPreview;
  export let onDownload;
</script>

<section class="card" aria-labelledby="actions-heading">
  <h2 id="actions-heading">Preview and download</h2>
  <form onsubmit={onPreview}>
    <div class="actions">
      <button type="submit" disabled={generating}>Preview</button>
      <button type="button" disabled={generating} onclick={onDownload}>Download</button>
    </div>
  </form>
  {#if status}
    <p class="status" role="status" aria-live="polite">{status}</p>
  {/if}
</section>

<style>
  .card {
    display: grid;
    gap: 20px;
    padding: 24px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  h2 {
    margin: 0;
  }

  form {
    margin: 0;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .status {
    min-height: 1.5em;
    margin: 0;
  }
</style>
