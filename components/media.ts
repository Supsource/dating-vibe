import { File, Paths } from "expo-file-system";
export async function prepareMedia(uri: string, kind: "photo" | "voice") {
  if (!uri || uri === "default" || uri.startsWith(Paths.document.uri))
    return uri;
  const source = new File(uri);
  const target = new File(
    Paths.document,
    "giggle-" +
      kind +
      "-" +
      Date.now() +
      "-" +
      Math.random().toString(36).slice(2) +
      (source.extension || (kind === "photo" ? ".jpg" : ".m4a")),
  );
  source.copy(target);
  return target.uri;
}
export function discardMedia(uri: string) {
  if (uri.startsWith(Paths.document.uri + "giggle-")) {
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}
