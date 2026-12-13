import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSignIn, useSignUp } from "@clerk/expo";
import { useTheme } from "@/src/theme";

const RESEND_SECONDS = 30;

export default function SignInScreen() {
  const { colors } = useTheme();
  const { signIn, errors: signInErrors, fetchStatus } = useSignIn();
  const { signUp, errors: signUpErrors } = useSignUp();
  const [phone, setPhone] = useState("+977");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"phone" | "sign-in-code" | "sign-up-code">("phone");
  const [message, setMessage] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const busy = fetchStatus === "fetching";

  useEffect(() => { if (resendIn > 0) { const timer = setTimeout(() => setResendIn((value) => value - 1), 1000); return () => clearTimeout(timer); } }, [resendIn]);

  const sendCode = async () => {
    setMessage("");
    const result = await signIn.create({ identifier: phone });
    if (!result.error) { await signIn.phoneCode.sendCode({ phoneNumber: phone }); setMode("sign-in-code"); setResendIn(RESEND_SECONDS); return; }
    if (result.error.errors?.[0]?.code === "form_identifier_not_found") {
      const created = await signUp.create({ phoneNumber: phone });
      if (created.error) return setMessage("यो नम्बरबाट खाता बनाउन सकिएन।");
      await signUp.verifications.sendPhoneCode(); setMode("sign-up-code"); setResendIn(RESEND_SECONDS); return;
    }
    setMessage(result.error.errors?.[0]?.longMessage || "कोड पठाउन सकिएन।");
  };

  const verifyCode = async () => {
    setMessage("");
    const result = mode === "sign-in-code" ? await signIn.phoneCode.verifyCode({ code }) : await signUp.verifications.verifyPhoneCode({ code });
    if (result.error) return setMessage("कोड मिलेन। फेरि प्रयास गर्नुहोस्।");
    if (mode === "sign-in-code" && signIn.status === "complete") await signIn.finalize();
    if (mode === "sign-up-code" && signUp.status === "complete") await signUp.finalize();
  };

  const startOver = async () => { await signIn.reset(); setCode(""); setResendIn(0); setMode("phone"); };
  const errorText = message || signInErrors?.fields?.identifier?.message || signInErrors?.fields?.code?.message || signUpErrors?.fields?.code?.message || "";

  return <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.surface }]} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <View style={styles.content}>
      <View style={[styles.mark, { backgroundColor: colors.brandPrimary }]}><Text style={styles.markText}>न</Text></View>
      <Text style={[styles.kicker, { color: colors.brandPrimary }]}>नेपाल सरकार</Text>
      <Text testID="sign-in-title" style={[styles.title, { color: colors.onSurface }]}>{mode === "phone" ? "सरकारी सूचना" : "कोड लेख्नुहोस्"}</Text>
      <Text style={[styles.subtitle, { color: colors.muted }]}>{mode === "phone" ? "आपतकालीन आवाज सूचना प्राप्त गर्न मोबाइल नम्बरबाट प्रवेश गर्नुहोस्।" : `${phone} मा पठाइएको ६ अङ्कको कोड लेख्नुहोस्।`}</Text>
      {mode === "phone" ? <TextInput testID="phone-input" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+97798XXXXXXXX" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.onSurface, backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]} /> : <TextInput testID="code-input" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" placeholder="123456" placeholderTextColor={colors.muted} style={[styles.input, styles.codeInput, { color: colors.onSurface, backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]} />}
      <Pressable testID={mode === "phone" ? "send-code-button" : "verify-code-button"} onPress={mode === "phone" ? sendCode : verifyCode} disabled={busy || (mode !== "phone" && code.length < 6)} style={({ pressed }) => [styles.button, { backgroundColor: colors.brandPrimary }, (pressed || busy) && styles.pressed]}><Text style={[styles.buttonText, { color: colors.onBrandPrimary }]}>{busy ? "पर्खनुहोस्…" : mode === "phone" ? "कोड पठाउनुहोस्" : "प्रवेश गर्नुहोस्"}</Text></Pressable>
      {mode !== "phone" && <><Pressable testID="resend-code-button" onPress={() => resendIn === 0 && (mode === "sign-in-code" ? signIn.phoneCode.sendCode({ phoneNumber: phone }) : signUp.verifications.sendPhoneCode()).then(() => setResendIn(RESEND_SECONDS))} disabled={resendIn > 0 || busy} style={styles.linkButton}><Text style={{ color: colors.brandPrimary }}>{resendIn > 0 ? `${resendIn} सेकेन्डपछि नयाँ कोड` : "नयाँ कोड पठाउनुहोस्"}</Text></Pressable><Pressable testID="start-over-button" onPress={startOver} style={styles.linkButton}><Text style={{ color: colors.muted }}>अर्को नम्बर प्रयोग गर्नुहोस्</Text></Pressable></>}
      {!!errorText && <Text testID="sign-in-error" style={[styles.error, { color: colors.error }]}>{errorText}</Text>}
      <Text style={[styles.footnote, { color: colors.muted }]}>तपाईंको नम्बर सरकारी सूचना सेवासँग सुरक्षित रूपमा जोडिन्छ।</Text>
    </View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ root: { flex: 1 }, content: { flex: 1, justifyContent: "center", padding: 24, gap: 14 }, mark: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 10 }, markText: { color: "#FFFFFF", fontSize: 32, fontWeight: "800" }, kicker: { fontSize: 14, fontWeight: "700", letterSpacing: 1 }, title: { fontSize: 32, fontWeight: "800" }, subtitle: { fontSize: 16, lineHeight: 24, marginBottom: 8 }, input: { minHeight: 54, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontSize: 17 }, codeInput: { letterSpacing: 8 }, button: { minHeight: 54, borderRadius: 14, justifyContent: "center", alignItems: "center", marginTop: 4 }, buttonText: { fontSize: 16, fontWeight: "800" }, pressed: { opacity: 0.78 }, linkButton: { minHeight: 44, alignItems: "center", justifyContent: "center" }, error: { textAlign: "center", fontSize: 14 }, footnote: { textAlign: "center", fontSize: 12, lineHeight: 18, marginTop: 22 } });