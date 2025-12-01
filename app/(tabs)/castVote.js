import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    FlatList,
    Image,
    Modal,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

// --- FIREBASE JS SDK IMPORTS ---
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    Timestamp,
    where,
} from 'firebase/firestore';
import { auth, db } from '../../firebase/config';

const { width } = Dimensions.get('window');


// --- COLORS ---
const COLORS = {
    darkBlue: '#0A1833',    // Darker shade for the gradient base
    primaryBlue: '#007BA7', // Lighter shade for the gradient highlight/base color
    lightBlue: '#C6E5FF',   // Secondary light color (used for less important text on dark backgrounds)
    highlight: '#00D4FF',   // The action/success color (Cyan)
    white: '#FFFFFF',
    softGray: '#f8fafc',
    error: '#FF6B6B',
    success: '#00D4FF',
    overlay: 'rgba(0, 0, 0, 0.7)',
};

// --- CANDIDATE DATA STRUCTURE ---
const POSITION_UI_MAP = {
    'President': 'ribbon',
    'Vice president': 'people',
    'Secretary': 'document-text',
    'General Secretary': 'briefcase',
    'Treasurer': 'wallet',
};

// --- HELPER FUNCTIONS ---

const formatTimeRemaining = (endDate) => {
    if (!endDate || !endDate.toDate) return "N/A";
    const now = new Date();
    const end = endDate.toDate();
    const diff = end.getTime() - now.getTime();

    if (diff <= 0) return "Election Ended";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    let parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);

    return parts.length > 0 ? parts.join(' ') + ' remaining' : 'Less than a minute remaining';
};

// --- HELPER COMPONENTS ---

// Loading Animation Overlay
const LoadingAnimationOverlay = () => {
    const handAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(handAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
                Animated.timing(handAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
            ])
        ).start();
    }, []);

    const handTranslateY = handAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-80, -20],
    });

    const ballotRotate = handAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['-5deg', '5deg'],
    });

    return (
        <View style={styles.loadingOverlay}>
            <View style={styles.voteBoxWrapper}>
                <View style={styles.voteBox}>
                    <Ionicons name="megaphone" size={80} color={COLORS.highlight} />
                    <View style={styles.voteBoxSlot} />
                </View>

                <Animated.View
                    style={[styles.votingHand, {
                        transform: [{ translateY: handTranslateY }, { rotate: ballotRotate }]
                    }]}
                >
                    <Ionicons name="document-text" size={30} color={COLORS.darkBlue} />
                </Animated.View>
            </View>
            <Text style={styles.loadingTextOverlay}>Preparing Your Ballot...</Text>
            <ActivityIndicator size="small" color={COLORS.highlight} style={{ marginTop: 10 }} />
        </View>
    );
};

// Confetti Animation Modal
const ConfettiModal = ({ isVisible, onClose }) => {
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (isVisible) {
            Animated.timing(opacity, {
                toValue: 1,
                duration: 500,
                useNativeDriver: true,
            }).start();
        } else {
            opacity.setValue(0);
        }
    }, [isVisible]);

    const renderConfetti = () => {
        return Array.from({ length: 50 }).map((_, i) => (
            <Animated.View
                key={i}
                style={[
                    styles.confetti,
                    {
                        left: Math.random() * width,
                        top: -50,
                        transform: [{
                            translateY: opacity.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, Dimensions.get('window').height * 1.5],
                            }),
                        }, {
                            rotate: opacity.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', `${i % 2 === 0 ? '' : '-'}360deg`],
                            }),
                        }],
                        opacity: opacity,
                        backgroundColor: ['#FF6B6B', COLORS.highlight, COLORS.white, COLORS.primaryBlue][i % 4],
                        width: (i % 3) + 5,
                        height: (i % 3) + 5,
                    },
                ]}
            />
        ));
    };

    return (
        <Modal visible={isVisible} transparent animationType="fade">
            <View style={styles.confettiContainer}>
                {renderConfetti()}
                <Animated.View style={[styles.confettiContent, { opacity }]}>
                    <Ionicons name="checkmark-circle-outline" size={90} color={COLORS.highlight} />
                    <Text style={styles.confettiTitle}>BALLOT CAST SUCCESSFULLY!</Text>
                    {/* Reverted to lightBlue for subtitle */}
                    <Text style={styles.confettiSubtitle}>Thank you for shaping your society's future.</Text>
                    <TouchableOpacity onPress={onClose} style={styles.confettiButton}>
                        <Text style={styles.confettiButtonText}>Return to Dashboard</Text>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>
    );
};


