import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from 'firebase/firestore'; // Re-added query/where for users
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  ImageBackground,
  Modal,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SOCIETY_POSITIONS } from '../../constants/positions';
import { auth, db } from '../../firebase/config';

const COLORS = {
  darkBlue: '#0A1833',
  teal: '#007BA7',
  lightBlue: '#C6E5FF',
  white: '#FFFFFF',
  softGray: '#f8fafc',
  gray: '#f5f5f5',
  borderGray: '#E5E9F0',
  textGray: '#8E9AAF',
  highlight: '#00D4FF',
  overlay: 'rgba(10,24,51,0.92)',
  overlayEnd: 'rgba(0,123,167,0.88)',
};

// Helper for case-insensitive matching
const isMatch = (str1, str2) => {
    if (!str1 || !str2) return false;
    return str1.trim().toLowerCase() === str2.trim().toLowerCase();
};

export default function SocietyScreen() {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const formFadeAnim = useRef(new Animated.Value(0)).current;
  const formSlideAnim = useRef(new Animated.Value(400)).current;

  // --- STATE ---
  const [currentSociety, setCurrentSociety] = useState('stem'); 
  const [memberCount, setMemberCount] = useState('...');
  const [statusText, setStatusText] = useState('Loading...');
  const [votesCast, setVotesCast] = useState('0');
  const [candidatesCount, setCandidatesCount] = useState('...');
  const [activeElectionId, setActiveElectionId] = useState(null);
  
  const [showCandidateForm, setShowCandidateForm] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({ fullName: '', position: '', manifesto: '', photoUri: null });

  useEffect(() => {
    const fetchSocietyData = async (user) => {
      try {
        console.log("🔄 STARTING CROSS-REFERENCE FETCH...");

        // 1. Get Logged-in User's Society
        let rawSociety = 'stem'; 
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().society) {
          rawSociety = userDoc.data().society;
        }
        const userSociety = rawSociety.trim().toLowerCase(); 
        setCurrentSociety(userSociety);
        console.log(`📍 Society: '${userSociety}'`);

        // 2. Fetch ALL Users in this Society (To filter candidates later)
        // This is the "Source of Truth" for who belongs to 'stem'
        const usersRef = collection(db, 'users');
        const usersQuery = query(usersRef, where('society', '==', userSociety));
        const usersSnap = await getDocs(usersQuery);
        
        // Create a Set of valid User IDs for this society
        const validUserIds = new Set();
        usersSnap.forEach(doc => validUserIds.add(doc.id));
        setMemberCount(usersSnap.size);
        console.log(`👥 Found ${usersSnap.size} members in ${userSociety}`);

        // 3. Fetch Elections (Filter by society string in JS)
        const electionsSnap = await getDocs(collection(db, 'elections'));
        const matchingElections = electionsSnap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(e => isMatch(e.society, userSociety));

        // Sort Elections
        matchingElections.sort((a, b) => {
             if (a.status === 'active' && b.status !== 'active') return -1;
             if (b.status === 'active' && a.status !== 'active') return 1;
             const dateA = a.startDate?.toDate ? a.startDate.toDate() : new Date(0);
             const dateB = b.startDate?.toDate ? b.startDate.toDate() : new Date(0);
             return dateB - dateA; 
        });

        // Determine Status
        let currentStatus = 'NO ELECTION';
        let targetElection = null;

        if (matchingElections.length > 0) {
            targetElection = matchingElections[0];
            setActiveElectionId(targetElection.id);
            
            if (targetElection.status === 'active') currentStatus = 'LIVE';
            else if (targetElection.status === 'ended') currentStatus = 'ENDED';
            else currentStatus = (targetElection.status || 'UPCOMING').toUpperCase();
            
            console.log(`🗳️ Election ID: ${targetElection.id} | Status: ${currentStatus}`);
        }
        setStatusText(currentStatus);

        // 4. Fetch Candidates & Cross-Reference with Users
        const candidatesSnap = await getDocs(collection(db, 'candidates'));
        
        const validCandidates = candidatesSnap.docs.filter(doc => {
            const data = doc.data();
            // Candidate must be approved
            if (!data.approvedAt) return false;

            // CHECK: Is this candidate's ID inside the 'validUserIds' set?
            // We check doc.id (often matches uid) AND data.userId (if stored explicitly)
            const isMemberOfSociety = validUserIds.has(doc.id) || (data.userId && validUserIds.has(data.userId));
            
            return isMemberOfSociety;
        });

        setCandidatesCount(validCandidates.length);
        console.log(`✅ Verified Candidates (in ${userSociety}): ${validCandidates.length}`);

        // 5. Fetch Votes
        const votesSnap = await getDocs(collection(db, 'votes'));
        
        if (targetElection) {
            const validVotes = votesSnap.docs.filter(doc => {
                const vData = doc.data();
                return vData.electionId && vData.electionId.trim() === targetElection.id.trim();
            });
            console.log(`🗳️ Votes Cast: ${validVotes.length}`);
            setVotesCast(validVotes.length);
        } else {
            setVotesCast(0);
        }

      } catch (err) {
        console.error("❌ CRITICAL ERROR:", err);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) fetchSocietyData(user);
    });

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]).start();

    return () => unsubscribe();
  }, []);

  // --- UI Handlers ---
  const openForm = () => {
    setShowCandidateForm(true);
    Animated.parallel([
      Animated.timing(formFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(formSlideAnim, { toValue: 0, friction: 8, useNativeDriver: true }),
    ]).start();
  };

  const closeForm = () => {
    Animated.parallel([
      Animated.timing(formFadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(formSlideAnim, { toValue: 400, duration: 300, useNativeDriver: true }),
    ]).start(() => setShowCandidateForm(false));
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (!result.canceled) setForm({ ...form, photoUri: result.assets[0].uri });
  };

  const submitApplication = async () => {
    if (!form.fullName || !form.position || !form.manifesto || !form.photoUri) {
      Alert.alert("Missing Info", "Please fill all fields and upload a photo.");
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
      Alert.alert("Success", "Application submitted.", [{ text: "OK", onPress: closeForm }]);
    } catch (error) {
      Alert.alert("Error", "Failed to submit.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.gray }}>
      <StatusBar backgroundColor={COLORS.darkBlue} barStyle="light-content" />
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>

        {/* Hero Banner */}
        <ImageBackground
          source={{ uri: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=80' }}
          style={{ width: '100%', height: 280 }}
          imageStyle={{ borderBottomLeftRadius: 50, borderBottomRightRadius: 50 }}
        >
          <LinearGradient colors={['rgba(10,24,51,0.8)', 'rgba(0,123,167,0.7)']} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', borderBottomLeftRadius: 50, borderBottomRightRadius: 50 }}>
            <Image
              source={{ uri: 'https://cdn.moawin.pk/images/branches/2025/01/16/54854645646564_4zRfK.png' }}
              style={{ width: 90, height: 90, borderRadius: 45, borderWidth: 4, borderColor: COLORS.white, marginBottom: 12 }}
            />
            <Text style={{ fontSize: 30, fontWeight: 'bold', color: COLORS.white, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 8 }}>
              {currentSociety.toUpperCase()} SOCIETY
            </Text>
            <Text style={{ fontSize: 15, color: COLORS.lightBlue, marginTop: 6, letterSpacing: 1.2, fontWeight: '600' }}>
              Innovate · Create · Elevate
            </Text>
          </LinearGradient>
        </ImageBackground>

        {/* About Card */}
        <Animated.View style={[{ marginHorizontal: 20, marginTop: -40, marginBottom: 5, borderRadius: 32, overflow: 'hidden', shadowColor: COLORS.teal, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.35, shadowRadius: 25, elevation: 20 }, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <ImageBackground
            source={{ uri: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80' }}
            style={{ width: '100%', height: 180 }}
            imageStyle={{ borderRadius: 32 }}
          >
            <LinearGradient colors={[COLORS.overlay, COLORS.overlayEnd]} style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: COLORS.white, textAlign: 'center', marginBottom: 8 }}>
                About {currentSociety.charAt(0).toUpperCase() + currentSociety.slice(1)}
              </Text>
              <Text style={{ fontSize: 14.5, lineHeight: 20, color: '#E8F4FF', textAlign: 'center', fontWeight: '500' }}>
                The <Text style={{ color: COLORS.highlight, fontWeight: 'bold', fontStyle: 'italic' }}>{currentSociety.toUpperCase()} Society</Text> at Fatima Jinnah Women University empowers students through innovation and leadership.
              </Text>
            </LinearGradient>
          </ImageBackground>
        </Animated.View>

        {/* Stats Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginVertical: 20 }}>
          {[
            { icon: 'people', value: memberCount, label: 'Members' },
            { icon: 'person-add', value: candidatesCount, label: 'Candidates' },
            { icon: 'checkmark-done-circle', value: votesCast, label: 'Votes Cast' },
          ].map((stat, i) => (
            <View key={i} style={{ alignItems: 'center' }}>
              <LinearGradient colors={[COLORS.teal, COLORS.darkBlue]} style={{ width: 86, height: 86, borderRadius: 43, justifyContent: 'center', alignItems: 'center', marginBottom: 10 }}>
                <Ionicons name={stat.icon} size={38} color={COLORS.white} />
              </LinearGradient>
              <Text style={{ fontSize: 26, fontWeight: 'bold', color: COLORS.darkBlue }}>{stat.value}</Text>
              <Text style={{ fontSize: 12, color: COLORS.darkBlue, fontWeight: '600', marginTop: 4 }}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Election Card */}
        <View style={{ marginHorizontal: 20, marginVertical: 20 }}>
          <LinearGradient colors={[COLORS.darkBlue, COLORS.teal]} style={{ borderRadius: 32, padding: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="heart-circle" size={40} color={COLORS.white} />
              <Text style={{ fontSize: 22, fontWeight: 'bold', color: COLORS.white, marginLeft: 12 }}>Your Voice Matters!</Text>
            </View>

            <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 24, paddingVertical: 16, alignItems: 'center', marginBottom: 20 }}>
              <Text style={{ fontSize: 25, fontWeight: 'bold', color: statusText === 'LIVE' ? COLORS.highlight : COLORS.white }}>
                {statusText}
              </Text>
              <Text style={{ fontSize: 14, color: COLORS.lightBlue, fontWeight: '600' }}>Election Status</Text>
            </View>

            <View style={{ gap: 12 }}>
              {statusText === 'LIVE' && (
                <TouchableOpacity
                    onPress={() => router.push({
                        pathname: '/castVote',
                        params: { electionId: activeElectionId }
                    })}
                    style={{ flex: 1, backgroundColor: COLORS.white, paddingVertical: 14, borderRadius: 28, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, elevation: 6 }}
                >
                    <Ionicons name="checkmark-done-circle" size={24} color={COLORS.teal} />
                    <Text style={{ color: COLORS.teal, fontWeight: 'bold', fontSize: 16, marginLeft: 8 }}>Cast Your Vote</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={() => router.push('/candidates')}
                style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', paddingVertical: 14, borderRadius: 28, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)' }}
              >
                <Ionicons name="people-circle" size={24} color={COLORS.white} />
                <Text style={{ color: COLORS.white, fontWeight: 'bold', fontSize: 16, marginLeft: 8 }}>Meet Candidates</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>

        {/* Become Candidate Button - Always Visible */}
        <TouchableOpacity onPress={openForm} style={{ marginHorizontal: 20, marginVertical: 10 }}>
          <LinearGradient colors={[COLORS.teal, COLORS.darkBlue]} style={{ padding: 18, borderRadius: 30, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
            <Ionicons name='person-add' size={26} color={COLORS.white} />
            <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginLeft: 12 }}>Become a Candidate</Text>
          </LinearGradient>
        </TouchableOpacity>

      </ScrollView>

      {/* Candidate Form Modal */}
      <Modal visible={showCandidateForm} transparent animationType="none">
        <Animated.View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', opacity: formFadeAnim }}>
          <TouchableOpacity style={{ flex: 1 }} onPress={closeForm} activeOpacity={1} />
          <Animated.View style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            backgroundColor: COLORS.white,
            borderTopLeftRadius: 40,
            borderTopRightRadius: 40,
            padding: 24,
            transform: [{ translateY: formSlideAnim }]
          }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.darkBlue, textAlign: 'center' }}>Candidate Application</Text>
              <Text style={{ fontSize: 14, color: COLORS.textGray, textAlign: 'center', marginBottom: 20 }}>Apply for a position in {currentSociety.toUpperCase()}</Text>

              <TouchableOpacity onPress={pickImage} style={{ alignItems: 'center', marginBottom: 20 }}>
                {form.photoUri ? (
                  <Image source={{ uri: form.photoUri }} style={{ width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.teal }} />
                ) : (
                  <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.softGray, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: COLORS.teal, borderStyle: 'dashed' }}>
                    <Ionicons name="camera" size={40} color={COLORS.teal} />
                  </View>
                )}
                <Text style={{ marginTop: 8, color: COLORS.teal, fontWeight: '600' }}>Upload Your Photo</Text>
              </TouchableOpacity>

              <TextInput placeholder="Full Name" value={form.fullName} onChangeText={(t) => setForm({ ...form, fullName: t })} style={{ backgroundColor: COLORS.softGray, padding: 14, borderRadius: 20, marginBottom: 16, fontSize: 16, borderWidth: 1, borderColor: COLORS.borderGray }} />
              {/* RegNo field removed */}

              <View style={{ backgroundColor: COLORS.softGray, borderRadius: 20, marginBottom: 16, borderWidth: 1, borderColor: COLORS.borderGray, overflow: 'hidden' }}>
                <Picker selectedValue={form.position} onValueChange={(v) => setForm({ ...form, position: v })}>
                  <Picker.Item label="Select Position" value="" />
                  {SOCIETY_POSITIONS.map((p) => <Picker.Item key={p} label={p} value={p} />)}
                </Picker>
              </View>

              <TextInput
                placeholder="Your Manifesto (200-500 words)"
                value={form.manifesto}
                onChangeText={(t) => setForm({ ...form, manifesto: t })}
                multiline
                style={{ backgroundColor: COLORS.softGray, padding: 14, borderRadius: 20, marginBottom: 16, fontSize: 16, borderWidth: 1, borderColor: COLORS.borderGray, height: 160, textAlignVertical: 'top' }}
              />

              <TouchableOpacity style={{ borderRadius: 25, overflow: 'hidden', marginTop: 8 }} onPress={submitApplication} disabled={uploading}>
                <LinearGradient colors={[COLORS.teal, COLORS.darkBlue]} style={{ padding: 16, alignItems: 'center' }}>
                  {uploading ? <ActivityIndicator color={COLORS.white} /> : <Text style={{ color: COLORS.white, fontWeight: 'bold', fontSize: 16 }}>Submit Application</Text>}
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={closeForm} style={{ marginTop: 12, alignItems: 'center' }}>
                <Text style={{ color: COLORS.textGray, fontWeight: '600', fontSize: 14 }}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}