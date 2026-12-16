<script>
  export let generating;
  export let status;
  export let videoFormat;
  export let onPreview;
  export let onDownload;
  export let onMakeVideo;
</script>

<section class="actions-card">
  <form onsubmit={onPreview}>
    <div class="actions">
      <button type="submit" disabled={generating}>Preview</button>
      <button type="button" disabled={generating} onclick={onDownload}>Download</button>
      <button type="button" disabled={generating} onclick={onMakeVideo}>
        Create {videoFormat.toUpperCase()}
      </button>
    </div>
  </form>
  {#if status}
    <p class="status" role="status" aria-live="polite">{status}</p>
  {/if}
</section>

<style>
  .actions-card {
    display: grid;
    justify-items: end;
    gap: 8px;
  }

  form {
    margin: 0;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  :global(.actions-card button) {
    padding: 6px 12px;
    font-size: 0.9rem;
  }

  .status {
    margin: 0;
    text-align: right;
  }

  @media (max-width: 900px) {
    .actions-card {
      justify-items: start;
    }

    .status {
      text-align: left;
    }
  }
</style>
