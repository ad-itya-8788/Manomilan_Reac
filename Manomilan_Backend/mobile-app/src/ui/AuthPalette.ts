import { createContext, useContext } from "react";

// The default preserves the existing login and standalone legal-reader colors.
export const defaultAuthPalette = {
    bg: "#FFF7F5",
    card: "#FFFFFF",
    ink: "#38202A",
    muted: "#79656D",
    primary: "#900536",
    heading: "#610B2C",
    line: "#E9D7DC",
    icon: "#A15A72",
    placeholder: "#947F87",
    eye: "#906274",
    soft: "#F6E9ED",
    notice: "#F8E8EC",
    decoration: "#FCECEF",
    decorationLine: "#EBCDD5",
    ornament: "#BE8D9E",
    gold: "#D6B77C",
    goldLine: "#E9D6B5",
    buttonStart: "#A61349",
    buttonEnd: "#74052D",
    buttonBorder: "#BD7C94",
    error: "#AF2146",
    disabled: "#B9A5AD",
};
export type AuthPalette = typeof defaultAuthPalette;
export const AuthPaletteContext =
    createContext<AuthPalette>(defaultAuthPalette);
export const useAuthPalette = () => useContext(AuthPaletteContext);
