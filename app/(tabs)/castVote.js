import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Easing,
    Image,
    Modal,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
// --- FIREBASE IMPORTS ---
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    Timestamp,
    where
} from 'firebase/firestore';
import { auth, db } from '../../firebase/config';

// --- COLORS ---
const COLORS = {
    deepNavy: '#0A1833',
    oceanBlue: '#007BA7',
    white: '#FFFFFF',
    offWhite: '#F8FAFC',
    success: '#00D4FF', // Bright Cyan for Success/Celebration
    error: '#FF6B6B',
    overlay: 'rgba(10, 24, 51, 0.85)',
    cardBorder: '#E2E8F0',
    textDark: '#1E293B',
    textGrey: '#64748B'
};

const POSITION_UI_MAP = {
    'president': 'ribbon',
    'vice president': 'people',
    'secretary': 'document-text',
    'general secretary': 'briefcase',
    'treasurer': 'wallet',
};

// --- HELPER FUNCTIONS ---
const normalize = (str) => (str || '').toString().trim().toLowerCase();

const formatTimeRemaining = (targetDate) => {
    if (!targetDate || !targetDate.toDate) return "N/A";
    const now = new Date();
    const end = targetDate.toDate();
    const diff = end.getTime() - now.getTime();
    if (diff <= 0) return "Closed";
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (days > 0) return `${days}d ${hours}h left`;
    return `${hours}h ${minutes}m left`;
};

// --- COMPONENTS ---

// 1. Custom Modal (Replaces Alert.alert)
const CustomModal = ({ visible, type, title, message, onClose }) => {
    const scaleValue = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            Animated.spring(scaleValue, { toValue: 1, useNativeDriver: true }).start();
        } else {
            scaleValue.setValue(0);
        }
    }, [visible]);

    let iconName = 'information-circle';
    let iconColor = COLORS.oceanBlue;
    
    if (type === 'success') { iconName = 'checkmark-circle'; iconColor = COLORS.success; }
    if (type === 'error') { iconName = 'alert-circle'; iconColor = COLORS.error; }

    return (
        <Modal transparent visible={visible} animationType="fade">
            <View style={styles.modalOverlay}>
                <Animated.View style={[styles.modalContent, { transform: [{ scale: scaleValue }] }]}>
                    <View style={[styles.modalIconContainer, { backgroundColor: type === 'success' ? '#E0FFFF' : '#F0F4F8' }]}>
                        <Ionicons name={iconName} size={50} color={iconColor} />
                    </View>
                    <Text style={styles.modalTitle}>{title}</Text>
                    <Text style={styles.modalMessage}>{message}</Text>
                    <TouchableOpacity style={styles.modalButton} onPress={onClose}>
                        <LinearGradient
                            colors={[COLORS.deepNavy, COLORS.oceanBlue]}
                            start={{x:0, y:0}} end={{x:1, y:0}}
                            style={styles.modalButtonGradient}
                        >
                            <Text style={styles.modalButtonText}>
                                {type === 'success' ? 'Continue' : 'Close'}
                            </Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>
    );
};

// 2. Loading Overlay (Voting Animation)
const VotingAnimation = ({ visible }) => {
    const spinValue = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            Animated.loop(
                Animated.timing(spinValue, { toValue: 1, duration: 2000, easing: Easing.linear, useNativeDriver: true })
            ).start();
        }
    }, [visible]);

    const spin = spinValue.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

    if (!visible) return null;

    return (
        <View style={styles.loadingOverlay}>
            <View style={styles.loadingBox}>
                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                    <Ionicons name="sync" size={60} color={COLORS.success} />
                </Animated.View>
                <Text style={styles.loadingTitle}>Casting Vote...</Text>
                <Text style={styles.loadingSub}>Securing your ballot on the blockchain.</Text>
            </View>
        </View>
    );
};

