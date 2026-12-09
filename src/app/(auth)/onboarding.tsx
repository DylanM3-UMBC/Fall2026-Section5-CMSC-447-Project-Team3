import * as DocumentPicker from 'expo-document-picker';
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Image, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { signupBackground } from "@/lib/authBackground";
import { API_URL } from "../../lib/supabase";
import { imageFormData } from "../../lib/profileImage";


// Define the TypeScript interface for User profile for login only
interface UserProfile {
    email: string;
    password: string;
    name: string;
    username: string;
    profileimage: string | null;
}



export default function onBoardingScreen() {
    const [showPreview, setShowPreview] = useState(false);
    const [message, setMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const { email } = useLocalSearchParams() as {email: string}; 
    const { password } = useLocalSearchParams() as {password: string};
    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    const [profileImage, setProfileImage] = useState<string | null>(null);



    // This here is how actual data gets passed to be verified
    const dataToExport: UserProfile = {
        email: email,
        password: password,
        name: name,
        username: username,
        profileimage: profileImage
    };

    const handleSubmitProfile = async () => {
        setMessage("Creating account…");
        if (!name || !email || !password) {
        setMessage("");
        setErrorMessage('Please fill out every field.');
        setShowPreview(true)
        return;
        }

        try {
            const [firstName, ...lastNameParts] = name.trim().split(/\s+/);
            const lastName = lastNameParts.join(' ');
            let form: FormData | null = null;
            if (profileImage) {
                try {
                    form = await imageFormData(profileImage);
                } catch {
                    setMessage("");
                    setErrorMessage('Could not read the selected photo. Choose it again or select another photo.');
                    setShowPreview(true);
                    return;
                }
            }
            form?.append('firstName', firstName);
            form?.append('lastName', lastName);
            form?.append('email', email);
            form?.append('password', password);
            const response = await fetch(`${API_URL}/signup`, {
                method: 'POST',
                headers: form ? undefined : { 'Content-Type': 'application/json' },
                body: form ?? JSON.stringify({ firstName, lastName, email, password }),
            });
        
            const result = await response.json();
            
            if (!response.ok) {
                setMessage("");
                setShowPreview(true)
                setErrorMessage(result.error || 'Signup failed.');
                return;
            }
            setMessage(result.message)
            if (result.image_error) {
                setErrorMessage(`Your account was created, but the photo was not saved. ${result.image_error} You can add it after signing in.`);
                setShowPreview(true);
            }
        } catch (error) {
            setMessage("");
            setShowPreview(true)
            setErrorMessage('Could not complete signup. Check your connection and try again.');
        }
    }


    // no longer needed since we're sending to the db now
    // This a helper function to help generate a json file you asked. This is only for testing purposes only
    const handleGenerateJson = () => {
        if (!name || !username) {
            //Alert.alert("Error", "Please fill in all fields to complete setup");
            setShowPreview(true);
            setErrorMessage('Please fill in all fields to complete setup');
            return;
        }

        try {
            // Convert the TypeScript object into a clean, pretty-printed JSON string
            const jsonString = JSON.stringify(dataToExport, null, 2);

            // Check if running on Web (Browser)
            if (Platform.OS === 'web') {
                // Create a temporary Blob containing your JSON data
                const blob = new Blob([jsonString], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
        
                // Create an invisible anchor link and programmatically click it to trigger the download
                const link = document.createElement('a');
                link.href = url;
                link.download = 'Created_User_Profile_for_backend_data.json'; // The physical file name generated on your computer
                link.click();
        
                // Clean up memory
                URL.revokeObjectURL(url);
                console.log("JSON file generated and downloaded successfully!");
            } 
            else {
                // If testing on a real phone or emulator, remind to switch to web mode
                Alert.alert("Notice", "To generate a physical file on your computer, run this app in your web browser (Press 'w' in your terminal).");
            }
        } catch (error) {
            console.error("Failed to generate file:", error);
        }
    };




    const pickImage = async () => {
        const {status} = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (status !== "granted") {
            Alert.alert("Permission needed", "We need camera roll permissions to select a profile image.");
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1,1],
            quality: 0.8,
        })
        if (!result.canceled && result.assets[0]) {
            setProfileImage(result.assets[0].uri);
        }
    }
    const takePhoto = async () => {
        const {status} = await ImagePicker.requestCameraPermissionsAsync()
        if (status !== "granted") {
            Alert.alert("Permission needed", "We need camera permissions to take a photo.");
            return;
        }
        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1,1],
            quality: 0.8,
        })
        if (!result.canceled && result.assets[0]) {
            setProfileImage(result.assets[0].uri);
        }
    }
    const showImagePicker = async () => {
        if(Platform.OS === 'web'){
            try {
                const result = await DocumentPicker.getDocumentAsync({
                    type: ['image/png', 'image/jpeg'],
                });
                if (!result.canceled && result.assets[0]) {
                    setProfileImage(result.assets[0].uri);
                }
                return;
            
            } catch (error) {
                console.log('Error opening file picker');
                return;
            }
        }
        if(Platform.OS === 'android' || Platform.OS === 'ios'){   
            Alert.alert("Select Profile Image", "Choose an option",[
                {text: "Camera", onPress: takePhoto },
                {text: "Photo Library", onPress: pickImage},
                {text: "Cancel", style: "cancel"}
            ]);
        }
    }
    const handleComplete = () => {}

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
                            <Text style={styles.sectionTitle}>Complete Your Profile</Text>
                            <Text style={styles.subtitle}>Add your information to get started</Text>
                        </View>

                        {/* Section 2: Form */}
                        <View style={styles.form}>
                            <TouchableOpacity style={styles.imageContainer} onPress={showImagePicker}>
                                {profileImage ? (
                                    <ExpoImage source={{ uri: profileImage }} style={styles.profileImage} />
                                ) : (
                                    <View style={styles.placeholderImage}>
                                        <Text style={styles.placeholderText}>+</Text>
                                    </View>
                                )}

                                <View style={styles.editBadge}>
                                    <Text style={styles.editText}>Edit</Text>
                                </View>
                            </TouchableOpacity>

                            <Text style={styles.inputLabel}>Full Name</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Full Name"
                                placeholderTextColor={"#999"}
                                value={name}
                                onChangeText={setName}
                                autoCapitalize="words"
                            />

                            <Text style={styles.inputLabel}>Username</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Username"
                                placeholderTextColor={"#999"}
                                value={username}
                                onChangeText={setUsername}
                                autoCapitalize="none"
                                autoComplete="username"
                            />

                            <TouchableOpacity style={styles.button} onPress={handleSubmitProfile}>
                                <Text style={styles.buttonText}>Complete Setup</Text>
                            </TouchableOpacity>

                            {message ? <Text style={styles.statusMessage}>{message}</Text> : null}
                        </View>
                    </View>
                </View>
            </View>

            <Modal visible={showPreview} transparent animationType="fade">
                <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>Error</Text>
                    <Text style={styles.descriptionInput}> {errorMessage} </Text>
                    <View style={styles.modalButtons}>
                        <TouchableOpacity 
                            style={[styles.modalButton, styles.cancelButton]}
                            onPress={() => {
                            setShowPreview(false);
                            }}
                        >
                            <Text style={styles.cancelButtonText}>Cancel</Text>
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
        minHeight: 540,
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
    imageContainer: {
        alignSelf: "center",
        width: 112,
        height: 112,
        marginBottom: 24,
        position: "relative",
    },
    profileImage: {
        width: 112,
        height: 112,
        borderRadius: 56,
        backgroundColor: "#f5f5f5",
    },
    placeholderImage: {
        width: 112,
        height: 112,
        backgroundColor: "#f8f9fa",
        borderRadius: 56,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#e0e0e0",
        borderStyle: "dashed",
    },
    placeholderText: {
        fontSize: 42,
        color: "#999",
    },
    editBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        backgroundColor: "#111111",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    editText: {
        color: "#fff",
        fontSize: 12,
        fontWeight: "600",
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
    statusMessage: {
        marginTop: 14,
        textAlign: "center",
        color: "#333333",
        fontSize: 14,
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
})
