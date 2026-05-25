import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'; // Added orderBy
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../firebase/config';

const { width } = Dimensions.get('window');

// Position icon mapping
const POSITION_ICON_MAP = {
  'President': 'ribbon',
  'Vice President': 'people', 
  'Secretary': 'document-text',
  'General Secretary': 'briefcase',
  'Treasurer': 'wallet',
  'All': 'layers', // Icon for All
};

const CandidatesScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // 1. CHANGE DEFAULT TO 'All'
  // If params.position is missing, it becomes 'All'
  const position = params.position || 'All'; 
  const electionName = params.electionName; 
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [societyName, setSocietyName] = useState("Loading Society...");

  const fetchCandidates = async () => {
    try {
      console.log('Fetching candidates for:', position);
      
      const candidatesRef = collection(db, 'candidates');
      let q;

      // 2. CONDITIONAL QUERY LOGIC
      if (position === 'All') {
        // If 'All', fetch EVERY approved candidate
        q = query(
          candidatesRef,
          where('approvedAt', '!=', null)
        );
      } else {
        // Otherwise, fetch ONLY the specific position
        q = query(
          candidatesRef,
          where('position', '==', position),
          where('approvedAt', '!=', null)
        );
      }
      
      const querySnapshot = await getDocs(q);
      
      const fetchedCandidates = await Promise.all(querySnapshot.docs.map(async (document) => {
          const cData = document.data();
          let userData = {};

          // --- ROBUST USER FETCHING ---
          if (cData.userId) {
             try {
                 const userSnap = await getDoc(doc(db, "users", cData.userId));
                 if (userSnap.exists()) {
                     userData = userSnap.data();
                 }
             } catch (e) {
                 console.error("Error fetching user data", e);
             }
          }

          // --- INTELLIGENT FALLBACKS ---
          const finalName = userData.fullName || cData.name || cData.fullName || 'Unknown Candidate';
          const finalSemester = userData.semester || cData.semester || cData.year || cData.regNo || 'Student';
          const finalSociety = userData.society || 'STEM Society';

          return {
            id: document.id,
            name: finalName,
            position: cData.position || 'Unknown', // Important for 'All' view
            image: cData.image || userData.profileImage || cData.imageUrl || '', 
            slogan: cData.slogan || '',
            semester: finalSemester, 
            society: finalSociety,
            manifesto: cData.description || cData.manifesto || '',
            department: cData.department || userData.department || '',
            approvedAt: cData.approvedAt?.toDate() || null,
            videos: cData.videos || [],          
            presentations: cData.presentations || [], 
            brochures: cData.brochures || [],     
            images: cData.images || []            
          };
      }));

      // 3. Set Society Name (from first candidate if available)
      if (fetchedCandidates.length > 0) {
          setSocietyName(fetchedCandidates[0].society.toUpperCase());
      } else {
          setSocietyName("SOCIETY ELECTION");
      }

      setCandidates(fetchedCandidates);

    } catch (error) {
      console.error('Error fetching candidates:', error);
      setCandidates([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
    
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]).start();
  }, [position]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCandidates();
  };

  const handleViewProfile = (candidate) => {
    router.push({
      pathname: '/candidateProfile', 
      params: { 
        candidateId: candidate.id,
        name: candidate.name,
        position: candidate.position,
        image: candidate.image,
        slogan: candidate.slogan,
        manifesto: candidate.description,
        year: candidate.semester, 
        department: candidate.department,
        society: candidate.society ,
        videos: JSON.stringify(candidate.videos || []),
        presentations: JSON.stringify(candidate.presentations || []),
        brochures: JSON.stringify(candidate.brochures || []),
        images: JSON.stringify(candidate.images || []) 
      },
    });
  };

  const handleBack = () => router.back();

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={[styles.safeArea, styles.centerContent]}>
          <ActivityIndicator size="large" color="#007BA7" />
          <Text style={styles.loadingText}>Loading candidates...</Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor="#0A1833" />
        
        {/* Header */}
        <LinearGradient colors={['#0A1833', '#007BA7']} style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
            
            <View style={styles.headerMain}>
              <Ionicons 
                name={POSITION_ICON_MAP[position] || 'layers'} 
                size={32} 
                color="#FFFFFF" 
              />
              <Text style={styles.headerTitle}>{position === 'All' ? 'All Candidates' : position + 's'}</Text>
              <Text style={styles.headerSubtitle}>{societyName}</Text>
            </View>
            
            <View style={styles.candidateCount}>
              <Text style={styles.countNumber}>{candidates.length}</Text>
              <Text style={styles.countLabel}>Total</Text>
            </View>
          </View>
        </LinearGradient>

        <Animated.View 
          style={[
            styles.content,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          <ScrollView 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#007BA7']} />
            }
          >
            <View style={styles.candidatesGrid}>
              {candidates.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="people-outline" size={60} color="#CCCCCC" />
                  <Text style={styles.emptyStateText}>No candidates found</Text>
                  <Text style={styles.emptyStateSubtext}>
                    Check back later for approved candidates.
                  </Text>
                </View>
              ) : (
                candidates.map((candidate) => (
                  <Animated.View key={candidate.id} style={styles.candidateCard}>
                    <View style={styles.imageContainer}>
                      <Image
                        source={{ uri: candidate.image || 'https://via.placeholder.com/300' }}
                        style={styles.candidateImage}
                      />
                      <LinearGradient colors={['transparent', 'rgba(10, 24, 51, 0.9)']} style={styles.imageGradient} />
                    </View>

                    <View style={styles.candidateInfo}>
                      <Text style={styles.candidateName} numberOfLines={1}>{candidate.name}</Text>
                      
                      {/* Show Position name if we are in 'All' view */}
                      <Text style={styles.candidatePosition}>
                        {candidate.position}
                      </Text>
                      
                      {candidate.slogan ? (
                        <View style={styles.sloganContainer}>
                          <Text style={styles.sloganText} numberOfLines={2}>
                            {candidate.slogan}
                          </Text>
                        </View>
                      ) : <View style={{height: 15}} />}

                      <TouchableOpacity
                        style={styles.profileButton}
                        onPress={() => handleViewProfile(candidate)}
                      >
                        <LinearGradient colors={['#007BA7', '#005A8F']} style={styles.profileButtonGradient}>
                          <Ionicons name="person-circle-outline" size={18} color="#FFFFFF" style={{ marginRight: 5 }} />
                          <Text style={styles.profileButtonText}>View Profile</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                ))
              )}
            </View>
            <View style={styles.footer} />
          </ScrollView>
        </Animated.View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  centerContent: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, color: '#0A1833', fontSize: 16 },
  
  header: {
    paddingTop: 25, paddingBottom: 25, paddingHorizontal: 20,
    borderBottomLeftRadius: 30, borderBottomRightRadius: 30,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 15,
  },
  headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  backButton: { flexDirection: 'row', alignItems: 'center', padding: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15 },
  backButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginLeft: 4 },
  headerMain: { alignItems: 'center', flex: 1 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF', marginTop: 5, textAlign: 'center' },
  headerSubtitle: { fontSize: 12, color: '#C6E5FF', marginTop: 2, textAlign: 'center', fontWeight: '600' },
  candidateCount: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 12 },
  countNumber: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  countLabel: { fontSize: 10, color: '#C6E5FF' },

  content: { flex: 1, paddingTop: 20 },
  scrollContent: { paddingHorizontal: 15, paddingBottom: 30 },
  
  candidatesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  candidateCard: {
    width: '48%', backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 16,
    shadowColor: '#007BA7', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10,
    elevation: 5, overflow: 'hidden', borderWidth: 1, borderColor: '#F0F4F8'
  },
  imageContainer: { position: 'relative', height: 150 },
  candidateImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  imageGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60 },
  
  candidateInfo: { padding: 12 },
  candidateName: { fontSize: 15, fontWeight: 'bold', color: '#0A1833', marginBottom: 2, textAlign: 'center' },
  candidatePosition: { fontSize: 11, color: '#007BA7', fontWeight: '600', marginBottom: 8, textAlign: 'center', textTransform: 'uppercase' },
  
  sloganContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12, height: 32 },
  sloganText: { fontSize: 11, color: '#666', fontStyle: 'italic', textAlign: 'center', lineHeight: 14 },
  
  profileButton: { borderRadius: 10, overflow: 'hidden' },
  profileButtonGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  profileButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' },
  
  emptyState: { width: '100%', alignItems: 'center', marginTop: 50, padding: 20 },
  emptyStateText: { fontSize: 18, fontWeight: 'bold', color: '#0A1833', marginTop: 10 },
  emptyStateSubtext: { fontSize: 14, color: '#666', marginTop: 5, textAlign: 'center' },
  footer: { height: 30 },
});

export default CandidatesScreen;