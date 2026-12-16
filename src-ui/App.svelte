<script>
  import { onDestroy, onMount } from "svelte";
  import ActionsCard from "./components/ActionsCard.svelte";
  import PreviewCard from "./components/PreviewCard.svelte";
  import SvgSettingsCard from "./components/SvgSettingsCard.svelte";
  import UploadCard from "./components/UploadCard.svelte";
  import VideoSettingsCard from "./components/VideoSettingsCard.svelte";
  import { createFileManager } from "./helpers/fileManager.js";
  import { createAnimation } from "./helpers/svgTransformer.js";

  function calculateAnimationDuration(fileCount, loop, transition, pitStop) {
    if (fileCount < 2 || !Number.isFinite(transition) || transition < 0.1 ||
        !Number.isFinite(pitStop) || pitStop < 0) {
      return null;
    }

    const segmentCount = loop ? fileCount : fileCount - 1;
    return segmentCount * (transition + pitStop + 0.001);
  }

  let sourceFiles = $state([]);
  let loopEnabled = $state(true);
  let transitionSeconds = $state(1);
  let pitStopSeconds = $state(2);
  let maxSegmentLength = $state(15);
  let videoFps = $state(30);
  let videoResolution = $state("1920x1080");
  let videoFormat = $state("mp4");
  let videoTime = $state(1);
  let videoFilename = $state("animation");
  let transparentBackground = $state(false);
  let videoTimeEdited = $state(false);
  let videoFilenameEdited = false;
  let status = $state("");
  let copyStatus = $state("");
  let generating = $state(false);
  let previewUrl = $state("");
  let previewName = $state("");
  let previewSizeKb = $state("");
  let enlargedSource = $state(null);
  let generatedSvg = $state("");
  let generatedName = "";
  let estimatedSvgDuration = $derived(calculateAnimationDuration(
    sourceFiles.length,
    loopEnabled,
    Number(transitionSeconds),
    Number(pitStopSeconds),
  ));

  $effect(() => {
    if (!videoTimeEdited && estimatedSvgDuration !== null) {
      videoTime = estimatedSvgDuration;
    }
  });

  onDestroy(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    sourceFiles.forEach(({ previewUrl: sourceUrl }) => URL.revokeObjectURL(sourceUrl));
  });

  onMount(() => {
    Promise.allSettled([
      fileManager.loadDefault("/img/elephant_ugly.svg", "elephant_ugly.svg"),
      fileManager.loadDefault("/img/flower-mark.svg", "flower-mark.svg"),
    ]).then((results) => {
      const loadedFiles = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      if (!sourceFiles.length) fileManager.setFiles(loadedFiles);
      const errors = results
        .filter((result) => result.status === "rejected")
        .map((result) => result.reason.message);
      if (errors.length) {
        status = `${errors.join(" ")} Select both files manually if needed.`;
      }
    });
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
    getFiles: () => sourceFiles,
    getEnlargedSource: () => enlargedSource,
    closePreview: closeSourcePreview,
    updateFiles: (files) => (sourceFiles = files),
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
    if (sourceFiles.length < 2) {
      throw new Error("Choose at least two SVG files.");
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
      const files = sourceFiles.map(({ file }) => file);
      generatedSvg = await createAnimation(
        files,
        Number(transitionSeconds),
        loopEnabled,
        Number(pitStopSeconds),
        Number(maxSegmentLength),
        fileManager,
      );
      const firstName = files[0].name.replace(/\.svg$/i, "");
      const lastName = files.at(-1).name.replace(/\.svg$/i, "");
      generatedName = `${firstName}-to-${lastName}.svg`;
      if (!videoFilenameEdited) videoFilename = `${firstName}-to-${lastName}`;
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
      previewName = sourceFiles.map(({ file }) => file.name).join(" to ");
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

  async function downloadVideo() {
    status = "";
    generating = true;
    try {
      if (!Number.isFinite(Number(videoTime)) || Number(videoTime) < 0.1) {
        throw new Error("Video time must be at least 0.1 seconds.");
      }
      const svg = await getGeneratedSvg();
      const response = await fetch("/api/videos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          svg,
          fps: Number(videoFps),
          resolution: videoResolution,
          format: videoFormat,
          duration: Number(videoTime),
          transparent: transparentBackground,
        }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error ?? "Could not create the output animation.");
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      const baseName = videoFilename.trim()
        .replace(/\.[^.]+$/, "")
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
        .trim() || "animation";
      link.download = `${baseName}.${videoFormat}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      status = `${videoFormat.toUpperCase()} animation downloaded.`;
    } catch (error) {
      status = error.message;
    } finally {
      generating = false;
    }
  }
</script>

<svelte:head>
  <title>SVG transition generator</title>
  <meta name="description" content="Create an animated transition sequence from multiple SVG images." />
</svelte:head>

<main>
  <header class="app-header">
    <h1>SVG transition generator</h1>
    <ActionsCard
      {generating}
      {status}
      onPreview={previewTransition}
      onDownload={downloadTransition}
      onMakeVideo={downloadVideo}
      {videoFormat}
    />
  </header>

  <div class="workspace">
    <div class="settings-column">
      <SvgSettingsCard
        bind:loopEnabled
        bind:transitionSeconds
        bind:pitStopSeconds
        bind:maxSegmentLength
        estimatedDuration={estimatedSvgDuration}
        onChange={invalidateGenerated}
      />
      <VideoSettingsCard
        bind:videoFps
        bind:videoResolution
        bind:videoFormat
        bind:videoTime
        bind:videoFilename
        bind:transparentBackground
        onVideoTimeInput={() => (videoTimeEdited = true)}
        onFilenameInput={() => (videoFilenameEdited = true)}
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
    </div>
  </div>
  <div class="files-area">
    <UploadCard
      files={sourceFiles}
      onAddFiles={fileManager.selectFiles}
      onRemoveFile={fileManager.removeFile}
      onMoveFile={fileManager.moveFile}
      onPreviewSource={openSourcePreview}
    />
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
    max-width: 1440px;
    margin: 24px auto;
    padding: 0 20px;
  }

  .app-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
  }

  h1 {
    margin: 0;
  }

  @media (max-width: 900px) {
    .app-header {
      align-items: flex-start;
      flex-direction: column;
      gap: 16px;
    }
  }

  :global(p),
  :global(small) {
    color: #625e59;
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 20px;
    margin-top: 16px;
    align-items: start;
  }

  .settings-column {
    display: grid;
    gap: 12px;
    container-type: inline-size;
  }

  .result-column {
    display: grid;
    gap: 12px;
  }

  .files-area {
    margin-top: 16px;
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
