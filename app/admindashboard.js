import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, Timestamp, updateDoc, where } from "firebase/firestore";
import * as Papa from "papaparse";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Animated, FlatList, Modal, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { auth, db } from "../firebase/config";

// --- MANDATORY DEFAULT POSITIONS ---
const SOCIETY_POSITIONS = [
    'President',
    'Vice president',
    'Secretary',
    'General Secretary',
    'Treasurer',
];

// --- ENHANCED COLOR PALETTE USING YOUR SPECIFIED COLORS ---
const COLORS = {
    primary: '#0A1833',       // Dark Blue
    secondary: '#007BA7',     // Teal
    primaryGradient: ['#0A1833', '#1A2B4A'],
    secondaryGradient: ['#007BA7', '#00A8E8'],
    accentGradient: ['#007BA7', '#0A1833'],
    lightBlue: '#C6E5FF',
    white: '#FFFFFF',
    softGray: '#F8FAFC',
    borderGray: '#E5E9F0',
    textGray: '#64748B',
    success: '#10B981',
    successLight: '#34D399',
    danger: '#EF4444',
    warning: '#F59E0B',
    overlay: 'rgba(10, 24, 51, 0.85)',
    cardShadow: 'rgba(0, 123, 167, 0.1)',
    accent: '#6366F1',
};

// Enhanced Gradient StyledButton with border radius
const StyledButton = ({ title, onPress, color = COLORS.secondary, gradient, iconName, disabled = false, size = 'medium', style: customStyle }) => {
    const [scaleAnim] = useState(new Animated.Value(1));
    
    const handlePressIn = () => {
        Animated.spring(scaleAnim, { 
            toValue: 0.95, 
            useNativeDriver: true,
            damping: 15,
            stiffness: 150 
        }).start();
    };
    
    const handlePressOut = () => {
        Animated.spring(scaleAnim, { 
            toValue: 1, 
            useNativeDriver: true,
            damping: 15,
            stiffness: 150 
        }).start();
    };

    const buttonContent = (
        <View style={styles.buttonContent}>
            {iconName && <Ionicons name={iconName} size={size === 'small' ? 16 : 20} color={COLORS.white} style={styles.buttonIcon} />}
            <Text style={[
                size === 'small' ? styles.styledButtonTextSmall : styles.styledButtonText,
                { color: gradient ? COLORS.white : COLORS.white }
            ]}>
                {title}
            </Text>
        </View>
    );

    return (
        <Animated.View style={[
            { transform: [{ scale: scaleAnim }] },
            customStyle
        ]}>
            <TouchableOpacity 
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={disabled}
                activeOpacity={0.85}
                style={[
                    size === 'small' ? styles.styledButtonSmall : styles.styledButton,
                    { opacity: disabled ? 0.6 : 1 },
                    gradient && { overflow: 'hidden' }
                ]}
            >
                {gradient ? (
                    <LinearGradient
                        colors={gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.gradientBackground}
                    >
                        {buttonContent}
                    </LinearGradient>
                ) : (
                    buttonContent
                )}
            </TouchableOpacity>
        </Animated.View>
    );
};

// Enhanced StatCard with your colors
const StatCard = ({ icon, number, label, detail, color = COLORS.secondary, gradient }) => {
    const [fadeAnim] = useState(new Animated.Value(0));
    const [rotateAnim] = useState(new Animated.Value(0));
    
    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.spring(rotateAnim, {
                toValue: 1,
                friction: 3,
                tension: 40,
                useNativeDriver: true,
            })
        ]).start();
    }, []);

    const rotateInterpolate = rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg']
    });

    return (
        <Animated.View style={[
            styles.statCardContainer,
            { opacity: fadeAnim }
        ]}>
            <View style={styles.statCard}>
                {gradient ? (
                    <LinearGradient
                        colors={gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.cardGradient}
                    />
                ) : null}
                
                <View style={styles.statCardContent}>
                    <Animated.View style={[
                        styles.cardIconContainer,
                        { 
                            backgroundColor: color + '15',
                            transform: [{ rotate: rotateInterpolate }]
                        }
                    ]}>
                        <Ionicons name={icon} size={28} color={color} />
                    </Animated.View>
                    
                    <View style={styles.statTextContainer}>
                        <Text style={styles.cardNumber}>{number}</Text>
                        <Text style={styles.cardLabel}>{label}</Text>
                        {detail && (
                            <View style={styles.detailContainer}>
                                <View style={[styles.detailDot, { backgroundColor: color }]} />
                                <Text style={styles.cardDetail}>{detail}</Text>
                            </View>
                        )}
                    </View>
                </View>
                
                {/* Decorative elements */}
                <View style={styles.cardDecoration}>
                    <View style={[styles.decorationCircle, { backgroundColor: color + '20' }]} />
                    <View style={[styles.decorationCircle, { 
                        backgroundColor: color + '10',
                        position: 'absolute',
                        right: -10,
                        bottom: -10
                    }]} />
                </View>
            </View>
        </Animated.View>
    );
};

// Enhanced Section Header Component
const SectionHeader = ({ title, subtitle, action, actionText }) => (
    <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleContainer}>
            <View style={styles.sectionTitleLine} />
            <View>
                <Text style={styles.sectionTitle}>{title}</Text>
                {subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
            </View>
        </View>
        {action && (
            <TouchableOpacity 
                style={styles.viewAllButton}
                onPress={action}
            >
                <Text style={styles.viewAllText}>{actionText}</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.secondary} />
            </TouchableOpacity>
        )}
    </View>
);

