import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Image,
    ImageBackground,
    Modal,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SOCIETY_POSITIONS } from '../../constants/positions';
import { auth, db } from '../../firebase/config';

const { width, height } = Dimensions.get('window');

// --- THEME CONFIGURATION ---
const THEME_GRADIENT = ['#0A1833', '#007BA7']; 
const COLORS = {
  navy: '#0A1833',
  teal: '#007BA7',
  tealLight: 'rgba(0, 123, 167, 0.15)',
  white: '#FFFFFF',
  bg: '#F8FAFC',
  textDark: '#1E293B',
  textGray: '#64748B',
  border: '#E2E8F0',
  success: '#10B981', // Only for Live status dot
};

const isMatch = (str1, str2) => {
    if (!str1 || !str2) return false;
    return str1.trim().toLowerCase() === str2.trim().toLowerCase();
};

export default function SocietyScreen() {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const formSlide = useRef(new Animated.Value(height)).current;

  // --- STATE ---
  const [currentSociety, setCurrentSociety] = useState('stem'); 
  const [memberCount, setMemberCount] = useState('...');
  const [statusText, setStatusText] = useState('Loading...');
  const [votesCast, setVotesCast] = useState('0');
  const [candidatesCount, setCandidatesCount] = useState('...');
  const [activeElectionId, setActiveElectionId] = useState(null);
  
  // Logic State
  const [isUserCandidate, setIsUserCandidate] = useState(true); 
  const [showCandidateForm, setShowCandidateForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [form, setForm] = useState({ fullName: '', position: '', manifesto: '', photoUri: null });

  useEffect(() => {
  const fetchSocietyData = async (user) => {
  try {
    let isCandidate = false;

    // 1. Get Logged-in User Info
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    let rawSociety = 'stem'; 
    if (userDoc.exists()) {
        const uData = userDoc.data();
        if (uData.society) rawSociety = uData.society;
        if (uData.role === 'candidate') isCandidate = true;
    }
    const userSociety = rawSociety.trim().toLowerCase(); 
    setCurrentSociety(userSociety);

    // 2. Fetch ALL Users (For Members and Candidates)
    const usersSnap = await getDocs(collection(db, 'users'));
    const allUsers = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // Member Count
    const members = allUsers.filter(u => u.society && u.society.trim().toLowerCase() === userSociety);
    setMemberCount(members.length);

    // 3. Application Status Check
    const appSnap = await getDocs(query(collection(db, 'candidateApplications'), where('uid', '==', user.uid)));
    if (!appSnap.empty) isCandidate = true;
    setIsUserCandidate(isCandidate);

    // 4. ELECTION LOGIC: Find the LAST election for STEM
    const electionsSnap = await getDocs(collection(db, 'elections'));
    const allElections = electionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    
    const stemElections = allElections.filter(e => 
        e.society && e.society.trim().toLowerCase() === 'stem'
    );

    // Sort to find the last election (most recent endedAt or endDate)
    stemElections.sort((a, b) => {
        const dateA = a.endedAt?.toDate ? a.endedAt.toDate() : (a.endDate?.toDate ? a.endDate.toDate() : new Date(0));
        const dateB = b.endedAt?.toDate ? b.endedAt.toDate() : (b.endDate?.toDate ? b.endDate.toDate() : new Date(0));
        return dateB - dateA; // Newest first
    });

    let lastElection = stemElections.length > 0 ? stemElections[0] : null;

    if (lastElection) {
        setActiveElectionId(lastElection.id);
        // Set Status Text based on the last election's state
        if (lastElection.status === 'active') setStatusText('LIVE');
        else if (lastElection.status === 'ended' || lastElection.endedAt) setStatusText('ENDED');
        else setStatusText('UPCOMING');

        // --- 5. CANDIDATE LOGIC (STEM + Role: Candidate) ---
        const stemCandidateUserIds = allUsers
            .filter(u => 
                u.role && u.role.toLowerCase() === 'candidate' && 
                u.society && u.society.trim().toLowerCase() === 'stem'
            )
            .map(u => u.id);

        const candidatesSnapshot = await getDocs(collection(db, 'candidates'));
        const finalApprovedCount = candidatesSnapshot.docs.filter(doc => {
            const data = doc.data();
            const candUid = data.uid || data.userId || doc.id;
            return stemCandidateUserIds.includes(candUid) && data.approvedAt != null;
        }).length;

        setCandidatesCount(finalApprovedCount);

        // --- 6. VOTES LOGIC: Count votes from the LAST election ---
        const votesSnap = await getDocs(collection(db, 'votes'));
        const lastElectionVotes = votesSnap.docs.filter(d => d.data().electionId === lastElection.id);
        setVotesCast(lastElectionVotes.length);

    } else {
        setStatusText('NO ELECTION');
        setCandidatesCount(0);
        setVotesCast(0);
    }

    Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.spring(slideAnim, { toValue: 0, friction: 6, useNativeDriver: true })
    ]).start();

  } catch (err) {
    console.error("Error fetching society data:", err);
  }
};

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) fetchSocietyData(user);
    });
    return () => unsubscribe();
  }, []);

  // --- Handlers ---
  const openForm = () => {
    setShowCandidateForm(true);
    Animated.spring(formSlide, { toValue: 0, useNativeDriver: true }).start();
  };

  const closeForm = () => {
    Animated.timing(formSlide, { toValue: height, duration: 300, useNativeDriver: true }).start(() => setShowCandidateForm(false));
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled) setForm({ ...form, photoUri: result.assets[0].uri });
  };

  const submitApplication = async () => {
    if (!form.fullName || !form.position || !form.manifesto || !form.photoUri) {
      Alert.alert("Required", "Please fill all fields and upload a photo.");
      return;
    }
    setUploading(true);
    try {
      await addDoc(collection(db, "candidateApplications"), {
        uid: auth.currentUser.uid,
        email: auth.currentUser.email,
        fullName: form.fullName.trim(),
        position: form.position,
        manifesto: form.manifesto,
        photoUri: form.photoUri, 
        society: currentSociety, 
        electionId: activeElectionId, 
        status: "pending",
        appliedAt: serverTimestamp(),
      });
      setIsUserCandidate(true); 
      Alert.alert("Application Sent", "Your application is under review.", [{ text: "OK", onPress: closeForm }]);
    } catch (error) {
      Alert.alert("Error", "Could not submit application.");
    } finally {
      setUploading(false);
    }
  };

  const STEM_GOALS = [
    { title: "Innovation", icon: "hardware-chip", desc: "Building the future tech." },
    { title: "Research", icon: "flask", desc: "Scientific excellence." },
    { title: "Empowerment", icon: "people", desc: "Women in STEM leaders." },
    { title: "Workshops", icon: "construct", desc: "Practical skill building." },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* --- 1. IMMERSIVE HERO WITH COMPACT HUD --- */}
        <View style={styles.heroContainer}>
            <ImageBackground 
                source={{ uri: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=80' }} 
                style={styles.heroImage}
            >
                {/* Gradient Overlay */}
                <LinearGradient 
                    colors={['rgba(10, 24, 51, 0.85)', 'rgba(10, 82, 108, 0.85)']} 
                    style={styles.heroGradient}
                >
                    <Animated.View style={[styles.heroContent, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                       <Image 
  /* Use 'require' with the relative path to your assets folder. 
     The path '../' moves up one folder level. Adjust as needed 
     depending on where your screen file is located.
  */
  source={require('../../assets/images/society_logo.png')} 
  style={{ 
    width: 90, 
    height: 90, 
    borderRadius: 45 
  }} 
/>
                        <View style={styles.heroTextContainer}>
                            <Text style={styles.societyName}>{currentSociety.toUpperCase()} SOCIETY</Text>
                            <Text style={styles.societyMotto}>INNOVATE · CREATE · ELEVATE</Text>
                        </View>
                    </Animated.View>

                    {/* NEW: SMALLER HUD STATS (No Green/Orange) */}
                    <View style={styles.hudContainer}>
                        <View style={styles.hudItem}>
                            <Ionicons name="people" size={16} color={COLORS.white} />
                            <Text style={styles.hudValue}>{memberCount}</Text>
                            <Text style={styles.hudLabel}>MEMBERS</Text>
                        </View>
                        <View style={styles.hudDivider} />
                        <View style={styles.hudItem}>
                            <Ionicons name="person-add" size={16} color={COLORS.white} />
                            <Text style={styles.hudValue}>{candidatesCount}</Text>
                            <Text style={styles.hudLabel}>CANDIDATES</Text>
                        </View>
                        <View style={styles.hudDivider} />
                        <View style={styles.hudItem}>
                            <Ionicons name="checkmark-circle" size={16} color={COLORS.white} />
                            <Text style={styles.hudValue}>{votesCast}</Text>
                            <Text style={styles.hudLabel}>VOTES</Text>
                        </View>
                    </View>
                </LinearGradient>
            </ImageBackground>
        </View>

        {/* --- 2. ABOUT US (Moved Up & Redesigned) --- */}
        <View style={styles.sectionContainer}>
            <View style={styles.aboutWrapper}>
                <View style={styles.accentBar} />
                <View style={styles.aboutContent}>
                    <View style={styles.aboutHeaderRow}>
                        <Text style={styles.aboutTitle}>About Us</Text>
                        <Ionicons name="sparkles" size={18} color={COLORS.teal} />
                    </View>
                    <Text style={styles.aboutText}>
                        The <Text style={{color: COLORS.teal, fontWeight: '700'}}>STEM Society</Text> at Fatima Jinnah Women University empowers students through innovation, research, and leadership excellence.
                    </Text>
                </View>
            </View>
        </View>

        {/* --- 3. COMMAND CENTER (Election Status) --- */}
        <View style={styles.sectionContainer}>
            <LinearGradient 
                colors={THEME_GRADIENT} 
                start={{x: 0, y: 0}} end={{x: 1, y: 1}} 
                style={styles.commandCard}
            >
                <View style={styles.commandHeader}>
                    <View>
                        <Text style={styles.commandTitle}>ELECTION STATUS</Text>
                        <Text style={styles.commandSub}>Fatima Jinnah Women University</Text>
                    </View>
                    <View style={[styles.pulseTag, { borderColor: statusText === 'LIVE' ? COLORS.success : '#94A3B8' }]}>
                        <View style={[styles.pulseDot, { backgroundColor: statusText === 'LIVE' ? COLORS.success : '#94A3B8' }]} />
                        <Text style={styles.pulseText}>{statusText}</Text>
                    </View>
                </View>

                <View style={styles.commandActions}>
                    {statusText === 'LIVE' && (
                        <TouchableOpacity 
                            onPress={() => router.push({ pathname: '/castVote', params: { electionId: activeElectionId } })}
                            style={styles.actionBtnPrimary}
                        >
                            <Text style={styles.btnTextPrimary}>VOTE NOW</Text>
                            <Ionicons name="arrow-forward-circle" size={22} color={COLORS.navy} />
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity 
                        onPress={() => router.push('/candidates')}
                        style={[styles.actionBtnSecondary, statusText !== 'LIVE' && { flex: 1 }]}
                    >
                        <Text style={styles.btnTextSecondary}>VIEW CANDIDATES</Text>
                    </TouchableOpacity>
                </View>
            </LinearGradient>
        </View>

        {/* --- 4. APPLY BANNER (CONDITIONAL) --- */}
        {!isUserCandidate && (
            <TouchableOpacity onPress={openForm} activeOpacity={0.9} style={styles.sectionContainer}>
                <LinearGradient colors={[COLORS.white, '#E0F7FA']} style={styles.applyBanner}>
                    <View style={styles.applyLeft}>
                        <LinearGradient colors={THEME_GRADIENT} style={styles.iconBox}>
                            <Ionicons name="megaphone" size={24} color={COLORS.white} />
                        </LinearGradient>
                        <View>
                            <Text style={styles.applyTitle}>Step Up & Lead</Text>
                            <Text style={styles.applySub}>Become a candidate today.</Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={24} color={COLORS.navy} />
                </LinearGradient>
            </TouchableOpacity>
        )}

        {/* --- 5. GOALS GRID --- */}
        <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Our Goals</Text>
            <View style={styles.gridContainer}>
                {STEM_GOALS.map((goal, i) => (
                    <View key={i} style={styles.gridCard}>
                        <LinearGradient colors={THEME_GRADIENT} style={styles.gridIcon}>
                            <Ionicons name={goal.icon} size={22} color={COLORS.white} />
                        </LinearGradient>
                        <Text style={styles.gridTitle}>{goal.title}</Text>
                        <Text style={styles.gridDesc}>{goal.desc}</Text>
                    </View>
                ))}
            </View>
        </View>

      </ScrollView>

      {/* --- FORM MODAL --- */}
      <Modal visible={showCandidateForm} transparent animationType="none">
        <View style={styles.modalBackdrop}>
            <TouchableOpacity style={styles.modalDismiss} onPress={closeForm} />
            <Animated.View style={[styles.modalSheet, { transform: [{ translateY: formSlide }] }]}>
                <View style={styles.modalHandle} />
                <ScrollView showsVerticalScrollIndicator={false}>
                    <Text style={styles.formHeader}>Candidate Application</Text>
                    <Text style={styles.formSub}>Apply for a position in STEM Society</Text>

                    <TouchableOpacity onPress={pickImage} style={styles.photoUpload}>
                        {form.photoUri ? (
                            <Image source={{ uri: form.photoUri }} style={styles.photoPreview} />
                        ) : (
                            <View style={styles.photoPlaceholder}>
                                <Ionicons name="camera" size={32} color={COLORS.teal} />
                                <Text style={styles.photoText}>Upload Photo</Text>
                            </View>
                        )}
                    </TouchableOpacity>

                    <Text style={styles.label}>Full Name</Text>
                    <TextInput 
                        style={styles.input} 
                        placeholder="Enter your name" 
                        value={form.fullName}
                        onChangeText={t => setForm({...form, fullName: t})}
                    />

                    <Text style={styles.label}>Position</Text>
                    <View style={styles.pickerBox}>
                        <Picker selectedValue={form.position} onValueChange={v => setForm({...form, position: v})}>
                            <Picker.Item label="Select a position..." value="" color="#94a3b8" />
                            {SOCIETY_POSITIONS.map(p => <Picker.Item key={p} label={p} value={p} color={COLORS.textDark} />)}
                        </Picker>
                    </View>

                    <Text style={styles.label}>Manifesto</Text>
                    <TextInput 
                        style={[styles.input, styles.textArea]} 
                        placeholder="Why should members vote for you?" 
                        multiline 
                        value={form.manifesto}
                        onChangeText={t => setForm({...form, manifesto: t})}
                    />

                    <TouchableOpacity onPress={submitApplication} disabled={uploading} style={styles.submitBtn}>
                        <LinearGradient colors={THEME_GRADIENT} style={styles.submitGradient}>
                            {uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Submit Application</Text>}
                        </LinearGradient>
                    </TouchableOpacity>
                </ScrollView>
            </Animated.View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  
  // Hero Section
  heroContainer: { height: 320, width: '100%', marginBottom: 15 },
  heroImage: { width: '100%', height: '100%', borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden' },
  heroGradient: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 30 },
  heroContent: { alignItems: 'center', marginTop: 30 },
  societyLogo: { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: COLORS.white, marginBottom: 15 },
  heroTextContainer: { alignItems: 'center' },
  societyName: { fontSize: 26, fontWeight: '900', color: COLORS.white, letterSpacing: 1, textAlign: 'center' },
  societyMotto: { fontSize: 12, color: '#E2E8F0', letterSpacing: 3, fontWeight: '600', marginTop: 5 },

  // Compact HUD Stats (No Green/Orange)
  hudContainer: {
    flexDirection: 'row', 
    backgroundColor: 'rgba(255, 255, 255, 0.12)', // Glass effect
    borderRadius: 16, 
    paddingVertical: 10, paddingHorizontal: 15,
    marginTop: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    width: '85%'
  },
  hudItem: { flex: 1, alignItems: 'center' },
  hudValue: { fontSize: 18, fontWeight: 'bold', color: COLORS.white, marginVertical: 2 },
  hudLabel: { fontSize: 9, color: '#E2E8F0', fontWeight: 'bold', letterSpacing: 1 },
  hudDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.3)', height: '70%', alignSelf: 'center' },

  // Section Layout
  sectionContainer: { marginHorizontal: 20, marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.navy, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Attractive About Card
  aboutWrapper: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: COLORS.navy, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3,
    borderWidth: 1, borderColor: '#F1F5F9'
  },
  accentBar: { width: 4, backgroundColor: COLORS.teal, borderRadius: 2, marginRight: 15 },
  aboutContent: { flex: 1 },
  aboutHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  aboutTitle: { fontSize: 18, fontWeight: '800', color: COLORS.navy },
  aboutText: { fontSize: 14, color: COLORS.textGray, lineHeight: 22 },

  // Command Card (Election Status)
  commandCard: { borderRadius: 24, padding: 24, shadowColor: COLORS.navy, shadowOpacity: 0.2, shadowRadius: 15, elevation: 8 },
  commandHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  commandTitle: { fontSize: 18, fontWeight: '900', color: COLORS.white, letterSpacing: 0.5 },
  commandSub: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  pulseTag: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  pulseDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  pulseText: { color: COLORS.white, fontSize: 11, fontWeight: 'bold' },
  
  commandActions: { flexDirection: 'row', gap: 12 },
  actionBtnPrimary: { flex: 1.5, backgroundColor: COLORS.white, height: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnTextPrimary: { color: COLORS.navy, fontWeight: 'bold', fontSize: 14, marginRight: 8 },
  actionBtnSecondary: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  btnTextSecondary: { color: COLORS.white, fontWeight: '600', fontSize: 12 },

  // Apply Banner
  applyBanner: { flexDirection: 'row', alignItems: 'center', padding: 20, borderRadius: 20, shadowColor: COLORS.teal, shadowOpacity: 0.1, elevation: 4 },
  applyLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  applyTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.navy },
  applySub: { fontSize: 13, color: COLORS.textGray },

  // Goals Grid
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: { width: '48%', backgroundColor: COLORS.white, padding: 16, borderRadius: 18, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, elevation: 2 },
  gridIcon: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  gridTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.navy, marginBottom: 4 },
  gridDesc: { fontSize: 12, color: COLORS.textGray, lineHeight: 16 },

  // Modal
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(10, 24, 51, 0.7)', justifyContent: 'flex-end' },
  modalDismiss: { flex: 1 },
  modalSheet: { backgroundColor: '#F1F5F9', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, height: '85%' },
  modalHandle: { width: 40, height: 5, backgroundColor: '#CBD5E1', borderRadius: 10, alignSelf: 'center', marginBottom: 20 },
  formHeader: { fontSize: 22, fontWeight: '800', color: COLORS.navy, textAlign: 'center' },
  formSub: { fontSize: 14, color: COLORS.textGray, textAlign: 'center', marginBottom: 24 },
  
  photoUpload: { alignSelf: 'center', marginBottom: 24 },
  photoPreview: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.teal },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#94A3B8', borderStyle: 'dashed' },
  photoText: { fontSize: 12, color: COLORS.textGray, marginTop: 4, fontWeight: '600' },

  label: { fontSize: 14, fontWeight: '700', color: COLORS.navy, marginBottom: 8, marginLeft: 4 },
  input: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 16, color: COLORS.textDark },
  textArea: { height: 120, textAlignVertical: 'top' },
  pickerBox: { backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 16, overflow: 'hidden' },
  
  submitBtn: { marginTop: 10, borderRadius: 14, overflow: 'hidden', shadowColor: COLORS.teal, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  submitGradient: { paddingVertical: 16, alignItems: 'center' },
  submitText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },
});