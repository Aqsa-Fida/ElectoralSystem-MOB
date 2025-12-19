// app/_layout.js
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../context/AuthContext";
import { useAuth } from "../hooks/useAuth";

function AuthNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { user, role, isLoading } = useAuth(); 

  // Path checks
  const isCurrentlyOnRoot = segments.length === 1 && segments[0] === '';
  const isCurrentlyOnLogin = segments.includes('login');
  const isCurrentlyOnRegister = segments.includes('register'); // Add this
  const isCurrentlyOnWelcome = segments.includes('welcomescreen'); // Add this
  // --- PUBLIC SCREENS EXCEPTION LIST ---
  // Screens anyone logged in can visit regardless of role
  const PUBLIC_SCREENS = ['candidates', 'candidateProfile', 'castVote'];
  const isPublicScreen = PUBLIC_SCREENS.some(screen => segments.includes(screen));

  useEffect(() => {
    if (isLoading) return; 

    const isAuthenticated = !!user && !!role;

    // 1. UNAUTHENTICATED -> Redirect to Welcome
    if (!isAuthenticated) {
      if (!isCurrentlyOnRoot && !isCurrentlyOnLogin && !isCurrentlyOnRegister && !isCurrentlyOnWelcome) {
        router.replace("/welcomescreen"); 
      }
      return;
    }
    
    // 2. AUTHENTICATED -> Determine Target Path
    const CUSTOM_LAYOUT_ROLES = ["admin"];
    const TAB_LAYOUT_ROLES = ["voter", "candidate"]; 
    
    let targetPath = null;

    if (CUSTOM_LAYOUT_ROLES.includes(role)) {
      targetPath = "/admindashboard";
    } else if (TAB_LAYOUT_ROLES.includes(role)) {
      if (role === "voter") targetPath = "/(tabs)/societyscreen";
      if (role === "candidate") targetPath = "/(tabs)/candidatedashboard";
    }

    // 3. EXECUTE NAVIGATION
    if (targetPath) {
      const currentSegment = segments[0];
      const expectedSegment = targetPath.startsWith('/(tabs)') ? '(tabs)' : 'admin';

      // --- CRITICAL FIX: Allow public screens ---
      // If we are on a public screen, DO NOT redirect.
      if (isPublicScreen) {
          return; 
      }

      // Otherwise, enforce the role-based dashboard
      if (isCurrentlyOnRoot || isCurrentlyOnLogin || currentSegment !== expectedSegment) {
        console.log(`Auth Redirect: Sending ${role} to ${targetPath}`);
        router.replace(targetPath);
      }
    } 

  }, [user, role, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#001D39' }}>
        <ActivityIndicator size="large" color="#FFD700" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#001D39" } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="admindashboard" />
      <Stack.Screen name="welcomescreen" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      {/* Dynamic Screens */}
      <Stack.Screen 
        name="candidates" 
        options={{ headerShown: false, presentation: 'card' }} 
      />
      <Stack.Screen 
        name="candidateProfile" 
        options={{ headerShown: false, presentation: 'modal' }} 
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider> 
        <AuthNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}