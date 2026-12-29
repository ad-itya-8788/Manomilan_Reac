import { Asset } from "expo-asset";
import { Directory, File } from "expo-file-system";
import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Registration, receiptHtml } from "./receipt";

async function inline(id: number, mime: string) {
    const asset = await Asset.fromModule(id).downloadAsync();
    if (!asset.localUri) throw Error("Missing receipt asset");
    return (
        "data:image/" +
        mime +
        ";base64," +
        (await new File(asset.localUri).base64())
    );
}
export async function prepare(r: Registration) {
    const [logo, qr] = await Promise.all([
        inline(require("../../../assets/logo.png"), "png"),
        inline(require("../../../assets/receipt-qr.jpeg"), "jpeg"),
    ]);
    return receiptHtml(r, logo, qr);
}
export async function saveReceipt(r: Registration, html: string) {
    const name =
        "Melava_Receipt_" +
        String(r.registration_id).replace(/[^a-zA-Z0-9_-]/g, "_") +
        ".pdf";
    const output = await Print.printToFileAsync({
        html,
        width: 595,
        height: 842,
    });
    const file = new File(output.uri);
    try {
        if (Platform.OS === "android") {
            const folder = await Directory.pickDirectoryAsync();
            const destination = folder.createFile(name, "application/pdf");
            await destination.write(await file.bytes());
            return "Receipt saved.";
        }
        if (!(await Sharing.isAvailableAsync()))
            throw Error("Sharing unavailable");
        const dir = new Directory(
            file.parentDirectory,
            output.uri.split("/").pop()!.replace(".pdf", ""),
        );
        dir.create();
        try {
            const named = new File(dir, name);
            await file.move(named);
            await Sharing.shareAsync(named.uri, {
                mimeType: "application/pdf",
                UTI: "com.adobe.pdf",
                dialogTitle: "Save receipt",
            });
        } finally {
            if (dir.exists) dir.delete();
        }
        return "";
    } finally {
        if (file.exists) file.delete();
    }
}
