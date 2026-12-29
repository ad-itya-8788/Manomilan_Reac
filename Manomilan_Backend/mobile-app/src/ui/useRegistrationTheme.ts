import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import {
    registrationPaletteAt,
    registrationThemes,
    REGISTRATION_THEME_DURATION,
} from "./registrationThemes";

export function useRegistrationTheme(gender: string) {
    const groom = gender === "groom";
    const progress = useRef(new Animated.Value(groom ? 1 : 0)).current;
    const [colors, setColors] = useState(
        registrationThemes[groom ? "groom" : "bride"].colors,
    );
    const [reducedMotion, setReducedMotion] = useState(false);
    useEffect(() => {
        let alive = true;
        void AccessibilityInfo.isReduceMotionEnabled()
            .then((value) => {
                if (alive) setReducedMotion(value);
            })
            .catch(() => {});
        const subscription = AccessibilityInfo.addEventListener(
            "reduceMotionChanged",
            setReducedMotion,
        );
        return () => {
            alive = false;
            subscription.remove();
        };
    }, []);
    useEffect(() => {
        // One shared clock keeps gradients, native header and field colors in sync.
        const listener = progress.addListener(({ value }) =>
            setColors(registrationPaletteAt(value)),
        );
        return () => progress.removeListener(listener);
    }, [progress]);
    useEffect(() => {
        const animation = Animated.timing(progress, {
            toValue: groom ? 1 : 0,
            duration: reducedMotion ? 0 : REGISTRATION_THEME_DURATION,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
        });
        animation.start();
        return () => animation.stop();
    }, [groom, reducedMotion, progress]);
    return { colors, progress, reducedMotion };
}
