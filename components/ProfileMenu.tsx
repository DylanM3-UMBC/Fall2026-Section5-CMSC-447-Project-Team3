import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUser } from "../hooks/useUser";
import { authenticatedFetch } from "../src/lib/api";

export default function ProfileMenu({ avatarUri }: { avatarUri?: string | null }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const [savedImage, setSavedImage] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, name } = useUser();
  useEffect(() => {
    let active = true;
    authenticatedFetch('/profile/image')
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active) setSavedImage(data?.profile_img ?? null); })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.id, avatarUri]);
  const imageUri = [avatarUri, savedImage, user?.user_metadata?.avatar_url, user?.user_metadata?.picture]
    .find((value): value is string => typeof value === "string" && value.length > 0);
  const initials = name === "Your account"
    ? "?"
    : name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      setOpen(false);
      // The root layout automatically returns to the auth screens.
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open profile menu"
        accessibilityState={{ expanded: open }}
        style={styles.iconButton}
        onPress={() => { setError(""); setOpen(true); }}
      >
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.avatarImage} />
        ) : (
          <Text style={styles.avatarInitials}>{initials}</Text>
        )}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close profile menu"
            onPress={() => setOpen(false)}
          />
          <View style={[styles.menu, { marginTop: insets.top + 64 }]} accessibilityViewIsModal>
            <View style={styles.menuHeader}>
              <Text style={styles.heading}>Account</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close profile menu" onPress={() => setOpen(false)} style={styles.closeButton}>
                <Ionicons name="close" size={22} color="#333" />
              </Pressable>
            </View>
            <Text style={styles.name}>{name}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setOpen(false);
                router.push("/my_profile");
              }}
              style={styles.menuItem}
            >
              <Ionicons name="person-outline" size={20} color="#222" />
              <Text style={styles.menuItemText}>Profile & preferences</Text>
            </Pressable>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: signingOut, busy: signingOut }}
              disabled={signingOut}
              onPress={signOut}
              style={[styles.signOut, signingOut && { opacity: 0.6 }]}
            >
              <Ionicons name="log-out-outline" size={20} color="#a32121" />
              <Text style={styles.signOutText}>{signingOut ? "Signing out…" : "Sign out"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center", overflow: "hidden", backgroundColor: "#F8B125" },
  avatarImage: { width: 40, height: 40, borderRadius: 20 },
  avatarInitials: { color: "#111", fontSize: 15, fontWeight: "700" },
  overlay: { flex: 1, alignItems: "flex-end", backgroundColor: "rgba(0,0,0,0.2)" },
  menu: { width: 280, maxWidth: "90%", marginRight: 16, padding: 20, backgroundColor: "white", borderRadius: 12, elevation: 8, boxShadow: "0 4px 20px rgba(0,0,0,0.18)" },
  menuHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heading: { fontSize: 14, color: "#666" },
  closeButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 18, fontWeight: "600", color: "#222", marginBottom: 18 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginBottom: 12 },
  menuItemText: { color: "#222", fontSize: 16 },
  error: { color: "#a32121", marginBottom: 12 },
  signOut: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: "#eee", paddingTop: 16, minHeight: 44 },
  signOutText: { color: "#a32121", fontSize: 16, fontWeight: "600" },
});
