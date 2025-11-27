import { useRouter } from "expo-router";
import {
  ImageBackground,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
// 1. Import the necessary hook from the context library
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
    const router = useRouter(); 
    // 2. Get the safe area insets (top, bottom, left, right)
    const insets = useSafeAreaInsets();
    
    const registerRoute = "/register";
    const loginRoute = "/login";

    return (
        // Use a fragment as the outermost container
        <>
            <ImageBackground
                source={{
                    uri: "https://img.freepik.com/premium-vector/online-data-protection-shield-abstract-with-computer-technology_29971-309.jpg",
                }}
                style={styles.background}
                blurRadius={1}
            >
                {/* 3. Apply the insets as padding to the inner overlay View. 
                    This protects the content while letting the ImageBackground fill the entire screen. */}
                <View 
                    style={[
                        styles.overlay, 
                        { 
                            paddingTop: insets.top, // Push content below the status bar/notch
                            paddingBottom: insets.bottom // Push content above the home indicator bar
                        }
                    ]}
                >
                    <Text style={styles.title}>
                        FJWU’s Societies Election Hub
                    </Text>
                    <Text style={styles.subtitle}>
                        Get Started
                    </Text>
                    <Text style={styles.subtitle}>Choose. Vote. Lead</Text>
                    
                    <View style={styles.buttonRow}>
                        
                        <TouchableOpacity
                            style={[styles.button, styles.registerButton]}
                            onPress={() => router.push(registerRoute)} 
                        >
                            <Text style={styles.buttonText}>Register</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.button, styles.loginButton]}
                            onPress={() => router.push(loginRoute)} 
                        >
                            <Text style={styles.buttonText}>Login</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </ImageBackground>
        </>
    );
}

const styles = StyleSheet.create({
    background: {
        flex: 1,
        resizeMode: "cover",
    },
    overlay: {
        flex: 1,
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
    },
    title: {
        fontSize: 54,
        fontWeight: "900",
        color: "#ffffff",
        textAlign: "center",
        marginBottom: 120,
        marginLeft:40,
        marginRight:40,
        fontFamily: "serif",
    },
    subtitle: {
        fontSize: 28,
        color: "#e0e7ff",
        fontWeight: "700",
        marginBottom: 20,
        textAlign: "center",
        fontFamily:"poppins",
    },
    buttonRow: {
        gap: 30,
        flexDirection: "row",
        justifyContent: "space-between",
        width: "80%",
        marginTop: 10,
    },
    button: {
        flex: 1,
        marginHorizontal: 8,
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: "center",
        backgroundColor: "rgba(255,255,255,0.8)",
        borderWidth: 1,
        borderColor: "#dbeafe",
    },
    buttonText: {
        color: "#1e3a8a",
        fontSize: 16,
        fontWeight: "bold",
    },
});