import * as SecureStore from "expo-secure-store";

const key = "permission_snapshot_v1";
let writes = Promise.resolve();
let owner: string | undefined;

export function clearPermissions() {
    owner = undefined;
    return discard();
}

function discard() {
    return (writes = writes
        .then(() => SecureStore.deleteItemAsync(key))
        .catch(() => {}));
}

export async function restorePermissions(token: string) {
    owner = token;
    await writes;
    try {
        const raw = await SecureStore.getItemAsync(key);
        if (!raw || owner !== token) return;
        const { session, saved, data } = JSON.parse(raw);
        const age = Date.now() - saved;
        if (
            session === token &&
            age >= 0 &&
            age < 86400000 &&
            data?.version &&
            data.items &&
            data.theme &&
            Array.isArray(data.navigation?.tabs) &&
            Array.isArray(data.navigation.menu) &&
            Array.isArray(data.navigation.quick)
        )
            return data;
        if (owner === token) await discard();
    } catch {
        if (owner === token) await discard();
    }
}

export function savePermissions(token: string, data: unknown) {
    if (owner !== token) return;
    const value = JSON.stringify({ session: token, saved: Date.now(), data });
    writes = writes
        .then(async () => {
            if (owner === token) await SecureStore.setItemAsync(key, value);
        })
        .catch(() => {});
}
