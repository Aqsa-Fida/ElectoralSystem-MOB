import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View
} from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { db } from "../../firebase/config";

const { width } = Dimensions.get("window");

// --- 1. STRICT COLOR PALETTE (No Yellow) ---
const COLORS = {
    darkBlue: '#0A1833',
    cardBg: '#112240',      
    primaryBlue: '#007BA7',
    lightBlue: '#C6E5FF',
    highlight: '#00D4FF',   // Cyan (Winner)
    purpleAccent: '#7B61FF', 
    white: '#FFFFFF',       // Used for Ties/Text
    danger: '#FF4444',      // Only for 'Ended' badge if needed, or can use white
    gridLine: 'rgba(255,255,255,0.1)',
};

// --- HELPER COMPONENTS ---

// 2. HEADER STATS (Blue/White Theme)
const HeaderStats = ({ status, positionsCount, candidateCount }) => (
    <View style={styles.statsGrid}>
        <View style={styles.statBox}>
            <Text style={styles.statLabel}>STATUS</Text>
            <View style={[styles.statusBadge, { borderColor: status === 'Ended' ? COLORS.white : COLORS.highlight }]}>
                <Text style={[styles.statusText, { color: status === 'Ended' ? COLORS.white : COLORS.highlight }]}>
                    {status ? status.toUpperCase() : "LOADING"}
                </Text>
            </View>
        </View>
        <View style={styles.verticalLine} />
        <View style={styles.statBox}>
            <Text style={styles.statLabel}>POSITIONS</Text>
            <Text style={styles.statNumber}>{positionsCount}</Text>
        </View>
        <View style={styles.verticalLine} />
        <View style={styles.statBox}>
            <Text style={styles.statLabel}>CANDIDATES</Text>
            <Text style={styles.statNumber}>{candidateCount}</Text>
        </View>
    </View>
);

// 3. HERO GAUGE
const ElectionProgressGauge = ({ totalVotes, totalVoters }) => {
    const percent = totalVoters > 0 ? (totalVotes / totalVoters) * 100 : 0;
    const radius = 65;
    const strokeWidth = 10;
    const arcLength = Math.PI * radius; 
    const strokeDashoffset = arcLength * (1 - percent / 100);

    return (
        <View style={styles.heroContainer}>
            <View style={{ alignItems: 'center', height: 75, overflow: 'hidden' }}>
                <Svg height="150" width="160" viewBox="0 0 160 150">
                    <G rotation="-180" origin="80, 75">
                        <Circle cx="80" cy="75" r={radius} stroke={COLORS.cardBg} strokeWidth={strokeWidth} fill="none" strokeDasharray={arcLength} strokeLinecap="round" />
                        <Circle 
                            cx="80" cy="75" r={radius} 
                            stroke={COLORS.highlight} 
                            strokeWidth={strokeWidth} 
                            fill="none" 
                            strokeDasharray={arcLength} 
                            strokeDashoffset={strokeDashoffset} 
                            strokeLinecap="round" 
                        />
                    </G>
                </Svg>
                <View style={styles.heroTextContainer}>
                    <Text style={styles.heroPercent}>{percent.toFixed(1)}%</Text>
                    <Text style={styles.heroLabel}>Turnout</Text>
                </View>
            </View>
            <Text style={styles.totalBallotsText}>{totalVotes} BALLOTS CAST</Text>
        </View>
    );
};

