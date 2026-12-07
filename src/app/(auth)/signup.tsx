import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { signupBackground } from "@/lib/authBackground";

export default function SignUpScreen() {
    const [showPreview, setShowPreview] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const router = useRouter();

    const handleSignUp = async () => {
        if (!email.trim() || !password) {
            setShowPreview(true);
            setErrorMessage("Please fill in all fields before proceeding");
            return;
        }

        if (password.length < 8) {
            setShowPreview(true);
            setErrorMessage("Password must be at least 8 characters");
            return;
        }

        router.push({
            pathname: "/(auth)/onboarding",
            params: {
                email: email.trim(),
                password: password,
            },
        });
    };

    return (
        <SafeAreaView edges={["top", "bottom"]} style={styles.container}>
            <Image
                source={signupBackground}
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
                            <Text style={styles.sectionTitle}>Create Account</Text>
                            <Text style={styles.subtitle}>Sign Up to Get Started</Text>
                        </View>

                        {/* Section 2: Form */}
                        <View style={styles.form}>
                            <Text style={styles.inputLabel}>Email</Text>
                            <TextInput
                                placeholder="Enter your email..."
                                placeholderTextColor="#999"
                                keyboardType="email-address"
                                autoComplete="email"
                                autoCapitalize="none"
                                value={email}
                                onChangeText={setEmail}
                                style={styles.input}
                            />

                            <Text style={styles.inputLabel}>Password</Text>
                            <TextInput
                                placeholder="Create a password (8+ chars)..."
                                placeholderTextColor="#999"
                                autoComplete="password"
                                secureTextEntry
                                autoCapitalize="none"
                                value={password}
                                onChangeText={setPassword}
                                style={styles.input}
                            />

                            <TouchableOpacity style={styles.button} onPress={handleSignUp}>
                                <Text style={styles.buttonText}>Sign Up</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Section 3: Footer */}
                        <View style={styles.cardFooter}>
                            <TouchableOpacity
                                style={styles.linkButton}
                                onPress={() => router.replace("/(auth)/login")}
                            >
                                <Text style={styles.linkButtonText}>
                                    Already have an account?{" "}
                                    <Text style={styles.linkButtonTextBold}>Sign In</Text>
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
        backgroundColor: "rgba(0, 0, 0, 0.3)",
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
