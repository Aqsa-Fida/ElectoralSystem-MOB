import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
// --- Firebase Auth Imports ---
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
// --- Firebase Firestore Imports ---
import { doc, getDoc } from "firebase/firestore";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
// --- Import both auth and db from your config ---
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from "../firebase/config";

// --- THEME CONSTANTS (Using your requested colors) ---
const COLORS = {
  navy: "#0A1833",
  teal: "#007BA7",
  white: "#FFFFFF",
  error: "#FF5252",
  inputBg: "#F0F4F8",
  textMain: "#1A202C",
  textSub: "#718096",
  border: "#E2E8F0",
};

const { width } = Dimensions.get("window");

// --- HELPER: FRIENDLY ERROR MESSAGES ---
const getFriendlyErrorMessage = (errorCode) => {
  switch (errorCode) {
    case "auth/invalid-email":
      return "That email address doesn't look right. Please check for typos.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support for help.";
    case "auth/user-not-found":
    case "auth/invalid-credential":
      return "We couldn't find an account with those details. Please check your email or password.";
    case "auth/wrong-password":
      return "The password you entered is incorrect. Please try again.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment and try again later.";
    case "auth/network-request-failed":
      return "It looks like you're offline. Please check your internet connection.";
    default:
      return "Something unexpected happened. Please try again.";
  }
};

