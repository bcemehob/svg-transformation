<script>
  import { onDestroy, onMount } from "svelte";
  import { fromCircle, interpolate, toCircle } from "flubber";
  import svgpath from "svgpath";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const FRAME_COUNT = 7;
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
  let sourceDialog;
  let generatedSvg = $state("");
  let generatedName = "";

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

  function formatFileSize(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function setSourceFile(which, file) {
    invalidateGenerated();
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
    sourceDialog.showModal();
  }

  function closeSourcePreview() {
    if (sourceDialog?.open) sourceDialog.close();
    enlargedSource = null;
  }

  async function copyGeneratedSvg() {
    try {
      await navigator.clipboard.writeText(generatedSvg);
      copyStatus = "";
    } catch (error) {
      copyStatus = `Could not copy SVG: ${error.message}`;
    }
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

  function cloneForExactOverlay(svg, prefix) {
    const clone = svg.cloneNode(true);
    const sourceWidth = Number.parseFloat(clone.getAttribute("width")) || 1024;
    const sourceHeight = Number.parseFloat(clone.getAttribute("height")) || 1024;
    clone.querySelectorAll("script, foreignObject, metadata, namedview").forEach((node) => node.remove());

    const elements = [clone, ...clone.querySelectorAll("*")];
    const ids = new Map();
    for (const element of elements) {
      if (!element.id) continue;
      const originalId = element.id;
      const replacement = `${prefix}-${originalId}`;
      ids.set(originalId, replacement);
      element.id = replacement;
    }

    for (const element of elements) {
      for (const attribute of [...element.attributes]) {
        if (/^on/i.test(attribute.name) || /javascript:/i.test(attribute.value)) {
          element.removeAttribute(attribute.name);
          continue;
        }
        const value = attribute.value
          .replace(/url\(\s*["']?#([^)'" )]+)["']?\s*\)/g, (match, id) => `url(#${ids.get(id) ?? id})`)
          .replace(/^#(.+)$/, (match, id) => `#${ids.get(id) ?? id}`);
        element.setAttribute(attribute.name, value);
      }
      if (element.localName === "style") {
        element.textContent = element.textContent.replace(/#([\w.-]+)/g, (match, id) =>
          ids.has(id) ? `#${ids.get(id)}` : match,
        );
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
    return clone;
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

  function setAnimationTiming(animation, seconds, loop, pitStop) {
    animation.setAttribute("dur", `${loop ? seconds * 2 + pitStop * 2 : seconds}s`);
    animation.setAttribute("begin", `${pitStop}s`);
    animation.setAttribute("fill", "freeze");
    if (loop) animation.setAttribute("repeatCount", "indefinite");
  }

  function formatKeyTime(value) {
    return Number(value.toFixed(6)).toString();
  }

  function getLoopAttributeTimeline(from, to, seconds, pitStop) {
    if (pitStop === 0) {
      return { values: [from, to, from], keyTimes: ["0", "0.5", "1"] };
    }

    const cycleDuration = seconds * 2 + pitStop * 2;
    return {
      values: [from, to, to, from, from],
      keyTimes: [
        "0",
        formatKeyTime(seconds / cycleDuration),
        formatKeyTime((seconds + pitStop) / cycleDuration),
        formatKeyTime((seconds * 2 + pitStop) / cycleDuration),
        "1",
      ],
    };
  }

  function addStyleAnimations(output, path, from, to, seconds, loop, pitStop) {
    for (const property of STYLE_PROPERTIES) {
      const fromValue = from?.style[property];
      const toValue = to?.style[property];
      if (!fromValue || !toValue || fromValue === toValue) continue;
      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", property);
      if (loop) {
        const timeline = getLoopAttributeTimeline(fromValue, toValue, seconds, pitStop);
        animation.setAttribute("values", timeline.values.join(";"));
        animation.setAttribute("keyTimes", timeline.keyTimes.join(";"));
      } else {
        animation.setAttribute("from", fromValue);
        animation.setAttribute("to", toValue);
      }
      setAnimationTiming(animation, seconds, loop, pitStop);
      path.append(animation);
    }
  }

  function roundPathCoordinates(path) {
    return svgpath(path).rel().round(1).toString();
  }

  async function createAnimation(start, end, seconds, loop, pitStop, maxSegmentLength) {
    const [startSvg, endSvg] = await Promise.all([readSvg(start), readSvg(end)]);
    const from = extractShapes(startSvg);
    const to = extractShapes(endSvg);
    const morphOptions = { maxSegmentLength };
    const output = document.implementation.createDocument(SVG_NS, "svg");
    const root = output.documentElement;
    root.setAttribute("width", "1024");
    root.setAttribute("height", "1024");
    root.setAttribute("viewBox", "0 0 1024 1024");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", `${start.name} transitions to ${end.name}`);

    const fromBackground = from.background ?? "none";
    const toBackground = to.background ?? "none";
    const background = output.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", "1024");
    background.setAttribute("height", "1024");
    background.setAttribute("fill", fromBackground);
    if (fromBackground !== toBackground) {
      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", "fill");
      if (loop) {
        const timeline = getLoopAttributeTimeline(fromBackground, toBackground, seconds, pitStop);
        animation.setAttribute("values", timeline.values.join(";"));
        animation.setAttribute("keyTimes", timeline.keyTimes.join(";"));
      } else {
        animation.setAttribute("from", fromBackground);
        animation.setAttribute("to", toBackground);
      }
      setAnimationTiming(animation, seconds, loop, pitStop);
      background.append(animation);
    }
    root.append(background);

    const pairs = matchShapes(from.shapes, to.shapes);
    const progresses = Array.from(
      { length: FRAME_COUNT },
      (_, index) => 0.001 + (0.998 * index) / (FRAME_COUNT - 1),
    );

    for (const pair of pairs) {
      const anchor = pair.from ?? pair.to;
      const radius = 0.1;
      const interpolator = pair.from && pair.to
        ? interpolate(pair.from.path, pair.to.path, morphOptions)
        : pair.from
          ? toCircle(pair.from.path, anchor.center[0], anchor.center[1], radius, morphOptions)
          : fromCircle(anchor.center[0], anchor.center[1], radius, pair.to.path, morphOptions);
      const forwardValues = progresses.map((progress) => roundPathCoordinates(interpolator(progress)));
      let values = forwardValues;
      let keyTimes = values.map((_, index) => (index / (values.length - 1)).toFixed(4));
      if (loop) {
        values = [...forwardValues, ...forwardValues.slice(0, -1).reverse()];
        if (pitStop > 0) {
          const cycleDuration = seconds * 2 + pitStop * 2;
          values.splice(FRAME_COUNT, 0, forwardValues[FRAME_COUNT - 1]);
          values.push(forwardValues[0]);
          keyTimes = [
            ...forwardValues.map((_, index) =>
              formatKeyTime((seconds * index) / ((FRAME_COUNT - 1) * cycleDuration))),
            formatKeyTime((seconds + pitStop) / cycleDuration),
            ...Array.from({ length: FRAME_COUNT - 1 }, (_, index) =>
              formatKeyTime((seconds + pitStop + (seconds * (index + 1)) / (FRAME_COUNT - 1)) / cycleDuration)),
            "1",
          ];
        } else {
          keyTimes = values.map((_, index) => (index / (values.length - 1)).toFixed(4));
        }
      }
      const path = output.createElementNS(SVG_NS, "path");
      path.setAttribute("d", pair.from?.path ?? values[0]);
      if (!pair.from && pair.to) path.setAttribute("opacity", "0");
      for (const property of STYLE_PROPERTIES) {
        const sourceStyle = pair.from?.style ?? pair.to.style;
        if (sourceStyle[property]) path.setAttribute(property, sourceStyle[property]);
      }

      const animation = output.createElementNS(SVG_NS, "animate");
      animation.setAttribute("attributeName", "d");
      animation.setAttribute("values", values.join(";"));
      animation.setAttribute("keyTimes", keyTimes.join(";"));
      animation.setAttribute("calcMode", "linear");
      setAnimationTiming(animation, seconds, loop, pitStop);
      path.append(animation);
      addStyleAnimations(output, path, pair.from, pair.to, seconds, loop, pitStop);
      if (pair.from && !pair.to) {
        const opacity = output.createElementNS(SVG_NS, "animate");
        opacity.setAttribute("attributeName", "opacity");
        if (loop) {
          const timeline = getLoopAttributeTimeline("1", "0", seconds, pitStop);
          opacity.setAttribute("values", timeline.values.join(";"));
          opacity.setAttribute("keyTimes", timeline.keyTimes.join(";"));
        } else {
          opacity.setAttribute("from", "1");
          opacity.setAttribute("to", "0");
        }
        setAnimationTiming(opacity, seconds, loop, pitStop);
        path.append(opacity);
      } else if (!pair.from && pair.to) {
        const opacity = output.createElementNS(SVG_NS, "animate");
        opacity.setAttribute("attributeName", "opacity");
        if (loop) {
          const timeline = getLoopAttributeTimeline("0", "1", seconds, pitStop);
          opacity.setAttribute("values", timeline.values.join(";"));
          opacity.setAttribute("keyTimes", timeline.keyTimes.join(";"));
        } else {
          opacity.setAttribute("from", "0");
          opacity.setAttribute("to", "1");
        }
        setAnimationTiming(opacity, seconds, loop, pitStop);
        path.append(opacity);
      }

      if (!loop && pair.to) {
        const exactTarget = output.createElementNS(SVG_NS, "set");
        exactTarget.setAttribute("attributeName", "d");
        exactTarget.setAttribute("to", pair.to.path);
        exactTarget.setAttribute("begin", `${pitStop + seconds + 0.001}s`);
        exactTarget.setAttribute("fill", "freeze");
        path.append(exactTarget);
      }
      root.append(path);
    }

    if (loop && pitStop > 0) {
      const cycleDuration = seconds * 2 + pitStop * 2;
      const sourceOverlay = output.createElementNS(SVG_NS, "g");
      sourceOverlay.setAttribute("opacity", "1");
      sourceOverlay.append(output.importNode(cloneForExactOverlay(startSvg, "source"), true));
      const sourceVisibility = output.createElementNS(SVG_NS, "animate");
      sourceVisibility.setAttribute("attributeName", "opacity");
      sourceVisibility.setAttribute("values", "0;1;1");
      sourceVisibility.setAttribute(
        "keyTimes",
        `0;${formatKeyTime((seconds * 2 + pitStop) / cycleDuration)};1`,
      );
      sourceVisibility.setAttribute("calcMode", "discrete");
      sourceVisibility.setAttribute("dur", `${cycleDuration}s`);
      sourceVisibility.setAttribute("begin", `${pitStop}s`);
      sourceVisibility.setAttribute("repeatCount", "indefinite");
      sourceVisibility.setAttribute("fill", "freeze");
      sourceOverlay.append(sourceVisibility);
      root.append(sourceOverlay);

      const targetOverlay = output.createElementNS(SVG_NS, "g");
      targetOverlay.setAttribute("opacity", "0");
      targetOverlay.append(output.importNode(cloneForExactOverlay(endSvg, "target"), true));
      const targetVisibility = output.createElementNS(SVG_NS, "animate");
      targetVisibility.setAttribute("attributeName", "opacity");
      targetVisibility.setAttribute("values", "0;1;0;0");
      targetVisibility.setAttribute(
        "keyTimes",
        `0;${formatKeyTime(seconds / cycleDuration)};${formatKeyTime((seconds + pitStop) / cycleDuration)};1`,
      );
      targetVisibility.setAttribute("calcMode", "discrete");
      targetVisibility.setAttribute("dur", `${cycleDuration}s`);
      targetVisibility.setAttribute("begin", `${pitStop}s`);
      targetVisibility.setAttribute("repeatCount", "indefinite");
      targetVisibility.setAttribute("fill", "freeze");
      targetOverlay.append(targetVisibility);
      root.append(targetOverlay);
    } else if (!loop) {
      if (pitStop > 0) {
        const sourceOverlay = output.createElementNS(SVG_NS, "g");
        sourceOverlay.setAttribute("opacity", "1");
        sourceOverlay.append(output.importNode(cloneForExactOverlay(startSvg, "source"), true));
        const hideSource = output.createElementNS(SVG_NS, "set");
        hideSource.setAttribute("attributeName", "opacity");
        hideSource.setAttribute("to", "0");
        hideSource.setAttribute("begin", `${pitStop}s`);
        hideSource.setAttribute("fill", "freeze");
        sourceOverlay.append(hideSource);
        root.append(sourceOverlay);
      }

      const targetOverlay = output.createElementNS(SVG_NS, "g");
      targetOverlay.setAttribute("opacity", "0");
      targetOverlay.append(output.importNode(cloneForExactOverlay(endSvg, "target"), true));
      const showTarget = output.createElementNS(SVG_NS, "set");
      showTarget.setAttribute("attributeName", "opacity");
      showTarget.setAttribute("to", "1");
      showTarget.setAttribute("begin", `${pitStop + seconds + 0.001}s`);
      showTarget.setAttribute("fill", "freeze");
      targetOverlay.append(showTarget);
      root.append(targetOverlay);
    }

    return new XMLSerializer().serializeToString(output);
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
  <p>Choose two SVGs to morph their shapes into one another and download a standalone animated SVG.</p>

  <div class="workspace">
    <div class="settings-column">
      <h2 class="column-heading">Settings</h2>
      <form onsubmit={previewTransition}>
        <div class="source-row">
          <div class="source-control">
            <label for="start-image">Start image</label>
            <input id="start-image" type="file" accept=".svg,image/svg+xml" onchange={(event) => selectFile("start", event)} />
            <small>{startFile ? `${startFile.name} · ${formatFileSize(startFile.size)}` : "Loading default image…"}</small>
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
            <small>{endFile ? `${endFile.name} · ${formatFileSize(endFile.size)}` : "Loading default image…"}</small>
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

        <label class="loop-option">
          <input type="checkbox" bind:checked={loopEnabled} onchange={invalidateGenerated} />
          Loop forward and back
        </label>

        <label class="duration-option">
          One-way duration (seconds)
          <input
            type="number"
            min="0.1"
            step="any"
            bind:value={transitionSeconds}
            onchange={invalidateGenerated}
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
            onchange={invalidateGenerated}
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
            onchange={invalidateGenerated}
          />
          <small>Lower gives smoother detail and larger files; higher reduces detail and size.</small>
        </label>

        <div class="actions">
          <button type="submit" disabled={generating}>Preview</button>
          <button type="button" disabled={generating} onclick={downloadTransition}>Download</button>
        </div>
      </form>
    </div>

    <div class="result-column">
      <section class="preview" aria-labelledby="preview-heading">
        <div class="preview-header">
          <h2 class="column-heading" id="preview-heading">
            {previewUrl ? `Preview (${previewSizeKb} KB)` : "Preview"}
          </h2>
          {#if previewUrl}
            <button
              class="copy-svg-button"
              type="button"
              aria-label="Copy SVG source to clipboard"
              title="Copy SVG source to clipboard"
              onclick={copyGeneratedSvg}
            >
              &#10697;
            </button>
          {/if}
        </div>
        {#if copyStatus}
          <p class="copy-status" role="status" aria-live="polite">{copyStatus}</p>
        {/if}
        {#if previewUrl}
          <button
            class="result-preview-button"
            type="button"
            aria-label={`Show larger preview of ${previewName}`}
            onclick={() => openSourcePreview(previewUrl, previewName)}
          >
            <img src={previewUrl} alt={`Animation: ${previewName}`} />
          </button>
        {/if}
      </section>
      {#if status}
        <p class="status" role="status" aria-live="polite">{status}</p>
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
    margin-top: 28px;
    align-items: start;
  }

  .column-heading {
    margin: 0 0 20px;
  }

  form {
    display: grid;
    gap: 20px;
    margin: 0;
    padding: 24px;
    background: white;
    border: 1px solid #dedbd6;
    border-radius: 12px;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 12px;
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
    margin: 0;
  }

  .preview-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
  }

  .preview-header .column-heading {
    margin: 0;
  }

  .copy-svg-button {
    padding: 4px 8px;
    border-radius: 8px;
    background: transparent;
    color: #24211f;
    font-size: 1.6rem;
    line-height: 1;
  }

  .copy-svg-button:hover {
    background: #e8e6e2;
  }

  .copy-svg-button:focus-visible {
    outline: 2px solid #24211f;
    outline-offset: 2px;
  }

  .result-preview-button {
    display: block;
    width: 100%;
    padding: 0;
    overflow: hidden;
    border: 1px solid #dedbd6;
    border-radius: 8px;
    background: white;
    cursor: zoom-in;
  }

  .result-preview-button img {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    object-fit: contain;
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

  .copy-status {
    margin: -12px 0 12px;
  }

  .dialog-header h2 {
    margin: 0;
    overflow-wrap: anywhere;
  }

  @media (max-width: 720px) {
    .workspace {
      grid-template-columns: 1fr;
      column-gap: 0;
    }
  }
</style>