// --- MAIN SCREEN ---
export default function CastVoteScreen() {
    // Data State
    const [status, setStatus] = useState('loading');
    const [election, setElection] = useState(null);
    const [societyName, setSocietyName] = useState("");
    const [groupedCandidates, setGroupedCandidates] = useState({});
    const [votes, setVotes] = useState({});
    const [timeRemaining, setTimeRemaining] = useState("");
    
    // UI State
    const [refreshing, setRefreshing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Modal State
    const [modalConfig, setModalConfig] = useState({ visible: false, type: 'info', title: '', message: '' });

    const userId = auth.currentUser?.uid;

    const showModal = (type, title, message) => {
        setModalConfig({ visible: true, type, title, message });
    };

    const handleModalClose = () => {
        setModalConfig({ ...modalConfig, visible: false });
        if (modalConfig.type === 'success') {
            router.replace('(tabs)/VoterScreen');
        }
    };

    // Timer Logic
    useEffect(() => {
        if (status !== 'active' || !election?.endDate) return;
        const interval = setInterval(() => setTimeRemaining(formatTimeRemaining(election.endDate)), 1000);
        return () => clearInterval(interval);
    }, [status, election]);

    const fetchData = useCallback(async () => {
        if (!userId) return;
        setStatus('loading');
        
        try {
            // 1. Get User & Society
            const userSnap = await getDoc(doc(db, 'users', userId));
            if (!userSnap.exists()) { showModal('error', 'Profile Error', 'User profile not found.'); return; }
            
            const userData = userSnap.data();
            const rawSociety = userData.society;
            
            if (!rawSociety) {
                setStatus('no_election');
                setSocietyName("Unknown");
                return;
            }
            setSocietyName(rawSociety);
            const targetSociety = normalize(rawSociety); 

            // 2. Fetch Election
            const electionsSnap = await getDocs(collection(db, 'elections'));
            let activeElection = null;
            let currentStatus = 'no_election';
            const now = new Date();

            electionsSnap.forEach(doc => {
                const data = doc.data();
                if (normalize(data.society) === targetSociety) {
                    const start = data.startDate?.toDate ? data.startDate.toDate() : null;
                    const end = data.endDate?.toDate ? data.endDate.toDate() : null;
                    
                    if (start && end) {
                        if (now >= start && now <= end) {
                            activeElection = { id: doc.id, ...data };
                            currentStatus = 'active';
                        } else if (now < start && currentStatus !== 'active') {
                            activeElection = { id: doc.id, ...data };
                            currentStatus = 'upcoming';
                        } else if (now > end && currentStatus === 'no_election') {
                            activeElection = { id: doc.id, ...data };
                            currentStatus = 'ended';
                        }
                    }
                }
            });

            if (!activeElection) {
                setStatus('no_election');
                return;
            }

            setElection(activeElection);

            // 3. Check if Already Voted
            const voteQuery = query(collection(db, 'votes'), where('electionId', '==', activeElection.id), where('voterId', '==', userId));
            const voteSnap = await getDocs(voteQuery);

            if (!voteSnap.empty) {
                setStatus('voted');
            } else {
                setStatus(currentStatus);
                if (currentStatus === 'active') {
                    await fetchCandidates(activeElection, targetSociety);
                }
            }

        } catch (error) {
            showModal('error', 'Network Error', 'Could not fetch election data.');
            setStatus('no_election');
        } finally {
            setRefreshing(false);
        }
    }, [userId]);

    const fetchCandidates = async (currentElection, targetSocietyNormalized) => {
        try {
            const positionsList = Array.isArray(currentElection.positions) ? currentElection.positions : [];
            const candidatesSnap = await getDocs(collection(db, 'candidates'));
            const candidatesMap = {};
            positionsList.forEach(p => candidatesMap[p] = []);

            const promises = candidatesSnap.docs.map(async (candidateDoc) => {
                const candidateData = { id: candidateDoc.id, ...candidateDoc.data() };
                const linkedUserId = candidateData.userId || candidateData.uid || candidateDoc.id;

                try {
                    const userRef = doc(db, 'users', linkedUserId);
                    const userSnap = await getDoc(userRef);

                    if (userSnap.exists()) {
                        const userData = userSnap.data();
                        const userSocietyNorm = normalize(userData.society);
                        const candidatePosNorm = normalize(candidateData.position);

                        if (userSocietyNorm === targetSocietyNormalized) {
                            const matchedPositionKey = positionsList.find(p => normalize(p) === candidatePosNorm);
                            if (matchedPositionKey) {
                                return { 
                                    valid: true, 
                                    position: matchedPositionKey, 
                                    data: {
                                        ...candidateData,
                                        fullName: candidateData.fullName || userData.fullName || userData.username,
                                        image: candidateData.image || userData.image || userData.profileImage,
                                    } 
                                };
                            }
                        } 
                    }
                } catch (err) {}
                return { valid: false };
            });

            const results = await Promise.all(promises);
            results.forEach(res => {
                if (res.valid) candidatesMap[res.position].push(res.data);
            });
            
            setGroupedCandidates(candidatesMap);
        } catch (e) {
            showModal('error', 'Data Error', 'Failed to load candidates.');
        }
    };

    useEffect(() => { fetchData(); }, [fetchData]);
    const onRefresh = () => { setRefreshing(true); fetchData(); };

    const handleSelectCandidate = (position, candidateId) => {
        setVotes(prev => ({ ...prev, [position]: candidateId }));
    };

    const handleSubmitVote = async () => {
        // 1. Validation
        const activePositions = Object.keys(groupedCandidates).filter(p => groupedCandidates[p].length > 0);
        const missingVotes = activePositions.filter(pos => !votes[pos]);

        if (missingVotes.length > 0) {
            showModal('info', 'Incomplete Ballot', `Please select candidates for: ${missingVotes.join(', ')}`);
            return;
        }

        setIsSubmitting(true);

        try {
            // 2. Final Check for Double Voting
            const voteCheck = await getDocs(query(collection(db, 'votes'), where('electionId', '==', election.id), where('voterId', '==', userId)));
            
            if (!voteCheck.empty) {
                setIsSubmitting(false);
                setStatus('voted');
                showModal('info', 'Vote Already Recorded', 'You have already cast your vote for this election.');
                return;
            }

            // 3. Submit
            await addDoc(collection(db, 'votes'), {
                electionId: election.id,
                voterId: userId,
                society: societyName,
                timestamp: Timestamp.now(),
                votes: votes,
            });
            
            // Artificial delay to show the nice animation
            setTimeout(() => {
                setIsSubmitting(false);
                showModal('success', 'Vote Submitted!', 'Thank you for participating. Your vote has been securely recorded.');
            }, 1500);

        } catch (e) {
            setIsSubmitting(false);
            showModal('error', 'Submission Failed', 'Please check your connection and try again.');
        }
    };

    // --- RENDER HELPERS ---

    const renderHeader = () => (
        <LinearGradient
            colors={[COLORS.deepNavy, COLORS.oceanBlue]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.header}
        >
            <View style={styles.headerContent}>
                <View style={styles.societyBadge}>
                     <Text style={styles.societyText}>{societyName.toUpperCase()}</Text>
                </View>
                <Text style={styles.headerTitle}>{election?.name || 'Loading...'}</Text>
                
                {status === 'active' && (
                    <View style={styles.timerContainer}>
                        <Ionicons name="time-outline" size={16} color={COLORS.success} />
                        <Text style={styles.timerText}>{timeRemaining}</Text>
                    </View>
                )}
            </View>
        </LinearGradient>
    );

    const renderEmptyState = (icon, title, desc) => (
        <View style={styles.centerContainer}>
            <LinearGradient colors={[COLORS.deepNavy, COLORS.oceanBlue]} style={styles.iconCircle}>
                <Ionicons name={icon} size={50} color={COLORS.white} />
            </LinearGradient>
            <Text style={styles.statusTitle}>{title}</Text>
            <Text style={styles.statusSubtitle}>{desc}</Text>
            <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
                <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
        </View>
    );

    // --- MAIN RENDER ---

    if (status === 'loading') {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.oceanBlue} />
                <Text style={{marginTop: 20, color: COLORS.textGrey}}>Accessing Ballot...</Text>
            </View>
        );
    }

    if (status === 'no_election') return renderEmptyState('search', 'No Active Election', `No upcoming elections found for ${societyName}.`);
    if (status === 'upcoming') return renderEmptyState('calendar', 'Election Starts Soon', 'The voting period has not begun yet.');
    if (status === 'ended' || status === 'voted') return renderEmptyState('checkmark-done', 'Ballot Closed', 'Voting has ended or you have already voted.');

    const allPositions = Object.keys(groupedCandidates);
    const votesCast = Object.keys(votes).length;
    const validPositionsCount = allPositions.filter(p => groupedCandidates[p].length > 0).length;
    const progress = validPositionsCount > 0 ? votesCast / validPositionsCount : 0;

    return (
        <View style={styles.container}>
            <StatusBar backgroundColor={COLORS.deepNavy} barStyle="light-content" />
            {renderHeader()}

            <ScrollView 
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.oceanBlue} />}
            >
                {/* Progress Bar */}
                <View style={styles.progressSection}>
                    <View style={styles.progressRow}>
                        <Text style={styles.progressLabel}>Ballot Progress</Text>
                        <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
                    </View>
                    <View style={styles.track}>
                        <Animated.View style={[styles.bar, { width: `${Math.min(100, progress * 100)}%` }]} />
                    </View>
                </View>

                {/* Candidate List */}
                {allPositions.map((position) => {
                    const candidates = groupedCandidates[position] || [];
                    const posLower = normalize(position);
                    let iconName = 'ribbon';
                    Object.keys(POSITION_UI_MAP).forEach(key => {
                        if(posLower.includes(key)) iconName = POSITION_UI_MAP[key];
                    });

                    return (
                        <View key={position} style={styles.positionBlock}>
                            <View style={styles.positionHeader}>
                                <LinearGradient colors={[COLORS.deepNavy, COLORS.oceanBlue]} style={styles.posIconBg}>
                                    <Ionicons name={iconName} size={18} color={COLORS.white} />
                                </LinearGradient>
                                <Text style={styles.positionTitle}>{position}</Text>
                            </View>

                            {candidates.length === 0 ? (
                                <View style={styles.emptyCard}>
                                    <Text style={styles.emptyCardText}>No approved candidates.</Text>
                                </View>
                            ) : (
                                candidates.map((candidate) => {
                                    const isSelected = votes[position] === candidate.id;
                                    return (
                                        <TouchableOpacity
                                            key={candidate.id}
                                            activeOpacity={0.9}
                                            onPress={() => handleSelectCandidate(position, candidate.id)}
                                            style={[styles.candidateCard, isSelected && styles.candidateCardSelected]}
                                        >
                                            <Image 
                                                source={{ uri: candidate.image || 'https://via.placeholder.com/150' }} 
                                                style={[styles.avatar, isSelected && {borderColor: COLORS.success, borderWidth: 2}]} 
                                            />
                                            <View style={styles.candidateInfo}>
                                                <Text style={styles.candidateName}>{candidate.fullName || candidate.username}</Text>
                                                <Text style={styles.candidateSlogan} numberOfLines={2}>
                                                    {candidate.slogan || "Committed to service."}
                                                </Text>
                                            </View>
                                            <View style={[styles.radio, isSelected && styles.radioSelected]}>
                                                {isSelected && <View style={styles.radioDot} />}
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </View>
                    );
                })}

                {/* Submit Button */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        onPress={handleSubmitVote}
                        disabled={isSubmitting || progress < 1}
                        style={[styles.submitBtnContainer]}
                    >
                        <LinearGradient
                            colors={progress === 1 ? [COLORS.deepNavy, COLORS.oceanBlue] : ['#CBD5E1', '#94A3B8']}
                            style={styles.submitBtn}
                        >
                            <Text style={styles.submitBtnText}>CAST SECURE VOTE</Text>
                            <Ionicons name="lock-closed" size={18} color={COLORS.white} style={{marginLeft: 8}}/>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* Custom UI Overlays */}
            <CustomModal 
                visible={modalConfig.visible}
                type={modalConfig.type}
                title={modalConfig.title}
                message={modalConfig.message}
                onClose={handleModalClose}
            />

            <VotingAnimation visible={isSubmitting} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.offWhite },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.offWhite },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
    
    // Header
    header: {
        paddingTop: 60, paddingBottom: 25,
        borderBottomLeftRadius: 30, borderBottomRightRadius: 30,
        elevation: 8, shadowColor: COLORS.deepNavy, shadowOpacity: 0.3, shadowRadius: 10,
    },
    headerContent: { alignItems: 'center' },
    societyBadge: { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
    societyText: { color: COLORS.success, fontWeight: '700', fontSize: 12, letterSpacing: 1 },
    headerTitle: { color: COLORS.white, fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
    timerContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
    timerText: { color: COLORS.white, fontWeight: '600', marginLeft: 6, fontSize: 13 },

    // Scroll
    scrollContent: { padding: 20, paddingBottom: 50 },

    // Progress
    progressSection: { marginBottom: 30 },
    progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    progressLabel: { color: COLORS.textGrey, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
    progressPercent: { color: COLORS.oceanBlue, fontWeight: '700' },
    track: { height: 8, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' },
    bar: { height: '100%', backgroundColor: COLORS.success },

    // Positions
    positionBlock: { marginBottom: 25 },
    positionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    posIconBg: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
    positionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.deepNavy },
    
    // Empty State for List
    emptyCard: { padding: 15, backgroundColor: '#F1F5F9', borderRadius: 10, borderStyle: 'dashed', borderWidth: 1, borderColor: '#CBD5E1' },
    emptyCardText: { color: COLORS.textGrey, fontStyle: 'italic', textAlign: 'center' },

    // Candidate Card
    candidateCard: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
        padding: 12, marginBottom: 12, borderRadius: 16,
        borderWidth: 1, borderColor: 'transparent',
        elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5
    },
    candidateCardSelected: {
        borderColor: COLORS.success, backgroundColor: '#F0FDFA', elevation: 4
    },
    avatar: { width: 55, height: 55, borderRadius: 27.5, backgroundColor: '#E2E8F0' },
    candidateInfo: { flex: 1, marginHorizontal: 15 },
    candidateName: { fontSize: 16, fontWeight: '700', color: COLORS.deepNavy },
    candidateSlogan: { fontSize: 12, color: COLORS.textGrey, marginTop: 2 },
    
    // Radio
    radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#CBD5E1', justifyContent: 'center', alignItems: 'center' },
    radioSelected: { borderColor: COLORS.oceanBlue, backgroundColor: COLORS.white },
    radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.oceanBlue },

    // Footer
    footer: { marginTop: 10, paddingBottom: 20 },
    submitBtnContainer: { borderRadius: 30, elevation: 5, overflow: 'hidden' },
    submitBtn: { paddingVertical: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    submitBtnText: { color: COLORS.white, fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },

    // Empty State Full Screen
    iconCircle: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    statusTitle: { fontSize: 22, fontWeight: 'bold', color: COLORS.deepNavy, marginBottom: 10 },
    statusSubtitle: { fontSize: 15, color: COLORS.textGrey, textAlign: 'center', marginBottom: 30, paddingHorizontal: 20 },
    refreshBtn: { paddingVertical: 12, paddingHorizontal: 30, borderWidth: 1, borderColor: COLORS.oceanBlue, borderRadius: 25 },
    refreshBtnText: { color: COLORS.oceanBlue, fontWeight: 'bold' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
    modalContent: { width: '85%', backgroundColor: COLORS.white, borderRadius: 25, padding: 30, alignItems: 'center', elevation: 20 },
    modalIconContainer: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.deepNavy, marginBottom: 10, textAlign: 'center' },
    modalMessage: { fontSize: 15, color: COLORS.textGrey, textAlign: 'center', marginBottom: 25, lineHeight: 22 },
    modalButton: { width: '100%', borderRadius: 15, overflow: 'hidden' },
    modalButtonGradient: { paddingVertical: 15, alignItems: 'center' },
    modalButtonText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },

    // Loading Overlay
    loadingOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: COLORS.deepNavy, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
    loadingBox: { alignItems: 'center' },
    loadingTitle: { color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginTop: 25 },
    loadingSub: { color: COLORS.success, fontSize: 14, marginTop: 10, letterSpacing: 0.5 }
});