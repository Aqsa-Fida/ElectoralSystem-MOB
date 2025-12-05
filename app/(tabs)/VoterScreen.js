import { Ionicons } from '@expo/vector-icons';
// ❌ Replaced: import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    FlatList,
    Image,
    ImageBackground,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
// ✅ Added: useRouter from expo-router
import { useRouter } from 'expo-router';

// --- FIREBASE JS SDK IMPORTS ---
import {
    collection,
    getDocs,
    limit,
    orderBy,
    query,
    where
} from 'firebase/firestore';
import { db } from '../../firebase/config'; // Ensure this path is correct

const { width } = Dimensions.get('window');

// --- UTILITY FUNCTIONS & CONSTANTS ---

// IMPORTANT: For Expo Router, the 'route' value should be the path of the screen file, 
// e.g., 'PresidentScreen' should map to a file named 'presidentScreen.js' or 'presidentScreen/index.js'
// in your app directory, but for simplicity, we'll keep the names as provided in the original code.
const POSITION_UI_MAP = {
    'President': { icon: 'ribbon', gradient: ['#0A1833', '#005A8F'], route: 'PresidentScreen' },
    'Vice president': { icon: 'people', gradient: ['#0A1833', '#005A8F'], route: 'VicePresident' },
    'Secretary': { icon: 'document-text', gradient: ['#0A1833', '#005A8F'], route: 'Secretary' },
    'General Secretary': { icon: 'briefcase', gradient: ['#0A1833', '#005A8F'], route: 'GeneralSecretary' },
    'Treasurer': { icon: 'wallet', gradient: ['#0A1833', '#005A8F'], route: 'Treasurer' },
};

