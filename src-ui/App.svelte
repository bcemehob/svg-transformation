<script>
  import { onDestroy, onMount } from "svelte";
  import ActionsCard from "./components/ActionsCard.svelte";
  import PreviewCard from "./components/PreviewCard.svelte";
  import SettingsCard from "./components/SettingsCard.svelte";
  import UploadCard from "./components/UploadCard.svelte";
  import { createFileManager } from "./helpers/fileManager.js";
  import { createAnimation } from "./helpers/svgTransformer.js";

  let startFile = $state(null);
  let endFile = $state(null);
  let loopEnabled = $state(true);
  let transitionSeconds = $state(1);
  let pitStopSeconds = $state(2);
  let maxSegmentLength = $state(15);
  let status = $state("");
  let copyStatus = $state("");
  let generating = $state(false);
  let previewUrl = $state("");
  let previewName = $state("");
  let previewSizeKb = $state("");
  let startPreviewUrl = $state("");
  let endPreviewUrl = $state("");
  let enlargedSource = $state(null);
  let generatedSvg = $state("");
  let generatedName = "";

  onDestroy(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (startPreviewUrl) URL.revokeObjectURL(startPreviewUrl);
    if (endPreviewUrl) URL.revokeObjectURL(endPreviewUrl);
  });

  onMount(() => {
    fileManager.loadDefault("/img/elephant_ugly.svg", "elephant_ugly.svg")
      .then((file) => fileManager.setSourceFile("start", file))
      .catch((error) => (status = `${error.message} Select both files manually if needed.`));

    fileManager.loadDefault("/img/flower-mark.svg", "flower-mark.svg")
      .then((file) => fileManager.setSourceFile("end", file))
      .catch((error) => (status = `${error.message} Select both files manually if needed.`));
  });

  function invalidateGenerated() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    previewName = "";
    previewSizeKb = "";
    generatedSvg = "";
    generatedName = "";
    copyStatus = "";
    status = "";
  }

  function openSourcePreview(src, name) {
    enlargedSource = { src, name };
  }

  function closeSourcePreview() {
    enlargedSource = null;
  }

  const fileManager = createFileManager({
    onFilesChanged: invalidateGenerated,
    getPreviewUrl: (which) => (which === "start" ? startPreviewUrl : endPreviewUrl),
    getEnlargedSource: () => enlargedSource,
    closePreview: closeSourcePreview,
    setSource: (which, file, previewUrl) => {
      if (which === "start") {
        startFile = file;
        startPreviewUrl = previewUrl;
      } else {
        endFile = file;
        endPreviewUrl = previewUrl;
      }
    },
  });

  async function copyGeneratedSvg() {
    try {
      await navigator.clipboard.writeText(generatedSvg);
      copyStatus = "";
    } catch (error) {
      copyStatus = `Could not copy SVG: ${error.message}`;
    }
  }

  async function getGeneratedSvg() {
    if (!startFile || !endFile) {
      throw new Error("Choose both SVG files.");
    }
    if (!Number.isFinite(Number(transitionSeconds)) || Number(transitionSeconds) < 0.1) {
      throw new Error("Transition duration must be at least 0.1 seconds.");
    }
    if (!Number.isFinite(Number(pitStopSeconds)) || Number(pitStopSeconds) < 0) {
      throw new Error("Pit-stop duration must be zero or greater.");
    }
    if (!Number.isFinite(Number(maxSegmentLength)) || Number(maxSegmentLength) <= 0) {
      throw new Error("Max segment length must be greater than zero.");
    }

    if (!generatedSvg) {
      generatedSvg = await createAnimation(
        startFile,
        endFile,
        Number(transitionSeconds),
        loopEnabled,
        Number(pitStopSeconds),
        Number(maxSegmentLength),
        fileManager,
      );
      generatedName = `${startFile.name.replace(/\.svg$/i, "")}-to-${endFile.name.replace(/\.svg$/i, "")}.svg`;
    }
    return generatedSvg;
  }

  async function previewTransition(event) {
    event.preventDefault();
    status = "";
    generating = true;
    try {
      const svg = await getGeneratedSvg();
      const blob = new Blob([svg], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const previousUrl = previewUrl;
      previewUrl = url;
      previewName = `${startFile.name} to ${endFile.name}`;
      previewSizeKb = (blob.size / 1024).toFixed(1);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
    } catch (error) {
      status = error.message;
    } finally {
      generating = false;
    }
  }

  async function downloadTransition() {
    status = "";
    generating = true;
    try {
      const svg = await getGeneratedSvg();
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = generatedName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      status = "Animated SVG downloaded.";
    } catch (error) {
      status = error.message;
    } finally {
      generating = false;
    }
  }
</script>

<svelte:head>
  <title>SVG transition generator</title>
  <meta name="description" content="Create an animated transition between two SVG images." />
</svelte:head>

<main>
  <h1>SVG transition generator</h1>

  <div class="workspace">
    <div class="settings-column">
      <UploadCard
        {startFile}
        {endFile}
        {startPreviewUrl}
        {endPreviewUrl}
        onFileSelect={fileManager.selectFile}
        onPreviewSource={openSourcePreview}
      />
      <SettingsCard
        bind:loopEnabled
        bind:transitionSeconds
        bind:pitStopSeconds
        bind:maxSegmentLength
        onChange={invalidateGenerated}
      />
    </div>
    <div class="result-column">
      <PreviewCard
        {previewUrl}
        {previewName}
        {previewSizeKb}
        {copyStatus}
        {enlargedSource}
        onCopy={copyGeneratedSvg}
        onOpenPreview={openSourcePreview}
        onClosePreview={closeSourcePreview}
      />
      <ActionsCard
        {generating}
        {status}
        onPreview={previewTransition}
        onDownload={downloadTransition}
      />
    </div>
  </div>
</main>

<style>
  :global(:root) {
    color-scheme: light;
    font: 16px/1.5 system-ui, sans-serif;
    background: #f4f3f0;
    color: #24211f;
  }

  :global(body) {
    max-width: 1080px;
    margin: 48px auto;
    padding: 0 20px;
  }

  h1 {
    margin-bottom: 8px;
  }

  :global(p),
  :global(small) {
    color: #625e59;
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 28px;
    margin-top: 28px;
    align-items: start;
  }

  .settings-column {
    display: grid;
    gap: 20px;
  }

  .result-column {
    display: grid;
    gap: 20px;
  }

  :global(input),
  :global(button) {
    font: inherit;
  }

  :global(button) {
    justify-self: start;
    padding: 10px 16px;
    border: 0;
    border-radius: 6px;
    background: #292421;
    color: white;
    cursor: pointer;
  }

  :global(button:disabled) {
    cursor: wait;
    opacity: 0.6;
  }

  @media (max-width: 720px) {
    .workspace {
      grid-template-columns: 1fr;
      column-gap: 0;
    }
  }
</style>
