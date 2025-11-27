import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../context/AuthContext";
import { useAuth } from "../hooks/useAuth";

// --- AuthNavigator Component (Determines where to send the user) ---
function AuthNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { user, role, isLoading } = useAuth(); 

  // Determine if the current path is the root path (/)
  const isCurrentlyOnRoot = segments.length === 1 && segments[0] === '';
 // Determine if the current path is the login screen
  const isCurrentlyOnLogin = segments.includes('login');

  useEffect(() => {
    if (isLoading) return; 

    const isAuthenticated = !!user && !!role;

    // --- A. UNAUTHENTICATED: Redirect to Root ---
    if (!isAuthenticated) {
        // If not authenticated, ensure they are on the root index ("/") or "/login".
        // If they are on a deep path (like /admin/...) replace the path with the safe root.
        if (!isCurrentlyOnRoot && !isCurrentlyOnLogin) {
            router.replace("/welcomescreen"); 
        }
        return;
    }
    
    // --- B. AUTHENTICATED: Determine Target Path ---

    const CUSTOM_LAYOUT_ROLES = ["admin"];
    const TAB_LAYOUT_ROLES = ["voter", "candidate"]; 
    


    let targetPath = null;

    if (CUSTOM_LAYOUT_ROLES.includes(role)) {
        targetPath = "/admindashboard";
    } else if (TAB_LAYOUT_ROLES.includes(role)) {
        // Tab Layouts: /(tabs)/...
        targetPath = "/(tabs)/VoterScreen";
        if (role === "voter") targetPath = "/(tabs)/societyscreen";
        if (role === "candidate") targetPath = "/(tabs)/candidatedashboard";
    }

    // 2. Execute Navigation
    
    if (targetPath) {
        // Determine the top-level segment we expect to be on: 'admin' or '(tabs)'
        const expectedSegment = targetPath.startsWith('/(tabs)') ? '(tabs)' : 'admin';
        
        // If we are currently on the public root/login screen, OR we are on the wrong segment, navigate.
        if (isCurrentlyOnRoot || isCurrentlyOnLogin || segments[0] !== expectedSegment) {
            router.replace(targetPath);
        }
    } else if (isAuthenticated) {
        // Fallback: Authenticated but unhandled role. Push them to the root to prevent crashing.
        console.warn(`Authenticated user with unhandled role: ${role}. Forcing logout.`);
        // Assuming you have a signOut function available through your auth context or firebase config
        // auth.signOut();
        router.replace("/");
    }

  }, [user, role, isLoading, segments, router]);

  // Display Loading Screen while data is fetching
  if (isLoading) {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#001D39' }}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={{ color: '#FFD700', marginTop: 10 }}>Authenticating...</Text>
        </View>
    );
  }

  // Once ready, render the main Stack Navigator
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: { backgroundColor: "#001D39" },
      }}
    />
  );
}


export default function RootLayout() {
  return (
    <SafeAreaProvider >
      <AuthProvider> 
        <AuthNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}