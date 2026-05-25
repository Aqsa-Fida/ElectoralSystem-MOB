import { useRouter } from "expo-router";
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    Image,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { db } from "../../firebase/config";

// --- 1. STRICT COLOR PALETTE ---
const COLORS = {
    bg: '#0A1833',           // Deepest Blue
    card: '#112240',         // Card Surface
    primary: '#007BA7',      // Primary Blue
    highlight: '#00D4FF',    // Cyan (Winner/Accent)
    danger: '#FF4444',       // Rival Color
    white: '#FFFFFF',
    textMuted: '#8892b0',
    border: 'rgba(255,255,255,0.1)',
    avatarBg: '#FFFFFF',
};

const SCREEN_WIDTH = Dimensions.get('window').width;

// --- HELPER COMPONENTS ---

// 2. TURN-OUT GAUGE (Half-Circle)
const TurnoutGauge = React.memo(({ percentage }) => {
    const radius = 60;
    const strokeWidth = 12;
    const arcLength = Math.PI * radius; 
    const strokeDashoffset = arcLength - (percentage / 100) * arcLength;

    return (
        <View style={styles.gaugeCard}>
            <Text style={styles.cardTitle}>Voter Turnout</Text>
            <View style={{ alignItems: 'center', marginTop: 10, height: 80, overflow: 'hidden' }}>
                <Svg height="160" width="160" viewBox="0 0 160 160">
                    <G rotation="-90" origin="80, 80">
                        {/* Background Arc */}
                        <Circle cx="80" cy="80" r={radius} stroke={COLORS.bg} strokeWidth={strokeWidth} fill="none" />
                        {/* Progress Arc */}
                        <Circle 
                            cx="80" cy="80" r={radius} 
                            stroke={COLORS.highlight} 
                            strokeWidth={strokeWidth} 
                            fill="none" 
                            strokeDasharray={arcLength * 2} // Full circle hack
                            strokeDashoffset={arcLength} // Hide bottom half
                            strokeLinecap="round"
                        />
                        {/* Active Data Arc */}
                        <Circle 
                            cx="80" cy="80" r={radius} 
                            stroke={COLORS.primary} 
                            strokeWidth={strokeWidth} 
                            fill="none" 
                            strokeDasharray={arcLength} 
                            strokeDashoffset={strokeDashoffset} 
                            strokeLinecap="round" 
                        />
                    </G>
                </Svg>
                <View style={{ position: 'absolute', bottom: 0, alignItems: 'center' }}>
                    <Text style={styles.gaugeValue}>{percentage.toFixed(1)}%</Text>
                    <Text style={styles.gaugeLabel}>Participation</Text>
                </View>
            </View>
        </View>
    );
});

// 3. HIGHLIGHT METRIC CARD
const MetricCard = React.memo(({ label, value, icon }) => (
    <View style={styles.metricCard}>
        <View style={styles.metricIconBox}><Text style={{fontSize:18}}>{icon}</Text></View>
        <View>
            <Text style={styles.metricValue}>{value}</Text>
            <Text style={styles.metricLabel}>{label}</Text>
        </View>
    </View>
));

// 4. HEAD-TO-HEAD BAR (For Close Races)
const HeadToHeadBar = React.memo(({ c1, c2, total }) => {
    if (!c1 || !c2 || total === 0) return null;
    const p1 = (c1.votes / total) * 100;
    const p2 = (c2.votes / total) * 100;
    
    // Only show if top 2 have > 60% of total votes combined
    if (p1 + p2 < 50) return null;

    return (
        <View style={styles.h2hContainer}>
            <Text style={styles.h2hTitle}>⚔️ Head-to-Head</Text>
            <View style={styles.h2hBar}>
                <View style={{ flex: p1, backgroundColor: COLORS.highlight, height: '100%', borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }} />
                <View style={{ width: 2, backgroundColor: COLORS.bg }} />
                <View style={{ flex: p2, backgroundColor: COLORS.primary, height: '100%', borderTopRightRadius: 6, borderBottomRightRadius: 6 }} />
            </View>
            <View style={styles.h2hLabels}>
                <Text style={[styles.h2hName, { color: COLORS.highlight }]}>{c1.name.split(' ')[0]} ({p1.toFixed(0)}%)</Text>
                <Text style={[styles.h2hName, { color: COLORS.primary }]}>{c2.name.split(' ')[0]} ({p2.toFixed(0)}%)</Text>
            </View>
        </View>
    );
});

