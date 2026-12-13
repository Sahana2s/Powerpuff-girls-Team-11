import { PropsWithChildren } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usesNativeTabs } from "@/src/navigation";
import { useTheme } from "@/src/theme";

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const contentStyle = { paddingTop: insets.top + 18, paddingBottom: (usesNativeTabs ? insets.bottom : 0) + 28, paddingHorizontal: 18 };
  if (!scroll) return <View style={[styles.root, { backgroundColor: colors.surface }, contentStyle]}>{children}</View>;
  return <ScrollView style={[styles.root, { backgroundColor: colors.surface }]} contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>{children}</ScrollView>;
}

export function SectionHeader({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  const { colors } = useTheme();
  return <View style={styles.header}>{eyebrow ? <View style={styles.eyebrowRow}><View style={[styles.dot, { backgroundColor: colors.brandPrimary }]} /><TextLabel style={{ color: colors.brandPrimary }}>{eyebrow}</TextLabel></View> : null}<TextLabel style={[styles.title, { color: colors.onSurface }]}>{title}</TextLabel>{detail ? <TextLabel style={[styles.detail, { color: colors.muted }]}>{detail}</TextLabel> : null}</View>;
}

function TextLabel({ children, style }: PropsWithChildren<{ style?: object }>) {
  const { colors } = useTheme();
  return <Text style={[{ color: colors.onSurface }, style]}>{children}</Text>;
}

const styles = StyleSheet.create({ root: { flex: 1 }, header: { gap: 6, marginBottom: 20 }, eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 7 }, dot: { width: 7, height: 7, borderRadius: 4 }, title: { fontSize: 30, fontWeight: "800" }, detail: { fontSize: 14, lineHeight: 21 } });