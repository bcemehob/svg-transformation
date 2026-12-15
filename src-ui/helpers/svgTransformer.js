import { fromCircle, interpolate, toCircle } from "flubber";
import svgpath from "svgpath";

const SVG_NS = "http://www.w3.org/2000/svg";
const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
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

function createRootElement(output, start, end) {
  const root = output.documentElement
  root.setAttribute("width", String(CANVAS_WIDTH))
  root.setAttribute("height", String(CANVAS_HEIGHT))
  root.setAttribute("viewBox", `0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`)
  root.setAttribute("role", "img")
  root.setAttribute("aria-label", `${start.name} transitions to ${end.name}`)
  return root
}

function createSegmentSet(begin, output, endOpacity = "1") {
  const element = output.createElementNS(SVG_NS, "set");
  element.setAttribute("attributeName", "opacity");
  element.setAttribute("to", endOpacity);
  element.setAttribute("begin", `${begin}s`);
  element.setAttribute("fill", "freeze");
  return element;
}


function extractShapes(svg) {
  const clone = svg.cloneNode(true);
  const sourceWidth = Number.parseFloat(clone.getAttribute("width")) || CANVAS_WIDTH;
  const sourceHeight = Number.parseFloat(clone.getAttribute("height")) || CANVAS_HEIGHT;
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
  clone.setAttribute("width", String(CANVAS_WIDTH));
  clone.setAttribute("height", String(CANVAS_HEIGHT));
  clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
  clone.setAttribute("aria-hidden", "true");
  clone.style.cssText = `position:fixed;left:-2200px;top:0;width:${CANVAS_WIDTH}px;height:${CANVAS_HEIGHT}px;visibility:hidden;display:block`;
  document.body.append(clone);

  let background = null;
  const shapes = [];
  const viewBoxValues = (clone.getAttribute("viewBox") || `0 0 ${sourceWidth} ${sourceHeight}`)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const viewportMatrix = clone.getCTM();
  const viewportBounds = viewportMatrix
    ? getViewportBounds({
        x: viewBoxValues[0] || 0,
        y: viewBoxValues[1] || 0,
        width: viewBoxValues[2] || sourceWidth,
        height: viewBoxValues[3] || sourceHeight,
      }, viewportMatrix)
    : null;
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
      && viewportBounds
      && bounds.left <= viewportBounds.left + 1
      && bounds.top <= viewportBounds.top + 1
      && bounds.right >= viewportBounds.right - 1
      && bounds.bottom >= viewportBounds.bottom - 1;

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

function sanitizeAndRewriteElementAttributes(element, ids) {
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
}

function cloneForExactOverlay(svg, prefix) {
  const clone = svg.cloneNode(true);
  const sourceWidth = Number.parseFloat(clone.getAttribute("width")) || CANVAS_WIDTH;
  const sourceHeight = Number.parseFloat(clone.getAttribute("height")) || CANVAS_HEIGHT;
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
    sanitizeAndRewriteElementAttributes(element, ids);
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
  clone.setAttribute("width", String(CANVAS_WIDTH));
  clone.setAttribute("height", String(CANVAS_HEIGHT));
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

async function createPairAnimation(start, end, seconds, loop, pitStop, maxSegmentLength, fileManager, prefix) {
  const [startSvg, endSvg] = await Promise.all([
    fileManager.readSvg(start),
    fileManager.readSvg(end),
  ]);
  const from = extractShapes(startSvg);
  const to = extractShapes(endSvg);
  const morphOptions = { maxSegmentLength };
  const output = document.implementation.createDocument(SVG_NS, "svg");
  const root = createRootElement(output, start, end);

  const fromBackground = from.background ?? "none";
  const toBackground = to.background ?? "none";
  const background = output.createElementNS(SVG_NS, "rect");
  background.setAttribute("width", String(CANVAS_WIDTH));
  background.setAttribute("height", String(CANVAS_HEIGHT));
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
    sourceOverlay.append(output.importNode(cloneForExactOverlay(startSvg, `${prefix}-source`), true));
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
    targetOverlay.append(output.importNode(cloneForExactOverlay(endSvg, `${prefix}-target`), true));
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
      sourceOverlay.append(output.importNode(cloneForExactOverlay(startSvg, `${prefix}-source`), true));
      sourceOverlay.append(createSegmentSet(pitStop, output, "0"));
      root.append(sourceOverlay);
    }

    const targetOverlay = output.createElementNS(SVG_NS, "g");
    targetOverlay.setAttribute("opacity", "0");
    targetOverlay.append(output.importNode(cloneForExactOverlay(endSvg, `${prefix}-target`), true));
    const showTarget = createSegmentSet(pitStop + seconds + 0.001, output);
    targetOverlay.append(showTarget);
    root.append(targetOverlay);
  }

  return new XMLSerializer().serializeToString(output);
}

