<script>
  export let loopEnabled;
  export let transitionSeconds;
  export let pitStopSeconds;
  export let maxSegmentLength;
  export let onChange;
</script>

<section class="card" aria-labelledby="settings-heading">
  <h2 id="settings-heading">Settings</h2>

  <label class="loop-option">
    <input type="checkbox" bind:checked={loopEnabled} onchange={onChange} />
    Loop forward and back
  </label>

  <label class="duration-option">
    One-way duration (seconds)
    <input
      type="number"
      min="0.1"
      step="any"
      bind:value={transitionSeconds}
      onchange={onChange}
    />
    <small>Each direction takes this long; looping doubles the full cycle.</small>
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
    <small>Pause before the first morph and at both ends when looping.</small>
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
    <small>Lower gives smoother detail and larger files; higher reduces detail and size.</small>
  </label>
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
</style>