// 4. VERTICAL ACTIVITY CHART (Restored)
const ActivityTrendChart = ({ voteTimestamps }) => {
    const buckets = useMemo(() => {
        const hours = new Array(12).fill(0);
        const now = new Date();
        voteTimestamps.forEach(ts => {
            if (!ts) return;
            const date = ts.toDate();
            const diffHours = Math.floor((now - date) / (1000 * 60 * 60));
            if (diffHours >= 0 && diffHours < 12) {
                hours[11 - diffHours] += 1;
            }
        });
        return hours;
    }, [voteTimestamps]);

    const maxVal = Math.max(...buckets, 1);

    return (
        <View style={styles.chartCard}>
            <View style={styles.chartHeaderRow}>
                <Text style={styles.chartTitle}>Voting Activity (Last 12h)</Text>
                <View style={styles.liveBadge}><Text style={styles.liveText}>LIVE</Text></View>
            </View>
            
            <View style={styles.graphContainer}>
                {buckets.map((val, index) => (
                    <View key={index} style={styles.barColumn}>
                        <View 
                            style={[
                                styles.graphBar, 
                                { 
                                    height: `${Math.max((val / maxVal) * 100, 5)}%`, 
                                    backgroundColor: index === buckets.length - 1 ? COLORS.highlight : COLORS.primaryBlue,
                                    opacity: 0.6 + (val/maxVal)*0.4
                                }
                            ]} 
                        />
                    </View>
                ))}
            </View>
            <View style={styles.xAxis}>
                <Text style={styles.axisLabel}>12h Ago</Text>
                <Text style={styles.axisLabel}>Now</Text>
            </View>
        </View>
    );
};

// 5. HORIZONTAL OVERALL SHARE (Restored)
const DistributionChart = ({ results }) => {
    let allCandidates = [];
    results.forEach(pos => pos.candidates.forEach(can => allCandidates.push(can)));
    allCandidates.sort((a, b) => b.votes - a.votes);
    
    const top3 = allCandidates.slice(0, 3);
    const othersCount = allCandidates.slice(3).reduce((sum, c) => sum + c.votes, 0);
    const total = allCandidates.reduce((sum, c) => sum + c.votes, 0);

    const data = [
        ...top3.map((c, i) => ({ 
            label: c.name.split(' ')[0], 
            value: c.votes, 
            color: [COLORS.highlight, COLORS.purpleAccent, COLORS.white][i] 
        })),
        { label: 'Others', value: othersCount, color: COLORS.primaryBlue }
    ].filter(d => d.value > 0);

    return (
        <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>Overall Vote Share</Text>
            <View style={styles.linearPieContainer}>
                {data.map((item, index) => {
                    const widthPercent = total > 0 ? (item.value / total) * 100 : 0;
                    return (
                        <View key={index} style={{ width: `${widthPercent}%`, height: '100%', backgroundColor: item.color }} />
                    );
                })}
            </View>
            <View style={styles.legendContainer}>
                {data.map((item, index) => (
                    <View key={index} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                        <Text style={styles.legendText}>
                            {item.label} ({total > 0 ? ((item.value/total)*100).toFixed(0) : 0}%)
                        </Text>
                    </View>
                ))}
            </View>
        </View>
    );
};

// 6. RESULT BANNER (White for Ties, Cyan for Winners)
const ResultBanner = ({ position, candidates, isTie }) => {
    if (isTie) {
        return (
            <View style={[styles.resultCard, { borderColor: COLORS.white, backgroundColor: 'rgba(255, 255, 255, 0.05)' }]}>
                <View style={[styles.resultBadge, { backgroundColor: COLORS.white }]}>
                    <Text style={[styles.resultBadgeText, { color: COLORS.darkBlue }]}>⚠️ TIE RESULT</Text>
                </View>
                <Text style={styles.resultPosition}>{position}</Text>
                <View style={styles.tieRow}>
                    {candidates.map((c, i) => (
                        <Text key={i} style={styles.tieName}>
                            {c.name.split(' ')[0]} {i < candidates.length -1 ? '& ' : ''}
                        </Text>
                    ))}
                </View>
                <Text style={[styles.resultVotes, { color: COLORS.white }]}>{candidates[0].votes} Votes Each</Text>
            </View>
        );
    }

    return (
        <View style={[styles.resultCard, { borderColor: COLORS.highlight, backgroundColor: 'rgba(0, 212, 255, 0.08)' }]}>
            <View style={[styles.resultBadge, { backgroundColor: COLORS.highlight }]}>
                <Text style={styles.resultBadgeText}>🏆 DECLARED WINNER</Text>
            </View>
            <Text style={styles.resultPosition}>{position}</Text>
            <Text style={styles.winnerName}>{candidates[0].name}</Text>
            <Text style={styles.resultVotes}>{candidates[0].votes.toLocaleString()} Votes</Text>
        </View>
    );
};

