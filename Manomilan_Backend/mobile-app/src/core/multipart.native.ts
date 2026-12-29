import { File } from "expo-file-system";

type PickedFile = { uri: string; name?: string; type?: string };

export function prepareMultipart(body: FormData): FormData {
    const result = new FormData();
    for (const [key, value] of body.entries()) {
        if (value && typeof value === "object" && "uri" in value && !("bytes" in value)) {
            const picked = value as unknown as PickedFile;
            const file = new File(picked.uri);
            // Expo fetch accepts byte-backed files, not React Native URI descriptors.
            // Forward the picked filename/MIME type while reading bytes only at send time.
            const part = {
                name: picked.name || file.name,
                type: picked.type || file.type || "application/octet-stream",
                bytes: () => file.bytes(),
            };
            result.append(key, part as unknown as Blob);
        } else {
            result.append(key, value);
        }
    }
    return result;
}
