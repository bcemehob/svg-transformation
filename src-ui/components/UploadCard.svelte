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
  <div class="files-header">
    <h2 id="upload-heading">Files</h2>
    {#if !files.length}
      <small>Loading default SVGs…</small>
    {/if}
  </div>
  <div class="file-strip">
    {#if files.length}
      <ol class="file-list">
        {#each files as source, index (source.previewUrl)}
          <li class="file-row">
            <div class="thumbnail">
              <button
                class="source-preview-button"
                type="button"
                aria-label={`Show larger preview of ${source.file.name}`}
                onclick={() => onPreviewSource(source.previewUrl, source.file.name)}
              >
                <img src={source.previewUrl} alt="" />
              </button>
              <button
                class="thumbnail-action move-left"
                type="button"
                aria-label={`Move ${source.file.name} left`}
                title="Move left"
                disabled={index === 0}
                onclick={() => onMoveFile(index, -1)}
              >
                ←
              </button>
              <button
                class="thumbnail-action move-right"
                type="button"
                aria-label={`Move ${source.file.name} right`}
                title="Move right"
                disabled={index === files.length - 1}
                onclick={() => onMoveFile(index, 1)}
              >
                →
              </button>
              <button
                class="remove-file-button"
                type="button"
                aria-label={`Remove ${source.file.name}`}
                title="Remove file"
                onclick={() => onRemoveFile(index)}
              >
                ×
              </button>
            </div>
            <div class="file-name-line">
              <strong title={source.file.name}>{index + 1}. {source.file.name}</strong>
              <small>{formatFileSize(source.file.size)}</small>
            </div>
          </li>
        {/each}
      </ol>
    {/if}
    <input
      id="svg-files"
      class="file-input"
      type="file"
      accept=".svg,image/svg+xml"
      multiple
      onchange={onAddFiles}
    />
    <label class="add-files-button" for="svg-files" aria-label="Add SVG files" title="Add SVG files">
      +
    </label>
  </div>
</section>

<style>
  .card {
    display: grid;
    gap: 12px;
    padding: 20px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  h2 {
    margin: 0;
  }

  .files-header {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }

  .file-list {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-x: auto;
  }

  .file-row {
    display: grid;
    flex: 0 0 200px;
    min-width: 0;
    align-content: start;
    gap: 8px;
    padding: 12px;
    border: 1px solid #dedbd6;
    border-radius: 8px;
  }

  .thumbnail {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border: 1px solid #dedbd6;
    border-radius: 6px;
    background: white;
  }

  .source-preview-button {
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: white;
    cursor: zoom-in;
  }

  .source-preview-button img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .file-name-line {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  .file-name-line strong {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-name-line small {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .thumbnail-action,
  .remove-file-button {
    position: absolute;
    display: grid;
    width: 30px;
    height: 30px;
    padding: 0;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: rgb(41 36 33 / 85%);
    color: white;
    font-size: 1.15rem;
    line-height: 1;
  }

  .thumbnail-action {
    top: 50%;
    transform: translateY(-50%);
  }

  .move-left {
    left: 6px;
  }

  .move-right {
    right: 6px;
  }

  .remove-file-button {
    top: 6px;
    right: 6px;
    font-size: 1.35rem;
  }

  .thumbnail-action:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .file-strip {
    display: flex;
    align-items: center;
    gap: 16px;
    min-width: 0;
  }

  .file-input {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .add-files-button {
    display: grid;
    flex: 0 0 64px;
    width: 64px;
    height: 64px;
    place-items: center;
    border: 1px dashed #aaa49d;
    border-radius: 8px;
    background: white;
    color: #625e59;
    font-size: 2rem;
    font-weight: 400;
    line-height: 1;
    cursor: pointer;
  }

  .add-files-button:hover {
    background: #f4f3f0;
  }

  .add-files-button:focus-within,
  .file-input:focus-visible + .add-files-button {
    outline: 2px solid #24211f;
    outline-offset: 2px;
  }
</style>
