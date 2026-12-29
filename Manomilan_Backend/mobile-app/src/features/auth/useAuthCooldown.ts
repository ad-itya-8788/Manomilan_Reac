import { useEffect, useState } from "react";
import { ApiError } from "../../core/api";

export function useAuthCooldown(error: Error | null) {
    const [until, setUntil] = useState(0);
    const [remaining, setRemaining] = useState(0);
    useEffect(() => {
        if (error instanceof ApiError && error.status === 429) {
            const seconds = error.retryAfterSeconds || 60;
            setUntil(Date.now() + seconds * 1000);
            setRemaining(seconds);
        }
    }, [error]);
    useEffect(() => {
        if (!until) return;
        const timer = setInterval(() => {
            const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
            setRemaining(seconds);
            if (!seconds) clearInterval(timer);
        }, 1000);
        return () => clearInterval(timer);
    }, [until]);
    return {
        remaining,
        message:
            remaining > 0
                ? `Please wait ${remaining} seconds before trying again.`
                : error instanceof ApiError && error.status === 429
                  ? "You can try again now."
                  : error?.message,
    };
}
