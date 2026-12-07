import { API_URL, supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loginBackground } from "@/lib/authBackground";

interface UserProfile {
  email: string;
  password: string;
}

export default function LoginScreen() {
    const [showPreview, setShowPreview] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [loading, setLoading] = useState<boolean>(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const router = useRouter();

    const dataToExport: UserProfile = {
        email: email,
        password: password,
    };

    const handleSignIn = async () => {
        if (loading) return;

        setErrorMessage("");
        setShowPreview(false);

        if (!email.trim() || !password) {
            setErrorMessage("Enter your email and password.");
            setShowPreview(true);
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: email.trim(),
                    password,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Sign-in failed.");
            }

            if (
                !result.session?.access_token ||
                !result.session?.refresh_token
            ) {
                throw new Error("The server did not return a session.");
            }

            const { data, error } = await supabase.auth.setSession({
                access_token: result.session.access_token,
                refresh_token: result.session.refresh_token,
            });

            if (error) throw error;
            if (!data.session) throw new Error("Unable to save your session.");

            setPassword("");
            router.replace("/(tabs)");
        } catch (error) {
            setErrorMessage(
                error instanceof Error ? error.message : "Unable to sign in.",
            );
            setShowPreview(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView edges={["top", "bottom"]} style={styles.container}>
            <Image
                source={loginBackground}
                resizeMode="cover"
                style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
            />
            <View style={styles.darkOverlay} pointerEvents="none" />

            {/* Main Side-by-Side Row Layout */}
            <View style={styles.mainLayout}>
                <View style={styles.heroTitleContainer}>
                    <Text style={styles.heroTitle}>{"Build\nConstruct\nand\nPlan Projects"}</Text>
                </View>

                <View style={styles.content}>
                    <View style={styles.card}>
                        {/* Section 1: Header */}
                        <View style={styles.cardHeader}>
                            <Text style={styles.sectionTitle}>Welcome Back</Text>
                            <Text style={styles.subtitle}>Sign In to Continue</Text>
                        </View>

                        {/* Section 2: Form */}
                        <View style={styles.form}>
                            <Text style={styles.inputLabel}>Email</Text>
                            <TextInput
                                value={email}
                                onChangeText={setEmail}
                                placeholder="Enter your email..."
                                placeholderTextColor="#999"
                                keyboardType="email-address"
                                autoComplete="email"
                                autoCapitalize="none"
                                style={styles.input}
                            />

                            <View style={styles.passwordLabelRow}>
                                <Text style={styles.inputLabel}>Password</Text>
                                <TouchableOpacity
                                    onPress={() => router.push("/(auth)/forgot_password")}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                    <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                                </TouchableOpacity>
                            </View>
                            <TextInput
                                value={password}
                                onChangeText={setPassword}
                                placeholder="Enter your password..."
                                placeholderTextColor="#999"
                                autoComplete="password"
                                secureTextEntry
                                autoCapitalize="none"
                                style={styles.input}
                            />

                            <TouchableOpacity
                                style={[styles.button, loading && styles.buttonDisabled]}
                                onPress={handleSignIn}
                                disabled={loading}
                            >
                                <Text style={styles.buttonText}>
                                    {loading ? "Signing in…" : "Sign In"}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Section 3: Footer */}
                        <View style={styles.cardFooter}>
                            <TouchableOpacity
                                style={styles.linkButton}
                                onPress={() => router.push("/(auth)/signup")}
                            >
                                <Text style={styles.linkButtonText}>
                                    Don't have an account?{" "}
                                    <Text style={styles.linkButtonTextBold}>Sign Up</Text>
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </View>

            <Modal visible={showPreview} transparent animationType="fade">
                <View style={styles.modalContainer}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Error</Text>
                        <Text style={styles.descriptionInput}>{errorMessage}</Text>
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setShowPreview(false)}
                            >
                                <Text style={styles.cancelButtonText}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    darkOverlay: {
        ...StyleSheet.absoluteFill,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    mainLayout: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: "6%",
        gap: 40,
    },
    heroTitleContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "flex-start",
    },
    heroTitle: {
        color: "#ffffff",
        fontSize: 92,
        fontWeight: "700",
        lineHeight: 100,
        letterSpacing: -1,
    },
    content: {
        width: "100%",
        maxWidth: 460,
    },
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        paddingHorizontal: 36,
        paddingVertical: 40,
        minHeight: 520,
        justifyContent: "space-between",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.9)",
        ...Platform.select({
            web: { boxShadow: "0 16px 40px rgba(0, 0, 0, 0.25)" },
            default: { elevation: 8 },
        }),
    },
    cardHeader: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 26,
        fontWeight: "700",
        color: "#111111",
        marginBottom: 8,
        borderBottomWidth: 3,
        borderBottomColor: "#FDB515",
        paddingBottom: 10,
        alignSelf: "flex-start",
        paddingRight: 24,
    },
    subtitle: {
        fontSize: 15,
        color: "#666666",
        marginTop: 4,
    },
    form: {
        width: "100%",
    },
    inputLabel: {
        fontSize: 13,
        fontWeight: "600",
        color: "#333333",
        marginBottom: 8,
        marginLeft: 2,
    },
    passwordLabelRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
    },
    forgotPasswordText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#666666",
        marginBottom: 8,
    },
    input: {
        backgroundColor: "#f8f9fa",
        borderRadius: 12,
        paddingHorizontal: 18,
        paddingVertical: 16,
        fontSize: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: "#e0e0e0",
        color: "#111111",
    },
    button: {
        backgroundColor: "#111111",
        paddingVertical: 18,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 8,
        ...Platform.select({
            web: { boxShadow: "0 4px 12px rgba(0,0,0,0.15)" },
            default: { elevation: 3 },
        }),
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    buttonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "700",
        letterSpacing: 0.3,
    },
    cardFooter: {
        borderTopWidth: 1,
        borderTopColor: "#f0f0f0",
        paddingTop: 20,
        marginTop: 24,
        alignItems: "center",
    },
    linkButton: {
        alignItems: "center",
    },
    linkButtonText: {
        color: "#666666",
        fontSize: 14,
    },
    linkButtonTextBold: {
        fontWeight: "700",
        color: "#111111",
    },
    modalContainer: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
    },
    modalContent: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 24,
        width: "100%",
        maxWidth: 400,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 16,
        textAlign: "center",
        color: "#f63c3c",
    },
    descriptionInput: {
        width: "100%",
        minHeight: 40,
        maxHeight: 120,
        backgroundColor: "#f5f5f5",
        borderRadius: 12,
        padding: 12,
        fontSize: 16,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: "#e0e0e0",
        color: "#000",
    },
    modalButtons: {
        flexDirection: "row",
        gap: 12,
    },
    modalButton: {
        flex: 1,
        padding: 16,
        borderRadius: 12,
        alignItems: "center",
    },
    cancelButton: {
        backgroundColor: "#ff0000",
    },
    cancelButtonText: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "600",
    },
});
