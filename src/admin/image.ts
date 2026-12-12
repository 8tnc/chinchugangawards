// Prepara las fotos en el navegador antes de subirlas: recorte cuadrado y 256 px.
const SIZE = 256;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

export interface ProcessedPhoto {
  dataUrl: string;
  base64: string;
  ext: "webp" | "jpg";
}

export async function processPhoto(file: File): Promise<ProcessedPhoto> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen.");
  if (file.size > MAX_FILE_BYTES) throw new Error("La imagen pesa más de 15 MB.");

  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  // En fotos verticales la cara suele estar arriba: recortar más cerca del borde superior
  const sy = (bitmap.height - side) * 0.3;

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no puede procesar imágenes.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();

  let ext: ProcessedPhoto["ext"] = "webp";
  let dataUrl = canvas.toDataURL("image/webp", 0.88);
  if (!dataUrl.startsWith("data:image/webp")) {
    // Navegadores sin soporte para exportar WebP
    ext = "jpg";
    dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  }
  return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1), ext };
}