// Candidate Card Component
const CandidateCard = ({ candidate, isSelected, onSelect }) => {
    const userFullName = candidate.fullName || candidate.username || 'Unknown Candidate';
    // Use the core gradient for selection state
    const gradientColors = isSelected ? [COLORS.darkBlue, COLORS.primaryBlue] : [COLORS.softGray, COLORS.white];

    return (
        <TouchableOpacity
            onPress={() => onSelect(candidate.position, candidate.id)}
            activeOpacity={0.8}
            style={styles.candidateCardWrapper}
        >
            <LinearGradient colors={gradientColors} style={styles.candidateCard}>
                <View style={styles.candidateCardLeft}>
                    <Image
                        source={{ uri: candidate.image || 'https://placehold.co/100x100/CCCCCC/0A1833?text=CAND' }}
                        style={styles.candidateImage} // Now circular with white border
                    />
                    <View style={styles.candidateInfo}>
                        <Text style={[styles.candidateName, { color: isSelected ? COLORS.white : COLORS.darkBlue }]}>{userFullName}</Text>
                        <Text style={[styles.candidateSlogan, { color: isSelected ? COLORS.lightBlue : COLORS.darkBlue }]}>{candidate.slogan || candidate.description?.substring(0, 40) + '...'}</Text>
                    </View>
                </View>

                <View style={styles.radioContainer}>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                        {isSelected && <View style={styles.radioInnerCircle} />}
                    </View>
                </View>
            </LinearGradient>
        </TouchableOpacity>
    );
};


