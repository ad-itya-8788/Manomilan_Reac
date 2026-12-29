import { useUiText } from "../core/uiText";
import React, { useState } from "react";
import {
    View,
    ScrollView,
    Text,
    Pressable,
    Platform,
    KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Program } from "../core/config";
import { fonts, useTheme } from "./theme";
function FormImages({ urls }: { urls: string[] }) {
    const [width, measure] = useState(0),
        [page, select] = useState(0);
    const c = useTheme();
    if (!urls.length) return null;
    const image = (uri: string) => (
        <Image
            key={uri}
            source={uri}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={150}
            style={{ width: width || "100%", height: 135 }}
        />
    );
    return (
        <View
            onLayout={(e) => {
                measure(e.nativeEvent.layout.width);
                select(0);
            }}
        >
            {urls.length === 1
                ? image(urls[0])
                : width > 0 && (
                      <>
                          <ScrollView
                              key={width}
                              horizontal
                              pagingEnabled
                              showsHorizontalScrollIndicator={false}
                              onMomentumScrollEnd={(e) =>
                                  select(
                                      Math.round(
                                          e.nativeEvent.contentOffset.x / width,
                                      ),
                                  )
                              }
                          >
                              {urls.map(image)}
                          </ScrollView>
                          <View
                              style={{
                                  flexDirection: "row",
                                  justifyContent: "center",
                                  gap: 6,
                                  marginTop: 6,
                              }}
                          >
                              {urls.map((url, i) => (
                                  <View
                                      key={url}
                                      style={{
                                          width: 7,
                                          height: 7,
                                          borderRadius: 4,
                                          backgroundColor:
                                              i === page ? c.brand : c.line,
                                      }}
                                  />
                              ))}
                          </View>
                      </>
                  )}
        </View>
    );
}
export function FormLayout({
    entry,
    onClose,
    children,
}: React.PropsWithChildren<{ entry: Program; onClose?: () => void }>) {
    const ui = useUiText();
    const c = useTheme();
    const urls = Array.from(
        new Set(
            [entry.image, ...(entry.images || [])].filter(
                (url): url is string => !!url,
            ),
        ),
    );
    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: "#650530" }}
            edges={["top", "left", "right"]}
        >
            <View
                style={{
                    paddingHorizontal: 46,
                    minHeight: 52,
                    justifyContent: "center",
                    paddingVertical: 9,
                }}
            >
                {!!onClose && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui("Back")}
                        onPress={onClose}
                        style={{
                            position: "absolute",
                            left: 4,
                            width: 42,
                            height: 44,
                            justifyContent: "center",
                            alignItems: "center",
                        }}
                    >
                        <Ionicons name="arrow-back" color="white" size={24} />
                    </Pressable>
                )}
                <Text
                    style={{
                        textAlign: "center",
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: "white",
                        fontSize: 18,
                    }}
                >
                    {entry.title}
                </Text>
            </View>
            <SafeAreaView
                edges={["bottom"]}
                style={{ flex: 1, backgroundColor: c.bg }}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={{ flex: 1 }}
                >
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        contentContainerStyle={{ flexGrow: 1 }}
                    >
                        <LinearGradient
                            colors={
                                urls.length
                                    ? ["#650530", c.pink, c.bg]
                                    : [c.pink, c.bg, c.bg]
                            }
                            locations={[0, 0.6, 1]}
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                right: 0,
                                height: urls.length ? 175 : 95,
                            }}
                        />
                        <View
                            style={{
                                width: "100%",
                                maxWidth: 590,
                                alignSelf: "center",
                                gap: 12,
                                padding: 14,
                                paddingBottom: 28,
                            }}
                        >
                            <FormImages urls={urls} />
                            {children}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </SafeAreaView>
    );
}
