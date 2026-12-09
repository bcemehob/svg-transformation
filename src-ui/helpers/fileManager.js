export function createFileManager({
  onFilesChanged,
  getPreviewUrl,
  getEnlargedSource,
  closePreview,
  setSource,
}) {
  async function loadDefault(path, name) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Could not load ${name} (${response.status}).`);
    }

    return new File([await response.text()], name, { type: "image/svg+xml" });
  }

  function selectFile(which, event) {
    setSourceFile(which, event.currentTarget.files?.[0] ?? null);
  }

  function setSourceFile(which, file) {
    onFilesChanged();
    const previousUrl = getPreviewUrl(which);
    if (getEnlargedSource()?.src === previousUrl) closePreview();
    if (previousUrl) URL.revokeObjectURL(previousUrl);

    setSource(which, file, file ? URL.createObjectURL(file) : "");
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

  return { loadDefault, selectFile, setSourceFile, readSvg };
}