const calculateTimeRemaining = (endDate, status) => {
    if (status === 'ended') return "Election Ended";
    if (!endDate || typeof endDate.toDate !== 'function') return "N/A";
    
    try {
        const endDateTime = endDate.toDate().getTime();
        const now = new Date().getTime();
        const diff = endDateTime - now;

        if (diff <= 0) {
            return "Election Ended";
        }

        const seconds = Math.floor(diff / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        const remHours = hours % 24;
        const remMinutes = minutes % 60;

        let timeString = '';
        if (days > 0) timeString += `${days}d `;
        if (remHours > 0) timeString += `${remHours}h `;
        timeString += `${remMinutes}m`;

        return timeString.trim() + ' remaining';
    } catch (e) {
        console.error("Error calculating time remaining:", e);
        return "Time Calculation Error";
    }
};


export default function VoterScreen() {
    // ✅ Replaced: const navigation = useNavigation();
    const router = useRouter();

    // --- STATE MANAGEMENT ---
    const [electionData, setElectionData] = useState({
        election: null, 
        positions: [], 
        announcements: [], 
        totalMembers: 0, 
        totalCandidates: 0, 
        votedMembers: 0, 
    });
    const [loading, setLoading] = useState(true);
    const [timeRemaining, setTimeRemaining] = useState("Loading...");

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;

    // --- DATA FETCHING LOGIC (DYNAMIC QUERY) ---
    const fetchData = useCallback(async () => {
        try {
            // 1. DYNAMICALLY Find the Active Election
            const activeElectionQuery = query(
                collection(db, 'elections'),
                where('status', '==', 'active'),
                limit(1)
            );
            const electionSnapshot = await getDocs(activeElectionQuery);
            
            const usersSnapshot = await getDocs(collection(db, 'users'));
            const totalMembers = usersSnapshot.size;
            
            let election = null;
            let electionId = null;
            let electionName = "No Active Election";
            let status = "inactive";

            if (!electionSnapshot.empty) {
                const activeElectionDoc = electionSnapshot.docs[0];
                election = { id: activeElectionDoc.id, ...activeElectionDoc.data() };
                electionId = election.id;
                electionName = election.name;
                status = election.status;
            }
            
            // 2. Fetch Announcements
            const announcementsQuery = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
            const announcementsSnapshot = await getDocs(announcementsQuery);

            const fetchedAnnouncements = announcementsSnapshot.docs.map((doc) => {
                const data = doc.data();
                let timeString = data.createdAt && typeof data.createdAt.toDate === 'function' ? new Date(data.createdAt.toDate()).toLocaleDateString() : 'N/A';
                
                // FIX: Replace Election ID with Election Name in announcement messages
                let displayMessage = data.message || data.description || "";
                if (electionId && displayMessage.includes(electionId)) {
                    displayMessage = displayMessage.replace(electionId, electionName);
                }

                return { id: doc.id, time: timeString, type: data.title?.includes('Result') ? 'important' : 'info', image: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?ixlib=rb-4.0.3&w=400&q=80', message: displayMessage, ...data };
            });
            
            // 3. Get All Approved Candidates
            const approvedCandidatesQuery = query(collection(db, 'candidates'), where('approvedAt', '!=', null));
            const candidatesSnapshot = await getDocs(approvedCandidatesQuery);
            const totalCandidates = candidatesSnapshot.size;
            const candidatesData = candidatesSnapshot.docs.map(doc => doc.data());

            // 4. Fetch Votes (FIX: Added Votes Query and Count)
            const votesQuery = electionId
                ? query(collection(db, 'votes'), where('electionId', '==', electionId))
                : collection(db, 'votes'); 
            
            const votesSnapshot = await getDocs(votesQuery);
            const votedMembers = votesSnapshot.size; // Get the count of vote documents
            
            // 5. Calculate Position Counts
            const electionPositions = election?.positions ? election.positions : []; 
            
            const fetchedPositions = electionPositions.map(positionTitle => {
                const uiProps = POSITION_UI_MAP[positionTitle] || { icon: 'help-circle', gradient: ['#666', '#999'], route: 'GenericPositionScreen' };
                
                const positionCount = candidatesData.filter(
                    candidate => candidate.position === positionTitle
                ).length; 

                return { title: positionTitle, count: positionCount, ...uiProps };
            });
            
            // 6. Update State
            setElectionData({
                election: election,
                announcements: fetchedAnnouncements,
                totalMembers: totalMembers,
                totalCandidates: totalCandidates,
                positions: fetchedPositions,
                votedMembers: votedMembers, // Correctly set the counted votes
            });

        } catch (error) {
            console.error("CRITICAL DATA FETCH ERROR:", error.message, error.code);
            setElectionData(prev => ({ 
                ...prev, 
                election: {name: "FETCH FAILED", description: "Check console for error.", status: "inactive"},
                totalMembers: 0, totalCandidates: 0, votedMembers: 0, announcements: [], positions: []
            }));
        } finally {
            setLoading(false);
        }
    }, []); 

    // --- EFFECTS ---
    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        // Time remaining update loop
        let interval;
        if (electionData.election && electionData.election.endDate) {
            setTimeRemaining(calculateTimeRemaining(electionData.election.endDate, electionData.election.status));
            
            if (electionData.election.status === 'active') { // Only set interval if actively running
                interval = setInterval(() => {
                    setTimeRemaining(calculateTimeRemaining(electionData.election.endDate, electionData.election.status));
                }, 1000);
            }
        } else if (!loading) {
            setTimeRemaining("Election Ended");
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [loading, electionData.election]);

    useEffect(() => {
        // Animation
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
        ]).start();
    }, [fadeAnim, slideAnim]);

    // --- HANDLERS AND RENDERERS ---

    // ✅ Updated navigation calls to use router.push() or router.navigate()
    const handlePositionPress = (route) => router.push(route); // Using router.push
    const handleVotePress = () => {
        Animated.sequence([
            Animated.timing(fadeAnim, { toValue: 0.8, duration: 200, useNativeDriver: true }),
            Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        ]).start(() => router.push('castVote')); // Using router.push
    };
    
    const renderAnnouncementItem = ({ item }) => (
        <View style={[styles.announcementItem, item.type === 'important' && styles.importantAnnouncement]}>
            <Image source={{ uri: item.image }} style={styles.announcementImage} />
            <View style={styles.announcementContent}>
                <View style={styles.announcementHeader}>
                    <Text style={styles.announcementTitle}>{item.title}</Text>
                    <View style={[styles.announcementBadge, item.type === 'important' && styles.importantBadge]}>
                        <Text style={styles.badgeText}>{item.type === 'important' ? 'Important' : 'Update'}</Text>
                    </View>
                </View>
                <Text style={styles.announcementDescription}>{item.message || item.description}</Text>
                <View style={styles.announcementFooter}>
                    <Ionicons name="time-outline" size={12} color="#8E9AAF" />
                    <Text style={styles.announcementTime}>{item.time}</Text>
                </View>
            </View>
        </View>
    );

    if (loading) {
        return (
            <SafeAreaProvider>
                <SafeAreaView style={[styles.safeArea, { justifyContent: 'center', alignItems: 'center' }]}>
                    <ActivityIndicator size="large" color="#007BA7" />
                    <Text style={{ marginTop: 10, color: '#0A1833' }}>Loading Election Data...</Text>
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    // --- MAIN RENDER ---
    const isLive = electionData.election?.status === 'active';
    const isInactive = electionData.election?.status !== 'active';

    return (
        <SafeAreaProvider>
            <SafeAreaView style={styles.safeArea}>
                <StatusBar backgroundColor="#0A1833" barStyle="light-content" />

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.container}
                >
                    {/* Header: Full-Screen Image and Gradient Overlay */}
                    <ImageBackground
                        // Used a reliable placeholder image that matches your theme
                        source={{ uri: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?fm=jpg&q=60&w=3000&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dm90aW5nfGVufDB8fDB8fHww' }}
                        style={styles.headerBackground}
                        imageStyle={styles.headerBackgroundImage}
                    >
                        <LinearGradient colors={['rgba(10,24,51,0.95)', 'rgba(0,123,167,0.8)']} style={styles.headerOverlay}>
                            <View style={styles.headerContent}>
                                
                                {/* 1. ELECTION NAME AT TOP (Removed logo) */}
                                <Text style={styles.headerTitleLarge}>{electionData.election?.name || 'VOTER DASHBOARD'}</Text>

                                <View style={styles.logoContainer}>
                                    <View style={[styles.liveIndicator, { marginBottom: 15 }]}>
                                        <View style={[styles.liveDot, { backgroundColor: isLive ? '#00D4FF' : '#FF4500' }]} />
                                        <Text style={[styles.liveText, { color: isLive ? '#00D4FF' : '#FF4500' }]}>{isLive ? 'LIVE' : electionData.election?.status?.toUpperCase() || 'INACTIVE'}</Text>
                                    </View>
                                </View>
                                <Text style={styles.headerSubtitle}>{electionData.election?.description || 'View candidates and election details below.'}</Text>
                                <View style={styles.electionTimer}>
                                    <Ionicons name="time" size={14} color={isLive ? '#FFFFFF' : '#00D4FF'} />
                                    <Text style={[styles.timerText, { color: isLive ? '#FFFFFF' : '#00D4FF' }]}>{timeRemaining}</Text> 
                                </View>
                            </View>
                        </LinearGradient>
                    </ImageBackground>

                    {/* Stats: Dynamic Counts */}
                    <Animated.View style={[styles.statsContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                        <View style={styles.statItem}>
                            <Ionicons name="people" size={20} color="#0A1833" />
                            <Text style={styles.statNumber}>{electionData.totalMembers}</Text>
                            <Text style={styles.statLabel}>Members</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Ionicons name="person-add" size={20} color="#007BA7" />
                            <Text style={styles.statNumber}>{electionData.totalCandidates}</Text>
                            <Text style={styles.statLabel}>Candidates</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Ionicons name="checkmark-circle" size={20} color="#005A8F" />
                            <Text style={styles.statNumber}>{electionData.votedMembers}</Text>
                            <Text style={styles.statLabel}>Voted</Text>
                        </View>
                    </Animated.View>

                    {/* CONDITIONAL CONTENT AREA */}
                    {isInactive || electionData.positions.length === 0 ? (
                        <View style={styles.inactiveMessageContainer}>
                            <Ionicons name="hourglass-outline" size={50} color="#666" />
                            <Text style={styles.inactiveMessageTitle}>
                                {electionData.election?.status === 'ended' ? "Election Results Finalized" : "Voting Not Open Yet"}
                            </Text>
                            <Text style={styles.inactiveMessageSubtitle}>
                                Stay tuned! Check the announcements below for the official election schedule.
                            </Text>
                        </View>
                    ) : (
                        <>
                            {/* Positions: Dynamic Grid (Only visible when active) */}
                            <View style={styles.positionsSection}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>Election Positions</Text>
                                    <Text style={styles.sectionSubtitle}>Tap to view candidates</Text>
                                </View>
                                <View style={styles.positionsGrid}>
                                    {electionData.positions.map((position) => (
                                        <TouchableOpacity
                                            key={position.title}
                                            style={styles.positionCard}
                                            onPress={() => handlePositionPress(position.route)}
                                            activeOpacity={0.9}
                                        >
                                            <LinearGradient colors={position.gradient} style={styles.positionGradient}>
                                                <View style={styles.positionHeader}>
                                                    <Ionicons name={position.icon} size={24} color="#FFFFFF" />
                                                    <View style={styles.candidateCount}>
                                                        <Text style={styles.countText}>{position.count}</Text>
                                                    </View>
                                                </View>
                                                <Text style={styles.positionTitle}>{position.title}</Text>
                                                <Text style={styles.positionCount}>{position.count} Candidates</Text>
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Vote Now Button (Only visible when active) */}
                            <Animated.View style={[styles.voteSection, { opacity: fadeAnim, transform: [{ scale: fadeAnim }] }]}>
                                <LinearGradient colors={['#0A1833', '#007BA7']} style={styles.voteCard}>
                                    <View style={styles.voteHeader}>
                                        <Ionicons name="shield-checkmark" size={28} color="#FFFFFF" />
                                        <View style={styles.voteTextContainer}>
                                            <Text style={styles.voteTitle}>Secure Voting Available</Text>
                                            <Text style={styles.voteDescription}>Cast your vote through our encrypted platform</Text>
                                        </View>
                                    </View>
                                    <TouchableOpacity style={styles.voteButton} onPress={handleVotePress} activeOpacity={0.9}>
                                        <LinearGradient colors={['#FFFFFF', '#F5F7FA']} style={styles.voteButtonGradient}>
                                            <Ionicons name="checkmark-done-circle" size={20} color="#007BA7" />
                                            <Text style={styles.voteButtonText}>Vote Now</Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                    <View style={styles.voteStats}>
                                        <Ionicons name="lock-closed" size={12} color="#C6E5FF" />
                                        <Text style={styles.voteStatsText}>{electionData.votedMembers} votes cast</Text>
                                    </View>
                                </LinearGradient> 
                            </Animated.View>
                        </>
                    )}

                    {/* Announcements: Dynamic List (Always visible) */}
                    <View style={styles.announcementsSection}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Election Updates</Text>
                            <Text style={styles.sectionSubtitle}>Latest announcements</Text>
                        </View>
                        {electionData.announcements.length === 0 ? (
                            <View style={styles.emptyContentCard}>
                                <Ionicons name="notifications-off-outline" size={30} color="#8E9AAF" />
                                <Text style={styles.emptyContentText}>No announcements have been made yet.</Text>
                            </View>
                        ) : (
                        <FlatList
                            data={electionData.announcements}
                            renderItem={renderAnnouncementItem}
                            keyExtractor={(item) => item.id}
                            scrollEnabled={false}
                        />
                        )}
                    </View>

                    {/* Info: Dynamic Dates & Hardcoded Guidelines */}
                    <View style={styles.infoSection}>
                        <View style={styles.infoCard}>
                            <View style={styles.infoIcon}>
                                <Ionicons name="calendar" size={22} color="#007BA7" />
                            </View>
                            <View style={styles.infoContent}>
                                <Text style={styles.infoTitle}>Election Timeline</Text>
                                <Text style={styles.infoDescription}>
                                    Start: {electionData.election?.startDate?.toDate()?.toLocaleDateString() || 'N/A'} 
                                </Text>
                                <Text style={styles.infoDescription}>
                                    End: {electionData.election?.endDate?.toDate()?.toLocaleDateString() || 'N/A'}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.infoCard}>
                            <View style={styles.infoIcon}>
                                <Ionicons name="document-text" size={22} color="#007BA7" />
                            </View>
                            <View style={styles.infoContent}>
                                <Text style={styles.infoTitle}>Voting Guidelines</Text>
                                <Text style={styles.infoDescription}>• One vote per position</Text>
                                <Text style={styles.infoDescription}>• Student ID required</Text>
                                <Text style={styles.infoDescription}>• Results: {electionData.election?.resultsPublished ? 'Published' : 'Pending'}</Text>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </SafeAreaProvider>
    );
}

// --- STYLES ---
const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#f8fafc' },
    container: { paddingBottom: 30, }, 

    // HEADER STYLES (Adjusted for visual impressiveness)
    headerBackground: { width: '100%', height: 250, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden' },
    headerBackgroundImage: { resizeMode: 'cover', width: '100%', height: '100%' },
    headerOverlay: { 
        flex: 1, 
        width: '100%', 
        justifyContent: 'flex-end', 
        padding: 20,
        paddingBottom: 40,
        borderBottomLeftRadius: 30, 
        borderBottomRightRadius: 30 
    },
    headerContent: { alignItems: 'center' },
    headerTitleLarge: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center', marginBottom: 4 }, // Added headerTitleLarge
    logoContainer: { alignItems: 'center', marginBottom: 12 },
    societyLogo: { width: 65, height: 65, borderRadius: 15, borderWidth: 3, borderColor: '#FFFFFF', marginBottom: 8 },
    liveIndicator: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,212,255,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#00D4FF' },
    liveDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    liveText: { fontSize: 10, fontWeight: 'bold' },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center', marginBottom: 4 },
    headerSubtitle: { fontSize: 14, color: '#C6E5FF', textAlign: 'center', marginBottom: 10, fontWeight: '500' },
    electionTimer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15 },
    timerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', marginLeft: 4 },

    // STATS STYLES
    statsContainer: { 
        flexDirection: 'row', 
        backgroundColor: '#FFFFFF', 
        marginHorizontal: 15, 
        marginTop: -35, 
        borderRadius: 18, 
        padding: 15, 
        shadowColor: '#0A1833', 
        shadowOffset: { width: 0, height: 10 }, 
        shadowOpacity: 0.3, 
        shadowRadius: 15, 
        elevation: 10, 
        borderWidth: 1, 
        borderColor: '#F0F4F8' 
    },
    statItem: { alignItems: 'center', flex: 1 },
    statNumber: { fontSize: 18, fontWeight: 'bold', color: '#0A1833', marginTop: 4, marginBottom: 2 },
    statLabel: { fontSize: 10, color: '#666', fontWeight: '600' },
    statDivider: { width: 1, height: 30, backgroundColor: '#E5E9F0' },

    // INACTIVE/ENDED MESSAGE STYLES
    inactiveMessageContainer: {
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 50,
        backgroundColor: '#F0F4F8',
        marginHorizontal: 20,
        borderRadius: 15,
        borderColor: '#E0E5EB',
        borderWidth: 1,
    },
    inactiveMessageTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#0A1833',
        marginTop: 15,
        textAlign: 'center',
    },
    inactiveMessageSubtitle: {
        fontSize: 13,
        color: '#666',
        marginTop: 5,
        textAlign: 'center',
    },

    // POSITIONS STYLES
    positionsSection: { marginVertical: 20, paddingHorizontal: 15 },
    sectionHeader: { marginBottom: 15 },
    sectionTitle: { fontSize: 20, fontWeight: '800', color: '#0A1833', marginBottom: 4 },
    sectionSubtitle: { fontSize: 13, color: '#666', fontWeight: '500' },
    positionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    positionCard: { width: '48%', height: 120, marginBottom: 12, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
    positionGradient: { flex: 1, padding: 15, justifyContent: 'space-between' },
    positionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    candidateCount: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
    countText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
    positionTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 2 },
    positionCount: { fontSize: 12, color: 'rgba(255,255,255,0.9)', fontWeight: '500' },

    // VOTE STYLES
    voteSection: { marginHorizontal: 15, marginVertical: 15 },
    voteCard: { borderRadius: 18, padding: 18, shadowColor: '#007BA7', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 15, elevation: 10 },
    voteHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
    voteTextContainer: { flex: 1, marginLeft: 12 },
    voteTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
    voteDescription: { fontSize: 12, color: '#C6E5FF', lineHeight: 16 },
    voteButton: { borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
    voteButtonGradient: { paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
    voteButtonText: { color: '#007BA7', fontWeight: 'bold', fontSize: 14, marginLeft: 6 },
    voteStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    voteStatsText: { color: '#C6E5FF', fontSize: 11, marginLeft: 4 },

    // ANNOUNCEMENT STYLES
    announcementsSection: { marginHorizontal: 15, marginVertical: 10 },
    announcementItem: { backgroundColor: '#FFFFFF', borderRadius: 14, marginBottom: 10, overflow: 'hidden', flexDirection: 'row', shadowColor: '#007BA7', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 5, borderLeftWidth: 4, borderLeftColor: '#007BA7' },
    importantAnnouncement: { borderLeftColor: '#007BA7', backgroundColor: '#F0F8FF' },
    announcementImage: { width: 80, height: '100%' },
    announcementContent: { flex: 1, padding: 12 },
    announcementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
    announcementTitle: { fontSize: 14, fontWeight: 'bold', color: '#0A1833', flex: 1, marginRight: 8, lineHeight: 18 },
    announcementBadge: { backgroundColor: '#007BA7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    importantBadge: { backgroundColor: '#007BA7' },
    badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: 'bold' },
    announcementDescription: { fontSize: 12, color: '#666', lineHeight: 16, marginBottom: 8 },
    announcementFooter: { flexDirection: 'row', alignItems: 'center' },
    announcementTime: { fontSize: 10, color: '#8E9AAF', marginLeft: 4 },

    // INFO STYLES
    infoSection: { marginHorizontal: 15, marginBottom: 30 },
    infoCard: { flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 15, borderRadius: 14, marginBottom: 10, alignItems: 'flex-start', shadowColor: '#007BA7', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 5 },
    infoIcon: { backgroundColor: '#F0F4F8', padding: 8, borderRadius: 10, marginRight: 12, marginTop: 2 },
    infoContent: { flex: 1 },
    infoTitle: { fontSize: 14, fontWeight: 'bold', color: '#0A1833', marginBottom: 6 },
    infoDescription: { fontSize: 12, color: '#666', fontWeight: '500', marginBottom: 2 },
});
