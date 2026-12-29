import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
    name: "Aaryans Manomilan",
    extra: { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } },
    slug: "aaryans-manomilan",
    version: "1.0.0",
    scheme: "manomilan",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    platforms: ["ios", "android"],
    icon: "./assets/logo.png",
    ios: {
        supportsTablet: true,
        bundleIdentifier: "com.aaryans.manomilan",
        config: { usesNonExemptEncryption: false },
    },
    android: {
        googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
        softwareKeyboardLayoutMode: "resize",
        package: "com.aaryans.manomilan",
        permissions: [],
        blockedPermissions: ["android.permission.RECORD_AUDIO"],
    },
    plugins: [
        "expo-router",
        "@react-native-community/datetimepicker",
        "expo-notifications",
        "expo-secure-store",
        [
            "expo-splash-screen",
            {
                image: "./assets/logo.png",
                imageWidth: 200,
                backgroundColor: "#69092e",
            },
        ],
        [
            "expo-image-picker",
            {
                photosPermission:
                    "Choose photographs for your matrimonial profile.",
                cameraPermission: "Allow Manomilan to take photos for your profile.",
                microphonePermission: false,
            },
        ],
    ],
    experiments: { typedRoutes: false },
};
export default config;
