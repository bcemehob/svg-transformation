<script>
  export let startFile;
  export let endFile;
  export let startPreviewUrl;
  export let endPreviewUrl;
  export let onFileSelect;
  export let onPreviewSource;

  function formatFileSize(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
</script>

<section class="card" aria-labelledby="upload-heading">
  <h2 id="upload-heading">SVG files</h2>
  <div class="source-row">
    <div class="source-control">
      <label for="start-image">Start image</label>
      <input
        id="start-image"
        type="file"
        accept=".svg,image/svg+xml"
        onchange={(event) => onFileSelect("start", event)}
      />
      <small>{startFile ? `${startFile.name} · ${formatFileSize(startFile.size)}` : "Loading default image…"}</small>
    </div>
    {#if startPreviewUrl}
      <button
        class="source-preview-button"
        type="button"
        aria-label={`Show larger preview of ${startFile.name}`}
        onclick={() => onPreviewSource(startPreviewUrl, startFile.name)}
      >
        <img src={startPreviewUrl} alt="" />
      </button>
    {/if}
  </div>

  <div class="source-row">
    <div class="source-control">
      <label for="end-image">End image</label>
      <input
        id="end-image"
        type="file"
        accept=".svg,image/svg+xml"
        onchange={(event) => onFileSelect("end", event)}
      />
      <small>{endFile ? `${endFile.name} · ${formatFileSize(endFile.size)}` : "Loading default image…"}</small>
    </div>
    {#if endPreviewUrl}
      <button
        class="source-preview-button"
        type="button"
        aria-label={`Show larger preview of ${endFile.name}`}
        onclick={() => onPreviewSource(endPreviewUrl, endFile.name)}
      >
        <img src={endPreviewUrl} alt="" />
      </button>
    {/if}
  </div>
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

  .source-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 96px;
    gap: 12px;
    align-items: center;
  }

  .source-control {
    display: grid;
    min-width: 0;
    gap: 8px;
  }

  .source-control label {
    font-weight: 600;
  }

  .source-control input {
    width: 100%;
    min-width: 0;
  }

  .source-preview-button {
    width: 96px;
    height: 96px;
    padding: 0;
    overflow: hidden;
    border: 1px solid #dedbd6;
    border-radius: 6px;
    background: white;
    cursor: zoom-in;
  }

  .source-preview-button img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