// --- REUSABLE INPUT COMPONENT ---
const CustomInput = ({
  icon,
  placeholder,
  value,
  onChangeText,
  error,
  keyboardType = "default",
  autoCapitalize = "none",
  secureTextEntry = false,
  onFocus,
  isFocused,
  autoComplete = 'off',
}) => (
  <View style={styles.inputWrapper}>
    <View
      style={[
        styles.inputContainer,
        isFocused && { borderColor: COLORS.teal, borderWidth: 1.5, backgroundColor: COLORS.white },
        error && { borderColor: COLORS.error, borderWidth: 1 },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={error ? COLORS.error : isFocused ? COLORS.teal : COLORS.textSub}
        style={styles.inputIcon}
      />
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textSub}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        secureTextEntry={secureTextEntry}
        onFocus={onFocus}
        autoComplete={autoComplete}
      />
    </View>
    {error && <Text style={styles.errorText}>{error}</Text>}
  </View>
);

// --- MAIN LOGIN SCREEN ---
export default function LoginScreen() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);
  const [rememberMe, setRememberMe] = useState(false);

  const updateState = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  // --- VALIDATION ---
  const validateInputs = () => {
    let valid = true;
    let newErrors = {};

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = "Please enter your email address";
      valid = false;
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address";
      valid = false;
    }

    // Password validation
    if (!formData.password.trim()) {
      newErrors.password = "Please enter your password";
      valid = false;
    } else if (formData.password.trim().length < 6) {
      newErrors.password = "Password must be at least 6 characters";
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  // --- LOGIN HANDLER ---
  const handleLogin = async () => {
    if (!validateInputs()) {
      Alert.alert(
        "Missing Information",
        "Please fill in all required fields correctly.",
        [{ text: "OK" }]
      );
      return;
    }

    setLoading(true);

    try {
      // 1. Sign in with Firebase Authentication
      const userCredential = await signInWithEmailAndPassword(
        auth,
        formData.email.trim().toLowerCase(),
        formData.password.trim()
      );
      
      const user = userCredential.user;

      // 2. Check user role in Firestore
      const userDoc = await getDoc(doc(db, "users", user.uid));
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const userRole = userData.role;
        const username = userData.username || userData.email;
        
        // 3. Route based on user role
        if (userRole === "admin") {
          console.log("👑 Admin Login Successful");
          router.replace("/admindashboard");
        } 

        else if (userRole === "voter") {
          
          console.log(`👋 Voter Login: ${username}`);
          router.replace("/(tabs)/societyscreen");
        } 

        else if (userRole === "candidate") {
          console.log(`✅ Candidate Login: ${username}`);
          router.replace("/(tabs)/candidatedashboard");
        } else {
          // Unknown role - sign out and show error
          await auth.signOut();
          Alert.alert(
            "Access Restricted",
            "Unknown user role. Please contact administrator.",
            [{ text: "OK" }]
          );
        }
      } else {
        await auth.signOut();
        Alert.alert(
          "Account Error",
          "User profile not found. Please contact support.",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("Login error:", error);
      // Use helper function for friendly message
      const friendlyMsg = getFriendlyErrorMessage(error.code);
      Alert.alert("Login Failed", friendlyMsg, [{ text: "OK" }]);
    } finally {
      setLoading(false);
    }
  };

  // --- FORGOT PASSWORD HANDLER ---
  const handleForgotPassword = () => {
    if (!formData.email) {
      Alert.alert(
        "Email Required",
        "Please enter your email address so we can send you a reset link.",
        [{ text: "OK" }]
      );
      return;
    }

    Alert.alert(
      "Reset Password",
      `Send password reset instructions to ${formData.email}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Send",
          onPress: async () => {
            try {
              await sendPasswordResetEmail(auth, formData.email.trim().toLowerCase());
              Alert.alert(
                "Check Your Email",
                "We've sent password reset instructions to your email address.",
                [{ text: "OK" }]
              );
            } catch (error) {
              const friendlyMsg = getFriendlyErrorMessage(error.code);
              Alert.alert("Error", friendlyMsg, [{ text: "OK" }]);
            }
          },
        },
      ]
    );
  };

  // --- NAVIGATE TO REGISTER ---
  const handleNavigateToRegister = () => {
    router.push("/register");
  };

  return (
    <View style={styles.container}>

      {/* UPDATED Background Gradient */}
      <LinearGradient
        colors={[COLORS.navy, COLORS.teal]} // Using your requested colors
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* --- Header Section --- */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                {/* Clean white box for logo */}
                <View style={styles.logoBox}>
                  <Image
                    source={{ uri: 'https://www.fjwu.edu.pk/images_v2/fjwu_logo.png' }}
                    style={styles.logoImage}
                    resizeMode="contain"
                  />
                </View>
              </View>
              <Text style={styles.headerTitle}>Welcome Back</Text>
              <Text style={styles.headerSubtitle}>Sign in to your account</Text>
            </View>

            {/* Login Card */}
            <View style={styles.card}>
              {/* Email Input */}
              <CustomInput
                icon="mail-outline"
                placeholder="Email Address"
                value={formData.email}
                onChangeText={(t) => updateState("email", t)}
                error={errors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                onFocus={() => setFocusedField("email")}
                isFocused={focusedField === "email"}
                autoComplete="email"
              />

              {/* Password Input */}
              <CustomInput
                icon="lock-closed-outline"
                placeholder="Password"
                value={formData.password}
                onChangeText={(t) => updateState("password", t)}
                error={errors.password}
                secureTextEntry={true}
                onFocus={() => setFocusedField("password")}
                isFocused={focusedField === "password"}
                autoComplete="password"
              />

              {/* Remember Me & Forgot Password */}
              <View style={styles.rememberForgotContainer}>
                <TouchableOpacity 
                  style={styles.rememberMe}
                  onPress={() => setRememberMe(!rememberMe)}
                >
                  <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                    {rememberMe && <Ionicons name="checkmark" size={14} color={COLORS.white} />}
                  </View>
                  <Text style={styles.rememberText}>Remember me</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handleForgotPassword}>
                  <Text style={styles.forgotPassword}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>

              {/* Login Button */}
              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.8}
                style={styles.buttonWrapper}
              >
                <LinearGradient
                  colors={[COLORS.navy, COLORS.teal]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.loginButton, loading && styles.buttonDisabled]}
                >
                  {loading ? (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator color={COLORS.white} size="small" />
                      <Text style={styles.loadingText}>Signing In...</Text>
                    </View>
                  ) : (
                    <Text style={styles.loginButtonText}>Sign In</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Don't have an account?</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Register Button */}
              <TouchableOpacity
                onPress={handleNavigateToRegister}
                style={styles.registerButton}
                disabled={loading}
              >
                <Text style={styles.registerButtonText}>Create New Account</Text>
              </TouchableOpacity>
            </View> 
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// --- STYLES ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 30,
    justifyContent: 'center',
  },
  header: {
    alignItems: "center",
    marginBottom: 30,
  },
  logoContainer: {
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  logoBox: {
    width: 90,
    height: 90,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    padding: 10,
  },
  logoImage: {
    width: "80%",
    height: "80%",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.white,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 16,
    color: "rgba(255,255,255,0.8)",
    marginTop: 5,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 5,
  },
  inputWrapper: {
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    height: 56,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: COLORS.textMain,
    fontSize: 16,
    height: "100%",
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
    fontWeight: "500",
  },
  rememberForgotContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
    marginTop: 4,
  },
  rememberMe: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.textSub,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.white,
  },
  checkboxChecked: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  rememberText: {
    color: COLORS.textSub,
    fontSize: 14,
  },
  forgotPassword: {
    color: COLORS.teal,
    fontSize: 14,
    fontWeight: "600",
  },
  buttonWrapper: {
    shadowColor: COLORS.teal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  loginButton: {
    borderRadius: 12,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 10,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    paddingHorizontal: 12,
    color: COLORS.textSub,
    fontSize: 13,
    fontWeight: "500",
  },
  registerButton: {
    borderWidth: 1.5,
    borderColor: COLORS.teal,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  registerButtonText: {
    color: COLORS.teal,
    fontSize: 16,
    fontWeight: "bold",
  },
});