import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from 'react-native';
// We only import the HOOK now, because Provider is already in your Root
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from "../../hooks/useAuth";

export default function TabsLayout() {
  const { role, isLoading } = useAuth();
  
  // ✅ FIX: Get the exact pixel height of the bottom bar
  const insets = useSafeAreaInsets();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BA7" />
      </View>
    );
  }

  const showTab = (allowedRoles) => {
    return allowedRoles.includes(role) ? undefined : null;
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: '#007BA7',
        tabBarInactiveTintColor: '#6B7280',
        tabBarLabelStyle: { 
          fontSize: 11, 
          fontWeight: '600', 
          textTransform: 'uppercase',
          marginBottom: 4 
        },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E5E9F0',
          
          // ✅ KEY FIX: Dynamic Height Calculation
          // 60px base height + the device's bottom notch height
          height: 60 + insets.bottom, 
          
          // ✅ KEY FIX: Dynamic Padding
          // Push the icons up by exactly the height of the bottom bar
          paddingBottom: insets.bottom, 
          
          paddingTop: 10,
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
        }}
      />

     

      {/* Vote Screen */}
      <Tabs.Screen
        name="VoterScreen"
        options={{
          title: "Updates",
          tabBarIcon: ({ color }) => <Ionicons name="notifications-sharp" size={26} color={color} />,
          headerTitle: "Cast Your Vote",
        }}
      />
      
      {/* Cast Vote Action */}
      <Tabs.Screen
        name="castVote"
        options={{
          href: null,
          title: "CAST VOTE",
          tabBarIcon: ({ color }) => <MaterialIcons name="how-to-vote" size={26} color={color} />,
          headerTitle: "Cast Your Vote",
        }}
      />
      <Tabs.Screen
        name="results" 
        options={{
          title: "Results",
          tabBarIcon: ({ color }) => <Ionicons name="stats-chart" size={26} color={color} />,
          headerTitle: "Election Results",
        }}
      />
       {/* Candidacy Hub – Only for candidates */}
      <Tabs.Screen
        name="candidatedashboard"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <Ionicons name="person-circle" size={26} color={color} />,
          href: showTab(['candidate']), 
          headerTitle: "My Candidacy",
        }}
      />
      <Tabs.Screen
        name="userProfile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <Ionicons name="person-circle" size={26} color={color} />,
          href: showTab(['voter']), 
          headerTitle: "Profile",
        }}
      />
      
    </Tabs>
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