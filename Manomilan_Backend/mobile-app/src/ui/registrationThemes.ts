import { defaultAuthPalette, type AuthPalette } from "./AuthPalette";

export const registrationThemes = {
    bride: { minimumAge: 18, colors: defaultAuthPalette },
    groom: {
        minimumAge: 21,
        colors: {
            ...defaultAuthPalette,
            bg: "#F7F8FC",
            card: "#FFFFFC",
            ink: "#202D45",
            muted: "#647188",
            primary: "#244C98",
            heading: "#152C56",
            line: "#D7DFED",
            icon: "#5273A6",
            placeholder: "#7C889D",
            eye: "#58719B",
            soft: "#E8EDF7",
            notice: "#E7EDF8",
            decoration: "#EAF0FC",
            decorationLine: "#CBD8EF",
            ornament: "#839AC1",
            buttonStart: "#3465BD",
            buttonEnd: "#152C56",
            buttonBorder: "#829BC4",
            disabled: "#A5AFBE",
        },
    },
} satisfies Record<
    "bride" | "groom",
    { minimumAge: number; colors: AuthPalette }
>;

export const REGISTRATION_THEME_DURATION = 280;

export function registrationPaletteAt(progress: number): AuthPalette {
    const amount = Math.min(1, Math.max(0, progress));
    const start = registrationThemes.bride.colors;
    const end = registrationThemes.groom.colors;
    return Object.fromEntries(
        Object.keys(start).map((key) => {
            const token = key as keyof AuthPalette;
            const channels = [1, 3, 5].map((offset) => {
                const a = parseInt(start[token].slice(offset, offset + 2), 16);
                const b = parseInt(end[token].slice(offset, offset + 2), 16);
                return Math.round(a + (b - a) * amount)
                    .toString(16)
                    .padStart(2, "0");
            });
            return [key, `#${channels.join("")}`];
        }),
    ) as AuthPalette;
}
