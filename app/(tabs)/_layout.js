// app/(tabs)/_layout.js  (or wherever your TabsLayout is)

import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from "../../hooks/useAuth";

export default function TabsLayout() {
  const { role, isLoading } = useAuth();

  // Show full-screen loader while checking auth & role
  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BA7" />
      </SafeAreaView>
    );
  }

  // Helper: Hide tab completely if user doesn't have required role
  const showTab = (allowedRoles) => {
    return allowedRoles.includes(role) ? undefined : null;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }} edges={['top']}>
      <Tabs
        screenOptions={{
          headerShown: true,
          tabBarActiveTintColor: '#007BA7',
          tabBarInactiveTintColor: '#6B7280',
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1,
            borderTopColor: '#E5E9F0',
            height: 70,
            paddingBottom: 10,
            paddingTop: 8,
            elevation: 10,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.08,
            shadowRadius: 10,
          },
          tabBarItemStyle: {
            paddingVertical: 4,
          },
        }}
        
      >
        {/* Home – Always Visible */}
        <Tabs.Screen
          name="societyscreen"
          options={{
            title: "Home",
            tabBarIcon: ({ color }) => <Ionicons name="home" size={24} color={color} />,
            headerShown: true,
          }}
        />

        {/* Candidacy Hub – Only for candidates */}
        <Tabs.Screen
          name="candidatedashboard"
          options={{
            title: "My Campaign",
            tabBarIcon: ({ color }) => <Ionicons name="megaphone" size={24} color={color} />,
            href: showTab(['candidate']), // Hidden if not candidate
            headerTitle: "My Candidacy",
          }}
        />

        {/* Profile / Voting – Always visible */}
        <Tabs.Screen
          name="VoterScreen"
          options={{
            title: "Vote",
            tabBarIcon: ({ color }) => <Ionicons name="checkmark-done-circle" size={26} color={color} />,
            headerTitle: "Cast Your Vote",
          }}
        />
         <Tabs.Screen
          name="castVote"
          options={{
            title: "CAST VOTE",
            tabBarIcon: ({ color }) => <MaterialIcons name="how-to-vote" size={26} color={color} />,
            headerTitle: "Cast Your Vote",
          }}
        />
        {/* Optional: Public Candidates List (uncomment if needed) */}
        {/*
        <Tabs.Screen
          name="candidates"
          options={{
            title: "Candidates",
            tabBarIcon: ({ color }) => <Ionicons name="people" size={24} color={color} />,
            headerTitle: "All Candidates",
          }}
        />
        */}
      </Tabs>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
});