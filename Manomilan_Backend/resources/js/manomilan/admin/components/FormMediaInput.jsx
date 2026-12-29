import { useId, useState } from "react";
import { Upload, Link as LinkIcon, X } from "lucide-react";
import { request } from "../../api";

const formats = {
    image: { accept: ".jpg,.jpeg,.png,.webp", hint: "JPG, PNG or WebP · up to 5 MB each", max: 5, example: "https://example.com/banner.jpg" },
    video: { accept: ".mp4,.mov,.webm", hint: "MP4, MOV or WebM · up to 30 MB", max: 30, example: "https://example.com/introduction.mp4" },
    document: { accept: ".pdf", hint: "PDF · up to 10 MB", max: 10, example: "https://example.com/information.pdf" },
};

export default function FormMediaInput({ label, kind, value, onChange, multiple = false, uploadOnly = false, busy, run }) {
    const id = useId();
    const [mode, setMode] = useState(uploadOnly ? "upload" : "url");
    const [uploading, setUploading] = useState(false);
    const [notice, setNotice] = useState("");
    const format = formats[kind];
    const urls = multiple ? value || [] : value ? [value] : [];
    const upload = async (event) => {
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        if (!files.length) return;
        setUploading(true);
        setNotice("");
        try {
            await run(async () => {
                if (multiple && urls.filter(Boolean).length + files.length > 10)
                    throw new Error("A gallery can contain up to 10 images.");
                if (files.some(file => file.size > format.max * 1024 * 1024))
                    throw new Error(`Choose files up to ${format.max} MB each.`);
                const uploaded = [];
                // Sequential requests avoid sending several large videos/images at once.
                for (const file of files) {
                    const body = new FormData();
                    body.append("kind", kind);
                    body.append("file", file);
                    const response = await request("/system/application/media", { method: "POST", body, timeoutMs: 120000 });
                    uploaded.push(response.data.url);
                }
                onChange(multiple ? [...urls.filter(Boolean), ...uploaded] : uploaded[0]);
                setNotice(`${files.length === 1 ? files[0].name : files.length + " files"} uploaded. Save or publish the form to apply.`);
            });
        } finally {
            setUploading(false);
        }
    };
    return (
        <fieldset className="form-media-field" disabled={busy || uploading}>
            <legend>{label}</legend>
            {!uploadOnly && <div className="form-media-modes" aria-label={`${label} source`}>
                <button type="button" aria-pressed={mode === "url"} onClick={() => setMode("url")}><LinkIcon size={15} /> Use URL</button>
                <button type="button" aria-pressed={mode === "upload"} onClick={() => setMode("upload")}><Upload size={15} /> Upload</button>
            </div>}
            {mode === "url" ? (
                <label htmlFor={id}>
                    <span>{multiple ? "Image URLs — one per line" : `${label} URL`}</span>
                    {multiple ? <textarea id={id} rows={4} placeholder={"https://example.com/photo-1.jpg\nhttps://example.com/photo-2.jpg"}
                        value={urls.join("\n")} onChange={event => onChange(event.target.value.split("\n"))}
                        onBlur={event => onChange(event.target.value.split("\n").map(url => url.trim()).filter(Boolean))} />
                        : <input id={id} type="url" placeholder={format.example} value={value || ""} onChange={event => onChange(event.target.value)} />}
                </label>
            ) : (
                <label className="form-upload-control" htmlFor={id}>
                    <span>{uploading ? "Uploading…" : multiple ? "Choose gallery images" : `Choose ${kind === "image" ? "an image" : "a " + kind}`}</span>
                    <input id={id} type="file" accept={format.accept} multiple={multiple} onChange={upload} />
                </label>
            )}
            <small>{format.hint}{multiple ? " · maximum 10 images" : ""}</small>
            {urls.some(Boolean) && <div className="form-media-selection">
                <span>{multiple ? `${urls.filter(Boolean).length} images selected` : "Media selected"}</span>
                <button type="button" onClick={() => { onChange(multiple ? [] : ""); setNotice(""); }}><X size={14} /> Remove{multiple ? " all" : ""}</button>
            </div>}
            {notice && <small role="status">{notice}</small>}
        </fieldset>
    );
}
