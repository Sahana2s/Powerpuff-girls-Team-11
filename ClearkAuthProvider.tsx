import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ClerkProvider } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
type ClerkConfig = { enabled: boolean; publishable_key: string; proxy_url: string };

export default function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const response = await fetch(`${BACKEND_URL}/api/clerk/config`);
        const next: ClerkConfig = await response.json();
        if (next.enabled) return cancelled || setConfig(next);
      } catch {}
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unavailable) {
    return <View style={{ flex: 1, justifyContent: "center", padding: 24 }}><Text>साइन इन सेवा अहिले उपलब्ध छैन। केही बेरपछि फेरि खोल्नुहोस्।</Text></View>;
  }
  if (!config) return null;
  return <ClerkProvider publishableKey={config.publishable_key} proxyUrl={config.proxy_url ? `${BACKEND_URL}${config.proxy_url}` : undefined} tokenCache={tokenCache}>{children}</ClerkProvider>;
}