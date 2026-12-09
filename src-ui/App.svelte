<script>
  import { onMount } from "svelte";

  const SVG_NS = "http://www.w3.org/2000/svg";

  let startFile = $state(null);
  let endFile = $state(null);
  let status = $state("");
  let generating = $state(false);

  onMount(() => {
    loadDefault("/img/elephant_ugly.svg", "elephant_ugly.svg")
      .then((file) => (startFile = file))
      .catch((error) => (status = `${error.message} Select both files manually if needed.`));

    loadDefault("/img/flower-mark.svg", "flower-mark.svg")
      .then((file) => (endFile = file))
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
    if (which === "start") startFile = file;
    else endFile = file;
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

  function cleanSvg(svg, prefix) {
    const clone = svg.cloneNode(true);
    const sourceWidth = Number.parseFloat(clone.getAttribute("width")) || 1024;
    const sourceHeight = Number.parseFloat(clone.getAttribute("height")) || 1024;
    clone.querySelectorAll("script, foreignObject, metadata, namedview").forEach((node) => node.remove());

    for (const element of [clone, ...clone.querySelectorAll("*")]) {
      for (const attribute of [...element.attributes]) {
        if (/^on/i.test(attribute.name) || /javascript:/i.test(attribute.value)) {
          element.removeAttribute(attribute.name);
        }
      }
    }

    const ids = new Map();
    for (const element of [clone, ...clone.querySelectorAll("[id]")]) {
      if (!element.id) continue;
      const originalId = element.id;
      const replacement = `${prefix}-${originalId}`;
      ids.set(originalId, replacement);
      element.id = replacement;
    }

    const rewriteReferences = (value) => value
      .replace(/url\(#([^)]+)\)/g, (match, id) => `url(#${ids.get(id) ?? id})`)
      .replace(/^#(.+)$/, (match, id) => `#${ids.get(id) ?? id}`);

    for (const element of [clone, ...clone.querySelectorAll("*")]) {
      for (const attribute of [...element.attributes]) {
        element.setAttribute(attribute.name, rewriteReferences(attribute.value));
      }
      if (element.localName === "style") {
        element.textContent = element.textContent.replace(/#([\w.-]+)/g, (match, id) =>
          ids.has(id) ? `#${ids.get(id)}` : match,
        );
      }
    }

    clone.setAttribute("x", "0");
    clone.setAttribute("y", "0");
    clone.setAttribute("width", "1024");
    clone.setAttribute("height", "1024");
    clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
    if (!clone.hasAttribute("viewBox")) {
      clone.setAttribute("viewBox", `0 0 ${sourceWidth} ${sourceHeight}`);
    }
    return clone;
  }

  async function createAnimation(start, end) {
    const [startSvg, endSvg] = await Promise.all([readSvg(start), readSvg(end)]);
    const output = document.implementation.createDocument(SVG_NS, "svg");
    const root = output.documentElement;
    root.setAttribute("width", "1024");
    root.setAttribute("height", "1024");
    root.setAttribute("viewBox", "0 0 1024 1024");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", `${start.name} transitions to ${end.name}`);

    const startLayer = output.createElementNS(SVG_NS, "g");
    startLayer.setAttribute("opacity", "1");
    const startAnimation = output.createElementNS(SVG_NS, "animate");
    startAnimation.setAttribute("attributeName", "opacity");
    startAnimation.setAttribute("from", "1");
    startAnimation.setAttribute("to", "0");
    startAnimation.setAttribute("dur", "2s");
    startAnimation.setAttribute("fill", "freeze");
    startLayer.append(startAnimation, output.importNode(cleanSvg(startSvg, "start"), true));

    const endLayer = output.createElementNS(SVG_NS, "g");
    endLayer.setAttribute("opacity", "0");
    const endAnimation = output.createElementNS(SVG_NS, "animate");
    endAnimation.setAttribute("attributeName", "opacity");
    endAnimation.setAttribute("from", "0");
    endAnimation.setAttribute("to", "1");
    endAnimation.setAttribute("dur", "2s");
    endAnimation.setAttribute("fill", "freeze");
    endLayer.append(endAnimation, output.importNode(cleanSvg(endSvg, "end"), true));

    root.append(startLayer, endLayer);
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
      const link = document.createElement("a");
      link.href = url;
      link.download = `${startFile.name.replace(/\.svg$/i, "")}-to-${endFile.name.replace(/\.svg$/i, "")}.svg`;
      link.click();
      URL.revokeObjectURL(url);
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
  <p>Choose two SVGs to create a standalone file that fades from the first image to the second.</p>

  <form onsubmit={generate}>
    <label>
      Start image
      <input type="file" accept=".svg,image/svg+xml" onchange={(event) => selectFile("start", event)} />
      <small>{startFile?.name ?? "Loading default image…"}</small>
    </label>

    <label>
      End image
      <input type="file" accept=".svg,image/svg+xml" onchange={(event) => selectFile("end", event)} />
      <small>{endFile?.name ?? "Loading default image…"}</small>
    </label>

    <button type="submit" disabled={generating}>
      {generating ? "Generating…" : "Download animated SVG"}
    </button>
  </form>

  <p class="status" role="status" aria-live="polite">{status}</p>
</main>

<style>
  :global(:root) {
    color-scheme: light;
    font: 16px/1.5 system-ui, sans-serif;
    background: #f4f3f0;
    color: #24211f;
  }

  :global(body) {
    max-width: 760px;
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

  form {
    display: grid;
    gap: 20px;
    margin: 28px 0;
    padding: 24px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  label {
    display: grid;
    gap: 8px;
    font-weight: 600;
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
</style>
