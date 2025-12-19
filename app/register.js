import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from "../firebase/config";

// --- THEME CONSTANTS ---
const COLORS = {
  darkNavy: "#001D39",
  navy: "#0A4174",
  steelBlue: "#49769F",
  tealBlue: "#4E8EA2",
  white: "#FFFFFF",
  error: "#D32F2F", // Red for text messages
  inputBg: "#F8FAFC",
  paleBlue: "#BDD8E9",
};

// --- REUSABLE INPUT COMPONENT ---
const CustomInput = ({ 
  icon, placeholder, value, onChangeText, error, 
  secureTextEntry, onFocus, isFocused, ...props 
}) => (
  <View style={styles.inputWrapper}>
    <View style={[
      styles.inputContainer,
      // Change border color to Navy only when focused, keep default otherwise
      isFocused && { borderColor: COLORS.navy, borderWidth: 1.5, backgroundColor: COLORS.white },
      // If error exists, we keep the background white but can show a red border if preferred
      error && { borderColor: COLORS.error, borderWidth: 1 }
    ]}>
      <Ionicons 
        name={icon} 
        size={20} 
        color={isFocused ? COLORS.navy : COLORS.steelBlue} 
        style={styles.inputIcon} 
      />
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.steelBlue}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        onFocus={onFocus}
        {...props} 
      />
    </View>
    {/* Friendly GUI: Error message in red text only, no red background */}
    {error && (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={14} color={COLORS.error} />
        <Text style={styles.errorText}>{error}</Text>
      </View>
    )}
  </View>
);

