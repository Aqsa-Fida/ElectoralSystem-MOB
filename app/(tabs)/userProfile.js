import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Image,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from '../../firebase/config';

const { width } = Dimensions.get('window');

const COLORS = {
  darkBlue: '#0A1833',
  teal: '#007BA7',
  lightBlue: '#C6E5FF',
  white: '#FFFFFF',
  softGray: '#f8fafc',
  borderGray: '#E5E9F0',
  textGray: '#64748B',
  success: '#10B981',
  danger: '#EF4444',
};

// --- HELPER COMPONENT: INFO ROW ---
const ProfileItem = ({ icon, label, value, isLast }) => (
  <View style={[styles.itemContainer, !isLast && styles.itemBorder]}>
    <View style={styles.iconBox}>
      <Ionicons name={icon} size={20} color={COLORS.teal} />
    </View>
    <View style={styles.itemTextContainer}>
      <Text style={styles.itemLabel}>{label}</Text>
      <Text style={styles.itemValue}>{value || 'N/A'}</Text>
    </View>
  </View>
);

export default function UserProfileScreen() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
            router.replace('/login');
            return;
        }

        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setUserData(docSnap.data());
        } else {
          Alert.alert("Error", "User profile not found.");
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Logout", 
          style: "destructive",
          onPress: async () => {
            try {
              await signOut(auth);
              router.replace('/login');
            } catch (e) {
              Alert.alert("Error", "Failed to logout");
            }
          }
        }
      ]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.teal} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.darkBlue} />
        
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          
          {/* --- HEADER SECTION --- */}
          <View style={styles.headerContainer}>
            <LinearGradient
              colors={[COLORS.darkBlue, COLORS.teal]}
              style={styles.headerBackground}
            >
              
              {/* PROFILE CONTENT (Moved Up) */}
              <View style={styles.profileHeaderContent}>
                <View style={styles.avatarContainer}>
                  <Image 
                    source={{ uri: 'https://ui-avatars.com/api/?name=' + (userData?.username || 'User') + '&background=C6E5FF&color=007BA7&size=200' }} 
                    style={styles.avatar} 
                  />
                  {/* Status Badge */}
                  {userData?.active && (
                    <View style={styles.activeBadge}>
                        <View style={styles.activeDot} />
                        <Text style={styles.activeText}>Active</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.userName}>{userData?.username || "Unknown User"}</Text>
                <Text style={styles.userRole}>{userData?.role?.toUpperCase() || "MEMBER"}</Text>
              </View>
            </LinearGradient>
          </View>

          {/* --- DETAILS SECTION --- */}
          <View style={styles.detailsContainer}>
            
            {/* Personal Info Group */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Personal Information</Text>
              <ProfileItem icon="mail-outline" label="Email" value={userData?.email} />
              <ProfileItem icon="call-outline" label="Phone" value={userData?.phone} isLast />
            </View>

            {/* Academic Info Group */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Academic Details</Text>
              <ProfileItem icon="id-card-outline" label="Registration No" value={userData?.regNo?.toUpperCase()} />
              <ProfileItem icon="business-outline" label="Department" value={userData?.department} />
              <ProfileItem icon="school-outline" label="Semester" value={`${userData?.semester}th Semester`} />
              <ProfileItem icon="people-outline" label="Society" value={userData?.society?.toUpperCase() + " Society"} isLast />
            </View>

            {/* Account Info Group */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Account Info</Text>
              <ProfileItem icon="calendar-outline" label="Joined On" value={formatDate(userData?.createdAt)} isLast />
            </View>

            {/* Logout Button */}
            <TouchableOpacity onPress={handleLogout} activeOpacity={0.9}>
                <LinearGradient 
                    colors={['#0A1833', '#007BA7']} 
                    style={styles.logoutButtonGradient}
                >
                    <Text style={styles.logoutText}>Log Out</Text>
                </LinearGradient>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.softGray },
  container: { flex: 1, backgroundColor: COLORS.softGray },
  center: { justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingBottom: 40 },

  // Header Styles
  headerContainer: { overflow: 'hidden', paddingBottom: 20 },
  headerBackground: {
    paddingTop: 30, // Adjusted padding to move content up but keep it safe
    paddingBottom: 45,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  
  // Profile Header Content
  profileHeaderContent: {
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  activeBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 4,
  },
  activeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.darkBlue,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
    marginBottom: 4,
  },
  userRole: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.lightBlue,
    letterSpacing: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },

  // Details Section
  detailsContainer: {
    paddingHorizontal: 20,
    marginTop: -30, // Moves cards upward to overlap header
  },
  sectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: COLORS.darkBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    // BORDER COLOR ADDED HERE
    borderWidth: 0.3,
    borderColor: COLORS.teal, // #007BA7
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.teal,
    marginBottom: 15,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Profile Item Styles
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  itemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.softGray,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.softGray,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  itemTextContainer: {
    flex: 1,
  },
  itemLabel: {
    fontSize: 12,
    color: COLORS.textGray,
    marginBottom: 2,
  },
  itemValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.darkBlue,
  },

  // Footer Buttons
  logoutButtonGradient: {
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: COLORS.darkBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  logoutText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});