import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
// --- Firebase Auth Imports ---
import {
  createUserWithEmailAndPassword,
} from "firebase/auth";
// --- Firebase Firestore Imports ---
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp, // For specifying a document ID
  setDoc,
  where,
} from "firebase/firestore";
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

// --- THEME CONSTANTS (Your Original Design) ---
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
  maxLength,
  onFocus,
  isFocused,
  secureTextEntry = false, // Added for password fields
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
        maxLength={maxLength}
        onFocus={onFocus}
        secureTextEntry={secureTextEntry} // Apply secureTextEntry here
        
      />
    </View>
    {error && <Text style={styles.errorText}>{error}</Text>}
  </View>
);

// --- MAIN SCREEN ---
export default function RegisterScreen() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    username: "",
    regNo: "",
    department: "",
    semester: "",
    society: "",
    phone: "",
    email: "",
    password: "", // NEW: Added password field for authentication
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);

  const updateState = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  // --- VALIDATION ---
  const validateInputs = () => {
    let valid = true;
    let newErrors = {};

    // Name validation
    const nameRegex = /^[a-zA-Z\s]{3,50}$/;
    if (!formData.username.trim()) {
      newErrors.username = "Please enter your name";
      valid = false;
    } else if (!nameRegex.test(formData.username.trim())) {
      newErrors.username = "Name should only contain letters (3-50 characters)";
      valid = false;
    }

    // Reg No (Format: 2023-CS-001)
    const regNoRegex = /^[0-9]{4}-[A-Z]+-[0-9]+$/i;
    if (!formData.regNo.trim()) {
      newErrors.regNo = "Please enter your registration number";
      valid = false;
    } else if (!regNoRegex.test(formData.regNo.trim())) {
      newErrors.regNo = "Format should be: YYYY-DEPT-XXX (e.g. 2023-CS-001)";
      valid = false;
    }

    // Department
    if (!formData.department.trim()) {
      newErrors.department = "Please enter your department";
      valid = false;
    } else if (formData.department.trim().length < 2) {
      newErrors.department = "Department name should be at least 2 characters";
      valid = false;
    }

    // Semester
    const sem = parseInt(formData.semester);
    if (!formData.semester) {
      newErrors.semester = "Required";
      valid = false;
    } else if (isNaN(sem) || sem < 1 || sem > 8) {
      newErrors.semester = "Enter 1-8";
      valid = false;
    }

    // Society
    if (!formData.society) {
      newErrors.society = "Please select a society";
      valid = false;
    }

    // Phone
    const phoneRegex = /^(\+92|0)?3[0-9]{9}$/;
    const cleanPhone = formData.phone.replace(/[\s-]/g, "");
    if (!formData.phone.trim()) {
      newErrors.phone = "Please enter your phone number";
      valid = false;
    } else if (!phoneRegex.test(cleanPhone)) {
      newErrors.phone = "Please enter a valid Pakistani mobile number (e.g. 03001234567)";
      valid = false;
    }

    // Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = "Please enter your email address";
      valid = false;
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address";
      valid = false;
    }

    // Password NEW VALIDATION
    if (!formData.password.trim()) {
      newErrors.password = "Please enter a password";
      valid = false;
    } else if (formData.password.trim().length < 6) {
      newErrors.password = "Password must be at least 6 characters long";
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  // --- CHECK DUPLICATES (Now only for RegNo in Firestore, Firebase Auth handles email uniqueness) ---
  const checkDuplicateRegNo = async () => {
    try {
      // Check in the 'users' collection now, as this is where authenticated profiles will go
      const regQuery = query(
        collection(db, "users"),
        where("regNo", "==", formData.regNo.trim().toUpperCase())
      );

      const regSnap = await getDocs(regQuery);

      if (!regSnap.empty) {
        setErrors((prev) => ({ ...prev, regNo: "This registration number is already registered" }));
        Alert.alert(
          "Already Registered",
          "This registration number has already been registered. Please contact admin if this is an error.",
          [{ text: "OK" }]
        );
        return true;
      }
      return false;
    } catch (error) {
      console.error("Check Duplicate RegNo Error:", error);
      Alert.alert(
        "Connection Error",
        "We couldn't verify your registration details. Please check your internet connection and try again.",
        [{ text: "OK" }]
      );
      return true; // Treat connection errors as a blocking issue for safety
    }
  };

  // --- SUBMISSION HANDLER ---
  const handleSubmit = async () => {
  // --- CORRECTED PART 1: Remove navigation on validation failure ---
  // Validate all form inputs
  if (!validateInputs()) {
    Alert.alert(
      "Missing Information",
      "Please fill in all required fields correctly.",
      [{ text: "OK" }] // NO NAVIGATION HERE! Just dismiss the alert.
    );
    return; // Stop execution if validation fails
  }

  setLoading(true);

  try {
    // Check for duplicate RegNo in Firestore *before* Firebase Auth
    const isDuplicateRegNo = await checkDuplicateRegNo();
    if (isDuplicateRegNo) {
      setLoading(false);
      // The checkDuplicateRegNo function should already handle showing an alert
      // if a duplicate is found.
      return;
    }

    // 1. Create user with Email and Password using Firebase Authentication
    const userCredential = await createUserWithEmailAndPassword(
      auth, // The Firebase Auth instance
      formData.email.trim().toLowerCase(),
      formData.password.trim()
    );
    const user = userCredential.user; // Get the authenticated user object

    // 2. Prepare payload for Firestore (using user.uid as document ID)
    const userProfilePayload = {
      uid: user.uid, // Store the Firebase Auth UID
      username: formData.username.trim(),
      regNo: formData.regNo.trim().toUpperCase(),
      department: formData.department.trim(),
      semester: parseInt(formData.semester),
      society: formData.society, // Assuming this is handled or removed if not applicable here
      phone: formData.phone.replace(/[\s-]/g, ""),
      email: formData.email.trim().toLowerCase(),
      role: "voter", // Default role assigned here
      createdAt: serverTimestamp(),
    };

    // 3. Submit to Firestore, using the user's UID as the document ID in the 'users' collection
    await setDoc(doc(db, "users", user.uid), userProfilePayload);

    // --- CORRECTED PART 2: Navigate ONLY on successful registration ---
    // Success - Navigate to voter dashboard or appropriate screen
    Alert.alert(
      "Success! 🎉",
      "Your account has been created and registered successfully.",
      [
        {
          text: "OK",
          onPress: () => {
            // Navigate to the main voter dashboard (make sure '/voterDashboard' is a valid route)
            router.replace("/(tabs)/societyscreen"); // This is where successful navigation happens
          },
        },
      ]
    );
  } catch (error) {
    console.error("Registration error:", error);

    let errorMessage = "Something went wrong. Please try again.";

    // Specific Firebase Auth error handling
    if (error.code === "auth/email-already-in-use") {
      errorMessage = "This email address is already registered. Please use a different email.";
      setErrors((prev) => ({ ...prev, email: errorMessage }));
    } else if (error.code === "auth/invalid-email") {
      errorMessage = "The email address is invalid.";
      setErrors((prev) => ({ ...prev, email: errorMessage }));
    } else if (error.code === "auth/weak-password") {
      errorMessage = "The password is too weak. Please choose a stronger password (at least 6 characters).";
      setErrors((prev) => ({ ...prev, password: errorMessage }));
    } else if (error.code === "permission-denied") {
      errorMessage = "You don't have permission to register. Please contact admin.";
    } else if (error.code === "unavailable") {
      errorMessage = "Service is currently unavailable. Please check your internet connection.";
    } else if (error.message) {
      // Fallback for other errors
      errorMessage = error.message;
    }

    Alert.alert("Registration Failed", errorMessage, [{ text: "OK" }]);
  } finally {
    setLoading(false);
  }
};

  // --- CANCEL HANDLER ---
  const handleCancel = () => {
    // Check if user has entered any data
    const hasData = Object.values(formData).some(value => value !== null && value !== "");

    if (hasData) {
      Alert.alert(
        "Cancel Registration?",
        "Are you sure you want to cancel? All entered information will be lost.",
        [
          {
            text: "No, Continue",
            style: "cancel",
          },
          {
            text: "Yes, Cancel",
            style: "destructive",
            onPress: () => {
              try {
                router.back();
              } catch (error) {
                console.error("Navigation error:", error);
                // Fallback navigation
                router.replace("/(tabs)/societyscreen"); // Or to your main entry point
              }
            },
          },
        ]
      );
    } else {
      try {
        router.back();
      } catch (error) {
        console.error("Navigation error:", error);
        router.replace("/(tabs)/societyscreen"); // Or to your main entry point
      }
    }
  };

  // --- RENDER ---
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
            <View style={styles.logoPlaceholder}>
              <Ionicons name="school-outline" size={40} color={COLORS.white} />
            </View>
            <Text style={styles.headerTitle}>Student Registration</Text>
            <Text style={styles.headerSubtitle}>Create Your FJWU Account</Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <CustomInput
              icon="person-outline"
              placeholder="Full Name"
              value={formData.username}
              onChangeText={(t) => updateState("username", t)}
              error={errors.username}
              autoCapitalize="words"
              onFocus={() => setFocusedField("username")}
              isFocused={focusedField === "username"}
            />

            <CustomInput
              icon="card-outline"
              placeholder="Reg No (e.g. 2023-CS-001)"
              value={formData.regNo}
              onChangeText={(t) => updateState("regNo", t)}
              error={errors.regNo}
              autoCapitalize="characters"
              onFocus={() => setFocusedField("regNo")}
              isFocused={focusedField === "regNo"}
            />

            <CustomInput
              icon="business-outline"
              placeholder="Department"
              value={formData.department}
              onChangeText={(t) => updateState("department", t)}
              error={errors.department}
              onFocus={() => setFocusedField("department")}
              isFocused={focusedField === "department"}
            />

            <CustomInput
              icon="school-outline"
              placeholder="Semester"
              value={formData.semester}
              onChangeText={(t) => updateState("semester", t)}
              error={errors.semester}
              keyboardType="numeric"
              maxLength={1}
              onFocus={() => setFocusedField("semester")}
              isFocused={focusedField === "semester"}
            />

            {/* Society Picker */}
            <View style={styles.inputWrapper}>
              <View
                style={[
                  styles.pickerContainer,
                  errors.society && { borderColor: COLORS.error, borderWidth: 1 },
                ]}
              >
                <Ionicons
                  name="people-outline"
                  size={20}
                  color={COLORS.steelBlue}
                  style={styles.inputIcon}
                />
                <View style={styles.pickerInternal}>
                  <Picker
                    selectedValue={formData.society}
                    onValueChange={(val) => updateState("society", val)}
                    style={styles.picker}
                    mode="dropdown"
                    dropdownIconColor={COLORS.navy}
                  >
                    <Picker.Item label="Select Society..." value="" color={COLORS.steelBlue} />
                    <Picker.Item label="STEM Society" value="stem" />
                    <Picker.Item label="Tech Society" value="tech" />
                    <Picker.Item label="Dramatics Society" value="dramatics" />
                    <Picker.Item label="Sports Society" value="sports" />
                    <Picker.Item label="Art Society" value="art" />
                  </Picker>
                </View>
              </View>
              {errors.society && <Text style={styles.errorText}>{errors.society}</Text>}
            </View>

            <CustomInput
              icon="call-outline"
              placeholder="Phone (0300...)"
              value={formData.phone}
              onChangeText={(t) => updateState("phone", t)}
              error={errors.phone}
              keyboardType="phone-pad"
              maxLength={11}
              onFocus={() => setFocusedField("phone")}
              isFocused={focusedField === "phone"}
            />

            <CustomInput
              icon="mail-outline"
              placeholder="Email Address"
              value={formData.email}
              onChangeText={(t) => updateState("email", t)}
              error={errors.email}
              keyboardType="email-address"
              onFocus={() => setFocusedField("email")}
              isFocused={focusedField === "email"}
            />

            {/* NEW: Password Input */}
            <CustomInput
              icon="lock-closed-outline"
              placeholder="Password"
              value={formData.password}
              onChangeText={(t) => updateState("password", t)}
              error={errors.password}
              secureTextEntry={true} // Important for passwords
              onFocus={() => setFocusedField("password")}
              isFocused={focusedField === "password"}
            />

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.8}
              style={styles.buttonWrapper}
            >
              <LinearGradient
                colors={[COLORS.navy, COLORS.tealBlue]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitButton}
              >
                {loading ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator color={COLORS.white} />
                    <Text style={styles.loadingText}>Registering...</Text>
                  </View>
                ) : (
                  <Text style={styles.submitText}>Register Now</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleCancel}
              style={styles.cancelButton}
              disabled={loading}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>

          
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// --- STYLES (No changes needed unless you want to adjust for new input spacing) ---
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
    paddingTop: 60,
    paddingBottom: 40,
  },
  header: {
    alignItems: "center",
    marginBottom: 30,
  },
  logoPlaceholder: {
    width: 80,
    height: 80,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 16,
    color: COLORS.paleBlue,
    marginTop: 5,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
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
    borderColor: COLORS.paleBlue,
    height: 55,
    paddingHorizontal: 15,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: 16,
    height: "100%",
  },
  pickerContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.paleBlue,
    height: 55,
    paddingLeft: 15,
    overflow: "hidden",
  },
  pickerInternal: {
    flex: 1,
    marginLeft: -10,
  },
  picker: {
    color: COLORS.darkNavy,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 5,
  },
  buttonWrapper: {
    marginTop: 20,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButton: {
    borderRadius: 14,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
  },
  submitText: {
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
  cancelButton: {
    marginTop: 15,
    alignItems: "center",
    padding: 10,
  },
  cancelText: {
    color: COLORS.steelBlue,
    fontSize: 15,
    fontWeight: "600",
  },
  footerText: {
    textAlign: "center",
    color: COLORS.paleBlue,
    marginTop: 30,
    opacity: 0.8,
    fontSize: 12,
  },
});