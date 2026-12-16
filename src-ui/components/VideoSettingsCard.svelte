<script>
  export let videoFps;
  export let videoResolution;
  export let videoFormat;
  export let videoTime;
  export let videoFilename;
  export let transparentBackground;
  export let onVideoTimeInput;
  export let onFilenameInput;
</script>

<section class="card" aria-labelledby="video-settings-heading">
  <h2 id="video-settings-heading">Video settings</h2>

  <label class="choice-option">
    Frame rate (FPS)
    <select bind:value={videoFps}>
      <option value={16}>16</option>
      <option value={24}>24</option>
      <option value={30}>30</option>
      <option value={60}>60</option>
    </select>
  </label>

  <label class="choice-option">
    Resolution
    <select bind:value={videoResolution}>
      <option value="1920x1080">1920×1080</option>
      <option value="1280x720">1280×720</option>
      <option value="640x360">640×360</option>
    </select>
  </label>

  <label class="choice-option">
    Format
    <select bind:value={videoFormat}>
      <option value="webm">WebM</option>
      <option value="mp4">MP4</option>
      <option value="mkv">MKV</option>
      <option value="mov">MOV</option>
      <option value="webp">WebP</option>
      <option value="gif">GIF</option>
      <option value="apng">APNG</option>
      <option value="png">PNG</option>
    </select>
  </label>

  <label class="choice-option">
    Video time (seconds)
    <input
      type="number"
      min="0.1"
      step="any"
      bind:value={videoTime}
      oninput={onVideoTimeInput}
    />
  </label>

  <label class="transparent-option">
    <span>Transparent background</span>
    <input type="checkbox" bind:checked={transparentBackground} />
  </label>

  <label class="choice-option">
    Filename
    <input
      type="text"
      bind:value={videoFilename}
      oninput={onFilenameInput}
      autocomplete="off"
    />
  </label>
</section>

<style>
  .card {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    padding: 20px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  h2 {
    margin: 0;
    grid-column: 1 / -1;
  }

  .choice-option {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    gap: 4px;
    font-weight: 600;
  }

  .choice-option input,
  .choice-option select {
    width: 100%;
    min-width: 0;
  }

  .transparent-option {
    display: grid;
    justify-items: start;
    gap: 4px;
    font-weight: 600;
  }

  .transparent-option input {
    margin: 0;
  }

  @container (max-width: 600px) {
    .card {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
