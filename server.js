import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const MAX_BODY_BYTES = 20 * 1024 * 1024;
const DEFAULT_FPS = 30;
const DEFAULT_RESOLUTION = "1920x1080";
const VIDEO_FORMATS = new Set(["webm", "mp4", "mkv", "mov", "webp", "gif", "apng", "png"]);
const VIDEO_CONTENT_TYPES = {
  webm: "video/webm",
  mp4: "video/mp4",
  mkv: "video/x-matroska",
  mov: "video/quicktime",
  webp: "image/webp",
  gif: "image/gif",
  apng: "image/apng",
  png: "image/png",
};

function sendJson(response, status, value) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

async function readJsonBody(request) {
  const declaredLength = Number(request.headers["content-length"]);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    request.resume();
    throw Object.assign(new Error("Request body must be 20 MB or smaller."), { status: 413 });
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      request.resume();
      throw Object.assign(new Error("Request body must be 20 MB or smaller."), { status: 413 });
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 });
  }
}

function validateVideoRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw Object.assign(new Error("Request body must be a JSON object."), { status: 400 });
  }
  if (typeof body.svg !== "string" || !/<svg(?:\s|>)/i.test(body.svg)) {
    throw Object.assign(new Error("Provide an animated SVG in the `svg` field."), { status: 400 });
  }
  if (Buffer.byteLength(body.svg, "utf8") > MAX_BODY_BYTES) {
    throw Object.assign(new Error("SVG must be 20 MB or smaller."), { status: 413 });
  }

  const fps = body.fps ?? DEFAULT_FPS;
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) {
    throw Object.assign(new Error("`fps` must be an integer from 1 to 120."), { status: 400 });
  }

  const resolution = body.resolution ?? DEFAULT_RESOLUTION;
  const dimensions = typeof resolution === "string" && resolution.match(/^(\d{1,4})x(\d{1,4})$/);
  if (!dimensions || Number(dimensions[1]) < 1 || Number(dimensions[2]) < 1 ||
      Number(dimensions[1]) * Number(dimensions[2]) > 16_777_216) {
    throw Object.assign(
      new Error("`resolution` must be WIDTHxHEIGHT with no more than 16 megapixels."),
      { status: 400 },
    );
  }

  const format = body.format ?? "mp4";
  if (typeof format !== "string" || !VIDEO_FORMATS.has(format)) {
    throw Object.assign(new Error("`format` must be a supported output format."), { status: 400 });
  }

  const transparent = body.transparent ?? false;
  if (typeof transparent !== "boolean") {
    throw Object.assign(new Error("`transparent` must be a boolean."), { status: 400 });
  }

  const duration = body.duration;
  if (duration !== undefined && (!Number.isFinite(duration) || duration < 0.1)) {
    throw Object.assign(new Error("`duration` must be a number of at least 0.1 seconds."), {
      status: 400,
    });
  }

  return { svg: body.svg, fps, resolution, format, transparent, duration };
}

async function createVideo({ svg, fps, resolution, format, transparent, duration }) {
  const workDir = await mkdtemp(join(tmpdir(), "svg-video-"));
  const outputDir = join(workDir, "out");
  await mkdir(outputDir);

  try {
    await writeFile(join(workDir, "input.svg"), svg, "utf8");
    await execFileAsync(
      "npx",
      [
        "-y",
        "-p",
        "@gehdoc/svg-to-video",
        "svg-to-video",
        "input.svg",
        String(fps),
        "./out",
        ...(duration === undefined ? [] : ["--duration", String(duration)]),
        "--resolution", 
        resolution,
        "--format",
        format,
        ...(transparent ? ["--transparent"] : []),
      ],
      { cwd: workDir, timeout: 300_000, maxBuffer: 10 * 1024 * 1024 },
    );

    const outputFiles = await readdir(outputDir);
    const videoName = outputFiles.find((name) => name.toLowerCase().endsWith(`.${format}`));
    if (!videoName) throw new Error(`The video renderer did not produce a ${format} file.`);

    return {
      path: join(outputDir, videoName),
      format,
      cleanup: () => rm(workDir, { recursive: true, force: true }),
    };
  } catch (error) {
    await rm(workDir, { recursive: true, force: true });
    throw error;
  }
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/api/videos") {
    sendJson(response, 404, { error: "Not found." });
    return;
  }
  if (!request.headers["content-type"]?.startsWith("application/json")) {
    sendJson(response, 415, { error: "Content-Type must be application/json." });
    return;
  }

  let video;
  try {
    const input = validateVideoRequest(await readJsonBody(request));
    video = await createVideo(input);
    const fileInfo = await stat(video.path);
    response.writeHead(200, {
      "content-type": VIDEO_CONTENT_TYPES[video.format],
      "content-length": fileInfo.size,
      "content-disposition": `attachment; filename="animation.${video.format}"`,
    });
    await pipeline(createReadStream(video.path), response);
  } catch (error) {
    console.error("Video conversion failed:", error.message);
    if (!response.headersSent) {
      sendJson(response, error.status ?? 500, {
        error: error.status ? error.message : "Video conversion failed.",
      });
    } else {
      response.destroy(error);
    }
  } finally {
    if (video) await video.cleanup();
  }
});

const port = Number(process.env.API_PORT ?? 3001);
const host = process.env.API_HOST ?? "127.0.0.1";
server.listen(port, host, () => {
  console.log(`SVG video API listening on http://${host}:${port}`);
});
