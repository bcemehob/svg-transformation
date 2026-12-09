export function createFileManager({
  onFilesChanged,
  getFiles,
  getEnlargedSource,
  closePreview,
  updateFiles,
}) {
  async function loadDefault(path, name) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Could not load ${name} (${response.status}).`);
    }

    return new File([await response.text()], name, { type: "image/svg+xml" });
  }

  function setFiles(files) {
    const previousFiles = getFiles();
    const enlargedSource = getEnlargedSource();
    if (previousFiles.some(({ previewUrl }) => previewUrl === enlargedSource?.src)) {
      closePreview();
    }
    previousFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
    updateFiles(files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })));
    onFilesChanged();
  }

  function selectFiles(event) {
    const selectedFiles = [...(event.currentTarget.files ?? [])];
    event.currentTarget.value = "";
    if (selectedFiles.length) {
      setFiles([...getFiles().map(({ file }) => file), ...selectedFiles]);
    }
  }

  function removeFile(index) {
    const files = getFiles();
    const removed = files[index];
    if (!removed) return;

    if (getEnlargedSource()?.src === removed.previewUrl) closePreview();
    URL.revokeObjectURL(removed.previewUrl);
    updateFiles(files.filter((_, fileIndex) => fileIndex !== index));
    onFilesChanged();
  }

  function moveFile(index, direction) {
    const files = [...getFiles()];
    const destination = index + direction;
    if (destination < 0 || destination >= files.length) return;

    [files[index], files[destination]] = [files[destination], files[index]];
    updateFiles(files);
    onFilesChanged();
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

  return { loadDefault, setFiles, selectFiles, removeFile, moveFile, readSvg };
}
