<script>
  export let previewUrl;
  export let previewName;
  export let previewSizeKb;
  export let copyStatus;
  export let enlargedSource;
  export let onCopy;
  export let onOpenPreview;
  export let onClosePreview;

  let sourceDialog;

  $: if (enlargedSource && sourceDialog && !sourceDialog.open) sourceDialog.showModal();
  $: if (!enlargedSource && sourceDialog?.open) sourceDialog.close();
</script>

<section class="card preview" aria-labelledby="preview-heading">
  <div class="preview-header">
    <h2 id="preview-heading">
      {previewUrl ? `Preview (${previewSizeKb} KB)` : "Preview"}
    </h2>
    {#if previewUrl}
      <button
        class="copy-svg-button"
        type="button"
        aria-label="Copy SVG source to clipboard"
        title="Copy SVG source to clipboard"
        onclick={onCopy}
      >
        &#10697;
      </button>
    {/if}
  </div>
  {#if copyStatus}
    <p class="copy-status" role="status" aria-live="polite">{copyStatus}</p>
  {/if}
  <div class="preview-frame">
    {#if previewUrl}
      <button
        class="result-preview-button"
        type="button"
        aria-label={`Show larger preview of ${previewName}`}
        onclick={() => onOpenPreview(previewUrl, previewName)}
      >
        <img src={previewUrl} alt={`Animation: ${previewName}`} />
      </button>
    {:else}
      <div class="preview-placeholder">Preview will appear here</div>
    {/if}
  </div>
</section>

<dialog
  bind:this={sourceDialog}
  class="source-dialog"
  onclose={onClosePreview}
>
  {#if enlargedSource}
    <div class="dialog-header">
      <h2>{enlargedSource.name}</h2>
      <button type="button" onclick={() => sourceDialog.close()}>Close</button>
    </div>
    <img src={enlargedSource.src} alt={`Large preview of ${enlargedSource.name}`} />
  {/if}
</dialog>

<style>
  .card {
    display: grid;
    gap: 12px;
    padding: 20px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  .preview-header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h2 {
    margin: 0;
  }

  .copy-svg-button {
    padding: 4px 8px;
    border-radius: 8px;
    background: transparent;
    color: #24211f;
    font-size: 1.6rem;
    line-height: 1;
  }

  .copy-svg-button:hover {
    background: #e8e6e2;
  }

  .copy-svg-button:focus-visible {
    outline: 2px solid #24211f;
    outline-offset: 2px;
  }

  .copy-status {
    margin: 0 0 12px;
  }

  .preview-frame {
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border: 1px solid #dedbd6;
    border-radius: 8px;
    background: white;
  }

  .preview-placeholder {
    display: grid;
    width: 100%;
    height: 100%;
    place-items: center;
    background: #f4f3f0;
    color: #625e59;
  }

  .result-preview-button {
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: white;
    cursor: zoom-in;
  }

  .result-preview-button img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .source-dialog {
    width: fit-content;
    max-width: 90vw;
    max-height: 90vh;
    padding: 20px;
    border: 1px solid #dedbd6;
    border-radius: 10px;
  }

  .source-dialog::backdrop {
    background: rgb(0 0 0 / 65%);
  }

  .source-dialog > img {
    display: block;
    max-width: min(80vw, 760px);
    max-height: 75vh;
    object-fit: contain;
  }

  .dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    margin-bottom: 12px;
  }

  .dialog-header h2 {
    overflow-wrap: anywhere;
  }
</style>
