export const managementRoot = "/admin/application-management";
export const managementPages = {
    Overview: ["", "Overview"],
    Screens: ["screens", "Screen Management"],
    Menu: ["menu", "Menu & Options"],
    Pages: ["pages", "Custom Screens"],
    Forms: ["forms", "Forms & Polls"],
    Polls: ["polls", "Polls"],
    Events: ["events", "Events & Melava"],
    Announcements: ["announcements", "Announcements & Banners"],
    Warnings: ["warnings", "User Warnings"],
    Notifications: ["notifications", "Notifications"],
    Content: ["content", "Content & Banners"],
    Access: ["access", "User Access & Permissions"],
    Actions: ["actions", "Actions"],
    Sections: ["sections", "Sections"],
    Fields: ["fields", "Fields"],
    Branding: ["branding", "Branding & Appearance"],
    Settings: ["settings", "Application Settings"],
    History: ["history", "History & Audit Logs"],
};
export const managementUrl = (k) =>
    managementRoot + (managementPages[k][0] ? "/" + managementPages[k][0] : "");