export default function AdminDashboard() {
    // --- STATE MANAGEMENT ---
    const [activeTab, setActiveTab] = useState("Dashboard");
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);
    const [stats, setStats] = useState({ totalUsers: 0, totalCandidates: 0, pendingApplications: 0, activeElections: 0 });
    const [users, setUsers] = useState([]);
    const [candidateApplications, setCandidateApplications] = useState([]);
    const [elections, setElections] = useState([]);
    const [announcements, setAnnouncements] = useState([]);
    const [votes, setVotes] = useState([]);
    const [candidates, setCandidates] = useState([]);
    const [results, setResults] = useState([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [modalType, setModalType] = useState("");
    const [formData, setFormData] = useState({});
    const [selectedItem, setSelectedItem] = useState(null);
    const [showDatePicker, setShowDatePicker] = useState({ start: false, end: false });

    // --- DATA LOADING & SUBSCRIPTIONS ---
    useEffect(() => {
        loadData();
        checkAndAutoEndElections();
        const intervalId = setInterval(checkAndAutoEndElections, 60000);
        
        const unsubUsers = onSnapshot(collection(db, "users"), (snap) => 
            setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubApps = onSnapshot(collection(db, "candidateApplications"), (snap) => 
            setCandidateApplications(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubElections = onSnapshot(collection(db, "elections"), (snap) => 
            setElections(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubAnnouncements = onSnapshot(collection(db, "announcements"), (snap) => 
            setAnnouncements(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubVotes = onSnapshot(collection(db, "votes"), (snap) => 
            setVotes(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubCands = onSnapshot(collection(db, "candidates"), (snap) => 
            setCandidates(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        const unsubResults = onSnapshot(collection(db, "results"), (snap) => 
            setResults(snap.docs.map(d => ({ id: d.id, ...d.data() })))
        );
        
        return () => { 
            unsubUsers(); unsubApps(); unsubElections(); unsubAnnouncements(); 
            unsubVotes(); unsubCands(); unsubResults(); clearInterval(intervalId);
        };
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const usersSnap = await getDocs(collection(db, "users"));
            const appsSnap = await getDocs(collection(db, "candidateApplications"));
            const electionsSnap = await getDocs(collection(db, "elections"));
            const totalCandidatesSnap = await getDocs(query(collection(db, "users"), where("role", "==", "candidate")));
            
            setStats({
                totalUsers: usersSnap.size,
                pendingApplications: appsSnap.size,
                totalCandidates: totalCandidatesSnap.size,
                activeElections: electionsSnap.docs.filter(e => e.data().status === 'active').length,
            });
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    };

    const handleFormChange = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));
    
    const openModal = (type, item = null) => {
        setModalType(type);
        setSelectedItem(item);
        
        const initialData = item ? { 
            ...item, 
            startDate: item.startDate?.toDate ? item.startDate.toDate() : (item.startDate instanceof Date ? item.startDate : null),
            endDate: item.endDate?.toDate ? item.endDate.toDate() : (item.endDate instanceof Date ? item.endDate : null),
            positions: item.positions ? item.positions.join(', ') : '',
            title: item.title || '',
            message: item.message || '',
        } : {};
        setFormData(initialData);
        setModalVisible(true);
    };
    
    const closeModal = () => {
        setModalVisible(false);
        setFormData({});
        setSelectedItem(null);
        setShowDatePicker({ start: false, end: false });
    };
    
    const findUserById = (userId) => users.find(u => u.id === userId) || {};
    
    const findUserByCandidateId = (candidateId) => {
        return findUserById(candidateId);
    };
    
    const findUserByApplicationId = (applicationId) => {
        const application = candidateApplications.find(a => a.id === applicationId);
        const userId = application?.uid; 
        return findUserById(userId); 
    };
    
    const viewCandidateProfile = (item) => {
        const userProfile = findUserById(item.id); 
        openModal("viewCandidate", { ...item, userProfile });
    };
    
    const viewApplicationDetails = (item) => {
        const userProfile = findUserById(item.uid);
        openModal("viewApplication", { 
            ...item, 
            userProfile, 
            position: item.position,
            description: item.manifesto || item.bio,
            image: item.photoUri,
            id: item.id 
        });
    };
    
    const checkAndAutoEndElections = async () => {
        const now = new Date();
        const electionsSnap = await getDocs(collection(db, "elections"));
        const latestElections = electionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const electionsToUpdate = latestElections.filter(
            e => e.status === 'active' && 
            e.endDate && 
            (e.endDate.toDate ? e.endDate.toDate() : e.endDate) < now
        );
        
        for (const election of electionsToUpdate) {
            console.log(`Auto-ending election: ${election.name}`);
            await updateDoc(doc(db, "elections", election.id), { 
                status: "ended",
                endReason: "Auto-ended by date"
            });
        }
    };

    // --- 1. USER MANAGEMENT ---
    const createUser = async () => {
        try {
            if (!formData.username || !formData.email) {
                Alert.alert("Error", "Username and email are required");
                return;
            }
            const newUserRef = doc(collection(db, "users"));
            await setDoc(newUserRef, {
                username: formData.username,
                email: formData.email,
                role: formData.role || "voter",
                createdAt: Timestamp.now(),
                active: true,
                uid: newUserRef.id,
            });
            Alert.alert("Success", "User created!");
            closeModal();
        } catch (err) { 
            Alert.alert("Error", err.message); 
        }
    };
    
    const bulkImportUsers = async () => {
        try {
            setImporting(true);
            
            const result = await DocumentPicker.getDocumentAsync({
                type: 'text/csv',
                copyToCacheDirectory: true,
            });
            if (result.type === 'success') {
                const csvContent = await FileSystem.readAsStringAsync(result.uri);
                
                const parsed = Papa.parse(csvContent, {
                    header: true,
                    skipEmptyLines: true,
                    transformHeader: (header) => header.trim().toLowerCase(),
                });
                if (parsed.errors && parsed.errors.length > 0) {
                    Alert.alert("CSV Parsing Error", parsed.errors[0].message);
                    return;
                }
                const usersData = parsed.data;
                
                if (usersData.length === 0) {
                    Alert.alert("Empty File", "The CSV file appears to be empty.");
                    return;
                }
                const firstRow = usersData[0];
                const requiredColumns = ['username', 'email'];
                const missingColumns = requiredColumns.filter(col => !firstRow.hasOwnProperty(col));
                
                if (missingColumns.length > 0) {
                    Alert.alert(
                        "Missing Columns", 
                        `CSV must contain these columns: ${requiredColumns.join(', ')}\nMissing: ${missingColumns.join(', ')}`
                    );
                    return;
                }
                Alert.alert(
                    "Confirm Import",
                    `Found ${usersData.length} users to import.\n\nFirst user: ${usersData[0].username} (${usersData[0].email})`,
                    [
                        { text: "Cancel", style: "cancel" },
                        { 
                            text: "Import", 
                            onPress: async () => {
                                try {
                                    let successCount = 0;
                                    let errorCount = 0;
                                    const errors = [];
                                    for (let i = 0; i < usersData.length; i++) {
                                        const row = usersData[i];
                                        
                                        try {
                                            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                                            if (!emailRegex.test(row.email)) {
                                                throw new Error(`Invalid email format: ${row.email}`);
                                            }
                                            const existingUserQuery = query(
                                                collection(db, "users"), 
                                                where("email", "==", row.email.trim().toLowerCase())
                                            );
                                            const existingUserSnap = await getDocs(existingUserQuery);
                                            
                                            if (!existingUserSnap.empty) {
                                                errors.push(`Row ${i + 1}: User with email ${row.email} already exists`);
                                                errorCount++;
                                                continue;
                                            }
                                            const newUserRef = doc(collection(db, "users"));
                                            await setDoc(newUserRef, {
                                                username: row.username.trim(),
                                                email: row.email.trim().toLowerCase(),
                                                role: (row.role || "voter").trim().toLowerCase(),
                                                department: row.department || "",
                                                regNo: row.regno || row.regNo || "",
                                                createdAt: Timestamp.now(),
                                                active: true,
                                                uid: newUserRef.id,
                                            });
                                            
                                            successCount++;
                                            
                                        } catch (rowError) {
                                            errors.push(`Row ${i + 1}: ${rowError.message}`);
                                            errorCount++;
                                        }
                                    }
                                    let resultMessage = `Import completed!\n\nSuccess: ${successCount}\nFailed: ${errorCount}`;
                                    
                                    if (errors.length > 0) {
                                        resultMessage += `\n\nErrors:\n${errors.slice(0, 3).join('\n')}`;
                                        if (errors.length > 3) {
                                            resultMessage += `\n...and ${errors.length - 3} more errors`;
                                        }
                                    }
                                    
                                    Alert.alert("Import Results", resultMessage);
                                    loadData();
                                    
                                } catch (batchError) {
                                    console.error("Batch import error:", batchError);
                                    Alert.alert("Import Error", "Failed to import users: " + batchError.message);
                                }
                            }
                        }
                    ]
                );
            } else {
                Alert.alert("Import Cancelled", "No file was selected.");
            }
        } catch (err) {
            console.error("Bulk import error:", err);
            Alert.alert("Error", "Failed to import users: " + err.message);
        } finally {
            setImporting(false);
        }
    };
    
    const toggleUserActive = async (userId, active) => {
        await updateDoc(doc(db, "users", userId), { active });
    };
    
    const deleteUser = async (userId) => {
        Alert.alert("Confirm", "Delete user?", [
            { text: "Cancel" },
            { text: "Delete", onPress: async () => {
                await deleteDoc(doc(db, "users", userId));
                loadData();
            } },
        ]);
    };
    
    const updateUserRole = async () => {
        await updateDoc(doc(db, "users", selectedItem.id), { role: formData.role });
        closeModal();
    };

    // --- 2. ELECTION SETUP ---
    const createElection = async () => {
        try {
            let finalPositions = [];
            const inputPositions = formData.positions ? formData.positions.split(",").map(p => p.trim()).filter(p => p) : [];
            
            if (inputPositions.length > 0) {
                finalPositions = inputPositions;
            } else {
                finalPositions = SOCIETY_POSITIONS;
            }
            
            if (!formData.startDate || !formData.endDate || formData.startDate >= formData.endDate) {
                Alert.alert("Error", "Start date must be before end date.");
                return;
            }
            if (!formData.name) {
                Alert.alert("Error", "Election name is required.");
                return;
            }
            if (!formData.society || !formData.society.trim()) {
                Alert.alert("Error", "Society name is required.");
                return;
            }
            await addDoc(collection(db, "elections"), {
                name: formData.name,
                description: formData.description || "",
                society: formData.society.trim(),
                startDate: Timestamp.fromDate(formData.startDate), 
                endDate: Timestamp.fromDate(formData.endDate),  
                type: formData.type || "general",
                status: "pending",
                resultsPublished: false,
                positions: finalPositions,
            });
            Alert.alert("Success", "Election created!");
            closeModal();
        } catch (err) { 
            Alert.alert("Error", err.message); 
        }
    };
    
    const startElection = async (election) => {
        const now = new Date();
        const endDate = election.endDate?.toDate ? election.endDate.toDate() : (election.endDate instanceof Date ? election.endDate : null);
        if (endDate && endDate < now) {
            Alert.alert("Error", "Election end date is in the past. Please update dates.");
            return;
        }
        Alert.alert(
            "Start Election",
            `Starting "${election.name}" will RESET all candidate vote counts to 0.\n\nAre you sure?`,
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Start & Reset", 
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const candidatesSnap = await getDocs(collection(db, "candidates"));
                            const resetPromises = candidatesSnap.docs.map(candidateDoc => 
                                updateDoc(candidateDoc.ref, { voteCount: 0 })
                            );
                            await Promise.all(resetPromises);
                            await updateDoc(doc(db, "elections", election.id), { 
                                status: "active",
                                startedAt: Timestamp.now()
                            });
                            Alert.alert("Success", "Election started! All vote counts reset to 0.");
                        } catch (err) {
                            console.error(err);
                            Alert.alert("Error", "Failed to start: " + err.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };
    
    const endElection = async (electionId) => {
        Alert.alert(
            "End Election",
            "Stop voting and calculate results?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "End & Calculate", 
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const success = await calculateResults(electionId);
                            if (success) {
                                await updateDoc(doc(db, "elections", electionId), { 
                                    status: "ended", 
                                    endReason: "Manually ended by admin",
                                    endedAt: Timestamp.now()
                                });
                                Alert.alert("Success", "Election ended and results calculated!");
                            } else {
                                Alert.alert("Error", "Calculation crashed. Election NOT ended.");
                            }
                        } catch (error) {
                            console.error(error);
                            Alert.alert("Error", "Failed to update election status.");
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };
    
    const updateElectionDates = async () => {
        if (!formData.startDate || !formData.endDate || formData.startDate >= formData.endDate) {
            Alert.alert("Error", "Start date must be before end date.");
            return;
        }
        
        const newStatus = formData.endDate < new Date() ? 'ended' : 'pending';
        const updateData = {
            startDate: Timestamp.fromDate(formData.startDate),
            endDate: Timestamp.fromDate(formData.endDate),
            status: newStatus
        };
        if (formData.society && formData.society.trim()) {
            updateData.society = formData.society.trim();
        }
        await updateDoc(doc(db, "elections", selectedItem.id), updateData);
        Alert.alert("Success", "Election updated!");
        closeModal();
    };
    
    const deleteElection = async (electionId) => {
        Alert.alert("Confirm", "Delete election? This will also delete any calculated results.", [
            { text: "Cancel" },
            { text: "Delete", onPress: async () => {
                await deleteDoc(doc(db, "elections", electionId));
                await deleteDoc(doc(db, "results", electionId)).catch(e => console.log("No results to delete for this election.")); 
                loadData();
            } },
        ]);
    };

    // --- 3. CANDIDATE MANAGEMENT ---
    const approveApplication = async (app) => {
        try {
            await updateDoc(doc(db, "users", app.uid), { 
                role: "candidate" 
            });
            const candidateRef = doc(db, "candidates", app.uid);
            await setDoc(candidateRef, {
                userId: app.uid,
                position: app.position,
                description: app.manifesto || app.bio || "",
                image: app.photoUri || "",
                brochures: [],
                videos: [],
                presentations: [],
                approvedAt: Timestamp.now(), 
                fullName: app.fullName,
                voteCount: 0,
            });
            await deleteDoc(doc(db, "candidateApplications", app.id));
            Alert.alert("Success", "Candidate approved and profile created with vote count initialized!");
            closeModal();
            loadData();
        } catch (err) {
            console.error("Approval error:", err);
            Alert.alert("Error", "Failed to approve: " + err.message);
        }
    };
    
    const rejectApplication = async (appId) => {
        Alert.alert("Confirm", "Reject application?", [
            { text: "Cancel" },
            { text: "Reject", onPress: async () => {
                await deleteDoc(doc(db, "candidateApplications", appId));
                Alert.alert("Rejected", "Candidate application rejected.");
                closeModal();
                loadData();
            } },
        ]);
    };
    
    const deleteCandidate = async (candidateId) => {
        Alert.alert(
            "Confirm", 
            "Remove candidate status?\n\nThis will:\n• Demote user to 'voter'\n• Remove from candidate pool\n• Preserve historical vote data", 
            [
                { text: "Cancel" },
                { text: "Remove", onPress: async () => {
                    await updateDoc(doc(db, "users", candidateId), { role: "voter" });
                    await deleteDoc(doc(db, "candidates", candidateId));
                    Alert.alert("Success", "Candidate removed. Historical data preserved.");
                    loadData();
                } },
            ]
        );
    };

    // --- 4. VOTING / RESULTS ---
    const calculateResults = async (electionId) => {
        try {
            console.log(`🔎 STARTING CALCULATION for: ${electionId}`);
            
            const candidatesSnap = await getDocs(collection(db, "candidates"));
            const candidatesMap = {};
            candidatesSnap.forEach(doc => {
                candidatesMap[doc.id] = { id: doc.id, ...doc.data() };
                if (doc.data().userId) {
                    candidatesMap[doc.data().userId] = { id: doc.id, ...doc.data() };
                }
            });
            
            const votesQuery = query(collection(db, "votes"), where("electionId", "==", electionId));
            const votesSnap = await getDocs(votesQuery);
            if (votesSnap.empty) {
                console.log("⚠️ Zero votes found. Proceeding with 0 results.");
            } else {
                console.log(`📦 Found ${votesSnap.size} ballots.`);
            }
            const realVoteCounts = {};
            votesSnap.forEach((doc) => {
                const data = doc.data();
                if (data.votes && typeof data.votes === 'object') {
                    Object.values(data.votes).forEach(candidateId => {
                        if (candidateId && typeof candidateId === 'string') {
                            realVoteCounts[candidateId.trim()] = (realVoteCounts[candidateId.trim()] || 0) + 1;
                        }
                    });
                } 
                else if (data.candidateId) {
                    realVoteCounts[data.candidateId.trim()] = (realVoteCounts[data.candidateId.trim()] || 0) + 1;
                }
            });
            
            const finalResults = {};
            const uniqueCandidates = Object.values(candidatesMap).reduce((acc, current) => {
                const x = acc.find(item => item.id === current.id);
                if (!x) return acc.concat([current]);
                return acc;
            }, []);
            const positions = [...new Set(uniqueCandidates.map(c => c.position || "General"))];
            positions.forEach(position => {
                const calculatedCandidates = uniqueCandidates
                    .filter(c => (c.position || "General") === position)
                    .map(c => ({
                        id: c.id,
                        name: c.name || c.fullName || "Unknown", 
                        voteCount: realVoteCounts[c.id] || realVoteCounts[c.userId] || 0
                    }));
                calculatedCandidates.sort((a, b) => b.voteCount - a.voteCount);
                const winner = calculatedCandidates[0];
                const hasVotes = winner && winner.voteCount > 0;
                const slimCandidates = calculatedCandidates.map(c => ({
                    candidateId: c.id,
                    voteCount: c.voteCount
                }));
                finalResults[position] = {
                    winnerId: hasVotes ? winner.id : null,
                    winnerName: hasVotes ? winner.name : "No Votes Cast",
                    votes: hasVotes ? winner.voteCount : 0,
                    allCandidates: slimCandidates 
                };
            });
            
            await setDoc(doc(db, "results", electionId), {
                electionId: electionId,
                results: finalResults,
                calculatedAt: Timestamp.now()
            });
            console.log("✅ Results Saved (Lightweight Mode).");
            return true; 
        } catch (err) {
            console.error("Calculation Error:", err);
            Alert.alert("Calculation Error", err.message);
            return false; 
        }
    };
    
    const announceResults = async (electionId) => {
        try {
            const election = elections.find(e => e.id === electionId);
            if (!election) {
                Alert.alert("Error", "Election not found!");
                return;
            }
            
            const electionName = election.name || electionId;
            
            await updateDoc(doc(db, "elections", electionId), { 
                resultsPublished: true 
            });
            
            await addDoc(collection(db, "announcements"), {
                title: "ELECTION RESULTS ANNOUNCED",
                message: `Results for the "${electionName}" election are now public!`, 
                createdAt: Timestamp.now(),
            });
            
            Alert.alert("Success", `Results for "${electionName}" Announced Publicly!`);
        } catch (err) {
            console.error("Announce results error:", err);
            Alert.alert("Error", "Failed to announce results: " + err.message);
        }
    };
    
    const deleteResult = async (electionId) => {
        Alert.alert("Confirm", "Delete calculated results for this election?", [
            { text: "Cancel" },
            { text: "Delete", onPress: async () => {
                try {
                    await deleteDoc(doc(db, "results", electionId));
                    await updateDoc(doc(db, "elections", electionId), { resultsPublished: false });
                    Alert.alert("Success", "Results deleted.");
                    loadData();
                } catch (err) {
                    console.error("Delete result error:", err);
                    Alert.alert("Error", "Failed to delete results: " + err.message);
                }
            } },
        ]);
    };

    // --- 5. ANNOUNCEMENTS ---
    const createAnnouncement = async () => {
        try {
            if (!formData.title || !formData.message) {
                Alert.alert("Error", "Title and Message are required");
                return;
            }
            await addDoc(collection(db, "announcements"), {
                title: formData.title,
                message: formData.message,
                createdAt: Timestamp.now(),
            });
            Alert.alert("Success", "Announcement created!");
            closeModal();
        } catch (err) {
            console.error("Create announcement error:", err);
            Alert.alert("Error", "Failed to create announcement: " + err.message);
        }
    };
    
    const updateAnnouncement = async () => {
        try {
            if (!selectedItem?.id) return;
            
            await updateDoc(doc(db, "announcements", selectedItem.id), {
                title: formData.title,
                message: formData.message
            });
            
            Alert.alert("Success", "Announcement updated!");
            closeModal();
        } catch (err) {
            Alert.alert("Error", err.message);
        }
    };
    
    const deleteAnnouncement = async (id) => {
        Alert.alert("Confirm", "Delete announcement?", [
            { text: "Cancel" },
            { text: "Delete", onPress: async () => {
                await deleteDoc(doc(db, "announcements", id));
            }}
        ]);
    };

    // --- 6. ENHANCED REPORTS ---
    const generateReport = async (type) => {
        setLoading(true);
        try {
            let reportData = [];
            let filename = `report_${type}_${new Date().getTime()}.csv`;
            
            if (type === "users") {
                reportData = users.map(u => ({
                    ID: u.id, 
                    Username: u.username, 
                    Email: u.email, 
                    Role: u.role, 
                    Active: u.active ? 'Yes' : 'No', 
                    RegNo: u.regNo || ''
                }));
            } else if (type === "candidates") {
                reportData = candidates.map(c => ({
                    Name: c.fullName, 
                    Position: c.position, 
                    Votes: c.voteCount
                }));
            } else if (type === "votes") {
                reportData = votes.map(v => ({
                    ElectionID: v.electionId, 
                    VoterID: v.voterId, 
                    Time: v.timestamp?.toDate().toString()
                }));
            } else if (type === "results") {
                reportData = results.flatMap(r => {
                    if (!r.results) return [];
                    return Object.entries(r.results).map(([pos, data]) => ({
                        Election: r.electionId,
                        Position: pos,
                        Winner: data.winnerName,
                        Votes: data.votes,
                        CalculatedAt: r.calculatedAt?.toDate().toString()
                    }));
                });
            }
            if (reportData.length === 0) {
                Alert.alert("No Data", "Nothing to export.");
                setLoading(false);
                return;
            }
            
            const csv = Papa.unparse(reportData);
            const fileUri = FileSystem.documentDirectory + filename;
            await FileSystem.writeAsStringAsync(fileUri, csv, {
                encoding: 'utf8' 
            });
            
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(fileUri, { 
                    mimeType: 'text/csv', 
                    dialogTitle: 'Export Report' 
                });
            } else {
                Alert.alert("Saved", `Report saved to: ${fileUri}`);
            }
        } catch (err) {
            console.error("Report error:", err);
            Alert.alert("Error", "Failed to generate report. " + err.message);
        } finally {
            setLoading(false);
        }
    };

    // --- DASHBOARD TAB ---
    const renderDashboard = () => (
        <ScrollView style={styles.dashboardContainer} showsVerticalScrollIndicator={false}>
            {/* Welcome Header */}
            <View style={styles.welcomeHeader}>
                <LinearGradient
                    colors={COLORS.primaryGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.welcomeGradient}
                >
                    <View style={styles.welcomeContent}>
                        <View>
                            <Text style={styles.welcomeTitle}>Welcome Back, Admin</Text>
                            <Text style={styles.welcomeSubtitle}>E-Voting System Overview</Text>
                        </View>
                    </View>
                </LinearGradient>
            </View>

            {/* Stats Grid - 2 cards per row */}
            <SectionHeader 
                title="System Statistics"
                subtitle="Real-time overview of voting system"
                action={() => setActiveTab("Users")}
                actionText="View All"
            />
            
            <View style={styles.statsGrid}>
                {/* First Row */}
                <View style={styles.statsRow}>
                    <View style={styles.statCardWrapper}>
                        <StatCard 
                            icon="people" 
                            number={stats.totalUsers} 
                            label="Total Users" 
                            gradient={COLORS.secondaryGradient}
                        />
                    </View>
                    <View style={styles.statCardWrapper}>
                        <StatCard 
                            icon="trophy" 
                            number={stats.totalCandidates} 
                            label="Candidates" 
                            gradient={COLORS.primaryGradient}
                        />
                    </View>
                </View>
                
                {/* Second Row */}
                <View style={styles.statsRow}>
                    <View style={styles.statCardWrapper}>
                        <StatCard 
                            icon="checkbox" 
                            number={stats.pendingApplications} 
                            label="Pending Apps" 
                            
                            gradient={COLORS.accentGradient}
                        />
                    </View>
                    <View style={styles.statCardWrapper}>
                        <StatCard 
                            icon="calendar" 
                            number={stats.activeElections} 
                            label="Active Elections" 
                            gradient={['#10B981', '#34D399']}
                        />
                    </View>
                </View>
            </View>

            {/* Quick Actions - 2 cards per row */}
            <SectionHeader 
                title="Quick Actions"
                subtitle="Frequently used operations"
                action={() => setActiveTab("Users")}
                actionText="View All"
            />
            
            <View style={styles.quickActionsGrid}>
                <View style={styles.quickActionsRow}>
                    <TouchableOpacity 
                        style={styles.quickActionCard}
                        onPress={() => openModal("createUser")}
                    >
                        <LinearGradient
                            colors={[COLORS.secondary + '15', COLORS.secondary + '05']}
                            style={styles.quickActionGradient}
                        >
                            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.secondary + '20' }]}>
                                <Ionicons name="person-add" size={28} color={COLORS.secondary} />
                            </View>
                            <Text style={styles.quickActionTitle}>Add User</Text>
                            <Text style={styles.quickActionDesc}>Create new user account</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.quickActionCard}
                        onPress={() => openModal("createElection")}
                    >
                        <LinearGradient
                            colors={[COLORS.success + '15', COLORS.success + '05']}
                            style={styles.quickActionGradient}
                        >
                            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.success + '20' }]}>
                                <Ionicons name="add-circle" size={28} color={COLORS.success} />
                            </View>
                            <Text style={styles.quickActionTitle}>New Election</Text>
                            <Text style={styles.quickActionDesc}>Setup voting process</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
                
                <View style={styles.quickActionsRow}>
                    <TouchableOpacity 
                        style={styles.quickActionCard}
                        onPress={() => openModal("createAnnouncement")}
                    >
                        <LinearGradient
                            colors={[COLORS.accent + '15', COLORS.accent + '05']}
                            style={styles.quickActionGradient}
                        >
                            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.accent + '20' }]}>
                                <Ionicons name="megaphone" size={28} color={COLORS.accent} />
                            </View>
                            <Text style={styles.quickActionTitle}>New Announcement</Text>
                            <Text style={styles.quickActionDesc}>Send notifications</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.quickActionCard}
                        onPress={() => setActiveTab("Reports")}
                    >
                        <LinearGradient
                            colors={[COLORS.primary + '15', COLORS.primary + '05']}
                            style={styles.quickActionGradient}
                        >
                            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.primary + '20' }]}>
                                <Ionicons name="document-text" size={28} color={COLORS.primary} />
                            </View>
                            <Text style={styles.quickActionTitle}>Generate Report</Text>
                            <Text style={styles.quickActionDesc}>Export analytics</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Recent Announcements */}
            <SectionHeader 
                title="Recent Announcements"
                subtitle="Latest system notifications"
                action={() => setActiveTab("Announcements")}
                actionText="View All"
            />
            
            {announcements.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="megaphone-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No announcements yet</Text>
                </View>
            ) : (
                announcements.slice(0, 3).map(item => (
                    <View key={item.id} style={styles.announcementItem}>
                        <View style={styles.announcementIcon}>
                            <Ionicons name="megaphone" size={20} color={COLORS.secondary} />
                        </View>
                        <View style={styles.announcementContent}>
                            <Text style={styles.announcementItemTitle}>{item.title}</Text>
                            <Text style={styles.announcementItemMessage}>
                                {item.message.substring(0, 70)}...
                            </Text>
                            <Text style={styles.announcementItemDate}>
                                {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'N/A'}
                            </Text>
                        </View>
                        <TouchableOpacity onPress={() => deleteAnnouncement(item.id)}>
                            <Ionicons name="trash" size={20} color={COLORS.danger} />
                        </TouchableOpacity>
                    </View>
                ))
            )}

            {/* Active Elections */}
            {elections.filter(e => e.status === 'active').length > 0 && (
                <>
                    <SectionHeader 
                        title="Active Elections"
                        subtitle="Currently running voting processes"
                        action={() => setActiveTab("Elections")}
                        actionText="View All"
                    />
                    
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
                        {elections.filter(e => e.status === 'active').slice(0, 3).map(election => (
                            <View key={election.id} style={styles.activeElectionCard}>
                                <LinearGradient
                                    colors={[COLORS.success + '15', COLORS.success + '05']}
                                    style={styles.electionCardGradient}
                                >
                                    <View style={styles.electionCardHeader}>
                                        <Ionicons name="play-circle" size={24} color={COLORS.success} />
                                        <View style={styles.electionStatusBadge}>
                                            <Text style={styles.electionStatusText}>ACTIVE</Text>
                                        </View>
                                    </View>
                                    <Text style={styles.electionCardTitle}>{election.name}</Text>
                                    {election.society && (
                                        <Text style={styles.electionCardSociety}>{election.society}</Text>
                                    )}
                                    <Text style={styles.electionCardDates}>
                                        Ends: {election.endDate?.toDate ? election.endDate.toDate().toLocaleDateString() : 'N/A'}
                                    </Text>
                                </LinearGradient>
                            </View>
                        ))}
                    </ScrollView>
                </>
            )}
        </ScrollView>
    );

    // --- USERS TAB ---
    const renderUsers = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="User Management"
                subtitle="Manage system users and roles"
                action={() => openModal("createUser")}
                actionText="Add User"
            />
            
            <View style={styles.actionGroup}>
                <StyledButton 
                    title="Bulk Import" 
                    onPress={bulkImportUsers} 
                    iconName="cloud-upload" 
                    gradient={COLORS.primaryGradient}
                    disabled={importing}
                    style={{ flex: 1 }}
                />
            </View>

            {users.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="people-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No users found</Text>
                    <StyledButton 
                        title="Add First User"
                        onPress={() => openModal("createUser")}
                        iconName="person-add"
                        gradient={COLORS.secondaryGradient}
                        style={{ marginTop: 20 }}
                    />
                </View>
            ) : (
                <FlatList
                    data={users}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <View style={styles.userCard}>
                            <View style={styles.userCardHeader}>
                                <View style={styles.userAvatar}>
                                    <Text style={styles.userAvatarText}>
                                        {item.username.charAt(0).toUpperCase()}
                                    </Text>
                                </View>
                                <View style={styles.userInfo}>
                                    <Text style={styles.userName}>{item.username}</Text>
                                    <Text style={styles.userEmail}>{item.email}</Text>
                                </View>
                                <View style={[
                                    styles.roleBadge,
                                    { backgroundColor: 
                                        item.role === 'admin' ? COLORS.secondary + '20' :
                                        item.role === 'candidate' ? COLORS.success + '20' :
                                        COLORS.textGray + '20'
                                    }
                                ]}>
                                    <Text style={[
                                        styles.roleText,
                                        { color: 
                                            item.role === 'admin' ? COLORS.secondary :
                                            item.role === 'candidate' ? COLORS.success :
                                            COLORS.textGray
                                        }
                                    ]}>
                                        {item.role.toUpperCase()}
                                    </Text>
                                </View>
                            </View>
                            
                            <View style={styles.userCardActions}>
                                <View style={styles.switchContainer}>
                                    <Text style={styles.switchLabel}>Active</Text>
                                    <Switch
                                        trackColor={{ false: COLORS.textGray, true: COLORS.success }}
                                        thumbColor={COLORS.white}
                                        ios_backgroundColor={COLORS.textGray}
                                        value={item.active}
                                        onValueChange={(val) => toggleUserActive(item.id, val)}
                                    />
                                </View>
                                
                                <View style={styles.actionButtons}>
                                    <TouchableOpacity 
                                        onPress={() => openModal("updateRole", item)}
                                        style={[styles.actionIcon, { backgroundColor: COLORS.secondary + '10' }]}
                                    >
                                        <Ionicons name="create" size={18} color={COLORS.secondary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity 
                                        onPress={() => deleteUser(item.id)}
                                        style={[styles.actionIcon, { backgroundColor: COLORS.danger + '10' }]}
                                    >
                                        <Ionicons name="trash" size={18} color={COLORS.danger} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    )}
                    scrollEnabled={false}
                />
            )}
        </ScrollView>
    );

    // --- CANDIDATES TAB ---
    const renderCandidates = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="Candidate Management"
                subtitle="Review applications and manage candidates"
                action={() => setActiveTab("Candidates")}
                actionText="View All"
            />
            
            {/* Pending Applications */}
            <View style={styles.sectionCard}>
                <View style={styles.sectionCardHeader}>
                    <View style={styles.sectionCardTitleContainer}>
                        <Ionicons name="time" size={24} color={COLORS.warning} />
                        <View style={styles.sectionCardTitleGroup}>
                            <Text style={styles.sectionCardTitle}>Pending Applications</Text>
                            <Text style={styles.sectionCardSubtitle}>
                                {candidateApplications.length} waiting for review
                            </Text>
                        </View>
                    </View>
                    <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{candidateApplications.length}</Text>
                    </View>
                </View>
                
                {candidateApplications.length === 0 ? (
                    <View style={styles.emptySection}>
                        <Ionicons name="checkbox-outline" size={32} color={COLORS.textGray} />
                        <Text style={styles.emptySectionText}>No pending applications</Text>
                    </View>
                ) : (
                    <FlatList
                        data={candidateApplications}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => {
                            const user = findUserByApplicationId(item.id);
                            const userName = user?.username || item.fullName || 'Unknown User';
                            
                            return (
                                <View style={styles.candidateItem}>
                                    <View style={styles.candidateItemContent}>
                                        <View style={styles.candidateAvatar}>
                                            <Text style={styles.candidateAvatarText}>
                                                {userName.charAt(0).toUpperCase()}
                                            </Text>
                                        </View>
                                        <View style={styles.candidateDetails}>
                                            <Text style={styles.candidateName}>{userName}</Text>
                                            <View style={styles.candidateInfoRow}>
                                                <Ionicons name="briefcase" size={14} color={COLORS.secondary} />
                                                <Text style={styles.candidateInfo}>Position: {item.position}</Text>
                                            </View>
                                            <View style={styles.candidateInfoRow}>
                                                <Ionicons name="card" size={14} color={COLORS.textGray} />
                                                <Text style={styles.candidateInfo}>Reg: {item.regNo || 'N/A'}</Text>
                                            </View>
                                        </View>
                                    </View>
                                    
                                    <View style={styles.candidateItemActions}>
                                        <TouchableOpacity 
                                            onPress={() => viewApplicationDetails(item)}
                                            style={[styles.iconButton, { backgroundColor: COLORS.secondary + '20' }]}
                                        >
                                            <Ionicons name="eye" size={18} color={COLORS.secondary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity 
                                            onPress={() => approveApplication(item)}
                                            style={[styles.iconButton, { backgroundColor: COLORS.success + '20' }]}
                                        >
                                            <Ionicons name="checkmark" size={18} color={COLORS.success} />
                                        </TouchableOpacity>
                                        <TouchableOpacity 
                                            onPress={() => rejectApplication(item.id)}
                                            style={[styles.iconButton, { backgroundColor: COLORS.danger + '20' }]}
                                        >
                                            <Ionicons name="close" size={18} color={COLORS.danger} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        }}
                        scrollEnabled={false}
                    />
                )}
            </View>

            {/* Approved Candidates */}
            <View style={styles.sectionCard}>
                <View style={styles.sectionCardHeader}>
                    <View style={styles.sectionCardTitleContainer}>
                        <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
                        <View style={styles.sectionCardTitleGroup}>
                            <Text style={styles.sectionCardTitle}>Approved Candidates</Text>
                            <Text style={styles.sectionCardSubtitle}>
                                {candidates.length} active candidates
                            </Text>
                        </View>
                    </View>
                    <View style={[styles.countBadge, { backgroundColor: COLORS.success + '20' }]}>
                        <Text style={[styles.countBadgeText, { color: COLORS.success }]}>{candidates.length}</Text>
                    </View>
                </View>
                
                {candidates.length === 0 ? (
                    <View style={styles.emptySection}>
                        <Ionicons name="trophy-outline" size={32} color={COLORS.textGray} />
                        <Text style={styles.emptySectionText}>No approved candidates</Text>
                    </View>
                ) : (
                    <FlatList
                        data={candidates}
                        keyExtractor={item => item.id}
                        renderItem={({ item }) => {
                            const user = findUserByCandidateId(item.id);
                            return (
                                <View style={styles.candidateItem}>
                                    <View style={styles.candidateItemContent}>
                                        <View style={styles.candidateAvatar}>
                                            <Text style={styles.candidateAvatarText}>
                                                {(user.username || 'U').charAt(0).toUpperCase()}
                                            </Text>
                                        </View>
                                        <View style={styles.candidateDetails}>
                                            <Text style={styles.candidateName}>{user.username || 'Unknown User'}</Text>
                                            <View style={styles.candidateInfoRow}>
                                                <Ionicons name="briefcase" size={14} color={COLORS.secondary} />
                                                <Text style={styles.candidateInfo}>{item.position}</Text>
                                            </View>
                                            <View style={styles.voteCountContainer}>
                                                <Ionicons name="thumbs-up" size={14} color={COLORS.success} />
                                                <Text style={styles.voteCountText}>{item.voteCount || 0} votes</Text>
                                            </View>
                                        </View>
                                    </View>
                                    
                                    <View style={styles.candidateItemActions}>
                                        <TouchableOpacity 
                                            onPress={() => viewCandidateProfile(item)}
                                            style={[styles.iconButton, { backgroundColor: COLORS.secondary + '20' }]}
                                        >
                                            <Ionicons name="information-circle" size={18} color={COLORS.secondary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity 
                                            onPress={() => deleteCandidate(item.id)}
                                            style={[styles.iconButton, { backgroundColor: COLORS.danger + '20' }]}
                                        >
                                            <Ionicons name="trash" size={18} color={COLORS.danger} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        }}
                        scrollEnabled={false}
                    />
                )}
            </View>
        </ScrollView>
    );

    // --- ELECTIONS TAB ---
    const renderElections = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="Election Management"
                subtitle="Create and manage voting processes"
                action={() => openModal("createElection")}
                actionText="New Election"
            />
            
            {elections.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="calendar-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No elections created yet</Text>
                    <StyledButton 
                        title="Create First Election"
                        onPress={() => openModal("createElection")}
                        iconName="add-circle"
                        gradient={COLORS.secondaryGradient}
                        style={{ marginTop: 20 }}
                    />
                </View>
            ) : (
                <FlatList
                    data={elections}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <View style={styles.electionCard}>
                            <LinearGradient
                                colors={
                                    item.status === 'active' ? [COLORS.success + '15', COLORS.success + '05'] :
                                    item.status === 'ended' ? [COLORS.danger + '15', COLORS.danger + '05'] :
                                    [COLORS.secondary + '15', COLORS.secondary + '05']
                                }
                                style={styles.electionCardGradient}
                            >
                                <View style={styles.electionCardHeader}>
                                    <View style={styles.electionTitleContainer}>
                                        <Text style={styles.electionTitle}>{item.name}</Text>
                                        {item.society && (
                                            <View style={styles.societyTag}>
                                                <Ionicons name="people" size={12} color={COLORS.primary} />
                                                <Text style={styles.societyTagText}>{item.society}</Text>
                                            </View>
                                        )}
                                    </View>
                                    <View style={[
                                        styles.statusBadge,
                                        item.status === 'active' ? styles.statusActive : 
                                        item.status === 'ended' ? styles.statusEnded : 
                                        styles.statusPending
                                    ]}>
                                        <Text style={styles.statusBadgeText}>{item.status.toUpperCase()}</Text>
                                    </View>
                                </View>
                                
                                <Text style={styles.electionDetail}>
                                    <Ionicons name="calendar" size={14} /> 
                                    {item.startDate?.toDate ? item.startDate.toDate().toLocaleDateString() : 'N/A'} - {item.endDate?.toDate ? item.endDate.toDate().toLocaleDateString() : 'N/A'}
                                </Text>
                                
                                {item.description && (
                                    <Text style={styles.electionDescription}>{item.description}</Text>
                                )}
                                
                                <View style={styles.electionActions}>
                                    <StyledButton 
                                        title="Start" 
                                        onPress={() => startElection(item)} 
                                        iconName="play" 
                                        gradient={['#10B981', '#34D399']}
                                        disabled={item.status === "active"}
                                        size="small"
                                    />
                                    <StyledButton 
                                        title="End" 
                                        onPress={() => endElection(item.id)} 
                                        iconName="stop" 
                                        gradient={[COLORS.danger, '#DC2626']}
                                        disabled={item.status !== "active"}
                                        size="small"
                                    />
                                    <TouchableOpacity 
                                        onPress={() => openModal("updateDates", item)} 
                                        style={[styles.iconButton, { backgroundColor: COLORS.secondary + '20' }]}
                                    >
                                        <Ionicons name="calendar" size={18} color={COLORS.secondary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity 
                                        onPress={() => deleteElection(item.id)} 
                                        style={[styles.iconButton, { backgroundColor: COLORS.danger + '20' }]}
                                    >
                                        <Ionicons name="trash" size={18} color={COLORS.danger} />
                                    </TouchableOpacity>
                                </View>
                            </LinearGradient>
                        </View>
                    )}
                    scrollEnabled={false}
                />
            )}
        </ScrollView>
    );

    // --- VOTING TAB ---
    const renderVoting = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="Voting Statistics"
                subtitle="Monitor voting activity and results"
            />
            
            <View style={styles.statsCard}>
                <LinearGradient
                    colors={COLORS.secondaryGradient}
                    style={styles.statsCardGradient}
                >
                    <Ionicons name="pie-chart" size={32} color={COLORS.white} />
                    <Text style={styles.statsCardNumber}>{votes.length}</Text>
                    <Text style={styles.statsCardLabel}>Total Votes Recorded</Text>
                    <Text style={styles.statsCardSubLabel}>(Each user votes once for all positions)</Text>
                </LinearGradient>
            </View>
            
            {elections.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="bar-chart-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No elections to display voting stats</Text>
                </View>
            ) : (
                <FlatList
                    data={elections}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => {
                        const totalVotesForElection = votes.filter(v => v.electionId === item.id).length;
                        return (
                            <View style={styles.votingStatsCard}>
                                <View style={styles.votingStatsHeader}>
                                    <Text style={styles.votingStatsTitle}>{item.name}</Text>
                                    <View style={[
                                        styles.statusBadge,
                                        item.status === 'active' ? styles.statusActive : styles.statusEnded
                                    ]}>
                                        <Text style={styles.statusBadgeText}>{item.status.toUpperCase()}</Text>
                                    </View>
                                </View>
                                <View style={styles.votingStatsContent}>
                                    <View style={styles.voteCountDisplay}>
                                        <Ionicons name="people" size={20} color={COLORS.secondary} />
                                        <Text style={styles.voteCountNumber}>{totalVotesForElection}</Text>
                                        <Text style={styles.voteCountLabel}>votes cast</Text>
                                    </View>
                                    <Text style={styles.voteSubText}>Each vote covers all positions</Text>
                                </View>
                            </View>
                        );
                    }}
                    scrollEnabled={false}
                />
            )}
        </ScrollView>
    );

    // --- RESULTS TAB ---
    const renderResults = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="Results Management"
                subtitle="Calculate and announce election results"
            />
            
            {elections.filter(e => e.status === "ended").length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="trophy-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No ended elections to calculate results</Text>
                </View>
            ) : (
                <FlatList
                    data={elections.filter(e => e.status === "ended")}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => {
                        const isCalculated = results.some(r => r.electionId === item.id);
                        return (
                            <View style={styles.resultCard}>
                                <LinearGradient
                                    colors={isCalculated ? [COLORS.success + '15', COLORS.success + '05'] : [COLORS.textGray + '15', COLORS.textGray + '05']}
                                    style={styles.resultCardGradient}
                                >
                                    <View style={styles.resultHeader}>
                                        <Text style={styles.resultTitle}>{item.name}</Text>
                                        {isCalculated ? (
                                            <View style={styles.calculatedBadge}>
                                                <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                                                <Text style={styles.calculatedText}>Calculated</Text>
                                            </View>
                                        ) : (
                                            <View style={styles.pendingBadge}>
                                                <Ionicons name="time" size={14} color={COLORS.textGray} />
                                                <Text style={styles.pendingText}>Pending</Text>
                                            </View>
                                        )}
                                    </View>
                                    
                                    <View style={styles.resultActions}>
                                        <StyledButton 
                                            title="Calculate Results" 
                                            onPress={() => calculateResults(item.id)} 
                                            iconName="calculator" 
                                            gradient={COLORS.secondaryGradient}
                                            disabled={isCalculated}
                                            size="small"
                                        />
                                        <StyledButton 
                                            title="Announce Publicly" 
                                            onPress={() => announceResults(item.id)} 
                                            iconName="megaphone" 
                                            gradient={COLORS.primaryGradient}
                                            disabled={!isCalculated || item.resultsPublished}
                                            size="small"
                                        />
                                        <TouchableOpacity 
                                            onPress={() => deleteResult(item.id)} 
                                            style={[styles.iconButton, { 
                                                backgroundColor: isCalculated ? COLORS.danger + '20' : COLORS.textGray + '20' 
                                            }]}
                                            disabled={!isCalculated}
                                        >
                                            <Ionicons 
                                                name="trash" 
                                                size={18} 
                                                color={isCalculated ? COLORS.danger : COLORS.textGray} 
                                            />
                                        </TouchableOpacity>
                                    </View>
                                    
                                    {item.resultsPublished && (
                                        <View style={styles.publishedIndicator}>
                                            <Ionicons name="globe" size={14} color={COLORS.success} />
                                            <Text style={styles.publishedText}>Results Published</Text>
                                        </View>
                                    )}
                                </LinearGradient>
                            </View>
                        );
                    }}
                    scrollEnabled={false}
                />
            )}
        </ScrollView>
    );

    // --- ANNOUNCEMENTS TAB ---
    const renderAnnouncements = () => (
        <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
            <SectionHeader 
                title="Announcements"
                subtitle="Communicate with all system users"
                action={() => openModal("createAnnouncement")}
                actionText="New Announcement"
            />
            
            {announcements.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="megaphone-outline" size={48} color={COLORS.textGray} />
                    <Text style={styles.emptyStateText}>No announcements yet</Text>
                    <StyledButton 
                        title="Create Announcement"
                        onPress={() => openModal("createAnnouncement")}
                        iconName="chatbox-ellipses"
                        gradient={COLORS.secondaryGradient}
                        style={{ marginTop: 20 }}
                    />
                </View>
            ) : (
                <FlatList
                    data={announcements}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <View style={styles.announcementCard}>
                            <LinearGradient
                                colors={[COLORS.secondary + '10', COLORS.secondary + '05']}
                                style={styles.announcementCardGradient}
                            >
                                <View style={styles.announcementHeader}>
                                    <Ionicons name="megaphone" size={24} color={COLORS.secondary} />
                                    <Text style={styles.announcementTitle}>{item.title}</Text>
                                </View>
                                <Text style={styles.announcementMessage}>{item.message}</Text>
                                <Text style={styles.announcementDate}>
                                    <Ionicons name="time" size={12} /> 
                                    {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : 'N/A'}
                                </Text>
                                <View style={styles.announcementActions}>
                                    <TouchableOpacity
                                        onPress={() => openModal("editAnnouncement", item)}
                                        style={[styles.iconButton, { backgroundColor: COLORS.secondary + '20' }]}
                                    >
                                        <Ionicons name="create" size={18} color={COLORS.secondary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => deleteAnnouncement(item.id)}
                                        style={[styles.iconButton, { backgroundColor: COLORS.danger + '20' }]}
                                    >
                                        <Ionicons name="trash" size={18} color={COLORS.danger} />
                                    </TouchableOpacity>
                                </View>
                            </LinearGradient>
                        </View>
                    )}
                    scrollEnabled={false}
                />
            )}
        </ScrollView>
    );

   // --- REPORTS TAB ---
