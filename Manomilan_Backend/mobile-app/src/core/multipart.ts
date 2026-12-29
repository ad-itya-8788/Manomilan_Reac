// Browser FormData already contains native File/Blob values.
export function prepareMultipart(body: FormData): FormData {
    return body;
}
