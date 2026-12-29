import { prepareMultipart } from "./multipart";

export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public fields: Record<string, string[]> = {},
        public passwordRequired = false,
        public retryAfterSeconds = 0,
    ) {
        super(message);
    }
}
let token: string | null = null;
let expired: () => void = () => {};
let requirePasswordChange: () => void = () => {};
export function configureSession(value: string | null, onExpired?: () => void, onPasswordChangeRequired?: () => void) {
    token = value;
    if (onExpired) expired = onExpired;
    if (onPasswordChangeRequired) requirePasswordChange = onPasswordChangeRequired;
}
export function introductionSource(){
    const base=process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
    if(!token || !base || (!__DEV__ && !base.startsWith("https://"))) throw new Error("Video unavailable");
    return {uri:base+"/v1/mobile/profile/introduction?play=1", headers:{Authorization:"Bearer "+token}};
}
// Native fetch has no upload progress events. Use the same response handling
// and auth token for multipart requests that need byte progress.
function upload(url: string, method: string, body: FormData, auth: string | null,
    signal: AbortSignal, progress: (percent: number) => void) {
    return new Promise<Response>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const stop = () => xhr.abort();
        const fail = () => reject(new Error("Unable to complete your request."));
        if (signal.aborted) return fail();
        xhr.open(method, url);
        xhr.setRequestHeader("Accept", "application/json");
        if (auth) xhr.setRequestHeader("Authorization", "Bearer " + auth);
        xhr.upload.onprogress = event => {
            if (event.total > 0) progress(Math.round(event.loaded * 100 / event.total));
        };
        xhr.onerror = xhr.onabort = xhr.ontimeout = fail;
        xhr.onload = () => {
            if (!xhr.status) return fail();
            resolve(new Response(xhr.status === 204 ? null : xhr.responseText, {
                status: xhr.status,
                headers: { "Retry-After": xhr.getResponseHeader("Retry-After") || "" },
            }));
        };
        xhr.onloadend = () => signal.removeEventListener("abort", stop);
        signal.addEventListener("abort", stop);
        // React Native XHR reads URI descriptors directly, unlike Expo fetch.
        xhr.send(body);
    });
}

export async function request<T = any>(
    path: string,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
    progress?: (percent: number) => void,
): Promise<T> {
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base || (!__DEV__ && !base.startsWith("https://")))
        throw new Error(
            "Configure a secure EXPO_PUBLIC_API_URL before using the application.",
        );
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener("abort", abort);
    const requestToken = token;
    const multipart = body instanceof FormData;
    const timeout = setTimeout(abort, multipart || path==="v1/mobile/profile/introduction" ? 120000 : 20000);
    try {
        const result = multipart && progress
            ? await upload(base + "/" + path, method, body, requestToken, controller.signal, progress)
            : await fetch(`${base}/${path}`, {
            method,
            headers: {
                Accept: "application/json",
                ...(multipart ? {} : { "Content-Type": "application/json" }),
                ...(requestToken
                    ? { Authorization: `Bearer ${requestToken}` }
                    : {}),
            },
            body:
                body === undefined
                    ? undefined
                    : multipart
                      ? prepareMultipart(body)
                      : JSON.stringify(body),
            signal: controller.signal,
        });
        // A proxy may return an HTML rate-limit response instead of JSON.
        const data = result.status === 204 ? {} : result.status === 429 ? await result.json().catch(() => ({})) : await result.json();
        if (!result.ok) {
            if (result.status === 401 && requestToken && token === requestToken)
                expired();
            if (result.status === 403 && data.password_change_required && requestToken && token === requestToken)
                requirePasswordChange();
            throw new ApiError(
                result.status === 429 ? "Too many requests. Please wait before trying again." : data.message || "Unable to complete your request.",
                result.status,
                data.errors,
                data.password_change_required,
                result.status === 429 ? retryAfterSeconds(result.headers.get("Retry-After")) : 0,
            );
        }
        return data;
    } finally {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abort);
    }
}
export function retryAfterSeconds(value: string | null): number {
    if (!value) return 60;
    const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
    return Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds)) : 60;
}
export const api = <T = any>(
    path: string,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
    progress?: (percent: number) => void,
) => request<T>(`v1/mobile/${path}`, method, body, signal, progress);
export function queryString(
    values: Record<string, string | number | undefined>,
) {
    return Object.entries(values)
        .filter(([, v]) => v !== undefined && v !== "")
        .map(
            ([k, v]) =>
                `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
        )
        .join("&");
}
export type Match = {
    liked?: boolean;
    is_new?:boolean;
    id: number;
    full_name: string;
    profile_id?: string;
    registration_number?: string;
    photo_url?: string;
    age?: number;
    height?: string;
    city?: string;
    education?: string;
    profession?: string;
    verified?: boolean;
    about?: string;
    religion?: string;
    caste?: string;
    mother_tongue?: string;
    marital_status?: string;
    interest_id?: number;
    match_reasons?: string[];
    additional_photo_urls?: string[];
    candidate_photo_urls?: string[];
    full_body_photo_url?: string;
    half_body_photo_url?: string;
    selfie_photo_url?: string;
};
