<script>
  export let files;
  export let onAddFiles;
  export let onRemoveFile;
  export let onMoveFile;
  export let onPreviewSource;

  function formatFileSize(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
</script>

<section class="card" aria-labelledby="upload-heading">
  <h2 id="upload-heading">Files</h2>
  <label for="svg-files">Add SVGs in transition order</label>
  <input
    id="svg-files"
    type="file"
    accept=".svg,image/svg+xml"
    multiple
    onchange={onAddFiles}
  />
  {#if files.length}
    <ol class="file-list">
      {#each files as source, index (source.previewUrl)}
        <li class="file-row">
          <button
            class="source-preview-button"
            type="button"
            aria-label={`Show larger preview of ${source.file.name}`}
            onclick={() => onPreviewSource(source.previewUrl, source.file.name)}
          >
            <img src={source.previewUrl} alt="" />
          </button>
          <div class="file-details">
            <strong>{index + 1}. {source.file.name}</strong>
            <small>{formatFileSize(source.file.size)}</small>
            <div class="file-actions">
              <button
                type="button"
                aria-label={`Move ${source.file.name} up`}
                title="Move up"
                disabled={index === 0}
                onclick={() => onMoveFile(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move ${source.file.name} down`}
                title="Move down"
                disabled={index === files.length - 1}
                onclick={() => onMoveFile(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Remove ${source.file.name}`}
                onclick={() => onRemoveFile(index)}
              >
                Remove
              </button>
            </div>
          </div>
        </li>
      {/each}
    </ol>
  {:else}
    <small>Loading default SVGs…</small>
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

  label {
    font-weight: 600;
  }

  .file-list {
    display: grid;
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .file-row {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 12px;
    align-items: center;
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

  .file-details {
    display: grid;
    min-width: 0;
    gap: 6px;
  }

  .file-details strong {
    overflow-wrap: anywhere;
  }

  .file-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .file-actions button {
    padding: 4px 8px;
    font-size: 0.875rem;
  }
</style>