export default function RegisterScreen() {
  const router = useRouter();
  const [formData, setFormData] = useState({ 
    username: "", regNo: "", department: "", 
    semester: "", society: "", phone: "", 
    email: "", password: "" 
  });
  
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);

  const updateState = (field, value) => {
    // Strict digit filtering for phone and semester
    if (field === "phone" || field === "semester") {
        value = value.replace(/[^0-9]/g, "");
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };
  
  const validate = () => {
    let valid = true;
    let newErrors = {};

    if (!formData.username.trim()) { newErrors.username = "Please enter your name"; valid = false; }
    if (!formData.regNo.trim()) { newErrors.regNo = "Registration number is required"; valid = false; }
    if (!formData.department.trim()) { newErrors.department = "Please enter your department"; valid = false; }
    
    const semNum = parseInt(formData.semester);
    if (!formData.semester || isNaN(semNum) || semNum < 1 || semNum > 8) {
      newErrors.semester = "Enter a valid semester (1-8)";
      valid = false;
    }

    if (!formData.phone || formData.phone.length !== 11) {
      newErrors.phone = "Phone number must be exactly 11 digits";
      valid = false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email)) {
      newErrors.email = "Please use a valid email address";
      valid = false;
    }

    if (formData.password.length < 6) {
      newErrors.password = "Password needs at least 6 characters";
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        formData.email.trim().toLowerCase(), 
        formData.password
      );
      
      await setDoc(doc(db, "users", userCredential.user.uid), {
        uid: userCredential.user.uid,
        active: true,
        username: formData.username.trim(),
        email: formData.email.trim().toLowerCase(),
        regNo: formData.regNo.trim().toUpperCase(),
        department: formData.department.trim(),
        semester: parseInt(formData.semester),
        society: formData.society,
        phone: formData.phone.trim(),
        role: "voter",
        createdAt: serverTimestamp(),
      });

      Alert.alert("Success! 🎉", "Account created successfully.", [
        { text: "OK", onPress: () => router.replace("/(tabs)/societyscreen") }
      ]);
    } catch (error) {
      Alert.alert("Oops!", "Registration failed. Please check your internet.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[COLORS.darkNavy, COLORS.navy, COLORS.steelBlue]} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Image source={{ uri: 'https://www.fjwu.edu.pk/images_v2/fjwu_logo.png' }} style={styles.logoImage} resizeMode="contain" />
              </View>
              <Text style={styles.headerTitle}>Register</Text>
              <Text style={styles.headerSubtitle}>Create your Account to start voting</Text>
            </View>

            <View style={styles.card}>
              <CustomInput 
                icon="person-outline" 
                placeholder="Full Name" 
                value={formData.username} 
                onChangeText={(t) => updateState("username", t)} 
                error={errors.username} 
                onFocus={() => setFocusedField("username")} 
                isFocused={focusedField === "username"} 
              />

              <CustomInput 
                icon="card-outline" 
                placeholder="Reg No (2023-BCS-064)" 
                value={formData.regNo} 
                onChangeText={(t) => updateState("regNo", t)} 
                error={errors.regNo} 
                onFocus={() => setFocusedField("regNo")} 
                isFocused={focusedField === "regNo"}
              />

              <CustomInput 
                icon="business-outline" 
                placeholder="Department (e.g. CS)" 
                value={formData.department} 
                onChangeText={(t) => updateState("department", t)} 
                error={errors.department} 
                onFocus={() => setFocusedField("department")} 
                isFocused={focusedField === "department"}
              />

              <CustomInput 
                icon="school-outline" 
                placeholder="Semester (1-8)" 
                value={formData.semester} 
                onChangeText={(t) => updateState("semester", t)} 
                error={errors.semester}
                keyboardType="number-pad" 
                maxLength={1}
                onFocus={() => setFocusedField("semester")} 
                isFocused={focusedField === "semester"} 
              />
              
              <View style={styles.inputWrapper}>
                <View style={styles.pickerContainer}>
                  <Ionicons name="people-outline" size={20} color={COLORS.steelBlue} style={{marginRight: 10}} />
                  <Picker selectedValue={formData.society} onValueChange={(v) => updateState("society", v)} style={{flex: 1}} mode="dropdown">
                    <Picker.Item label="Select Society..." value="" />
                    <Picker.Item label="STEM Society" value="stem" />
                    <Picker.Item label="Dramatics Society" value="dramatics" />
                  </Picker>
                </View>
              </View>

              <CustomInput 
                icon="call-outline" 
                placeholder="Phone (11 digits)" 
                value={formData.phone} 
                onChangeText={(t) => updateState("phone", t)} 
                error={errors.phone}
                keyboardType="number-pad" 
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

              <CustomInput 
                icon="lock-closed-outline" 
                placeholder="Password (Min 6 chars)" 
                value={formData.password} 
                onChangeText={(t) => updateState("password", t)} 
                error={errors.password} 
                secureTextEntry 
                onFocus={() => setFocusedField("password")} 
                isFocused={focusedField === "password"} 
              />

              <TouchableOpacity onPress={handleSubmit} disabled={loading} style={styles.buttonWrapper}>
                <LinearGradient colors={[COLORS.navy, COLORS.tealBlue]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.submitButton}>
                  {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>Register Now</Text>}
                </LinearGradient>
              </TouchableOpacity>
              <View style={styles.footer}>
                <Text style={styles.footerText}>Already have an account? </Text>
                <TouchableOpacity onPress={() => router.push("/login")}>
                  <Text style={styles.loginLink}>Login</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 30, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 20 },
  logoCircle: { width: 80, height: 80, borderRadius: 20, backgroundColor: "#FFF", justifyContent: "center", alignItems: "center", marginBottom: 10 },
  logoImage: { width: 60, height: 60 },
  headerTitle: { fontSize: 30, fontWeight: "bold", color: "#FFF" },
  headerSubtitle: { fontSize: 14, color: "#BDD8E9", marginTop: 4, textAlign: 'center' },
  card: { backgroundColor: "#FFF", borderRadius: 28, padding: 24, elevation: 12 },
  inputWrapper: { marginBottom: 15 },
  inputContainer: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: "#BDD8E9", height: 58, paddingHorizontal: 16 },
  input: { flex: 1, fontSize: 16, color: "#001D39", fontWeight: "500" },
  inputIcon: { marginRight: 12 },
  pickerContainer: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.inputBg, borderRadius: 14, borderWidth: 1, borderColor: "#BDD8E9", height: 58, paddingHorizontal: 16, marginBottom: 15 },
  errorContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 5, marginLeft: 4 },
  errorText: { color: COLORS.error, fontSize: 12, fontWeight: "400", marginLeft: 4 },
  buttonWrapper: { marginTop: 10, borderRadius: 16, overflow: 'hidden' },
  submitButton: { height: 60, justifyContent: "center", alignItems: "center" },
  submitText: { color: "#FFF", fontSize: 18, fontWeight: "bold" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 25 },
  footerText: { color: COLORS.textSecondary, fontSize: 14 },
  loginLink: { color: COLORS.tealBlue, fontSize: 14, fontWeight: "800" },
});