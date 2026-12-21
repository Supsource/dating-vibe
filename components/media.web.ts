// Keep eight compressed photos and one short clip within browser storage limits.
export async function prepareMedia(
  uri: string,
  kind: "photo" | "voice",
): Promise<string> {
  if (kind === "voice") {
    const blob = await (await fetch(uri)).blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  const image = new Image();
  image.src = uri;
  await image.decode();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1080 / Math.max(image.width, image.height));
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.87, 0.75, 0.6, 0.45, 0.3, 0.2]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length < 360000) return data;
  }
  throw new Error("Image too large");
}
export function discardMedia(_uri: string) {}
