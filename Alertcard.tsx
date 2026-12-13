import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from "expo-audio";
import { fileUrl } from "@/src/api";
import { useTheme } from "@/src/theme";

export type AlertRecord = { id: string; title: string; message: string; urgency: string; audio_path: string; created_at: string; push_status: string; phone_delivery_status: string; recipient_count: number };

export function AlertCard({ alert, token, autoPlay = false }: { alert: AlertRecord; token: string; autoPlay?: boolean }) {
  const { colors } = useTheme();
  const audioUrl = fileUrl(alert.audio_path);
  const player = useAudioPlayer({ uri: audioUrl, headers: { Authorization: `Bearer ${token}` }, name: alert.title }, { downloadFirst: true });
  const status = useAudioPlayerStatus(player);
  const autoStarted = useRef(false);
  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); }, []);
  useEffect(() => { if (autoPlay && !autoStarted.current && status.isLoaded) { autoStarted.current = true; player.play(); } }, [autoPlay, player, status.isLoaded]);
  const toggle = () => status.playing ? player.pause() : player.play();
  const label = alert.urgency === "critical" ? "अत्यावश्यक" : alert.urgency === "high" ? "उच्च प्राथमिकता" : "सामान्य";
  return <View style={[styles.card, { backgroundColor: colors.surfaceSecondary, borderColor: alert.urgency === "critical" ? colors.brandPrimary : colors.border }]}><View style={styles.row}><View style={[styles.icon, { backgroundColor: colors.brandTertiary }]}><Ionicons name="volume-high" size={20} color={colors.brandPrimary} /></View><View style={styles.heading}><Text style={[styles.title, { color: colors.onSurfaceSecondary }]}>{alert.title}</Text><Text style={[styles.meta, { color: colors.muted }]}>{label}  •  {new Date(alert.created_at).toLocaleDateString("ne-NP")}</Text></View><View style={[styles.badge, { backgroundColor: alert.urgency === "critical" ? colors.error : colors.brandTertiary }]}><Text style={{ color: alert.urgency === "critical" ? colors.onError : colors.onBrandTertiary, fontSize: 11, fontWeight: "800" }}>{alert.urgency === "critical" ? "LIVE" : "सूचना"}</Text></View></View><Text style={[styles.message, { color: colors.onSurfaceSecondary }]}>{alert.message}</Text><Pressable onPress={toggle} accessibilityRole="button" style={({ pressed }) => [styles.play, { backgroundColor: colors.surfaceTertiary }, pressed && styles.pressed]}><Ionicons name={status.playing ? "pause" : "play"} size={18} color={colors.brandPrimary} /><Text style={[styles.playText, { color: colors.onSurfaceSecondary }]}>{status.playing ? "रोक्नुहोस्" : "आवाज सुन्नुहोस्"}</Text><Text style={[styles.playMeta, { color: colors.muted }]}>{status.isBuffering ? "लोड हुँदैछ…" : status.duration ? `${Math.round(status.duration)} सेकेन्ड` : "अडियो"}</Text></Pressable></View>;
}

const styles = StyleSheet.create({ card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 14, marginBottom: 14 }, row: { flexDirection: "row", alignItems: "center", gap: 10 }, icon: { width: 42, height: 42, borderRadius: 14, justifyContent: "center", alignItems: "center" }, heading: { flex: 1, gap: 3 }, title: { fontSize: 17, fontWeight: "800" }, meta: { fontSize: 12 }, badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 }, message: { fontSize: 15, lineHeight: 23 }, play: { minHeight: 48, borderRadius: 12, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 9 }, playText: { fontSize: 14, fontWeight: "700", flex: 1 }, playMeta: { fontSize: 12 }, pressed: { opacity: 0.75 } });A