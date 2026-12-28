/**
 * Makes photos smaller in the browser before they are uploaded. A phone photo
 * is often 4 to 8 MB, which is slow on mobile data and can exceed what the
 * host accepts, so the whole request would be lost.
 */
const MAX_SIDE = 1600;
const TARGET_BYTES = 1.2 * 1024 * 1024;
const SMALL_ENOUGH_BYTES = 400 * 1024;
const QUALITIES = [0.82, 0.7, 0.55];

/** Scales down to fit, keeping the shape. Never scales up. */
export function fitWithin(width: number, height: number, maxSide = MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function toJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );
}

/** Returns the original file if it is already small or cannot be read. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH_BYTES) return file;

  try {
    // Applies the rotation that phones store beside the picture.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    // JPEG has no transparency; without this, clear areas would turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    let result: Blob | null = null;
    for (const quality of QUALITIES) {
      result = await toJpeg(canvas, quality);
      if (!result || result.size <= TARGET_BYTES) break;
    }
    if (!result || result.size >= file.size) return file;

    return new File([result], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

/** One at a time: several full-size photos at once can exhaust a cheap phone. */
export async function shrinkPhotos(files: File[]) {
  const result: File[] = [];
  for (const file of files) result.push(await shrinkPhoto(file));
  return result;
}

/**
 * Shrinks the files already chosen in a file input. The form cannot be sent
 * meanwhile. Returns null if different files were chosen while it was working.
 */
export async function shrinkInputFiles(input: HTMLInputElement) {
  const chosen = input.files;
  if (!chosen?.length) {
    input.setCustomValidity("");
    return [];
  }

  input.setCustomValidity("Please wait while the photos are prepared.");
  const files = await shrinkPhotos(Array.from(chosen));
  if (input.files !== chosen) return null;

  const transfer = new DataTransfer();
  files.forEach((file) => transfer.items.add(file));
  input.files = transfer.files;
  input.setCustomValidity("");
  return files;
}