// 7. ANIMATED ROW
const AnimatedRow = ({ candidate, percent, rank }) => {
    const widthAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(widthAnim, { toValue: percent, duration: 800, useNativeDriver: false, easing: Easing.out(Easing.exp) }).start();
    }, [percent]);

    const initials = candidate.name ? candidate.name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() : '??';

    return (
        <View style={styles.row}>
            <View style={styles.rankContainer}>
                <Text style={[styles.rankText, { color: rank === 1 ? COLORS.highlight : COLORS.primaryBlue }]}>#{rank}</Text>
                <View style={[styles.avatar, { borderColor: rank === 1 ? COLORS.highlight : 'transparent', borderWidth: rank === 1 ? 1 : 0 }]}>
                    <Text style={styles.avatarText}>{initials}</Text>
                </View>
            </View>
            <View style={{ flex: 1 }}>
                <View style={styles.rowInfo}>
                    <Text style={styles.rowName} numberOfLines={1}>{candidate.name}</Text>
                    <Text style={styles.rowPercent}>{percent.toFixed(1)}%</Text>
                </View>
                <View style={styles.progressBarBg}>
                    <Animated.View style={[styles.progressBarFill, { width: widthAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), backgroundColor: candidate.isWinner ? COLORS.highlight : COLORS.primaryBlue }]} />
                </View>
                <Text style={styles.voteCountSmall}>{candidate.votes} votes</Text>
            </View>
        </View>
    );
};

