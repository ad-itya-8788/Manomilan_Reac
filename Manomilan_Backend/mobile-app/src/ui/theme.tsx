import { useConfig } from "../core/config";
import React from "react";
import * as SecureStore from "expo-secure-store";
export const fonts = {
    body: "Poppins_400Regular",
    bold: "Poppins_600SemiBold",
};
export const space = { xs: 4, sm: 8, md: 12, lg: 16 };
export const shadow = {
    shadowColor: "#52122b",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
};
const light = {
    bg: "#FFF8F5",
    card: "#FFFFFF",
    pink: "#FBE5E9",
    button: "#880E4F",
    brand: "#880E4F",
    accent: "#A60946",
    gold: "#D4AF77",
    ink: "#30121F",
    muted: "#78666E",
    line: "#EBDDE2",
    success: "#16A34A",
};
const night = {
    ...light,
    bg: "#1c1118",
    card: "#2b1c25",
    pink: "#492338",
    brand: "#ffa6cc",
    accent: "#ff98be",
    ink: "#fff7f5",
    muted: "#d8bdca",
    line: "#563747",
};
const Theme = React.createContext({ dark: false, toggle: () => {} });
export function ThemeProvider({ children }: React.PropsWithChildren) {
    const { theme } = useConfig();
    const [choice, set] = React.useState<boolean>();
    const dark = choice ?? theme.dark ?? false;
    React.useEffect(() => {
        void SecureStore.getItemAsync("theme").then((v) =>
            set(v ? v === "dark" : undefined),
        );
    }, []);
    return (
        <Theme.Provider
            value={{
                dark,
                toggle: () => {
                    set(!dark);
                    void SecureStore.setItemAsync(
                        "theme",
                        dark ? "light" : "dark",
                    );
                },
            }}
        >
            {children}
        </Theme.Provider>
    );
}
export function useTheme() {
    const mode = React.useContext(Theme);
    const { theme } = useConfig();
    return {
        ...(mode.dark ? night : light),
        ...(mode.dark ? theme.night : theme.light),
        systemFont: useConfig().policy?.font === "System",
        radius: theme.radius,
        ...mode,
    };
}