// 5. PREMIUM WINNER CARD
const WinnerCard = React.memo(({ candidate, position, onPress }) => (
    <TouchableOpacity style={styles.winnerCard} onPress={onPress}>
        <View style={styles.winnerHeader}>
            <Text style={styles.winnerPosText} numberOfLines={1}>{position}</Text>
        </View>

        <View style={styles.winnerAvatarWrapper}>
            {candidate.image ? (
                <Image source={{ uri: candidate.image }} style={styles.winnerImg} resizeMode="cover" />
            ) : (
                <View style={styles.winnerPlaceholder}><Text style={{fontSize:24}}>👤</Text></View>
            )}
            <View style={styles.winnerBadge}><Text style={{fontSize:10}}>👑</Text></View>
        </View>
        
        <Text style={styles.winnerName} numberOfLines={1}>{candidate.name}</Text>
        <Text style={styles.winnerVotes}>{candidate.votes.toLocaleString()} Votes</Text>
    </TouchableOpacity>
));

// 6. CANDIDATE ROW
const CandidateRow = React.memo(({ candidate, percent, rank, onPress }) => {
    const widthAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(widthAnim, { 
            toValue: percent, 
            duration: 1000, 
            useNativeDriver: false, 
            easing: Easing.out(Easing.exp) 
        }).start();
    }, [percent]);

    return (
        <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
            <View style={styles.rankBox}>
                {rank === 1 ? <Text style={{fontSize: 16}}>🥇</Text> : <Text style={styles.rankText}>#{rank}</Text>}
            </View>

            <View style={styles.rowAvatarContainer}>
                {candidate.image ? (
                    <Image source={{ uri: candidate.image }} style={styles.rowAvatar} />
                ) : (
                    <View style={styles.rowPlaceholder} />
                )}
            </View>

            <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.rowHeader}>
                    <Text style={styles.rowName} numberOfLines={1}>{candidate.name}</Text>
                    <Text style={styles.rowPercent}>{percent.toFixed(1)}%</Text>
                </View>
                
                <View style={styles.progressTrack}>
                    <Animated.View 
                        style={[
                            styles.progressFill, 
                            { 
                                width: widthAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), 
                                backgroundColor: rank === 1 ? COLORS.highlight : COLORS.primary 
                            }
                        ]} 
                    />
                </View>
                <Text style={styles.voteSub}>{candidate.votes} votes</Text>
            </View>
        </TouchableOpacity>
    );
});