// --- MAIN COMPONENT ---
export default function CastVoteScreen() {
    const [loading, setLoading] = useState(true);
    const [election, setElection] = useState(null);
    const [groupedCandidates, setGroupedCandidates] = useState({});
    const [votes, setVotes] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showConfetti, setShowConfetti] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState("Calculating...");
    const [societyName, setSocietyName] = useState("Your Society");
    const userId = auth.currentUser?.uid;

    // Time update effect
    useEffect(() => {
        if (!election?.endDate) return;

        const interval = setInterval(() => {
            setTimeRemaining(formatTimeRemaining(election.endDate));
        }, 1000);

        return () => clearInterval(interval);
    }, [election?.endDate]);


    // --- DATA FETCHING (Omitted for brevity) ---
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            // 0. Fetch User Society Name
            if (userId) {
                const userRef = doc(db, 'users', userId);
                const userSnap = await getDoc(userRef);
                if (userSnap.exists()) {
                    const userData = userSnap.data();
                    setSocietyName(userData.society || "Your Society");
                }
            }
            
            // 1. Find the Active Election
            const electionQuery = query(collection(db, 'elections'), where('status', '==', 'active'), limit(1));
            const electionSnap = await getDocs(electionQuery);

            if (electionSnap.empty) {
                setElection(null);
                return;
            }

            const activeElection = { id: electionSnap.docs[0].id, ...electionSnap.docs[0].data() };
            setElection(activeElection);
            setTimeRemaining(formatTimeRemaining(activeElection.endDate));

            const positionsList = Array.isArray(activeElection.positions) ? activeElection.positions : [];

            if (positionsList.length === 0) {
                setGroupedCandidates({});
                return;
            }

            // 2. Fetch all Approved Candidates
            const candidatesQuery = query(collection(db, 'candidates'), where('approvedAt', '!=', null));
            const candidatesSnap = await getDocs(candidatesQuery);

            // 3. Group candidates by position
            const candidatesMap = {};
            candidatesSnap.docs.forEach(doc => {
                const data = { id: doc.id, ...doc.data() };
                const position = data.position;

                if (positionsList.includes(position)) {
                    candidatesMap[position] = candidatesMap[position] || [];
                    candidatesMap[position].push(data);
                }
            });

            setGroupedCandidates(candidatesMap);

        } catch (error) {
            console.error("Error fetching vote data:", error);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // --- VOTING LOGIC (Omitted for brevity) ---
    const handleSelectCandidate = (position, candidateId) => {
        setVotes(prev => ({
            ...prev,
            [position]: candidateId
        }));
    };

    const handleSubmitVote = async () => {
        if (isSubmitting || !userId || !election) return;

        const requiredPositions = Object.keys(groupedCandidates);
        const missingVotes = requiredPositions.filter(pos => !votes[pos]);

        if (missingVotes.length > 0) {
            Alert.alert("Missing Votes", `You must vote for all required positions before submitting. Missing: ${missingVotes.join(', ')}`);
            return;
        }

        // 1. Check for existing vote first (unchanged logic)
        const userVoteQuery = query(
            collection(db, 'votes'),
            where('electionId', '==', election.id),
            where('voterId', '==', userId),
            limit(1)
        );
        const existingVoteSnap = await getDocs(userVoteQuery);

        if (!existingVoteSnap.empty) {
            Alert.alert("Already Voted", "Your vote for this election has already been cast.");
            return;
        }

        setIsSubmitting(true);

        try {
            // 2. CONSOLIDATE VOTE DATA into a single document object
            const voteData = {
                electionId: election.id,
                voterId: userId,
                timestamp: Timestamp.now(),
                // Store all position votes in a map
                votes: votes, 
            };

            // 3. CREATE ONLY ONE DOCUMENT
            await addDoc(collection(db, 'votes'), voteData);

            setShowConfetti(true);

        } catch (e) {
            console.error("Vote Submission Error:", e);
            Alert.alert("Error", "Could not submit vote. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };


    // --- RENDER LOGIC ---

    const renderPositionBlock = (position, candidates) => (
        <View key={position} style={styles.positionBlock}>
            <View style={styles.positionHeader}>
                {/* Icons use primaryBlue for strong contrast */}
                <Ionicons name={POSITION_UI_MAP[position] || 'help-circle'} size={24} color={COLORS.primaryBlue} /> 
                <Text style={styles.positionTitleText}>{position}</Text>
            </View>

            {candidates.length === 0 ? (
                <Text style={styles.noCandidatesText}>No candidates running for this position.</Text>
            ) : (
                <FlatList
                    data={candidates}
                    keyExtractor={item => item.id}
                    scrollEnabled={false}
                    renderItem={({ item }) => (
                        <CandidateCard
                            candidate={item}
                            isSelected={votes[position] === item.id}
                            onSelect={handleSelectCandidate}
                        />
                    )}
                />
            )}
        </View>
    );

    if (loading) {
        return <LoadingAnimationOverlay />;
    }

    if (!election) {
        return (
            <View style={styles.loadingContainer}>
                <Ionicons name="alert-circle-outline" size={40} color={COLORS.error} />
                <Text style={styles.loadingText}>No Active Election Found</Text>
                <TouchableOpacity onPress={() => router.replace('(tabs)/VoterScreen')} style={styles.backButton}>
                    <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const allPositions = Object.keys(groupedCandidates);
    const totalVotesToCast = allPositions.length;
    const votesCast = Object.keys(votes).length;
    const isComplete = votesCast === totalVotesToCast;

    return (
        <View style={styles.mainContainer}> 
            <StatusBar backgroundColor={COLORS.darkBlue} barStyle="light-content" />

            {/* CUSTOM HEADER Gradient */}
            <LinearGradient 
                colors={[COLORS.darkBlue, COLORS.primaryBlue]} 
                start={{ x: 0, y: 0 }} 
                end={{ x: 1, y: 0.8 }}
                style={styles.header}
            >
                {/* Enhanced Society Name (Bolded and bigger, no asterisks) */}
                <View style={styles.headerSocietyContainer}>
                   
                    <Text style={[styles.headerSocietyText, styles.headerSocietyNameBold]}>{societyName.toUpperCase()}</Text>
                     <Text style={styles.headerSocietyText}> SOCIETY </Text>
                </View>
                
                {/* Main Election Name */}
                <Text style={styles.headerTitle}>{election.name}</Text>
                
                {/* Time Remaining Block (White Outline) */}
                <LinearGradient
                    colors={[COLORS.primaryBlue, COLORS.darkBlue]}
                    start={{ x: 0, y: 0.5 }} 
                    end={{ x: 1, y: 0.5 }}
                    style={styles.headerTimeContainer}
                >
                    <Ionicons name="time-outline" size={18} color={COLORS.highlight} />
                    <Text style={styles.headerTimeText}>{timeRemaining}</Text>
                </LinearGradient>
            </LinearGradient>

            <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

                <View style={styles.progressContainer}>
                    <Text style={styles.progressText}>
                        Ballot Progress: {votesCast} / {totalVotesToCast}
                    </Text>
                    <View style={styles.progressBarBackground}>
                        <View
                            style={[
                                styles.progressBarFill,
                                { width: `${(votesCast / totalVotesToCast) * 100}%` }
                            ]}
                        />
                    </View>
                </View>

                {allPositions.map(position =>
                    renderPositionBlock(position, groupedCandidates[position] || [])
                )}

                {/* SUBMIT BUTTON - Uses Gradient even when Disabled, Border Radius 8 */}
                <LinearGradient
                    // Always apply the gradient to the wrapper
                    colors={[COLORS.darkBlue, COLORS.primaryBlue]} 
                    start={{ x: 0, y: 0.5 }} 
                    end={{ x: 1, y: 0.5 }}
                    style={styles.submitButtonGradientWrapperFull}
                >
                    <TouchableOpacity
                        onPress={handleSubmitVote}
                        disabled={isSubmitting || !isComplete}
                        // Inner style adjusts opacity/background when disabled
                        style={[styles.submitButtonFull, (!isComplete || isSubmitting) && styles.submitButtonDisabled]}
                    >
                        {isSubmitting ? (
                            <ActivityIndicator color={COLORS.white} />
                        ) : (
                            <>
                                <MaterialIcons 
                                    name="how-to-vote" 
                                    size={24} 
                                    color={isComplete ? COLORS.white : COLORS.lightBlue} // Text/Icon colors based on state
                                />
                                <Text style={[
                                    styles.submitButtonText, 
                                    { 
                                        color: isComplete ? COLORS.white : COLORS.lightBlue, 
                                        marginLeft: 10 
                                    }
                                ]}>
                                    Cast Vote
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </LinearGradient>
            </ScrollView>

            <ConfettiModal
                isVisible={showConfetti}
                onClose={() => {
                    setShowConfetti(false);
                    router.replace('(tabs)/VoterScreen');
                }}
            />

        </View>
    );
}


// --- STYLESHEET (FINAL) ---
const styles = StyleSheet.create({
    mainContainer: { flex: 1, backgroundColor: COLORS.softGray }, 
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.softGray },
    loadingText: { marginTop: 10, fontSize: 16, color: COLORS.darkBlue },
    backButton: { marginTop: 20, padding: 10, backgroundColor: COLORS.primaryBlue, borderRadius: 8 },
    backButtonText: { color: COLORS.white, fontWeight: 'bold' },

    // Header Styles (Shape Enhanced)
    header: {
        paddingTop: 20,
        paddingBottom: 25, 
        paddingHorizontal: 20,
        alignItems: 'center',
        elevation: 5,
        borderBottomLeftRadius: 30, 
        borderBottomRightRadius: 30,
        overflow: 'hidden', 
    },
    // Society Name Split for Bold/Normal Text
    headerSocietyContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginTop: 5,
        marginBottom: 3,
    },
    headerSocietyText: {
        fontSize: 17, 
        fontWeight: '900', 
        color: COLORS.white, 
    },
    headerSocietyNameBold: {
        fontSize: 17, // Slightly bigger
        fontWeight: '900', // Bolded
        color: COLORS.white, // White color for emphasis
    },

    headerTitle: { 
        fontSize: 22, 
        fontWeight: '900', 
        color: COLORS.lightBlue, 
        textAlign: 'center',
        marginBottom: 10,
    },
    headerTimeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 25,
        borderWidth: 1,
        borderColor: COLORS.white, // **WHITE OUTLINE**
        backgroundColor: COLORS.darkBlue, 
    },
    headerTimeText: { 
        fontSize: 14, 
        color: COLORS.white, // **WHITE COLOR**
        marginLeft: 8,
        fontWeight: '600'
    },

    // Scroll View Styles
    scrollView: { flex: 1 },
    scrollContent: { padding: 20, paddingBottom: 100 },

    // Progress Bar Styles
    progressContainer: { 
        marginTop: 20, 
        marginBottom: 20, 
        alignItems: 'center' 
    },
    progressText: { fontSize: 16, fontWeight: 'bold', color: COLORS.darkBlue, marginBottom: 8 },
    progressBarBackground: { width: '100%', height: 10, backgroundColor: COLORS.white, borderRadius: 5, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.primaryBlue }, 
    progressBarFill: { height: '100%', backgroundColor: COLORS.primaryBlue, borderRadius: 5 },

    // Position Block Styles
    positionBlock: { marginBottom: 30, padding: 10, backgroundColor:'#B6D9EA', borderRadius: 15, elevation: 2, shadowColor: COLORS.primaryBlue, shadowOpacity: 0.1, shadowRadius: 5 },
    positionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: COLORS.softGray },
    positionTitleText: { fontSize: 20, fontWeight: 'bold', color: COLORS.darkBlue, marginLeft: 10 },
    noCandidatesText: { fontSize: 14, color: COLORS.error, textAlign: 'center', padding: 15 },

    // Candidate Card Styles
    candidateCardWrapper: { marginBottom: 10, borderRadius: 12, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3  , borderWidth:1,borderColor:COLORS.lightBlue},
    candidateCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
        minHeight: 90,
       
    },
    candidateCardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    candidateImage: { 
        width: 50, 
        height: 50, 
        borderRadius: 50, // CIRCULAR IMAGE
        marginRight: 15, 
        borderWidth: 2, 
        borderColor: COLORS.white // **WHITE IMAGE BORDER**
    },
    candidateInfo: { flex: 1 },
    candidateName: { fontSize: 16, fontWeight: 'bold' },
    candidateSlogan: { fontSize: 12, marginTop: 2, fontWeight: '500' },

    // Radio Button Styles
    radioContainer: { padding: 5 },
    radioCircle: { 
        width: 24, 
        height: 24, 
        borderRadius: 12, 
        borderWidth: 2, 
        borderColor: COLORS.primaryBlue, // Border uses primaryBlue
        alignItems: 'center', 
        justifyContent: 'center' 
    },
    radioCircleSelected: { borderColor: COLORS.white, backgroundColor: COLORS.primaryBlue }, // Selected background uses primaryBlue
    radioInnerCircle: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.white },

    // Submit Button Styles
    submitButtonGradientWrapperFull: {
        marginHorizontal: 0,
        marginVertical: 30,
        borderRadius: 28, // **BUTTON BORDER RADIUS 8**
        overflow: 'hidden', 
        elevation: 5,
        height: 60,
    },
    submitButtonFull: {
        flex: 1, 
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
    },
    submitButtonDisabled: {
        // When disabled, the color dulls by showing a semi-transparent primaryBlue overlay
        backgroundColor: COLORS.darkBlue, 
        opacity: 0.7, 
    },
    submitButtonText: { fontSize: 18, fontWeight: 'bold' },

    // Confetti Modal Styles (omitted for brevity)
    confettiContainer: { 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: COLORS.overlay,
    },
    confetti: { position: 'absolute', borderRadius: 50 },
    confettiContent: {
        padding: 30,
        backgroundColor:  COLORS.darkBlue,
        borderRadius: 20,
        alignItems: 'center',
        width: '85%',
        borderWidth: 2,
        borderColor: COLORS.white,
    },
    confettiTitle: { 
        fontSize: 22, 
        fontWeight: 'bold', 
        color: COLORS.white, 
        marginTop: 20, 
        textAlign: 'center' 
    },
    confettiSubtitle: { 
        fontSize: 14, 
        color: COLORS.lightBlue, // Using lightBlue
        marginTop: 10, 
        marginBottom: 30, 
        textAlign: 'center' 
    },
    confettiButton: {
        backgroundColor: COLORS.lightBlue,
        paddingVertical: 12,
        paddingHorizontal: 25,
        borderRadius: 10,
    },
    confettiButtonText: {
        color: COLORS.darkBlue,
        fontWeight: 'bold',
        fontSize: 16,
    },
    // Loading Styles (omitted for brevity)
    loadingOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: COLORS.darkBlue,
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 10,
    },
    voteBoxWrapper: {
        width: 150,
        height: 150,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    voteBox: {
        width: 120,
        height: 120,
        position: 'absolute',
        borderRadius: 15,
        backgroundColor: COLORS.primaryBlue,
        alignItems: 'center',
        justifyContent: 'center',
    },
    voteBoxSlot: {
        position: 'absolute',
        top: 0,
        width: 40,
        height: 10,
        backgroundColor: COLORS.darkBlue,
        borderRadius: 5,
    },
    votingHand: {
        width: 40,
        height: 40,
        position: 'absolute',
        top: 0,
        right: 40,
        backgroundColor: COLORS.white,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loadingTextOverlay: {
        fontSize: 18,
        color: COLORS.white,
        fontWeight: 'bold',
    },
});