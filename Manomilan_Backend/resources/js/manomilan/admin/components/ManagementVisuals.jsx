import {
    ChartColumn,House,
    Smartphone,
    Layers,
    FilePenLine,
    Calendar,
    Megaphone,
    TriangleAlert,
    Bell,
    Image,
    Users,
    Zap,
    LayoutGrid,
    Palette,
    Settings,
    History,
    CircleCheck,
    Pencil,
} from "lucide-react";

const visuals = {
    Polls:[ChartColumn,"purple"],Overview: [House, "purple"],
    Menu: [LayoutGrid, "blue"],
    Screens: [Smartphone, "purple"],
    Pages: [Layers, "blue"],
    Forms: [FilePenLine, "teal"],
    Events: [Calendar, "pink"],
    Announcements: [Megaphone, "orange"],
    Warnings: [TriangleAlert, "red"],
    Notifications: [Bell, "blue"],
    Content: [Image, "purple"],
    Access: [Users, "green"],
    Actions: [Zap, "teal"],
    Sections: [LayoutGrid, "purple"],
    Fields: [Layers, "blue"],
    Branding: [Palette, "pink"],
    Settings: [Settings, "blue"],
    History: [History, "teal"],
};
export function ManagementIcon({ name, compact = false }) {
    const [Icon, tone] = visuals[name];
    return compact ? (
        <Icon size={19} aria-hidden="true" />
    ) : (
        <span className="am-tile" data-tone={tone}>
            <Icon size={27} aria-hidden="true" />
        </span>
    );
}
export function Summary({ state, s, pending }) {
    const metrics = [
        ["Published Version", "v" + state.version, Layers, "purple"],
        ["Total Items", s.entries.length, CircleCheck, "green"],
        [
            "Scheduled Updates",
            state.drafts.filter((d) => d.status === "scheduled").length,
            Calendar,
            "blue",
        ],
        ["Pending Changes", pending, Pencil, "orange"],
    ];
    return (
        <div className="am-metrics">
            {metrics.map(([label, value, Icon, tone]) => (
                <div className="am-metric" data-tone={tone} key={label}>
                    <svg
                        className="am-wave"
                        viewBox="0 0 200 70"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            fill="currentColor"
                            d="M0 70 C120 70 120 11 200 4 V70Z"
                        />
                    </svg>
                    <span className="am-tile">
                        <Icon size={29} aria-hidden="true" />
                    </span>
                    <div>
                        {label}
                        <strong>{value}</strong>
                    </div>
                </div>
            ))}
        </div>
    );
}
