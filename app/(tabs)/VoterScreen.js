import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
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

// --- FIREBASE JS SDK IMPORTS ---
import {
    collection,
    getDocs
} from 'firebase/firestore';
import { db } from '../../firebase/config';

const { width } = Dimensions.get('window');

// --- UTILITY FUNCTIONS & CONSTANTS ---
const POSITION_UI_MAP = {
    'President': { icon: 'ribbon', gradient: ['#0A1833', '#005A8F'] },
    'Vice president': { icon: 'people', gradient: ['#0A1833', '#005A8F'] },
    'Secretary': { icon: 'document-text', gradient: ['#0A1833', '#005A8F'] },
    'General Secretary': { icon: 'briefcase', gradient: ['#0A1833', '#005A8F'] },
    'Treasurer': { icon: 'wallet', gradient: ['#0A1833', '#005A8F'] },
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

    // --- DATA FETCHING LOGIC ---
    const fetchData = useCallback(async () => {
        try {
            console.log('Fetching election data...');

            // 1. Get ALL elections
            const electionsSnapshot = await getDocs(collection(db, 'elections'));
            
            let election = null;
            let electionId = null;
            let electionName = "No Election Found";
            
            const allElections = electionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Sort to find the most relevant election (Active > Pending/Ended)
            allElections.sort((a, b) => {
                const dateA = a.startDate?.toDate ? a.startDate.toDate() : new Date(0);
                const dateB = b.startDate?.toDate ? b.startDate.toDate() : new Date(0);
                return dateB - dateA;
            });

            // Try to find an ACTIVE one first
            const activeElection = allElections.find(e => e.status === 'active');
            
            if (activeElection) {
                election = activeElection;
            } else if (allElections.length > 0) {
                // If no active election, take the most recent one (Pending or Ended)
                election = allElections[0];
            }

            if (election) {
                electionId = election.id;
                electionName = election.name;
            }
            
            // 2. Fetch total users (members)
            const usersSnapshot = await getDocs(collection(db, 'users'));
            const totalMembers = usersSnapshot.size;
            
            // 3. Fetch Announcements
            const announcementsSnapshot = await getDocs(collection(db, 'announcements'));

            const fetchedAnnouncements = announcementsSnapshot.docs.map((doc) => {
                const data = doc.data();
                let timeString = data.createdAt && typeof data.createdAt.toDate === 'function' 
                    ? new Date(data.createdAt.toDate()).toLocaleDateString() 
                    : 'N/A';
                
                let displayMessage = data.message || data.description || "";
                if (electionId && displayMessage.includes(electionId)) {
                    displayMessage = displayMessage.replace(electionId, electionName);
                }

                return { 
                    id: doc.id, 
                    time: timeString, 
                    type: data.title?.includes('Result') ? 'important' : 'info', 
                    image: data.image || 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?ixlib=rb-4.0.3&w=400&q=80', 
                    message: displayMessage, 
                    ...data 
                };
            }).sort((a, b) => {
                const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(0);
                const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(0);
                return dateB.getTime() - dateA.getTime();
            });
            
            // 4. Get All Candidates
            const candidatesSnapshot = await getDocs(collection(db, 'candidates'));
            const allCandidates = candidatesSnapshot.docs.map(doc => doc.data());
            
            // Filter approved candidates
            const approvedCandidates = allCandidates.filter(candidate => candidate.approvedAt !== null);
            const totalCandidates = approvedCandidates.length;

            // 5. Fetch Votes for this election (Even if ended)
            let votedMembers = 0;
            if (electionId) {
                const votesSnapshot = await getDocs(collection(db, 'votes'));
                votesSnapshot.forEach(doc => {
                    const voteData = doc.data();
                    if (voteData.electionId === electionId) {
                        votedMembers++;
                    }
                });
            }
            
            // 6. Calculate Position Counts
            const electionPositions = election?.positions || []; 
            
            const fetchedPositions = electionPositions.map(positionTitle => {
                const uiProps = POSITION_UI_MAP[positionTitle] || { 
                    icon: 'help-circle', 
                    gradient: ['#666', '#999'] 
                };
                
                const positionCount = approvedCandidates.filter(
                    candidate => candidate.position === positionTitle
                ).length; 

                return { 
                    title: positionTitle, 
                    count: positionCount, 
                    ...uiProps 
                };
            });
            
            // 7. Update State
            setElectionData({
                election: election,
                announcements: fetchedAnnouncements,
                totalMembers: totalMembers,
                totalCandidates: totalCandidates,
                positions: fetchedPositions,
                votedMembers: votedMembers,
            });

        } catch (error) {
            console.error("DATA FETCH ERROR:", error.message, error.code);
            setElectionData({
                election: {
                    name: "Election Dashboard", 
                    description: "View candidates and election details below.", 
                    status: "inactive"
                },
                announcements: [],
                totalMembers: 0,
                totalCandidates: 0,
                positions: [],
                votedMembers: 0,
            });
        } finally {
            setLoading(false);
        }
    }, []);

    // --- EFFECTS ---
    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        let interval;
        if (electionData.election && electionData.election.endDate) {
            setTimeRemaining(calculateTimeRemaining(electionData.election.endDate, electionData.election.status));
            
            if (electionData.election.status === 'active') {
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
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
        ]).start();
    }, [fadeAnim, slideAnim]);

    const handlePositionPress = (positionTitle) => {
        if (!electionData.election?.id) {
            console.error("No election ID found");
            return; 
        }

        router.push({
            pathname: "/candidates",
            params: { 
                position: positionTitle,          
                electionName: electionData.election.name  
            }
        });
    };

    const handleVotePress = () => {
        router.push({
            pathname: '/castVote',
            params: { 
                electionId: electionData.election?.id 
            }
        });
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
                    <Text style={{ marginTop: 10, color: '#0A1833' }}>
                        Loading Election Data...
                    </Text>
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    const isLive = electionData.election?.status === 'active';

    return (
        <SafeAreaProvider>
            <SafeAreaView style={styles.safeArea}>
                <StatusBar backgroundColor="#0A1833" barStyle="light-content" />

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.container}
                >
                    {/* Header */}
                    <ImageBackground
                        source={{ uri: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?fm=jpg&q=60&w=3000&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8dm90aW5nfGVufDB8fDB8fHww' }}
                        style={styles.headerBackground}
                        imageStyle={styles.headerBackgroundImage}
                    >
                        <LinearGradient colors={['rgba(10,24,51,0.95)', 'rgba(0,123,167,0.8)']} style={styles.headerOverlay}>
                            <View style={styles.headerContent}>
                                
                                <Text style={styles.headerTitleLarge}>
                                    {electionData.election?.name || 'Election Dashboard'}
                                </Text>

                                <View style={styles.logoContainer}>
                                    <View style={[styles.liveIndicator, { marginBottom: 15, borderColor: isLive ? '#00D4FF' : '#8E9AAF', backgroundColor: isLive ? 'rgba(0,212,255,0.2)' : 'rgba(142, 154, 175, 0.2)' }]}>
                                        <View style={[styles.liveDot, { backgroundColor: isLive ? '#00D4FF' : '#8E9AAF' }]} />
                                        <Text style={[styles.liveText, { color: isLive ? '#00D4FF' : '#8E9AAF' }]}>
                                            {electionData.election?.status?.toUpperCase() || 'INACTIVE'}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.headerSubtitle}>
                                    {electionData.election?.description || 'View candidates and election details below.'}
                                </Text>
                                <View style={styles.electionTimer}>
                                    <Ionicons name="time" size={14} color={isLive ? '#FFFFFF' : '#00D4FF'} />
                                    <Text style={[styles.timerText, { color: isLive ? '#FFFFFF' : '#00D4FF' }]}>
                                        {timeRemaining}
                                    </Text> 
                                </View>
                            </View>
                        </LinearGradient>
                    </ImageBackground>

                    {/* Stats */}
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

                    {/* Positions Grid (Always Visible if positions exist) */}
                    {electionData.positions.length > 0 && (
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
                                        onPress={() => handlePositionPress(position.title)}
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
                    )}

                    {/* Vote Now Button (Only Visible if Active) */}
                    {isLive && (
                        <Animated.View style={[styles.voteSection, { opacity: fadeAnim, transform: [{ scale: fadeAnim }] }]}>
                            <LinearGradient colors={['#0A1833', '#007BA7']} style={styles.voteCard}>
                                <View style={styles.voteHeader}>
                                    <Ionicons name="shield-checkmark" size={28} color="#FFFFFF" />
                                    <View style={styles.voteTextContainer}>
                                        <Text style={styles.voteTitle}>Secure Voting Available</Text>
                                        <Text style={styles.voteDescription}>
                                            Cast your vote for election positions
                                        </Text>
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
                    )}

                    {/* Announcements */}
                    <View style={styles.announcementsSection}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Election Updates</Text>
                            <Text style={styles.sectionSubtitle}>Latest announcements</Text>
                        </View>
                        {electionData.announcements.length === 0 ? (
                            <View style={styles.emptyContentCard}>
                                <Ionicons name="notifications-off-outline" size={30} color="#8E9AAF" />
                                <Text style={styles.emptyContentText}>
                                    No announcements have been made yet.
                                </Text>
                            </View>
                        ) : (
                        <FlatList
                            data={electionData.announcements.slice(0, 5)} // Kept Slice(0,5) as requested
                            renderItem={renderAnnouncementItem}
                            keyExtractor={(item) => item.id}
                            scrollEnabled={false}
                        />
                        )}
                    </View>

                    {/* Info */}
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
                                <Text style={styles.infoDescription}>
                                    • Results: {electionData.election?.resultsPublished ? 'Published' : 'Pending'}
                                </Text>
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

    // HEADER STYLES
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
    headerTitleLarge: { 
        fontSize: 24, 
        fontWeight: 'bold', 
        color: '#FFFFFF', 
        textAlign: 'center', 
        marginBottom: 4 
    },
    logoContainer: { alignItems: 'center', marginBottom: 12 },
    liveIndicator: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: 'rgba(0,212,255,0.2)', 
        paddingHorizontal: 12, 
        paddingVertical: 4, 
        borderRadius: 12, 
        borderWidth: 1, 
        borderColor: '#00D4FF' 
    },
    liveDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    liveText: { fontSize: 10, fontWeight: 'bold' },
    headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center', marginBottom: 4 },
    headerSubtitle: { fontSize: 14, color: '#C6E5FF', textAlign: 'center', marginBottom: 10, fontWeight: '500' },
    electionTimer: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: 'rgba(255,255,255,0.15)', 
        paddingHorizontal: 12, 
        paddingVertical: 6, 
        borderRadius: 15 
    },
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
    
    emptyContentCard: {
        padding: 30,
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 14,
        marginBottom: 10,
    },
    emptyContentText: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
    },
});