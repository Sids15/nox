import * as ImagePicker from "expo-image-picker";

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  mimeType: string;
  fileSize: number | null;
}

/** Pick a single photo. Returns null if cancelled. The system picker needs no permission, and asking
 *  for one is refused outright on some Android versions, so the picker never opened. */
export async function pickImage(): Promise<PickedImage | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.8,
    allowsMultipleSelection: false,
  });
  const asset = res.canceled ? null : res.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    width: asset.width ?? 1,
    height: asset.height ?? 1,
    mimeType: asset.mimeType ?? "image/jpeg",
    fileSize: asset.fileSize ?? null,
  };
}
