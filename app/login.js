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
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
// --- Import both auth and db from your config ---
import { auth, db } from "../firebase/config";

// --- THEME CONSTANTS (Matching Registration Page) ---
const COLORS = {
  darkNavy: "#001D39",
  navy: "#0A4174",
  steelBlue: "#49769F",
  tealBlue: "#4E8EA2",
  softTeal: "#6EA2B3",
  skyBlue: "#7BBDE8",
  paleBlue: "#BDD8E9",
  white: "#FFFFFF",
  error: "#D32F2F",
  inputBg: "#F8FAFC",
  success: "#4CAF50",
  lightGray: "#F5F5F5",
};

const { width } = Dimensions.get("window");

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
        isFocused && { borderColor: COLORS.navy, borderWidth: 1.5, backgroundColor: COLORS.white },
        error && { borderColor: COLORS.error, borderWidth: 1 },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={error ? COLORS.error : isFocused ? COLORS.navy : COLORS.steelBlue}
        style={styles.inputIcon}
      />
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.steelBlue}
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

  // --- UPDATED LOGIN HANDLER WITH ADMIN CHECK ---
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
          // Redirect to Admin Dashboard
          Alert.alert(
            "Welcome Admin! 👑",
            `Successfully logged in as Administrator`,
            [
              {
                text: "Continue to Dashboard",
                onPress: () => {
                  router.replace("/admindashboard");
                },
              },
            ]
          );
        } else if (userRole === "voter") {
          // Redirect to Voter Dashboard
          Alert.alert(
            "Welcome Back! 👋",
            `Successfully logged in as ${username}`,
            [
              {
                text: "Continue",
                onPress: () => {
                  router.replace("/(tabs)/societyscreen");
                },
              },
            ]
          );
        } else if (userRole === "candidate") {
          // Redirect to Candidate Dashboard
          Alert.alert(
            "Welcome Candidate! 🎯",
            `Successfully logged in as ${username}`,
            [
              {
                text: "Continue",
                onPress: () => {
                  router.replace("/(tabs)/candidatedashboard");
                },
              },
            ]
          );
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

      let errorMessage = "Something went wrong. Please try again.";

      // Specific Firebase Auth error handling
      switch (error.code) {
        case "auth/invalid-email":
          errorMessage = "The email address is invalid.";
          setErrors((prev) => ({ ...prev, email: errorMessage }));
          break;
        case "auth/user-disabled":
          errorMessage = "This account has been disabled. Please contact support.";
          break;
        case "auth/user-not-found":
          errorMessage = "No account found with this email address.";
          setErrors((prev) => ({ ...prev, email: errorMessage }));
          break;
        case "auth/wrong-password":
          errorMessage = "Incorrect password. Please try again.";
          setErrors((prev) => ({ ...prev, password: errorMessage }));
          break;
        case "auth/too-many-requests":
          errorMessage = "Too many failed attempts. Please try again later.";
          break;
        case "auth/network-request-failed":
          errorMessage = "Network error. Please check your internet connection.";
          break;
        default:
          if (error.message) {
            errorMessage = error.message;
          }
      }

      Alert.alert("Login Failed", errorMessage, [{ text: "OK" }]);
    } finally {
      setLoading(false);
    }
  };

  // --- FORGOT PASSWORD HANDLER ---
  const handleForgotPassword = () => {
    if (!formData.email) {
      Alert.alert(
        "Email Required",
        "Please enter your email address to reset password.",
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
                "Password reset instructions have been sent to your email address.",
                [{ text: "OK" }]
              );
            } catch (error) {
              console.error("Password reset error:", error);
              Alert.alert(
                "Error",
                "Failed to send reset email. Please check your email address and try again.",
                [{ text: "OK" }]
              );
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
      <StatusBar barStyle="light-content" backgroundColor={COLORS.darkNavy} />

      {/* Background Gradient */}
      <LinearGradient
        colors={[COLORS.darkNavy, COLORS.navy, COLORS.steelBlue]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Section */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <LinearGradient
                colors={[COLORS.skyBlue, COLORS.tealBlue]}
                style={styles.logoGradient}
              >
                <Ionicons name="school-outline" size={32} color={COLORS.white} />
              </LinearGradient>
            </View>
            <Text style={styles.headerTitle}>Welcome Back</Text>
            <Text style={styles.headerSubtitle}>Sign in to your FJWU Account</Text>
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
                colors={[COLORS.navy, COLORS.tealBlue]}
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
              <Text style={styles.dividerText}>New to FJWU?</Text>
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

          {/* Security Footer */}
          <View style={styles.footer}>
            <View style={styles.securityBadge}>
              <Ionicons name="shield-checkmark" size={16} color={COLORS.paleBlue} />
              <Text style={styles.securityText}>Secure Authentication</Text>
            </View>
            <Text style={styles.footerText}>
              FJWU Election System • Protected & Verified
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 25,
    paddingTop: 80,
    paddingBottom: 40,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logoContainer: {
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  logoGradient: {
    width: 80,
    height: 80,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    transform: [{ rotate: "45deg" }],
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: COLORS.white,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 16,
    color: COLORS.paleBlue,
    marginTop: 8,
    textAlign: "center",
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 15,
  },
  inputWrapper: {
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.paleBlue,
    height: 58,
    paddingHorizontal: 18,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: 16,
    height: "100%",
    fontWeight: "500",
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 6,
    marginLeft: 8,
    fontWeight: "500",
  },
  rememberForgotContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
    marginTop: 5,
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
    borderColor: COLORS.tealBlue,
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.white,
  },
  checkboxChecked: {
    backgroundColor: COLORS.tealBlue,
    borderColor: COLORS.tealBlue,
  },
  rememberText: {
    color: COLORS.steelBlue,
    fontSize: 14,
    fontWeight: "500",
  },
  forgotPassword: {
    color: COLORS.tealBlue,
    fontSize: 14,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  buttonWrapper: {
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  loginButton: {
    borderRadius: 14,
    height: 58,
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
    marginVertical: 25,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.paleBlue,
  },
  dividerText: {
    paddingHorizontal: 15,
    color: COLORS.steelBlue,
    fontSize: 14,
    fontWeight: "500",
  },
  registerButton: {
    borderWidth: 2,
    borderColor: COLORS.tealBlue,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  registerButtonText: {
    color: COLORS.tealBlue,
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 0.3,
  },
  footer: {
    alignItems: "center",
    marginTop: 30,
  },
  securityBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 10,
  },
  securityText: {
    color: COLORS.paleBlue,
    fontSize: 12,
    fontWeight: "500",
    marginLeft: 6,
  },
  footerText: {
    color: COLORS.paleBlue,
    fontSize: 11,
    opacity: 0.8,
    textAlign: "center",
  },
});