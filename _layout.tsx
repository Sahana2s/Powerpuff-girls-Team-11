import { useEffect } from "react";
import { LogBox, Platform, StyleSheet } from "react-native";
import { Redirect, Stack, usePathname, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import { useAuth, useUser } from "@clerk/expo";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClientProvider } from "@tanstack/react-query";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/src/components/error-boundary";
import ClerkAuthProvider from "@/src/auth/ClerkAuthProvider";
import { queryClient } from "@/src/query-client";
import { apiFetch } from "@/src/api";

LogBox.ignoreAllLogs(true);

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }) });
}
if (Platform.OS === "android") {
  Notifications.setNotificationChannelAsync("default", { name: "सरकारी सूचना", importance: 7, sound: "default" });
}

function AuthGate() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isSignedIn || Platform.OS === "web") return;
    let cancelled = false;
    const register = async () => {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== "granted" || cancelled) return;
        const token = await Notifications.getDevicePushTokenAsync();
        const session = await getToken();
        if (!session) return;
        await apiFetch("/api/register-push", session, { method: "POST", body: JSON.stringify({ platform: Platform.OS, device_token: token.data }) });
      } catch {}
    };
    register();
    return () => { cancelled = true; };
  }, [getToken, isSignedIn]);

  useEffect(() => {
    if (!isSignedIn || !user) return;
    getToken().then((token) => { if (token) apiFetch("/api/sync-citizen", token, { method: "POST" }).catch(() => undefined); });
  }, [getToken, isSignedIn, user]);

  useEffect(() => {
    if (Platform.OS === "web" || !isSignedIn) return;
    const open = (data: Record<string, unknown>) => {
      const url = String(data.deeplink || data.action_url || "");
      if (url) url.startsWith("http") ? Linking.openURL(url) : router.push(url as never);
    };
    const tapSub = Notifications.addNotificationResponseReceivedListener((response) => open(response.notification.request.content.data || {}));
    Notifications.getLastNotificationResponseAsync().then((response) => { if (response) open(response.notification.request.content.data || {}); });
    return () => tapSub.remove();
  }, [isSignedIn, router]);

  if (!isLoaded) return null;
  if (!isSignedIn && pathname !== "/sign-in") return <Redirect href="/sign-in" />;
  if (isSignedIn && pathname === "/sign-in") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return <GestureHandlerRootView style={styles.root}><ErrorBoundary><QueryClientProvider client={queryClient}><KeyboardProvider><ClerkAuthProvider><AuthGate /></ClerkAuthProvider></KeyboardProvider></QueryClientProvider></ErrorBoundary></GestureHandlerRootView>;
}

const styles = StyleSheet.create({ root: { flex: 1 } });