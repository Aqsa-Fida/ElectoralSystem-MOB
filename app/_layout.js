// app/_layout.js  ← FINAL FIXED VERSION
import { Stack, useRouter, useSegments } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useRef } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { auth, db } from "../firebase/config";

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const hasNavigated = useRef(false); // ← PREVENT DOUBLE NAVIGATION

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // Prevent navigation if already handled
      if (hasNavigated.current) return;
      hasNavigated.current = true;

      try {
        if (!user) {
          router.replace("/");
          return;
        }

        const userDoc = await getDoc(doc(db, "users", user.uid));

        if (!userDoc.exists()) {
          await auth.signOut();
          router.replace("/");
          return;
        }

        const role = userDoc.data().role;

        // Only navigate if we're not already on the correct screen
        const currentScreen = segments[0];

        if (role === "admin" && currentScreen !== "admindashboard") {
          router.replace("/admindashboard");
        } else if (role === "voter" && currentScreen !== "societyscreen") {
          router.replace("/societyscreen");
        } else if (role === "candidate" && currentScreen !== "candidatedashboard") {
          router.replace("/candidatedashboard");
        } else if (!["admin", "voter", "candidate"].includes(role)) {
          await auth.signOut();
          router.replace("/");
        }
        // If already on correct screen → do nothing
      } catch (error) {
        console.error("Auth navigation error:", error);
        await auth.signOut();
        router.replace("/");
      }
    });

    return () => unsubscribe();
  }, [router, segments]);

  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: "#001D39" },
        }}
      />
    </SafeAreaProvider>
  );
}