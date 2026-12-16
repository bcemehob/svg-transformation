<script>
  export let loopEnabled;
  export let transitionSeconds;
  export let pitStopSeconds;
  export let maxSegmentLength;
  export let estimatedDuration;
  export let onChange;

  $: durationSummary = estimatedDuration === null
    ? "Overall duration: — (check SVG and timing settings)"
    : loopEnabled
      ? `Overall duration: infinite (cycle: ${estimatedDuration.toFixed(2)} s)`
      : `Overall duration: ${estimatedDuration.toFixed(2)} s`;
</script>

<section class="card" aria-labelledby="settings-heading">
  <h2 id="settings-heading">SVG settings</h2>

  <label class="loop-option">
    <input type="checkbox" bind:checked={loopEnabled} onchange={onChange} />
    Loop
  </label>

  <label class="duration-option">
    Transform duration (seconds)
    <input
      type="number"
      min="0.1"
      step="any"
      bind:value={transitionSeconds}
      onchange={onChange}
    />
  </label>

  <label class="duration-option">
    Pit-stop duration (seconds)
    <input
      type="number"
      min="0"
      step="any"
      bind:value={pitStopSeconds}
      onchange={onChange}
    />
  </label>

  <label class="duration-option">
    Max segment length (SVG units)
    <input
      type="number"
      min="0.1"
      step="any"
      bind:value={maxSegmentLength}
      onchange={onChange}
    />
    <small>Lower is smoother transition and larger files.</small>
  </label>

  <p class="duration-summary" aria-live="polite">{durationSummary}</p>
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

  .loop-option {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
  }

  .loop-option input {
    margin: 0;
  }

  .duration-option {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 120px;
    align-items: center;
    gap: 8px 12px;
    font-weight: 600;
  }

  .duration-option input {
    width: 120px;
  }

  .duration-option small {
    grid-column: 1 / -1;
    font-weight: 400;
  }

  .duration-summary {
    margin: 0;
    font-weight: 600;
  }

</style>
