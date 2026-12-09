<script>
  import { onDestroy, onMount } from "svelte";
  import { fromCircle, interpolate, toCircle } from "flubber";
  import svgpath from "svgpath";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MORPH_DURATION = "2s";
  const FRAME_COUNT = 17;
  const MORPH_OPTIONS = { maxSegmentLength: 20 };
  const STYLE_PROPERTIES = [
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "fill-rule",
    "stroke-dasharray",
    "stroke-dashoffset",
    "fill-opacity",
    "stroke-opacity",
  ];

  let startFile = $state(null);
  let endFile = $state(null);
  let status = $state("");
  let generating = $state(false);
  let previewUrl = $state("");
  let previewName = $state("");
  let startPreviewUrl = $state("");
  let endPreviewUrl = $state("");
  let enlargedSource = $state(null);
  let sourceDialog;

  onDestroy(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (startPreviewUrl) URL.revokeObjectURL(startPreviewUrl);
    if (endPreviewUrl) URL.revokeObjectURL(endPreviewUrl);
  });

  onMount(() => {
    loadDefault("/img/elephant_ugly.svg", "elephant_ugly.svg")
      .then((file) => setSourceFile("start", file))
      .catch((error) => (status = `${error.message} Select both files manually if needed.`));

    loadDefault("/img/flower-mark.svg", "flower-mark.svg")
      .then((file) => setSourceFile("end", file))
      .catch((error) => (status = `${error.message} Select both files manually if needed.`));
  });

  async function loadDefault(path, name) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Could not load ${name} (${response.status}).`);
    }

    return new File([await response.text()], name, { type: "image/svg+xml" });
  }

  function selectFile(which, event) {
    const file = event.currentTarget.files?.[0] ?? null;
    setSourceFile(which, file);
  }

  function setSourceFile(which, file) {
    if (which === "start") {
      if (enlargedSource?.src === startPreviewUrl) closeSourcePreview();
      if (startPreviewUrl) URL.revokeObjectURL(startPreviewUrl);
      startFile = file;
      startPreviewUrl = file ? URL.createObjectURL(file) : "";
    } else {
      if (enlargedSource?.src === endPreviewUrl) closeSourcePreview();
      if (endPreviewUrl) URL.revokeObjectURL(endPreviewUrl);
      endFile = file;
      endPreviewUrl = file ? URL.createObjectURL(file) : "";
    }
  }

  function openSourcePreview(src, name) {
    enlargedSource = { src, name };
    sourceDialog.showModal();
  }

  function closeSourcePreview() {
    if (sourceDialog?.open) sourceDialog.close();
    enlargedSource = null;
  }

  async function readSvg(file) {
    const text = await file.text();
    const document = new DOMParser().parseFromString(text, "image/svg+xml");
    const svg = document.documentElement;
    if (svg.localName !== "svg" || document.querySelector("parsererror")) {
      throw new Error(`${file.name} is not valid SVG.`);
    }

    return svg;
  }

  function getElementPath(element) {
    if (element.localName === "path") return element.getAttribute("d");
    if (element.localName === "circle" || element.localName === "ellipse") {
      const cx = Number(element.getAttribute("cx")) || 0;
      const cy = Number(element.getAttribute("cy")) || 0;
      const rx = element.localName === "circle"
        ? Number(element.getAttribute("r"))
        : Number(element.getAttribute("rx"));
      const ry = element.localName === "circle"
        ? rx
        : Number(element.getAttribute("ry"));
      if (!rx || !ry) return "";
      return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    if (element.localName === "rect") {
      const x = Number(element.getAttribute("x")) || 0;
      const y = Number(element.getAttribute("y")) || 0;
      const width = Number(element.getAttribute("width")) || 0;
      const height = Number(element.getAttribute("height")) || 0;
      if (!width || !height) return "";
      const rx = Math.min(Number(element.getAttribute("rx")) || 0, width / 2);
      const ry = Math.min(Number(element.getAttribute("ry")) || rx, height / 2);
      if (!rx || !ry) return `M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`;
      return `M ${x + rx} ${y} H ${x + width - rx} A ${rx} ${ry} 0 0 1 ${x + width} ${y + ry} V ${y + height - ry} A ${rx} ${ry} 0 0 1 ${x + width - rx} ${y + height} H ${x + rx} A ${rx} ${ry} 0 0 1 ${x} ${y + height - ry} V ${y + ry} A ${rx} ${ry} 0 0 1 ${x + rx} ${y} Z`;
    }
    if (element.localName === "line") {
      return `M ${element.getAttribute("x1") || 0} ${element.getAttribute("y1") || 0} L ${element.getAttribute("x2") || 0} ${element.getAttribute("y2") || 0}`;
    }
    if (element.localName === "polyline" || element.localName === "polygon") {
      const points = (element.getAttribute("points")?.match(/[-+]?(?:\d*\.?\d+)(?:e[-+]?\d+)?/gi) ?? [])
        .map(Number);
      if (points.length < 4 || points.length % 2 !== 0) return "";
      const path = points.reduce((result, value, index) =>
        result + `${index % 2 === 0 ? (index === 0 ? "M " : " L ") : " "}${value}`, "");
      return element.localName === "polygon" ? `${path} Z` : path;
    }
    return "";
  }

  function getViewportBounds(box, matrix) {
    const corners = [
      new DOMPoint(box.x, box.y),
      new DOMPoint(box.x + box.width, box.y),
      new DOMPoint(box.x, box.y + box.height),
      new DOMPoint(box.x + box.width, box.y + box.height),
    ].map((point) => point.matrixTransform(matrix));
    return {
      left: Math.min(...corners.map((point) => point.x)),
      top: Math.min(...corners.map((point) => point.y)),
      right: Math.max(...corners.map((point) => point.x)),
      bottom: Math.max(...corners.map((point) => point.y)),
    };
  }

  function extractShapes(svg) {
    const clone = svg.cloneNode(true);
    const sourceWidth = Number.parseFloat(clone.getAttribute("width")) || 1024;
    const sourceHeight = Number.parseFloat(clone.getAttribute("height")) || 1024;
    clone.querySelectorAll("script, foreignObject, metadata, namedview").forEach((node) => node.remove());
    for (const element of clone.querySelectorAll("*")) {
      for (const attribute of [...element.attributes]) {
        if (/^on/i.test(attribute.name) || /javascript:/i.test(attribute.value)) {
          element.removeAttribute(attribute.name);
        }
      }
    }

    if (!clone.hasAttribute("viewBox")) {
      clone.setAttribute("viewBox", `0 0 ${sourceWidth} ${sourceHeight}`);
    }
    clone.setAttribute("x", "0");
    clone.setAttribute("y", "0");
    clone.setAttribute("width", "1024");
    clone.setAttribute("height", "1024");
    clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
    clone.setAttribute("aria-hidden", "true");
    clone.style.cssText = "position:fixed;left:-1100px;top:0;width:1024px;height:1024px;visibility:hidden;display:block";
    document.body.append(clone);

    let background = null;
    const shapes = [];
    for (const element of clone.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line")) {
      if (element.closest("defs, clipPath, mask, marker, pattern, symbol")) continue;
      const d = getElementPath(element);
      if (!d) continue;

      const box = element.getBBox();
      const matrix = element.getCTM();
      if (!matrix) continue;
      const bounds = getViewportBounds(box, matrix);
      const computed = getComputedStyle(element);
      const isBackground = element.localName === "rect"
        && bounds.left <= 1
        && bounds.top <= 1
        && bounds.right >= 1023
        && bounds.bottom >= 1023;

      if (isBackground) {
        background ??= computed.fill;
        continue;
      }

      const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2)
        .matrixTransform(matrix);
      const transformedPath = svgpath(d)
        .matrix([matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f])
        .abs()
        .toString();
      const style = {};
      for (const property of STYLE_PROPERTIES) {
        style[property] = computed.getPropertyValue(property);
      }
      shapes.push({
        path: transformedPath,
        center: [center.x, center.y],
        fill: computed.fill,
        style,
      });
    }

    clone.remove();
    if (!shapes.length) {
      throw new Error("No supported SVG shapes were found.");
    }
    return { shapes, background };
  }

  function matchShapes(fromShapes, toShapes) {
    const pairs = [];
    const usedFrom = new Set();
    const usedTo = new Set();
    const addClosestPairs = (sameFillOnly) => {
      const candidates = [];
      fromShapes.forEach((from, fromIndex) => {
        if (usedFrom.has(fromIndex)) return;
        toShapes.forEach((to, toIndex) => {
          if (usedTo.has(toIndex) || (sameFillOnly && from.fill !== to.fill)) return;
          const dx = from.center[0] - to.center[0];
          const dy = from.center[1] - to.center[1];
          candidates.push({ fromIndex, toIndex, distance: dx * dx + dy * dy });
        });
      });
      candidates.sort((a, b) => a.distance - b.distance);
      for (const candidate of candidates) {
        if (usedFrom.has(candidate.fromIndex) || usedTo.has(candidate.toIndex)) continue;
        usedFrom.add(candidate.fromIndex);
        usedTo.add(candidate.toIndex);
        pairs.push({
          from: fromShapes[candidate.fromIndex],
          to: toShapes[candidate.toIndex],
        });
      }
    };

    addClosestPairs(true);
    addClosestPairs(false);
    fromShapes.forEach((shape, index) => {
      if (!usedFrom.has(index)) pairs.push({ from: shape, to: null });
    });
    toShapes.forEach((shape, index) => {
      if (!usedTo.has(index)) pairs.push({ from: null, to: shape });
    });
    return pairs;
  }

  function addStyleAnimations(output, path, from, to) {
    for (const property of STYLE_PROPERTIES) {
      const fromValue = from?.style[property];
      const toValue = to?.style[property];
      if (!fromValue || !toValue || fromValue === toValue) continue;
      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", property);
      animation.setAttribute("from", fromValue);
      animation.setAttribute("to", toValue);
      animation.setAttribute("dur", MORPH_DURATION);
      animation.setAttribute("fill", "remove");
      path.append(animation);
    }
  }

  function roundPathCoordinates(path) {
    return path.replace(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi, (value) => {
      const rounded = Math.round(Number(value) * 10) / 10;
      return Object.is(rounded, -0) ? "0" : String(rounded);
    });
  }

  async function createAnimation(start, end) {
    const [startSvg, endSvg] = await Promise.all([readSvg(start), readSvg(end)]);
    const from = extractShapes(startSvg);
    const to = extractShapes(endSvg);
    const output = document.implementation.createDocument(SVG_NS, "svg");
    const root = output.documentElement;
    root.setAttribute("width", "1024");
    root.setAttribute("height", "1024");
    root.setAttribute("viewBox", "0 0 1024 1024");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", `${start.name} transitions to ${end.name}`);

    const background = output.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", "1024");
    background.setAttribute("height", "1024");
    background.setAttribute("fill", to.background ?? from.background ?? "none");
    if (from.background && to.background && from.background !== to.background) {
      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", "fill");
      animation.setAttribute("from", from.background);
      animation.setAttribute("to", to.background);
      animation.setAttribute("dur", MORPH_DURATION);
      animation.setAttribute("fill", "remove");
      background.append(animation);
    }
    root.append(background);

    const pairs = matchShapes(from.shapes, to.shapes);
    const keyTimes = [];
    const valuesByProgress = Array.from({ length: FRAME_COUNT }, (_, index) => {
      const progress = 0.001 + (0.998 * index) / (FRAME_COUNT - 1);
      keyTimes.push((index / (FRAME_COUNT - 1)).toFixed(4));
      return progress;
    }).join(";");

    for (const pair of pairs) {
      const anchor = pair.from ?? pair.to;
      const radius = 0.1;
      const interpolator = pair.from && pair.to
        ? interpolate(pair.from.path, pair.to.path, MORPH_OPTIONS)
        : pair.from
          ? toCircle(pair.from.path, anchor.center[0], anchor.center[1], radius, MORPH_OPTIONS)
          : fromCircle(anchor.center[0], anchor.center[1], radius, pair.to.path, MORPH_OPTIONS);
      const values = valuesByProgress
        .split(";")
        .map(Number)
        .map((progress) => roundPathCoordinates(interpolator(progress)));
      const path = output.createElementNS(SVG_NS, "path");
      const finalStyle = pair.to?.style ?? pair.from.style;
      path.setAttribute("d", pair.to?.path ?? values[values.length - 1]);
      for (const property of STYLE_PROPERTIES) {
        if (finalStyle[property]) path.setAttribute(property, finalStyle[property]);
      }

      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", "d");
      animation.setAttribute("values", values.join(";"));
      animation.setAttribute("keyTimes", keyTimes.join(";"));
      animation.setAttribute("calcMode", "linear");
      animation.setAttribute("dur", MORPH_DURATION);
      animation.setAttribute("fill", pair.to ? "remove" : "freeze");
      path.append(animation);
      addStyleAnimations(output, path, pair.from, pair.to);
      if (pair.from && !pair.to) {
        const opacity = output.createElementNS(SVG_NS, "animate");
        opacity.setAttribute("attributeName", "opacity");
        opacity.setAttribute("from", "1");
        opacity.setAttribute("to", "0");
        opacity.setAttribute("dur", MORPH_DURATION);
        opacity.setAttribute("fill", "freeze");
        path.append(opacity);
      }
      root.append(path);
    }

    return new XMLSerializer().serializeToString(output);
  }

  async function generate(event) {
    event.preventDefault();
    status = "";
    if (!startFile || !endFile) {
      status = "Choose both SVG files.";
      return;
    }

    generating = true;
    try {
      const svg = await createAnimation(startFile, endFile);
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const previousUrl = previewUrl;
      previewUrl = url;
      previewName = `${startFile.name} to ${endFile.name}`;
      if (previousUrl) URL.revokeObjectURL(previousUrl);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${startFile.name.replace(/\.svg$/i, "")}-to-${endFile.name.replace(/\.svg$/i, "")}.svg`;
      link.click();
      status = "Animated preview ready; SVG downloaded.";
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
  <p>Choose two SVGs to morph their shapes into one another and download a standalone animated SVG.</p>

  <div class="workspace">
    <form onsubmit={generate}>
      <div class="source-row">
        <div class="source-control">
          <label for="start-image">Start image</label>
          <input id="start-image" type="file" accept=".svg,image/svg+xml" onchange={(event) => selectFile("start", event)} />
          <small>{startFile?.name ?? "Loading default image…"}</small>
        </div>
        {#if startPreviewUrl}
          <button
            class="source-preview-button"
            type="button"
            aria-label={`Show larger preview of ${startFile.name}`}
            onclick={() => openSourcePreview(startPreviewUrl, startFile.name)}
          >
            <img src={startPreviewUrl} alt="" />
          </button>
        {/if}
      </div>

      <div class="source-row">
        <div class="source-control">
          <label for="end-image">End image</label>
          <input id="end-image" type="file" accept=".svg,image/svg+xml" onchange={(event) => selectFile("end", event)} />
          <small>{endFile?.name ?? "Loading default image…"}</small>
        </div>
        {#if endPreviewUrl}
          <button
            class="source-preview-button"
            type="button"
            aria-label={`Show larger preview of ${endFile.name}`}
            onclick={() => openSourcePreview(endPreviewUrl, endFile.name)}
          >
            <img src={endPreviewUrl} alt="" />
          </button>
        {/if}
      </div>

      <button type="submit" disabled={generating}>
        {generating ? "Generating…" : "Download animated SVG"}
      </button>
    </form>

    <div class="result-column">
      <p class="status" role="status" aria-live="polite">{status}</p>
      {#if previewUrl}
        <section class="preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">Animated preview</h2>
          <img src={previewUrl} alt={`Animation: ${previewName}`} />
        </section>
      {/if}
    </div>
  </div>

  <dialog bind:this={sourceDialog} class="source-dialog" onclose={() => (enlargedSource = null)}>
    {#if enlargedSource}
      <div class="dialog-header">
        <h2>{enlargedSource.name}</h2>
        <button type="button" onclick={closeSourcePreview}>Close</button>
      </div>
      <img src={enlargedSource.src} alt={`Large preview of ${enlargedSource.name}`} />
    {/if}
  </dialog>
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

  p,
  small {
    color: #625e59;
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 28px;
    align-items: start;
  }

  form {
    display: grid;
    gap: 20px;
    margin: 28px 0;
    padding: 24px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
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

  input,
  button {
    font: inherit;
  }

  button {
    justify-self: start;
    padding: 10px 16px;
    border: 0;
    border-radius: 6px;
    background: #292421;
    color: white;
    cursor: pointer;
  }

  button:disabled {
    cursor: wait;
    opacity: 0.6;
  }

  .status {
    min-height: 1.5em;
  }

  .preview {
    margin-top: 32px;
  }

  .preview img {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border: 1px solid #dedbd6;
    border-radius: 8px;
    background: white;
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
    margin: 0;
    overflow-wrap: anywhere;
  }

  @media (max-width: 720px) {
    .workspace {
      grid-template-columns: 1fr;
      gap: 0;
    }

    .preview {
      margin-top: 16px;
    }
  }
</style>