// --- MAIN SCREEN ---
export default function ResultsScreen() {
    const router = useRouter(); 
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    
    // Data State
    const [candidatesMap, setCandidatesMap] = useState({});
    const [totalVoters, setTotalVoters] = useState(0);
    const [electionData, setElectionData] = useState(null);
    const [electionResults, setElectionResults] = useState(null);

    // Fetch Data
    const fetchMetadata = async () => {
        try {
            const candSnap = await getDocs(collection(db, "candidates"));
            const cMap = {};
            candSnap.docs.forEach(doc => {
                const data = doc.data();
                cMap[doc.id] = { id: doc.id, ...data };
                if (data.userId) cMap[data.userId] = { id: doc.id, ...data };
            });
            setCandidatesMap(cMap);

            const usersSnap = await getDocs(collection(db, "users")); 
            setTotalVoters(usersSnap.size);
        } catch (error) { console.error("Metadata Error:", error); }
    };

    useEffect(() => {
        fetchMetadata();
        const qResults = query(collection(db, "results"), orderBy("calculatedAt", "desc"), limit(1));
        const unsubResults = onSnapshot(qResults, async (snap) => {
            if (snap.empty) { setLoading(false); setElectionData(null); return; }
            
            const latest = snap.docs[0].data();
            const electionSnap = await getDoc(doc(db, "elections", latest.electionId));
            
            setElectionData(electionSnap.exists() ? { id: latest.electionId, ...electionSnap.data() } : null);
            setElectionResults(latest.results);
            setLoading(false);
        });
        return () => unsubResults();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchMetadata();
        setRefreshing(false);
    };

    const processedData = useMemo(() => {
        if (!electionResults || !electionData) return null;

        const positions = Object.keys(electionResults);
        const resultsByPosition = positions.map(position => {
            const result = electionResults[position];
            let candidates = [];
            let positionTotal = 0;

            if (result.allCandidates && Array.isArray(result.allCandidates)) {
                candidates = result.allCandidates.map(c => {
                    const metadata = candidatesMap[c.candidateId] || {};
                    return {
                        ...c,
                        id: c.candidateId, 
                        ...metadata, 
                        image: metadata.image || metadata.imageUrl || null, 
                        name: metadata.name || metadata.fullName || c.candidateName || 'Unknown',
                        votes: c.voteCount || 0, 
                    };
                });
                positionTotal = result.votes || candidates.reduce((sum, c) => sum + c.votes, 0);
            }

            candidates.sort((a, b) => b.votes - a.votes);
            return { position, candidates, total: positionTotal };
        });

        const allWinners = resultsByPosition
            .map(p => ({ ...p.candidates[0], position: p.position }))
            .filter(c => c && c.votes > 0);
        
        const totalUniqueBallots = Math.max(...resultsByPosition.map(p => p.total), 0);
        
        // Calculate Top Candidate
        let topCandidate = { name: "N/A", votes: 0 };
        resultsByPosition.forEach(p => {
            if(p.candidates[0] && p.candidates[0].votes > topCandidate.votes) {
                topCandidate = p.candidates[0];
            }
        });

        return { 
            totalVotes: totalUniqueBallots, 
            isPublished: electionData.resultsPublished, 
            resultsByPosition,
            allWinners,
            topCandidate
        };
    }, [electionResults, electionData, candidatesMap]);

    const navigateToProfile = (candidate) => {
        router.push({
            pathname: "/candidateProfile",
           params: { 
    id: candidate.id,
    name: candidate.name,
    position: candidate.position,
    image: candidate.image, 
    slogan: candidate.slogan,
    description: candidate.description,
    manifesto: candidate.manifesto,
    bio: candidate.bio || "No bio available",
    department: candidate.department,
    semester: candidate.semester,
    society: candidate.society,
    videos: JSON.stringify(candidate.videos || []),
    presentations: JSON.stringify(candidate.presentations || []),
    brochures: JSON.stringify(candidate.brochures || [])
}
        });
    };

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.highlight} /></View>;
    if (!processedData || !processedData.isPublished) return (
        <View style={styles.center}><Text style={{color: COLORS.white}}>Waiting for results...</Text></View>
    );

    const turnoutPercent = totalVoters > 0 ? (processedData.totalVotes / totalVoters) * 100 : 0;

    return (
        <ScrollView 
            style={styles.container} 
            contentContainerStyle={{ paddingBottom: 60 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.highlight}/>}
        >
            <View style={styles.header}>
                <Text style={styles.electionTitle}>{electionData.name}</Text>
                <Text style={styles.subHeader}>OFFICIAL ELECTION RESULTS</Text>
            </View>

            {/* 1. TOP STATS ROW */}
            <View style={styles.topStatsRow}>
                <TurnoutGauge percentage={turnoutPercent} />
                
                <View style={{ flex: 1, marginLeft: 15, justifyContent: 'space-between' }}>
                    <MetricCard label="Total Ballots" value={processedData.totalVotes} icon="🗳️" />
                    <MetricCard label="Top Vote Getter" value={processedData.topCandidate.votes} icon="🔥" />
                </View>
            </View>

            {/* 2. WINNERS CAROUSEL */}
            <View style={styles.sectionContainer}>
                <Text style={styles.sectionTitle}>🏆 Elected Officials</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 5, paddingRight: 20 }}>
                    {processedData.allWinners.map((winner) => (
                        <WinnerCard 
                            key={winner.id} 
                            candidate={winner} 
                            position={winner.position}
                            onPress={() => navigateToProfile(winner)}
                        />
                    ))}
                </ScrollView>
            </View>

            {/* 3. DETAILED BREAKDOWN */}
            <Text style={[styles.sectionTitle, { marginTop: 25 }]}>📊 Detailed Breakdown</Text>
            
            {processedData.resultsByPosition.map((item) => (
                <View key={item.position} style={styles.positionWrapper}>
                    <View style={styles.posHeader}>
                        <Text style={styles.posTitle}>{item.position}</Text>
                        <Text style={styles.posTotal}>{item.total} Votes</Text>
                    </View>

                    <View style={styles.posBody}>
                        {/* HEAD TO HEAD BAR (If competitive) */}
                        {item.candidates.length >= 2 && (
                            <HeadToHeadBar c1={item.candidates[0]} c2={item.candidates[1]} total={item.total} />
                        )}

                        {item.candidates.map((cand, idx) => {
                             const percent = item.total > 0 ? (cand.votes / item.total) * 100 : 0;
                             return (
                                <CandidateRow 
                                    key={cand.id} 
                                    candidate={cand} 
                                    percent={percent} 
                                    rank={idx + 1}
                                    onPress={() => navigateToProfile(cand)}
                                />
                             );
                        })}
                    </View>
                </View>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.bg, padding: 20 },
    center: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' },
    
    header: { alignItems: 'center', marginBottom: 25, marginTop: 10 },
    electionTitle: { fontSize: 24, fontWeight: '800', color: COLORS.white, textAlign: 'center', letterSpacing: 0.5 },
    subHeader: { fontSize: 11, color: COLORS.highlight, letterSpacing: 2, marginTop: 6, fontWeight: '700' },

    // TOP STATS
    topStatsRow: { flexDirection: 'row', height: 130, marginBottom: 30 },
    gaugeCard: { 
        width: 140, backgroundColor: COLORS.card, borderRadius: 16, 
        padding: 10, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: COLORS.border 
    },
    cardTitle: { color: COLORS.white, fontSize: 12, fontWeight: 'bold', marginBottom: 5 },
    gaugeValue: { color: COLORS.white, fontSize: 22, fontWeight: 'bold' },
    gaugeLabel: { color: COLORS.textMuted, fontSize: 10 },
    
    metricCard: { 
        flex: 1, backgroundColor: COLORS.card, borderRadius: 12, 
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15,
        borderWidth: 1, borderColor: COLORS.border, marginBottom: 10
    },
    metricIconBox: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,123,167,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    metricValue: { color: COLORS.white, fontSize: 18, fontWeight: 'bold' },
    metricLabel: { color: COLORS.textMuted, fontSize: 11 },

    // SECTIONS
    sectionContainer: { marginBottom: 15 },
    sectionTitle: { color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginBottom: 15, paddingLeft: 5 },

    // WINNER CARD
    winnerCard: { 
        backgroundColor: COLORS.card, width: 140, borderRadius: 20, 
        paddingVertical: 15, alignItems: 'center', marginRight: 15, 
        borderWidth: 1, borderColor: COLORS.highlight, shadowColor: COLORS.highlight, shadowOpacity: 0.1, shadowRadius: 10
    },
    winnerHeader: { backgroundColor: COLORS.primary, width: '100%', paddingVertical: 5, position: 'absolute', top: 0, borderTopLeftRadius: 19, borderTopRightRadius: 19, alignItems: 'center' },
    winnerPosText: { color: COLORS.white, fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' },
    winnerAvatarWrapper: { 
        width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.avatarBg, 
        justifyContent: 'center', alignItems: 'center', marginTop: 20, marginBottom: 10,
        borderWidth: 3, borderColor: COLORS.highlight 
    },
    winnerImg: { width: '100%', height: '100%', borderRadius: 32 },
    winnerPlaceholder: { opacity: 0.5 },
    winnerBadge: { position: 'absolute', bottom: -5, right: -5, backgroundColor: COLORS.card, borderRadius: 10, padding: 2 },
    winnerName: { color: COLORS.white, fontWeight: 'bold', fontSize: 14, textAlign: 'center', marginBottom: 2 },
    winnerVotes: { color: COLORS.highlight, fontSize: 12, fontWeight: '600' },

    // BREAKDOWN
    positionWrapper: { marginBottom: 25 },
    posHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems:'flex-end', marginBottom: 10, paddingHorizontal: 5 },
    posTitle: { color: COLORS.white, fontSize: 17, fontWeight: 'bold' },
    posTotal: { color: COLORS.textMuted, fontSize: 12 },
    posBody: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border },

    // HEAD TO HEAD
    h2hContainer: { marginBottom: 20 },
    h2hTitle: { color: COLORS.textMuted, fontSize: 10, fontWeight: 'bold', marginBottom: 6, textTransform: 'uppercase' },
    h2hBar: { height: 8, flexDirection: 'row', borderRadius: 4, overflow: 'hidden', backgroundColor: COLORS.bg },
    h2hLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    h2hName: { fontSize: 10, fontWeight: 'bold' },

    // ROW
    row: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
    rankBox: { width: 28, alignItems: 'center', marginRight: 10 },
    rankText: { color: COLORS.textMuted, fontWeight: 'bold' },
    rowAvatarContainer: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.avatarBg, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
    rowAvatar: { width: '100%', height: '100%', borderRadius: 21 },
    rowPlaceholder: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#ccc' },
    rowHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    rowName: { color: COLORS.white, fontSize: 14, fontWeight: '500', flex: 1, marginRight: 10 },
    rowPercent: { color: COLORS.highlight, fontSize: 12, fontWeight: 'bold' },
    progressTrack: { height: 6, backgroundColor: COLORS.bg, borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3 },
    voteSub: { color: COLORS.textMuted, fontSize: 10, marginTop: 4, textAlign: 'right' },
});