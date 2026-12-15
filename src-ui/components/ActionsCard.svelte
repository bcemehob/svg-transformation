<script>
  export let generating;
  export let status;
  export let onPreview;
  export let onDownload;
  export let onMakeVideo;
</script>

<section class="card">
  <form onsubmit={onPreview}>
    <div class="actions">
      <button type="submit" disabled={generating}>Preview</button>
      <button type="button" disabled={generating} onclick={onDownload}>Download</button>
      <button type="button" disabled={generating} onclick={onMakeVideo}>Create MP4 (H.264)</button>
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