export default function ResultsScreen() {
    const [loading, setLoading] = useState(true);
    const [candidatesMap, setCandidatesMap] = useState({});
    const [totalVoters, setTotalVoters] = useState(0);
    const [electionData, setElectionData] = useState(null);
    const [electionResults, setElectionResults] = useState(null);
    const [recentVotes, setRecentVotes] = useState([]);
    const [refreshing, setRefreshing] = useState(false);

    // IMPROVED: Fetch Candidates using a robust mapping strategy
    const fetchMetadata = async () => {
        try {
            const candSnap = await getDocs(collection(db, "candidates"));
            const cMap = {};
            candSnap.docs.forEach(doc => {
                const data = doc.data();
                // Map by Document ID
                cMap[doc.id] = { id: doc.id, ...data };
                // Also map by 'userId' if it exists inside the doc (Common issue fix)
                if (data.userId) {
                    cMap[data.userId] = { id: doc.id, ...data };
                }
            });
            setCandidatesMap(cMap);

            const usersSnap = await getDocs(collection(db, "users")); 
            setTotalVoters(usersSnap.size);
        } catch (error) { console.error(error); }
    };

    useEffect(() => {
        fetchMetadata();
        const unsubResults = onSnapshot(collection(db, "results"), async (snap) => {
            if (snap.empty) { setLoading(false); return; }
            const latest = snap.docs[snap.docs.length - 1].data();
            const electionSnap = await getDoc(doc(db, "elections", latest.electionId));
            setElectionData(electionSnap.exists() ? { id: latest.electionId, ...electionSnap.data() } : null);
            setElectionResults(latest.results);
            setLoading(false);
        });

        const q = query(collection(db, "votes"), orderBy("timestamp", "desc"), limit(50));
        const unsubVotes = onSnapshot(q, (snap) => setRecentVotes(snap.docs.map(doc => doc.data().timestamp)));
        return () => { unsubResults(); unsubVotes(); };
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

            // --- STRATEGY 1: Handle 'allCandidates' Array (Primary) ---
            if (result.allCandidates && Array.isArray(result.allCandidates)) {
                candidates = result.allCandidates.map(c => {
                    const metadata = candidatesMap[c.candidateId] || {};
                    
                    return {
                        cid: c.candidateId,
                        // ✅ FIX: Spread metadata FIRST so we don't overwrite the real vote count
                        ...metadata, 
                        // Now set the specific values from the Results calculation
                        name: c.candidateName || metadata.name || metadata.fullName || 'Unknown',
                        votes: c.voteCount || 0, 
                    };
                });
                
                // Calculate total from the candidates array
                positionTotal = result.votes || candidates.reduce((sum, c) => sum + c.votes, 0);
            }
            // --- STRATEGY 2: Handle 'details' Map (Fallback) ---
            else if (result.details) {
                candidates = Object.entries(result.details).map(([cid, votes]) => {
                    const metadata = candidatesMap[cid] || {};
                    return { 
                        cid, 
                        // ✅ FIX: Spread metadata FIRST here too
                        ...metadata,
                        name: metadata.name || metadata.fullName || 'Unknown', 
                        votes: typeof votes === 'number' ? votes : 0,
                    };
                });
                positionTotal = Object.values(result.details).reduce((a, b) => a + b, 0);
            }

            // --- FINAL SORTING & WINNER LOGIC ---
            candidates.sort((a, b) => b.votes - a.votes);

            // Tie Detection
            const topVote = candidates.length > 0 ? candidates[0].votes : 0;
            const tiedCandidates = candidates.filter(c => c.votes === topVote && c.votes > 0);
            const isTie = tiedCandidates.length > 1;

            // Mark winner
            candidates.forEach(c => {
                c.isWinner = !isTie && c.votes === topVote && c.votes > 0;
            });

            return { position, candidates, total: positionTotal, isTie, tiedCandidates };
        });

        const totalUniqueBallots = Math.max(...resultsByPosition.map(p => p.total), 0);
        const totalCandidates = Object.keys(candidatesMap).length || resultsByPosition.reduce((acc, curr) => acc + curr.candidates.length, 0);

        return { 
            totalVotes: totalUniqueBallots, 
            isPublished: electionData.resultsPublished, 
            resultsByPosition,
            totalCandidates
        };
    }, [electionResults, electionData, candidatesMap]);

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.highlight} /></View>;
    if (!processedData || !processedData.isPublished) return (
        <View style={styles.center}><Text style={{color:'white'}}>Results Pending...</Text></View>
    );

    return (
        <ScrollView 
            style={styles.container} 
            contentContainerStyle={{ paddingBottom: 50 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.highlight}/>}
        >
            <View style={styles.header}>
                <Text style={styles.electionTitle}>{electionData.name}</Text>
                <Text style={styles.subHeader}>Official Results</Text>
            </View>

            {/* Stats Grid */}
            <HeaderStats 
                status={electionData.status || "Ended"} 
                positionsCount={processedData.resultsByPosition.length}
                candidateCount={processedData.totalCandidates}
            />

            {/* Gauge */}
            <ElectionProgressGauge totalVotes={processedData.totalVotes} totalVoters={totalVoters} />

            {/* Restored: Vertical Activity Chart */}
            <ActivityTrendChart voteTimestamps={recentVotes} />

            {/* Restored: Horizontal Distribution Chart */}
            <DistributionChart results={processedData.resultsByPosition} />

            <Text style={styles.sectionHeader}>Position Breakdown</Text>
            
            {processedData.resultsByPosition.map((item, index) => (
                <View key={index} style={styles.positionWrapper}>
                    {/* Winner OR Tie Banner */}
                    {item.candidates.length > 0 && item.candidates[0].votes > 0 && (
                        <ResultBanner 
                            position={item.position} 
                            candidates={item.isTie ? item.tiedCandidates : [item.candidates[0]]} 
                            isTie={item.isTie}
                        />
                    )}

                    <View style={styles.listContainer}>
                        <View style={styles.listHeaderRow}>
                            <Text style={styles.listTitle}>{item.position}</Text>
                            <Text style={styles.listTotalVotes}>{item.total} total votes</Text>
                        </View>
                        {item.candidates.map((cand, idx) => {
                             const percent = item.total > 0 ? (cand.votes / item.total) * 100 : 0;
                             return <AnimatedRow key={idx} candidate={cand} percent={percent} rank={idx + 1} />;
                        })}
                    </View>
                </View>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.darkBlue, padding: 15 },
    center: { flex: 1, backgroundColor: COLORS.darkBlue, justifyContent: 'center', alignItems: 'center' },
    
    header: { alignItems: 'center', marginVertical: 15 },
    electionTitle: { fontSize: 24, fontWeight: '800', color: COLORS.white, textAlign: 'center' },
    subHeader: { fontSize: 13, color: COLORS.highlight, letterSpacing: 2, textTransform: 'uppercase' },

    // Stats Grid
    statsGrid: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.cardBg, borderRadius: 12, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
    statBox: { alignItems: 'center', flex: 1 },
    statLabel: { color: COLORS.lightBlue, fontSize: 10, fontWeight: 'bold', marginBottom: 5 },
    statNumber: { color: COLORS.white, fontSize: 18, fontWeight: 'bold' },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
    statusText: { fontSize: 10, fontWeight: 'bold' },
    verticalLine: { width: 1, backgroundColor: COLORS.gridLine, height: '80%' },

    // Gauge
    heroContainer: { alignItems: 'center', marginBottom: 20 },
    heroTextContainer: { position: 'absolute', bottom: 0, alignItems: 'center' },
    heroPercent: { fontSize: 28, fontWeight: 'bold', color: COLORS.white },
    heroLabel: { fontSize: 10, color: COLORS.lightBlue, textTransform: 'uppercase' },
    totalBallotsText: { color: COLORS.highlight, fontSize: 14, fontWeight: 'bold', marginTop: 10, letterSpacing: 1 },

    // Chart
    chartCard: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
    chartHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    chartTitle: { color: COLORS.lightBlue, fontSize: 16, fontWeight: '600' },
    liveBadge: { backgroundColor: 'rgba(255, 255, 255, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: COLORS.white },
    liveText: { color: COLORS.white, fontSize: 10, fontWeight: 'bold' },
    
    // Vertical Graph
    graphContainer: { flexDirection: 'row', height: 120, alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 5 },
    barColumn: { width: '6%', height: '100%', justifyContent: 'flex-end' },
    graphBar: { width: '100%', borderRadius: 4 },
    xAxis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
    axisLabel: { color: COLORS.primaryBlue, fontSize: 12 },

    // Linear Pie Styles
    linearPieContainer: { height: 24, width: '100%', flexDirection: 'row', borderRadius: 12, overflow: 'hidden', marginVertical: 15 },
    legendContainer: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 5 },
    legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 15, marginBottom: 5 },
    legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 5 },
    legendText: { color: COLORS.white, fontSize: 12 },

    // Result Card
    resultCard: { borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 15, borderWidth: 1 },
    resultBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginBottom: 10 },
    resultBadgeText: { color: COLORS.darkBlue, fontWeight: 'bold', fontSize: 12 },
    resultPosition: { color: COLORS.lightBlue, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
    winnerName: { color: COLORS.white, fontSize: 22, fontWeight: 'bold', marginVertical: 5 },
    tieRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 5 },
    tieName: { color: COLORS.white, fontSize: 18, fontWeight: 'bold' },
    resultVotes: { color: COLORS.highlight, fontSize: 16, fontWeight: '600' },

    // List & Rows
    sectionHeader: { fontSize: 20, fontWeight: 'bold', color: COLORS.white, marginVertical: 15, paddingLeft: 5 },
    positionWrapper: { marginBottom: 30 },
    listContainer: { backgroundColor: COLORS.cardBg, borderRadius: 16, padding: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
    listHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', paddingBottom: 10 },
    listTitle: { color: COLORS.white, fontSize: 16, fontWeight: 'bold' },
    listTotalVotes: { color: COLORS.lightBlue, fontSize: 12 },
    row: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
    rankContainer: { alignItems: 'center', width: 40, marginRight: 10 },
    rankText: { fontSize: 12, fontWeight: 'bold', marginBottom: 4 },
    avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.darkBlue, justifyContent: 'center', alignItems: 'center' },
    avatarText: { color: COLORS.white, fontSize: 12, fontWeight: 'bold' },
    rowInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    rowName: { color: COLORS.white, fontSize: 14, fontWeight: '500', flex: 1, marginRight: 10 },
    rowPercent: { color: COLORS.lightBlue, fontSize: 14, fontWeight: 'bold' },
    progressBarBg: { height: 8, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    voteCountSmall: { color: 'rgba(255,255,255,0.4)', fontSize: 10, marginTop: 4, textAlign: 'right' },
});