const renderReports = () => (
    <ScrollView style={styles.sectionContainer} showsVerticalScrollIndicator={false}>
        <SectionHeader 
            title="Data Reports"
            subtitle="Generate comprehensive analytics and exports"
        />
        <View style={styles.reportGrid}>
            {/* User Report */}
            <View style={styles.reportCard}>
                <View style={styles.reportIconContainer}>
                    <Ionicons name="people" size={28} color={COLORS.secondary} />
                </View>
                <View style={styles.reportContent}>
                    <Text style={styles.reportTitle} numberOfLines={1}>User Report</Text>
                    <Text style={styles.reportSubtitle} numberOfLines={2}>Export all users details</Text>
                </View>
                <View style={styles.buttonContainer}>
                    <StyledButton 
                        title="Generate" 
                        onPress={() => generateReport("users")} 
                        iconName="download" 
                        gradient={COLORS.secondaryGradient}
                        size="small"
                        // Add Border Radius here
                        style={{ borderRadius: 25 }} 
                    />
                </View>
            </View>
            
            {/* Candidates Report */}
            <View style={styles.reportCard}>
                <View style={styles.reportIconContainer}>
                    <Ionicons name="trophy" size={28} color={COLORS.primary} />
                </View>
                <View style={styles.reportContent}>
                    <Text style={styles.reportTitle} numberOfLines={1}>Candidates Report</Text>
                    <Text style={styles.reportSubtitle} numberOfLines={2}>Export vote counts</Text>
                </View>
                <View style={styles.buttonContainer}>
                    <StyledButton 
                        title="Generate" 
                        onPress={() => generateReport("candidates")} 
                        iconName="download" 
                        gradient={COLORS.primaryGradient}
                        size="small"
                        style={{ borderRadius: 25 }}
                    />
                </View>
            </View>
            
            {/* Votes Report */}
            <View style={styles.reportCard}>
                <View style={styles.reportIconContainer}>
                    <Ionicons name="podium" size={28} color={COLORS.success} />
                </View>
                <View style={styles.reportContent}>
                    <Text style={styles.reportTitle} numberOfLines={1}>Votes Report</Text>
                    <Text style={styles.reportSubtitle} numberOfLines={2}>Export all cast votes</Text>
                </View>
                <View style={styles.buttonContainer}>
                    <StyledButton 
                        title="Generate" 
                        onPress={() => generateReport("votes")} 
                        iconName="download" 
                        gradient={['#10B981', '#34D399']}
                        size="small"
                        style={{ borderRadius: 25 }}
                    />
                </View>
            </View>
            
            {/* Results Report */}
            <View style={styles.reportCard}>
                <View style={styles.reportIconContainer}>
                    <Ionicons name="analytics" size={28} color={COLORS.accent} />
                </View>
                <View style={styles.reportContent}>
                    <Text style={styles.reportTitle} numberOfLines={1}>Election Results</Text>
                    <Text style={styles.reportSubtitle} numberOfLines={2}>Export winners data</Text>
                </View>
                <View style={styles.buttonContainer}>
                    <StyledButton 
                        title="Generate" 
                        onPress={() => generateReport("results")} 
                        iconName="download" 
                        gradient={['#6366F1', '#8B5CF6']}
                        size="small"
                        style={{ borderRadius: 25 }}
                    />
                </View>
            </View>
        </View>
    </ScrollView>
);

    const renderTabContent = () => {
        switch (activeTab) {
            case "Dashboard":
                return renderDashboard();
            case "Users":
                return renderUsers();
            case "Candidates":
                return renderCandidates();
            case "Elections":
                return renderElections();
            case "Voting":
                return renderVoting();
            case "Results":
                return renderResults();
            case "Announcements":
                return renderAnnouncements();
            case "Reports":
                return renderReports();
            default: 
                return null;
        }
    };

    // --- MODAL RENDER ---
    const renderModal = () => {
        let modalTitle = "";
        let submitAction = null;
        let submitButtonTitle = "";
        switch (modalType) {
            case "createUser":
                modalTitle = "Create New User";
                submitAction = createUser;
                submitButtonTitle = "Create User";
                break;
            case "updateRole":
                modalTitle = `Update Role: ${selectedItem?.username || 'User'}`;
                submitAction = updateUserRole;
                submitButtonTitle = "Update Role";
                break;
            case "createElection":
                modalTitle = "Setup New Election";
                submitAction = createElection; 
                submitButtonTitle = "Create Election";
                break;
            case "updateDates":
                modalTitle = `Update Dates: ${selectedItem?.name || 'Election'}`;
                submitAction = updateElectionDates;
                submitButtonTitle = "Update Dates";
                break;
            case "createAnnouncement":
                modalTitle = "Send New Announcement";
                submitAction = createAnnouncement;
                submitButtonTitle = "Send Announcement";
                break;
            case "editAnnouncement":
                modalTitle = `Edit: ${selectedItem?.title || 'Announcement'}`;
                submitAction = updateAnnouncement;
                submitButtonTitle = "Update";
                break;
            case "viewCandidate":
                modalTitle = `Candidate Profile`;
                break;
            case "viewApplication":
                modalTitle = `Application Details`;
                break;
            default:
                modalTitle = "Action";
        }
        
        return (
            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <LinearGradient
                            colors={COLORS.primaryGradient}
                            style={styles.modalHeader}
                        >
                            <Text style={styles.modalTitle}>{modalTitle}</Text>
                            <TouchableOpacity onPress={closeModal} style={styles.modalClose}>
                                <Ionicons name="close-circle" size={28} color={COLORS.white} />
                            </TouchableOpacity>
                        </LinearGradient>
                        
                        <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
                            {(modalType === "createUser" || modalType === "updateRole") && (
                                <>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Username *</Text>
                                        <TextInput 
                                            placeholder="Enter username" 
                                            value={formData.username} 
                                            onChangeText={(v) => handleFormChange("username", v)} 
                                            style={styles.input} 
                                            placeholderTextColor={COLORS.textGray} 
                                        />
                                    </View>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Email *</Text>
                                        <TextInput 
                                            placeholder="Enter email address" 
                                            value={formData.email} 
                                            onChangeText={(v) => handleFormChange("email", v)} 
                                            style={styles.input} 
                                            placeholderTextColor={COLORS.textGray} 
                                            keyboardType="email-address" 
                                            autoCapitalize="none"
                                        />
                                    </View>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Role *</Text>
                                        <TextInput 
                                            placeholder="voter, admin, or candidate" 
                                            value={formData.role} 
                                            onChangeText={(v) => handleFormChange("role", v)} 
                                            style={styles.input} 
                                            placeholderTextColor={COLORS.textGray} 
                                            autoCapitalize="none"
                                        />
                                    </View>
                                </>
                            )}
                            
                            {(modalType === "createElection" || modalType === "updateDates") && (
                                <>
                                    {modalType === "createElection" && (
                                        <>
                                            <View style={styles.inputGroup}>
                                                <Text style={styles.inputLabel}>Election Name *</Text>
                                                <TextInput 
                                                    placeholder="e.g., Student Union Election 2024" 
                                                    value={formData.name} 
                                                    onChangeText={(v) => handleFormChange("name", v)} 
                                                    style={styles.input} 
                                                    placeholderTextColor={COLORS.textGray} 
                                                />
                                            </View>
                                            <View style={styles.inputGroup}>
                                                <Text style={styles.inputLabel}>Description</Text>
                                                <TextInput 
                                                    placeholder="Brief description of the election" 
                                                    value={formData.description} 
                                                    onChangeText={(v) => handleFormChange("description", v)} 
                                                    style={[styles.input, styles.textArea]} 
                                                    multiline 
                                                    numberOfLines={3}
                                                    placeholderTextColor={COLORS.textGray} 
                                                />
                                            </View>
                                            <View style={styles.inputGroup}>
                                                <Text style={styles.inputLabel}>Positions (comma separated)</Text>
                                                <TextInput 
                                                    placeholder={SOCIETY_POSITIONS.join(', ')} 
                                                    value={formData.positions} 
                                                    onChangeText={(v) => handleFormChange("positions", v)} 
                                                    style={styles.input} 
                                                    placeholderTextColor={COLORS.textGray} 
                                                />
                                                <Text style={styles.inputHint}>Leave empty to use default positions</Text>
                                            </View>
                                        </>
                                    )}
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Society *</Text>
                                        <TextInput
                                            placeholder="e.g., Computer Science Society"
                                            value={formData.society}
                                            onChangeText={(v) => handleFormChange("society", v)}
                                            style={styles.input}
                                            placeholderTextColor={COLORS.textGray}
                                        />
                                    </View>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Start Date *</Text>
                                        <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, start: true })} style={styles.datePickerButton}>
                                            <Ionicons name="calendar" size={20} color={COLORS.secondary} />
                                            <Text style={styles.datePickerText}>
                                                {formData.startDate?.toDateString() || "Select start date"}
                                            </Text>
                                        </TouchableOpacity>
                                        {showDatePicker.start && (
                                            <DateTimePicker 
                                                value={formData.startDate instanceof Date ? formData.startDate : new Date()} 
                                                mode="date" 
                                                onChange={(e, d) => { 
                                                    setShowDatePicker({ ...showDatePicker, start: false }); 
                                                    if(d) handleFormChange("startDate", d); 
                                                }} 
                                            />
                                        )}
                                    </View>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>End Date *</Text>
                                        <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, end: true })} style={styles.datePickerButton}>
                                            <Ionicons name="calendar" size={20} color={COLORS.secondary} />
                                            <Text style={styles.datePickerText}>
                                                {formData.endDate?.toDateString() || "Select end date"}
                                            </Text>
                                        </TouchableOpacity>
                                        {showDatePicker.end && (
                                            <DateTimePicker 
                                                value={formData.endDate instanceof Date ? formData.endDate : new Date()} 
                                                mode="date" 
                                                onChange={(e, d) => { 
                                                    setShowDatePicker({ ...showDatePicker, end: false }); 
                                                    if(d) handleFormChange("endDate", d); 
                                                }} 
                                            />
                                        )}
                                    </View>
                                </>
                            )}
                            
                            {(modalType === "createAnnouncement" || modalType === "editAnnouncement") && (
                                <>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Title *</Text>
                                        <TextInput 
                                            placeholder="Announcement title" 
                                            value={formData.title} 
                                            onChangeText={(v) => handleFormChange("title", v)} 
                                            style={styles.input} 
                                            placeholderTextColor={COLORS.textGray} 
                                        />
                                    </View>
                                    <View style={styles.inputGroup}>
                                        <Text style={styles.inputLabel}>Message *</Text>
                                        <TextInput 
                                            placeholder="Your message to all users" 
                                            value={formData.message} 
                                            onChangeText={(v) => handleFormChange("message", v)} 
                                            style={[styles.input, styles.textArea]} 
                                            multiline 
                                            numberOfLines={5}
                                            placeholderTextColor={COLORS.textGray} 
                                        />
                                    </View>
                                </>
                            )}
                            
                            {modalType === "viewCandidate" && selectedItem && (
                                <View style={styles.profileView}>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="person" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Name:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.userProfile?.username || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="mail" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Email:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.userProfile?.email || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="briefcase" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Position:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.position || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="thumbs-up" size={18} color={COLORS.success} />
                                        <Text style={styles.profileLabel}>Vote Count:</Text>
                                        <Text style={[styles.profileValue, { color: COLORS.success, fontWeight: 'bold' }]}>{selectedItem.voteCount || 0}</Text>
                                    </View>
                                    <View style={styles.profileSection}>
                                        <Text style={styles.profileSectionTitle}>Description:</Text>
                                        <Text style={styles.profileDescription}>{selectedItem.description || 'No description provided.'}</Text>
                                    </View>
                                    {selectedItem.image && (
                                        <View style={styles.profileItem}>
                                            <Ionicons name="image" size={18} color={COLORS.secondary} />
                                            <Text style={styles.profileLabel}>Image:</Text>
                                            <Text style={styles.profileValue} numberOfLines={1} ellipsizeMode="middle">{selectedItem.image}</Text>
                                        </View>
                                    )}
                                </View>
                            )}
                            
                            {modalType === "viewApplication" && selectedItem && (
                                <View style={styles.profileView}>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="person" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Applicant:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.userProfile?.username || selectedItem.fullName || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="mail" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Email:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.email || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="card" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Reg No:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.regNo || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileItem}>
                                        <Ionicons name="briefcase" size={18} color={COLORS.secondary} />
                                        <Text style={styles.profileLabel}>Position Applied:</Text>
                                        <Text style={styles.profileValue}>{selectedItem.position || 'N/A'}</Text>
                                    </View>
                                    <View style={styles.profileSection}>
                                        <Text style={styles.profileSectionTitle}>Manifesto/Bio:</Text>
                                        <Text style={styles.profileDescription}>{selectedItem.manifesto || 'No manifesto provided.'}</Text>
                                    </View>
                                    
                                    <View style={styles.modalActionGroup}>
                                        <StyledButton 
                                            title="Approve" 
                                            onPress={() => approveApplication(selectedItem)} 
                                            iconName="checkmark-circle" 
                                            gradient={['#10B981', '#34D399']}
                                        />
                                        <StyledButton 
                                            title="Reject" 
                                            onPress={() => rejectApplication(selectedItem.id)} 
                                            iconName="close-circle" 
                                            gradient={[COLORS.danger, '#DC2626']}
                                        />
                                    </View>
                                </View>
                            )}
                        </ScrollView>
                        
                        {submitAction && (modalType !== "viewApplication" && modalType !== "viewCandidate") && (
                            <View style={styles.modalFooter}>
                                <StyledButton 
                                    title={submitButtonTitle} 
                                    onPress={submitAction} 
                                    iconName="checkmark-circle" 
                                    gradient={COLORS.secondaryGradient}
                                />
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
        );
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
            <SafeAreaView style={styles.safeArea}>
                {/* Header */}
                <LinearGradient
                    colors={COLORS.primaryGradient}
                    style={styles.header}
                >
                    <View style={styles.headerContent}>
                        <View>
                            <Text style={styles.title}>Dashboard</Text>
                            <Text style={styles.subtitle}>E-Voting System Control Panel</Text>
                        </View>
                        <TouchableOpacity 
                            style={styles.logoutButton}
                            onPress={() => auth.signOut()}
                        >
                            <LinearGradient
                                colors={[COLORS.secondary, COLORS.white]}
                                style={styles.logoutGradient}
                            > 
                                <Ionicons name="log-out" size={20} color={COLORS.white} />
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                {/* Navigation Tabs */}
                <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false}
                    style={styles.tabBarContainer}
                >
                    <LinearGradient
                        colors={[COLORS.white, COLORS.softGray]}
                        style={styles.tabBar}
                    >
                        {["Dashboard", "Users", "Candidates", "Elections", "Voting", "Results", "Announcements", "Reports"].map((tab) => (
                            <TouchableOpacity 
                                key={tab} 
                                onPress={() => setActiveTab(tab)} 
                                style={styles.tabWrapper}
                            >
                                <View style={[
                                    styles.tab,
                                    activeTab === tab && styles.activeTab
                                ]}>
                                    <Ionicons 
                                        name={
                                            tab === "Dashboard" ? "grid" :
                                            tab === "Users" ? "people" :
                                            tab === "Candidates" ? "trophy" :
                                            tab === "Elections" ? "calendar" :
                                            tab === "Voting" ? "lock-closed" :
                                            tab === "Results" ? "podium" :
                                            tab === "Announcements" ? "megaphone" :
                                            "document-text"
                                        } 
                                        size={18} 
                                        color={activeTab === tab ? COLORS.secondary : COLORS.textGray}
                                        style={styles.tabIcon}
                                    />
                                    <Text style={[
                                        styles.tabText,
                                        activeTab === tab && styles.activeTabText
                                    ]}>
                                        {tab}
                                    </Text>
                                </View>
                                {activeTab === tab && (
                                    <View style={styles.tabIndicator}>
                                        <LinearGradient
                                            colors={COLORS.secondaryGradient}
                                            style={styles.tabIndicatorGradient}
                                        />
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </LinearGradient>
                </ScrollView>

                {/* Main Content */}
                <View style={styles.contentArea}>
                    {renderTabContent()}
                </View>

                {/* Modal */}
                {renderModal()}

                {/* Loading Overlay */}
                {loading && (
                    <View style={styles.loadingOverlay}>
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color={COLORS.secondary} />
                            <Text style={styles.loadingText}>Processing...</Text>
                        </View>
                    </View>
                )}
            </SafeAreaView>
        </View>
    );
}

// --- ENHANCED STYLESHEET ---
const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: COLORS.softGray 
    },
    safeArea: {
        flex: 1,
    },
    
    // Header Styles
    header: {
        paddingTop: 50,
        paddingBottom: 20,
        paddingHorizontal: 20,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: { 
        fontSize: 28, 
        fontWeight: "800", 
        color: COLORS.white, 
        letterSpacing: 0.5,
        textShadowColor: 'rgba(0, 0, 0, 0.2)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    subtitle: { 
        fontSize: 14, 
        color: COLORS.lightBlue, 
        marginTop: 4,
        opacity: 0.9,
    },
    logoutButton: {
        borderRadius: 12,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    logoutGradient: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    
    // Tab Bar Styles
    tabBarContainer: {
        maxHeight: 70,
    },
    tabBar: {
        flexDirection: 'row',
        paddingHorizontal: 15,
        paddingVertical: 12,
        minHeight: 70,
    },
    tabWrapper: {
        position: 'relative',
        marginHorizontal: 4,
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        backgroundColor: 'transparent',
        minWidth: 100,
    },
    activeTab: {
        backgroundColor: COLORS.white,
        elevation: 4,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    tabIcon: {
        marginRight: 8,
    },
    tabText: { 
        color: COLORS.textGray, 
        fontWeight: "600", 
        fontSize: 14,
    },
    activeTabText: {
        color: COLORS.secondary,
        fontWeight: '700'
    },
    tabIndicator: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 3,
        borderRadius: 2,
        overflow: 'hidden',
    },
    tabIndicatorGradient: {
        flex: 1,
    },
    
    // Content Areas
    dashboardContainer: { 
        flex: 1,
        paddingBottom: 20,
    },
    sectionContainer: { 
        flex: 1,
        padding: 15,
        paddingBottom: 40,
        // paddingRight:20,
    },
    contentArea: {
        flex: 1,
    },
    // Welcome Header
    welcomeHeader: {
        margin: 20,
        borderRadius: 20,
        overflow: 'hidden',
        elevation: 5,
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    welcomeGradient: {
        padding: 24,
    },
    welcomeContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    welcomeTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: COLORS.white,
        marginBottom: 4,
    },
    welcomeSubtitle: {
        fontSize: 14,
        color: COLORS.lightBlue,
        opacity: 0.9,
    },
    
    // Section Headers
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginHorizontal: 20,
        marginTop: 15,
        marginBottom: 20,
    },
    sectionTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    sectionTitleLine: {
        width: 4,
        height: 24,
        backgroundColor: COLORS.secondary,
        borderRadius: 2,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: COLORS.primary,
        marginBottom: 2,
    },
    sectionSubtitle: {
        fontSize: 13,
        color: COLORS.textGray,
    },
    
    // View All Button
    viewAllButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.secondary + '10',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: COLORS.secondary + '30',
        gap: 6,
    },
    viewAllText: {
        color: COLORS.secondary,
        fontSize: 14,
        fontWeight: '600',
    },
    
    // Stats Grid - 2 cards per row
    statsGrid: {
        paddingHorizontal: 20,
        marginBottom: 10,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
        gap: 16,
    },
    statCardWrapper: {
        flex: 1,
    },
    statCardContainer: {
        flex: 1,
    },
    statCard: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 18,
        position: 'relative',
        overflow: 'hidden',
        elevation: 4,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    cardGradient: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 4,
    },
    statCardContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardIconContainer: {
        width: 50,
        height: 50,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    statTextContainer: {
        flex: 1,
    },
    cardNumber: { 
        fontSize: 26, 
        color: COLORS.primary, 
        fontWeight: "bold", 
        marginBottom: 2,
    },
    cardLabel: { 
        color: COLORS.textGray, 
        fontSize: 12,
        fontWeight: '600',
        marginBottom: 4,
    },
    detailContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    detailDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    cardDetail: { 
        color: COLORS.secondary, 
        fontSize: 11, 
        fontWeight: '600'
    },
    cardDecoration: {
        position: 'absolute',
        top: -15,
        right: -15,
    },
    decorationCircle: {
        width: 50,
        height: 50,
        borderRadius: 25,
        opacity: 0.3,
    },

    // Quick Actions Grid - 2 cards per row
    quickActionsGrid: {
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    quickActionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
        gap: 16,
    },
    quickActionCard: {
        flex: 1,
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    quickActionGradient: {
        padding: 18,
        alignItems: 'center',
    },
    quickActionIcon: {
        width: 50,
        height: 50,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    quickActionTitle: {
        color: COLORS.primary,
        fontSize: 15,
        fontWeight: 'bold',
        marginBottom: 4,
        textAlign: 'center',
    },
    quickActionDesc: {
        color: COLORS.textGray,
        fontSize: 11,
        textAlign: 'center',
        lineHeight: 14,
    },
    
    // Announcement Items
    announcementItem: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.borderGray,
        elevation: 2,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    announcementIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: COLORS.secondary + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    announcementContent: {
        flex: 1,
    },
    announcementItemTitle: {
        color: COLORS.primary,
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    announcementItemMessage: {
        color: COLORS.textGray,
        fontSize: 13,
        marginBottom: 4,
    },
    announcementItemDate: {
        color: COLORS.textGray,
        fontSize: 11,
        opacity: 0.7,
    },
    
    // Active Elections
    horizontalScroll: {
        marginLeft: 20,
        marginBottom: 20,
    },
    activeElectionCard: {
        width: 280,
        borderRadius: 16,
        marginRight: 16,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    electionCardGradient: {
        padding: 20,
    },
    electionCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    electionStatusBadge: {
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.success + '40',
    },
    electionStatusText: {
        color: COLORS.success,
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    electionCardTitle: {
        color: COLORS.primary,
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    electionCardSociety: {
        color: COLORS.secondary,
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 12,
    },
    electionCardDates: {
        color: COLORS.textGray,
        fontSize: 12,
    },
    
    // User Cards
    userCard: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
        elevation: 2,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    userCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    userAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: COLORS.secondary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
        borderWidth: 2,
        borderColor: COLORS.secondary + '30',
    },
    userAvatarText: {
        color: COLORS.secondary,
        fontSize: 20,
        fontWeight: 'bold',
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        color: COLORS.primary,
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 2,
    },
    userEmail: {
        color: COLORS.textGray,
        fontSize: 13,
    },
    roleBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    roleText: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    userCardActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: COLORS.borderGray,
    },
    switchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    switchLabel: {
        color: COLORS.textGray,
        fontSize: 13,
        fontWeight: '600',
    },
    actionButtons: {
        flexDirection: 'row',
        gap: 8,
    },
    actionIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    
    // Section Cards
    sectionCard: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 20,
        marginHorizontal: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    sectionCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    sectionCardTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    sectionCardTitleGroup: {
        flex: 1,
    },
    sectionCardTitle: {
        color: COLORS.primary,
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 2,
    },
    sectionCardSubtitle: {
        color: COLORS.textGray,
        fontSize: 13,
    },
    countBadge: {
        backgroundColor: COLORS.softGray,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    countBadgeText: {
        color: COLORS.primary,
        fontSize: 14,
        fontWeight: 'bold',
    },
    
    // Candidate Items
    candidateItem: {
        backgroundColor: COLORS.softGray,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
    },
    candidateItemContent: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    candidateAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: COLORS.secondary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    candidateAvatarText: {
        color: COLORS.secondary,
        fontSize: 18,
        fontWeight: 'bold',
    },
    candidateDetails: {
        flex: 1,
    },
    candidateName: {
        color: COLORS.primary,
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 6,
    },
    candidateInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 2,
    },
    candidateInfo: {
        color: COLORS.textGray,
        fontSize: 13,
    },
    voteCountContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        gap: 6,
    },
    voteCountText: {
        color: COLORS.success,
        fontSize: 13,
        fontWeight: '600',
    },
    candidateItemActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 8,
    },
    iconButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    
    // Election Cards
    electionCard: {
        borderRadius: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    electionTitleContainer: {
        flex: 1,
    },
    electionTitle: {
        color: COLORS.primary,
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    societyTag: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.softGray,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        alignSelf: 'flex-start',
        gap: 4,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    societyTagText: {
        color: COLORS.textGray,
        fontSize: 12,
        fontWeight: '600',
    },
    electionDetail: {
        color: COLORS.textGray,
        fontSize: 13,
        marginBottom: 8,
    },
    electionDescription: {
        color: COLORS.textGray,
        fontSize: 13,
        marginTop: 8,
        fontStyle: 'italic',
    },
    electionActions: {
        flexDirection: 'row',
        marginTop: 12,
        flexWrap: 'wrap',
        gap: 8,
    },
    
    // Voting Stats
    statsCard: {
        borderRadius: 16,
        marginHorizontal: 20,
        marginBottom: 20,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    statsCardGradient: {
        padding: 24,
        alignItems: 'center',
    },
    statsCardNumber: {
        fontSize: 42,
        color: COLORS.white,
        fontWeight: 'bold',
        marginVertical: 8,
    },
    statsCardLabel: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '600',
    },
    statsCardSubLabel: {
        color: 'rgba(255, 255, 255, 0.8)',
        fontSize: 12,
        marginTop: 4,
    },
    votingStatsCard: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: COLORS.borderGray,
        elevation: 2,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    votingStatsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    votingStatsTitle: {
        color: COLORS.primary,
        fontSize: 16,
        fontWeight: 'bold',
        flex: 1,
    },
    votingStatsContent: {
        alignItems: 'center',
    },
    voteCountDisplay: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    voteCountNumber: {
        color: COLORS.secondary,
        fontSize: 24,
        fontWeight: 'bold',
    },
    voteCountLabel: {
        color: COLORS.textGray,
        fontSize: 14,
    },
    voteSubText: {
        color: COLORS.textGray,
        fontSize: 11,
    },
    
    // Result Cards
    resultCard: {
        borderRadius: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    resultCardGradient: {
        padding: 20,
    },
    resultHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    resultTitle: {
        color: COLORS.primary,
        fontSize: 18,
        fontWeight: 'bold',
        flex: 1,
    },
    calculatedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.success + '20',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        gap: 6,
    },
    calculatedText: {
        color: COLORS.success,
        fontSize: 12,
        fontWeight: '600',
    },
    pendingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.textGray + '20',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        gap: 6,
    },
    pendingText: {
        color: COLORS.textGray,
        fontSize: 12,
        fontWeight: '600',
    },
    resultActions: {
        flexDirection: 'row',
        marginTop: 12,
        flexWrap: 'wrap',
        gap: 8,
    },
    publishedIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: COLORS.borderGray,
        gap: 6,
    },
    publishedText: {
        color: COLORS.success,
        fontSize: 13,
        fontWeight: '600',
    },
    
    // Announcement Cards
    announcementCard: {
        borderRadius: 16,
        marginHorizontal: 20,
        marginBottom: 12,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    announcementCardGradient: {
        padding: 20,
    },
    announcementHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 12,
    },
    announcementTitle: {
        color: COLORS.primary,
        fontSize: 18,
        fontWeight: 'bold',
        flex: 1,
    },
    announcementMessage: {
        color: COLORS.textGray,
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 10,
    },
    announcementDate: {
        color: COLORS.textGray,
        fontSize: 12,
        marginBottom: 12,
        opacity: 0.8,
    },
    announcementActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    
    // Report Cards
    reportDescription: {
        color: COLORS.textGray,
        fontSize: 14,
        marginHorizontal: 20,
        marginBottom: 20,
        lineHeight: 20,
    },
    reportGrid: {
        gap: 15, // Adds space between cards
        paddingBottom: 20,
    },
    reportCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 12,
        flexDirection: 'row', // Aligns items horizontally
        alignItems: 'center', // Centers items vertically
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    reportIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#F8FAFC',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12, // Space between icon and text
    },
    reportContent: {
        flex: 1, // THIS FIXES THE LAYOUT ISSUE. It takes up all remaining space.
        marginRight: 10, // Adds breathing room before the button
    },
    reportTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#0A1833',
        marginBottom: 2,
    },
    reportSubtitle: {
        fontSize: 12,
        color: '#64748B',
        flexWrap: 'wrap', // Ensures text wraps if it gets too long
    },
    buttonContainer: {
        // Optional: ensures button doesn't shrink if text is huge
        minWidth: 100, 
        borderRadius:20,
    },
    
    // Empty States
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
        paddingHorizontal: 40,
    },
    emptyStateText: {
        color: COLORS.textGray,
        fontSize: 16,
        fontWeight: '500',
        marginTop: 12,
        textAlign: 'center',
    },
    emptySection: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    emptySectionText: {
        color: COLORS.textGray,
        fontSize: 14,
        marginTop: 8,
    },
    
    // Buttons
    actionGroup: { 
        flexDirection: 'row', 
        marginHorizontal: 20,
        marginBottom: 20,
        gap: 10,
    },
    buttonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonIcon: {
        marginRight: 8,
    },
    styledButton: { 
        borderRadius: 14, 
        minHeight: 56,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: COLORS.secondary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    styledButtonSmall: {
        borderRadius: 10,
        minHeight: 36,
        paddingHorizontal: 16,
        overflow: 'hidden',
    },
    gradientBackground: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    styledButtonText: { 
        fontSize: 16, 
        fontWeight: "700",
        letterSpacing: 0.3
    },
    styledButtonTextSmall: {
        fontSize: 13,
        fontWeight: '600'
    },
    
    // Status Badges
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    statusBadgeText: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.5,
        color: COLORS.primary,
    },
    statusActive: { 
        backgroundColor: COLORS.success + '30',
        borderWidth: 1,
        borderColor: COLORS.success,
    },
    statusEnded: { 
        backgroundColor: COLORS.danger + '20',
        borderWidth: 1,
        borderColor: COLORS.danger,
    },
    statusPending: { 
        backgroundColor: COLORS.warning + '30',
        borderWidth: 1,
        borderColor: COLORS.warning,
    },
    
    // Modal Styles
    modalOverlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: COLORS.overlay,
    },
    modalContainer: { 
        backgroundColor: COLORS.white, 
        borderRadius: 20, 
        width: "90%", 
        maxHeight: "85%", 
        elevation: 20, 
        shadowColor: '#000', 
        shadowOpacity: 0.3, 
        shadowRadius: 20, 
        shadowOffset: { width: 0, height: 10 }, 
        overflow: 'hidden'
    },
    modalHeader: {
        padding: 20,
        paddingBottom: 16,
    },
    modalTitle: { 
        fontSize: 22, 
        fontWeight: "bold", 
        color: COLORS.white,
        flex: 1,
    },
    modalClose: {
        position: 'absolute',
        top: 16,
        right: 16,
        padding: 4,
    },
    modalBody: {
        padding: 20,
        maxHeight: '70%',
    },
    modalFooter: {
        padding: 20,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: COLORS.borderGray,
    },
    modalActionGroup: { 
        flexDirection: 'row', 
        justifyContent: 'space-around', 
        marginTop: 20,
        gap: 12,
    },
    
    // Input Styles
    inputGroup: {
        marginBottom: 20,
    },
    inputLabel: {
        color: COLORS.primary,
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
    },
    inputHint: {
        color: COLORS.textGray,
        fontSize: 12,
        marginTop: 6,
        fontStyle: 'italic',
    },
    input: { 
        backgroundColor: COLORS.softGray, 
        borderRadius: 10, 
        padding: 14, 
        color: COLORS.primary, 
        borderColor: COLORS.borderGray, 
        borderWidth: 1.5, 
        fontSize: 15,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
        paddingTop: 12,
    },
    datePickerButton: { 
        flexDirection: 'row', 
        alignItems: 'center',
        backgroundColor: COLORS.softGray,
        padding: 14,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: COLORS.borderGray,
    },
    datePickerText: { 
        marginLeft: 12, 
        color: COLORS.primary,
        fontSize: 15,
        flex: 1,
    },
    
    // Profile View (Modal)
    profileView: {
        gap: 16,
    },
    profileItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.borderGray,
    },
    profileLabel: {
        color: COLORS.textGray,
        fontSize: 14,
        fontWeight: '600',
        minWidth: 100,
    },
    profileValue: {
        color: COLORS.primary,
        fontSize: 15,
        flex: 1,
        fontWeight: '500',
    },
    profileSection: {
        marginTop: 8,
    },
    profileSectionTitle: {
        color: COLORS.primary,
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 8,
    },
    profileDescription: {
        color: COLORS.textGray,
        fontSize: 14,
        lineHeight: 22,
        backgroundColor: COLORS.softGray,
        padding: 14,
        borderRadius: 10,
        borderLeftWidth: 3,
        borderLeftColor: COLORS.secondary,
    },
    
    // Loading Overlay
    loadingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: COLORS.overlay,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
    },
    loadingContainer: {
        backgroundColor: COLORS.white,
        padding: 32,
        borderRadius: 20,
        alignItems: 'center',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
    },
    loadingText: {
        color: COLORS.primary,
        fontSize: 16,
        marginTop: 16,
        fontWeight: '600',
    },
});