export async function createAnimation(files, seconds, loop, pitStop, maxSegmentLength, fileManager) {
  if (files.length < 2) {
    throw new Error("Choose at least two SVG files.");
  }

  const pairCount = loop ? files.length : files.length - 1;
  const segmentDuration = pitStop + seconds + 0.001;
  const totalDuration = pairCount * segmentDuration;
  const output = document.implementation.createDocument(SVG_NS, "svg");
  const root = output.documentElement;
  root.setAttribute("width", String(CANVAS_WIDTH));
  root.setAttribute("height", String(CANVAS_HEIGHT));
  root.setAttribute("viewBox", `0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`);
  root.setAttribute("role", "img");
  root.setAttribute(
    "aria-label",
    `SVG transition sequence: ${files.map((file) => file.name).join(" to ")}`,
  );

  for (let index = 0; index < pairCount; index += 1) {
    const start = files[index];
    const end = files[(index + 1) % files.length];
    const pairSvg = await createPairAnimation(
      start,
      end,
      seconds,
      false,
      pitStop,
      maxSegmentLength,
      fileManager,
      `transition-${index}`,
    );
    const pairDocument = new DOMParser().parseFromString(pairSvg, "image/svg+xml");
    const pairRoot = pairDocument.documentElement;
    const group = output.createElementNS(SVG_NS, "g");
    const offset = index * segmentDuration;
    const morphStart = offset + pitStop;
    const morphEnd = morphStart + seconds;
    const segmentEnd = offset + segmentDuration;
    group.setAttribute("opacity", "0");

    for (const child of pairRoot.children) {
      group.append(output.importNode(child, true));
    }

    for (const animation of group.querySelectorAll("animate, set")) {
      if (animation.closest("svg")) continue;
      const attributeName = animation.getAttribute("attributeName");
      const target = animation.parentElement;
      if (animation.localName === "animate") {
        configureAnimationForSequence({
          animation,
          target,
          attributeName,
          morphStart,
          morphEnd,
          segmentEnd,
          totalDuration,
          seconds,
          loop,
        });
      } else if (attributeName === "d") {
        animation.remove();
      } else if (attributeName && animation.hasAttribute("to")) {
        replaceSetWithSequenceAnimation(animation, offset, totalDuration, loop);
      }
    }

    if (loop) {
      group.append(createLoopSegmentVisibilityAnimation(segmentEnd, offset, totalDuration, index));
    } else {
      group.append(createSegmentSet(offset, output));
      if (index < pairCount - 1) {
        group.append(createSegmentSet(segmentEnd, output, "0"));
      }
    }

    root.append(group);
  }

  function configureAnimationForSequence({
    animation,
    target,
    attributeName,
    morphStart,
    morphEnd,
    segmentEnd,
    totalDuration,
    seconds,
    loop,
  }) {
    const from = target.getAttribute(attributeName) ?? animation.getAttribute("from");
    const to = animation.getAttribute("to");
    if (attributeName === "d" && animation.hasAttribute("values")) {
      configurePathMorphTimeline(
        animation,
        target,
        from,
        morphStart,
        segmentEnd,
        totalDuration,
        seconds,
      );
    } else if (from !== null && to !== null) {
      const values = [from];
      const keyTimes = [0];
      if (morphStart > 0) {
        values.push(from);
        keyTimes.push(morphStart / totalDuration);
      }
      values.push(to);
      keyTimes.push(morphEnd / totalDuration);
      if (morphEnd < totalDuration) {
        values.push(to);
        keyTimes.push(1);
      }
      animation.setAttribute("values", values.join(";"));
      animation.setAttribute("keyTimes", keyTimes.map(formatKeyTime).join(";"));
      animation.removeAttribute("from");
      animation.removeAttribute("to");
    }
    animation.setAttribute("begin", "0s");
    animation.setAttribute("dur", `${totalDuration}s`);
    animation.setAttribute("fill", "freeze");
    if (loop) animation.setAttribute("repeatCount", "indefinite");
  }

  function configurePathMorphTimeline(
    animation,
    target,
    from,
    morphStart,
    segmentEnd,
    totalDuration,
    seconds,
  ) {
    const frameValues = animation.getAttribute("values").split(";");
    const frameTimes = animation.getAttribute("keyTimes").split(";").map(Number);
    const exactTarget = [...target.children].find((child) =>
      child.localName === "set" && child.getAttribute("attributeName") === "d",
    )?.getAttribute("to") ?? frameValues.at(-1);
    const values = [from];
    const keyTimes = [0];
    if (morphStart > 0) {
      values.push(from);
      keyTimes.push(morphStart / totalDuration);
    }
    for (let frameIndex = 1; frameIndex < frameValues.length; frameIndex += 1) {
      values.push(frameValues[frameIndex]);
      keyTimes.push((morphStart + frameTimes[frameIndex] * seconds) / totalDuration);
    }
    values.push(exactTarget);
    keyTimes.push(segmentEnd / totalDuration);
    if (segmentEnd < totalDuration) {
      values.push(exactTarget);
      keyTimes.push(1);
    }
    animation.setAttribute("values", values.join(";"));
    animation.setAttribute("keyTimes", keyTimes.map(formatKeyTime).join(";"));
    animation.removeAttribute("from");
    animation.removeAttribute("to");
    animation.setAttribute("calcMode", "linear");
  }

  function replaceSetWithSequenceAnimation(set, offset, totalDuration, loop) {
    const attributeName = set.getAttribute("attributeName");
    const target = set.parentElement;
    const from = target.getAttribute(attributeName) ?? "";
    const to = set.getAttribute("to");
    const eventTime = offset + Number.parseFloat(set.getAttribute("begin"));
    const values = [from, to];
    const keyTimes = [0, eventTime / totalDuration];
    if (eventTime < totalDuration) {
      values.push(to);
      keyTimes.push(1);
    }

    const replacement = set.ownerDocument.createElementNS(SVG_NS, "animate");
    replacement.setAttribute("attributeName", attributeName);
    replacement.setAttribute("values", values.join(";"));
    replacement.setAttribute("keyTimes", keyTimes.map(formatKeyTime).join(";"));
    replacement.setAttribute("calcMode", "discrete");
    replacement.setAttribute("begin", "0s");
    replacement.setAttribute("dur", `${totalDuration}s`);
    replacement.setAttribute("fill", "freeze");
    if (loop) replacement.setAttribute("repeatCount", "indefinite");
    set.replaceWith(replacement);
  }

  function createLoopSegmentVisibilityAnimation(segmentEnd, offset, totalDuration, index) {
    const element = output.createElementNS(SVG_NS, "animate");
    element.setAttribute("attributeName", "opacity");
    element.setAttribute("dur", `${totalDuration}s`);
    element.setAttribute("repeatCount", "indefinite");
    element.setAttribute("calcMode", "discrete");
    element.setAttribute("fill", "freeze");
    if (index === 0) {
      element.setAttribute("values", "1;0;1");
      element.setAttribute(
        "keyTimes",
        `0;${formatKeyTime(segmentEnd / totalDuration)};1`,
      );
    } else {
      const keyTimes = segmentEnd === totalDuration
        ? `0;${formatKeyTime(offset / totalDuration)};1`
        : `0;${formatKeyTime(offset / totalDuration)};${formatKeyTime(segmentEnd / totalDuration)};1`;
      const values = segmentEnd === totalDuration ? "0;1;0" : "0;1;0;0";
      element.setAttribute("values", values);
      element.setAttribute("keyTimes", keyTimes);
    }
    return element;
  }

  return new XMLSerializer().serializeToString(output);
}

