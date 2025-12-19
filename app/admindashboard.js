import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as DocumentPicker from 'expo-document-picker';
// import * as FileSystem from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from "expo-linear-gradient";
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

// Enhanced Color Palette
const COLORS = {
  darkBlue: '#0A1833',
  teal: '#007BA7',
  lightBlue: '#C6E5FF',
  redStart: '#FF6B6B',
  redEnd: '#FF8E53',
  white: '#FFFFFF',
  softGray: '#f8fafc',
  gray: '#f5f5f5',
  borderGray: '#E5E9F0',
  textGray: '#8E9AAF',
  highlight: '#00D4FF',
  overlay: 'rgba(10,24,51,0.95)',
  overlayEnd: 'rgba(0,123,167,0.92)',
  error: '#FF6B6B',
  success: '#10B981',
  warning: '#F59E0B',
  purple: '#8B5CF6',
  cardBg: 'rgba(255,255,255,0.05)',
};

// Helper Component: Enhanced StyledButton with animation
const StyledButton = ({ title, onPress, color = COLORS.teal, iconName, disabled = false, size = 'medium' }) => {
  const [scaleAnim] = useState(new Animated.Value(1));

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.95, useNativeDriver: true }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
  };

  const buttonSize = size === 'small' ? style.styledButtonSmall : style.styledButton;
  const textSize = size === 'small' ? style.styledButtonTextSmall : style.styledButtonText;

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity 
        style={[
          buttonSize, 
          { backgroundColor: disabled ? COLORS.textGray : color }
        ]} 
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        activeOpacity={0.8}
      >
        {iconName && <Ionicons name={iconName} size={size === 'small' ? 16 : 18} color={COLORS.white} style={{ marginRight: 6 }} />}
        <Text style={textSize}>{title}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

// Enhanced StatCard with gradient and animation
const StatCard = ({ icon, number, label, detail, color = COLORS.teal }) => {
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <Animated.View style={{ opacity: fadeAnim }}>
      <LinearGradient colors={['#FFFFFF', '#F8FAFC']} style={style.card}>
        <View style={style.cardIconContainer}>
          <Ionicons name={icon} size={32} color={color} />
        </View>
        <Text style={style.cardNumber}>{number}</Text>
        <Text style={style.cardLabel}>{label}</Text>
        {detail && <Text style={style.cardDetail}>{detail}</Text>}
      </LinearGradient>
    </Animated.View>
  );
};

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

    // Real-time listeners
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
      unsubUsers(); 
      unsubApps(); 
      unsubElections(); 
      unsubAnnouncements(); 
      unsubVotes(); 
      unsubCands(); 
      unsubResults(); 
      clearInterval(intervalId);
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

  // --- UTILITY HANDLERS ---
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
    // 1. Check if dates are valid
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

              // ✅ LOGIC FIX: Reset votes ONLY here (When starting)
              const candidatesSnap = await getDocs(collection(db, "candidates"));
              const resetPromises = candidatesSnap.docs.map(candidateDoc => 
                updateDoc(candidateDoc.ref, { voteCount: 0 })
              );
              await Promise.all(resetPromises);

              // Set election to Active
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
  
  // --- MAIN FUNCTION: Button Action ---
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
                
                // 1. Run Calculation Logic FIRST
                const success = await calculateResults(electionId);
                
                // 2. Only if calculation runs (even with 0 votes), close the election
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

    // Add society if provided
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
        
        // 1. Get Candidates
        const candidatesSnap = await getDocs(collection(db, "candidates"));
        const candidatesMap = {};
        candidatesSnap.forEach(doc => {
            candidatesMap[doc.id] = { id: doc.id, ...doc.data() };
            if (doc.data().userId) {
                candidatesMap[doc.data().userId] = { id: doc.id, ...doc.data() };
            }
        });

        // 2. Get Votes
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
            // Nested Map Strategy
            if (data.votes && typeof data.votes === 'object') {
                Object.values(data.votes).forEach(candidateId => {
                    if (candidateId && typeof candidateId === 'string') {
                        realVoteCounts[candidateId.trim()] = (realVoteCounts[candidateId.trim()] || 0) + 1;
                    }
                });
            } 
            // Flat Structure Strategy
            else if (data.candidateId) {
                 realVoteCounts[data.candidateId.trim()] = (realVoteCounts[data.candidateId.trim()] || 0) + 1;
            }
        });

        // 3. Group & Format Results
        const finalResults = {};
        const uniqueCandidates = Object.values(candidatesMap).reduce((acc, current) => {
            const x = acc.find(item => item.id === current.id);
            if (!x) return acc.concat([current]);
            return acc;
        }, []);

        const positions = [...new Set(uniqueCandidates.map(c => c.position || "General"))];

        positions.forEach(position => {
            // A. Calculate Scores using Full Data (Internal use only)
            const calculatedCandidates = uniqueCandidates
                .filter(c => (c.position || "General") === position)
                .map(c => ({
                    id: c.id,
                    // We keep Name here just to determine the Winner's Name string
                    name: c.name || c.fullName || "Unknown", 
                    voteCount: realVoteCounts[c.id] || realVoteCounts[c.userId] || 0
                }));

            // B. Sort
            calculatedCandidates.sort((a, b) => b.voteCount - a.voteCount);

            // C. Determine Winner
            const winner = calculatedCandidates[0];
            const hasVotes = winner && winner.voteCount > 0;

            // D. Create "Slim" Array for Database (ONLY ID & Count)
            const slimCandidates = calculatedCandidates.map(c => ({
                candidateId: c.id,
                voteCount: c.voteCount
            }));

            finalResults[position] = {
                // We still save the Winner's Name at the top level for easy display
                winnerId: hasVotes ? winner.id : null,
                winnerName: hasVotes ? winner.name : "No Votes Cast",
                votes: hasVotes ? winner.voteCount : 0,
                // This array is now very small/clean
                allCandidates: slimCandidates 
            };
        });

        // 4. Save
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
// --- 5. ANNOUNCEMENTS (Add this section) ---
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
  // --- 6. ENHANCED REPORTS (FIXED UTF8 ENCODING) ---
  const generateReport = async (type) => {
        setLoading(true);
        try {
            let reportData = [];
            let filename = `report_${type}_${new Date().getTime()}.csv`;

            // 1. Prepare Data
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

            // 3. Convert to CSV
            const csv = Papa.unparse(reportData);
            
            // 4. Save File
            // ✅ FIX 2: Use 'utf8' string directly. 
            // Note: If you still get a deprecated error, ensure you are using 'expo-file-system/legacy' in imports
            const fileUri = FileSystem.documentDirectory + filename;
            await FileSystem.writeAsStringAsync(fileUri, csv, {
                encoding: 'utf8' 
            });

            // 5. Share File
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
  // --- RENDER FUNCTIONS ---
  const renderTabContent = () => {
    const containerStyle = activeTab === "Dashboard" ? style.dashboardContainer : style.section;

    switch (activeTab) {
      case "Dashboard":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>E-Voting System Overview</Text>
            <View style={style.grid}>
              {loading ? <ActivityIndicator size="large" color={COLORS.white} /> : (
                <>
                  <StatCard icon="people" number={stats.totalUsers} label="Total Users" color={COLORS.teal} />
                  
                  <StatCard icon="trophy" number={stats.totalCandidates} label="Candidates" color={COLORS.teal} />
                  <StatCard icon="checkbox" number={stats.pendingApplications} label="Pending Apps" detail={`${stats.pendingApplications} waiting`} color={COLORS.teal} />
                  <StatCard icon="calendar" number={stats.activeElections} label="Active Elections" color={COLORS.teal} />
                  
                </>
              )}
            </View>
            
            <View style={style.quickActionsContainer}>
              <Text style={style.subTitle}>⚡ Quick Actions</Text>
              <View style={style.quickActionsGrid}>
                <TouchableOpacity style={style.quickActionCard} onPress={() => setActiveTab("Users")}>
                  <Ionicons name="person-add" size={28} color={COLORS.teal} />
                  <Text style={style.quickActionText}>Add User</Text>
                </TouchableOpacity>
                <TouchableOpacity style={style.quickActionCard} onPress={() => setActiveTab("Elections")}>
                  <Ionicons name="add-circle" size={28} color={COLORS.success} />
                  <Text style={style.quickActionText}>New Election</Text>
                </TouchableOpacity>
                <TouchableOpacity style={style.quickActionCard} onPress={() => setActiveTab("Announcements")}>
                  <Ionicons name="megaphone" size={28} color={COLORS.highlight} />
                  <Text style={style.quickActionText}>Announce</Text>
                </TouchableOpacity>
                <TouchableOpacity style={style.quickActionCard} onPress={() => setActiveTab("Reports")}>
                  <Ionicons name="document-text" size={28} color={COLORS.purple} />
                  <Text style={style.quickActionText}>Reports</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={style.subTitle}>📣 Recent Announcements</Text>
            {announcements.length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="megaphone-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No announcements yet</Text>
              </View>
            ) : (
              announcements.slice(0, 3).map(item => (
                <View key={item.id} style={[style.listItem, { backgroundColor: COLORS.lightBlue + '15', marginBottom: 10 }]}>
                  <Ionicons name="megaphone" size={20} color={COLORS.highlight} style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={style.listItemTextBold}>{item.title}</Text>
                    <Text style={style.listItemText}>{item.message.substring(0, 60)}...</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        );
      
      case "Users":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>👤 User Management</Text>
            <View style={style.actionGroup}>
              <StyledButton 
                title="Create User" 
                onPress={() => openModal("createUser")} 
                iconName="person-add" 
              />
              <StyledButton 
                title={importing ? "Importing..." : "Bulk Import"} 
                onPress={bulkImportUsers} 
                iconName="cloud-upload" 
                color={COLORS.purple} 
                disabled={importing}
              />
            </View>
            {users.length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="people-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No users found</Text>
              </View>
            ) : (
              <FlatList
                data={users}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <View style={style.listItem}>
                    <View style={style.userAvatar}>
                      <Text style={style.userAvatarText}>{item.username.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={style.listItemTextBold}>{item.username}</Text>
                      <Text style={style.listItemText}>
                        <Ionicons name="mail" size={12} /> {item.email}
                      </Text>
                      <View style={[style.badge, style[`badge${item.role.charAt(0).toUpperCase() + item.role.slice(1)}`]]}>
                        <Text style={style.badgeText}>{item.role.toUpperCase()}</Text>
                      </View>
                    </View>
                    <View style={style.rowActions}>
                      <View style={{ alignItems: 'center', marginRight: 10 }}>
                        <Text style={[style.listItemTextSmall, { marginBottom: 2 }]}>Active</Text>
                        <Switch
                          trackColor={{ false: COLORS.textGray, true: COLORS.success }}
                          thumbColor={COLORS.white}
                          ios_backgroundColor={COLORS.textGray}
                          value={item.active}
                          onValueChange={(val) => toggleUserActive(item.id, val)}
                        />
                      </View>
                      <TouchableOpacity onPress={() => openModal("updateRole", item)} style={style.actionIcon}>
                        <Ionicons name="create" size={22} color={COLORS.teal} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteUser(item.id)} style={style.actionIcon}>
                        <Ionicons name="trash" size={22} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                scrollEnabled={false}
              />
            )}
          </ScrollView>
        );
      
      case "Candidates":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>🏆 Candidate Management</Text>
            
            <View style={style.candidateSection}>
              <View style={style.sectionHeader}>
                <Text style={style.subTitle}>⏳ Pending Applications</Text>
                <View style={style.countBadge}>
                  <Text style={style.countBadgeText}>{candidateApplications.length}</Text>
                </View>
              </View>
              
              {candidateApplications.length === 0 ? (
                <View style={style.emptyState}>
                  <Ionicons name="checkbox-outline" size={48} color={COLORS.textGray} />
                  <Text style={style.emptyStateText}>No pending applications</Text>
                </View>
              ) : (
                <FlatList
                  data={candidateApplications}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => {
                    const user = findUserByApplicationId(item.id);
                    const userName = user?.username || item.fullName || 'Unknown User';
                    
                    return (
                      <View style={[style.listItem, { borderLeftColor: COLORS.warning, borderLeftWidth: 4 }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={style.listItemTextBold}>{userName}</Text>
                          <Text style={style.listItemText}>
                            <Ionicons name="briefcase" size={12} /> Position: {item.position}
                          </Text>
                          <Text style={style.listItemText}>
                            <Ionicons name="card" size={12} /> Reg: {item.regNo || 'N/A'}
                          </Text>
                        </View>
                        <View style={style.rowActions}>
                          <TouchableOpacity onPress={() => viewApplicationDetails(item)} style={[style.actionButton, { backgroundColor: COLORS.highlight + '20' }]}>
                            <Ionicons name="eye" size={18} color={COLORS.highlight} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => approveApplication(item)} style={[style.actionButton, { backgroundColor: COLORS.success + '20' }]}>
                            <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => rejectApplication(item.id)} style={[style.actionButton, { backgroundColor: COLORS.error + '20' }]}>
                            <Ionicons name="close-circle" size={18} color={COLORS.error} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  }}
                  scrollEnabled={false}
                />
              )}
            </View>

            <View style={style.candidateSection}>
              <View style={style.sectionHeader}>
                <Text style={style.subTitle}>✅ Approved Candidates</Text>
                <View style={[style.countBadge, { backgroundColor: COLORS.success + '20' }]}>
                  <Text style={[style.countBadgeText, { color: COLORS.success }]}>{candidates.length}</Text>
                </View>
              </View>
              
              {candidates.length === 0 ? (
                <View style={style.emptyState}>
                  <Ionicons name="trophy-outline" size={48} color={COLORS.textGray} />
                  <Text style={style.emptyStateText}>No approved candidates</Text>
                </View>
              ) : (
                <FlatList
                  data={candidates}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => {
                    const user = findUserByCandidateId(item.id);
                    return (
                      <View style={[style.listItem, { borderLeftColor: COLORS.success, borderLeftWidth: 4 }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={style.listItemTextBold}>{user.username || 'Unknown User'}</Text>
                          <Text style={style.listItemText}>
                            <Ionicons name="briefcase" size={12} /> {item.position}
                          </Text>
                          <View style={style.voteCountContainer}>
                            <Ionicons name="thumbs-up" size={14} color={COLORS.success} />
                            <Text style={style.voteCountText}>{item.voteCount || 0} votes</Text>
                          </View>
                        </View>
                        <View style={style.rowActions}>
                          <TouchableOpacity onPress={() => viewCandidateProfile(item)} style={[style.actionButton, { backgroundColor: COLORS.highlight + '20' }]}>
                            <Ionicons name="information-circle" size={18} color={COLORS.highlight} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => deleteCandidate(item.id)} style={[style.actionButton, { backgroundColor: COLORS.error + '20' }]}>
                            <Ionicons name="trash" size={18} color={COLORS.error} />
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
      
      case "Elections":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>🗳️ Election Management</Text>
            <StyledButton title="Create New Election" onPress={() => openModal("createElection")} iconName="add-circle" />
            
            {elections.length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="calendar-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No elections created yet</Text>
              </View>
            ) : (
              <FlatList
                data={elections}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <View style={[style.electionCard, { borderLeftColor: item.status === 'active' ? COLORS.success : item.status === 'ended' ? COLORS.error : COLORS.warning }]}>
                    <View style={style.electionHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={style.electionTitle}>{item.name}</Text>
                        {item.society && (
                          <View style={style.societyTag}>
                            <Ionicons name="people" size={12} color={COLORS.purple} />
                            <Text style={style.societyTagText}>{item.society}</Text>
                          </View>
                        )}
                      </View>
                      <View style={[style.statusBadge, item.status === 'active' ? style.statusActive : item.status === 'ended' ? style.statusEnded : style.statusPending]}>
                        <Text style={style.statusBadgeText}>{item.status.toUpperCase()}</Text>
                      </View>
                    </View>
                    
                    <Text style={style.electionDetail}>
                      <Ionicons name="calendar" size={14} /> 
                      {item.startDate?.toDate ? item.startDate.toDate().toLocaleDateString() : 'N/A'} - {item.endDate?.toDate ? item.endDate.toDate().toLocaleDateString() : 'N/A'}
                    </Text>
                    
                    {item.description && (
                      <Text style={style.electionDescription}>{item.description}</Text>
                    )}
                    
                    <View style={style.electionActions}>
                      <StyledButton 
                        title="Start" 
                        onPress={() => startElection(item)} 
                        iconName="play" 
                        color={COLORS.success} 
                        disabled={item.status === "active"}
                        size="small"
                      />
                      <StyledButton 
                        title="End" 
                        onPress={() => endElection(item.id)} 
                        iconName="stop" 
                        color={COLORS.error} 
                        disabled={item.status !== "active"}
                        size="small"
                      />
                      <TouchableOpacity onPress={() => openModal("updateDates", item)} style={[style.actionButton, { backgroundColor: COLORS.teal + '20' }]}>
                        <Ionicons name="calendar" size={18} color={COLORS.teal} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => openModal("updateDates", item)} style={[style.actionButton, { backgroundColor: COLORS.highlight + '20' }]}>
                        <Ionicons name="create" size={18} color={COLORS.highlight} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteElection(item.id)} style={[style.actionButton, { backgroundColor: COLORS.error + '20' }]}>
                        <Ionicons name="trash" size={18} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                scrollEnabled={false}
              />
            )}
          </ScrollView>
        );
      
      case "Voting":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>🔒 Voting Control & Statistics</Text>
            
            <View style={style.statsCard}>
              <Ionicons name="pie-chart" size={32} color={COLORS.highlight} />
              <Text style={style.statsCardNumber}>{votes.length}</Text>
              <Text style={style.statsCardLabel}>Total Votes Recorded</Text>
              <Text style={style.statsCardSubLabel}>(Each user votes once for all positions)</Text>
            </View>
            
            {elections.length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="bar-chart-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No elections to display voting stats</Text>
              </View>
            ) : (
              <FlatList
                data={elections}
                keyExtractor={item => item.id}
                renderItem={({ item }) => {
                  const totalVotesForElection = votes.filter(v => v.electionId === item.id).length;
                  return (
                    <View style={[style.listItem, { borderLeftColor: item.status === 'active' ? COLORS.success : COLORS.textGray }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={style.listItemTextBold}>{item.name}</Text>
                        <View style={style.voteStatsContainer}>
                          <Ionicons name="people" size={16} color={COLORS.teal} />
                          <Text style={style.voteStatsText}>{totalVotesForElection} votes cast</Text>
                        </View>
                        <Text style={style.voteSubText}>Each vote covers all positions</Text>
                      </View>
                      <View style={[style.statusBadge, item.status === 'active' ? style.statusActive : style.statusEnded]}>
                        <Text style={style.statusBadgeText}>{item.status.toUpperCase()}</Text>
                      </View>
                    </View>
                  );
                }}
                scrollEnabled={false}
              />
            )}
          </ScrollView>
        );
      
      case "Results":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>🥇 Results Management</Text>
            
            {elections.filter(e => e.status === "ended").length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="trophy-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No ended elections to calculate results</Text>
              </View>
            ) : (
              <FlatList
                data={elections.filter(e => e.status === "ended")}
                keyExtractor={item => item.id}
                renderItem={({ item }) => {
                  const isCalculated = results.some(r => r.electionId === item.id);
                  return (
                    <View style={[style.resultCard, { borderLeftColor: isCalculated ? COLORS.success : COLORS.warning }]}>
                      <View style={style.resultHeader}>
                        <Text style={style.resultTitle}>{item.name}</Text>
                        {isCalculated ? (
                          <View style={[style.badge, { backgroundColor: COLORS.success + '20' }]}>
                            <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                            <Text style={[style.badgeText, { color: COLORS.success, marginLeft: 4 }]}>Calculated</Text>
                          </View>
                        ) : (
                          <View style={[style.badge, { backgroundColor: COLORS.warning + '20' }]}>
                            <Ionicons name="time" size={14} color={COLORS.warning} />
                            <Text style={[style.badgeText, { color: COLORS.warning, marginLeft: 4 }]}>Pending</Text>
                          </View>
                        )}
                      </View>
                      
                      <View style={style.resultActions}>
                        <StyledButton 
                          title="Calculate Results" 
                          onPress={() => calculateResults(item.id)} 
                          iconName="calculator" 
                          color={COLORS.teal} 
                          disabled={isCalculated}
                          size="small"
                        />
                        <StyledButton 
                          title="Announce Publicly" 
                          onPress={() => announceResults(item.id)} 
                          iconName="megaphone" 
                          color={COLORS.highlight} 
                          disabled={!isCalculated || item.resultsPublished}
                          size="small"
                        />
                        <TouchableOpacity 
                          onPress={() => deleteResult(item.id)} 
                          style={[style.actionButton, { backgroundColor: isCalculated ? COLORS.error + '20' : COLORS.textGray + '20' }]}
                          disabled={!isCalculated}
                        >
                          <Ionicons 
                            name="trash" 
                            size={18} 
                            color={isCalculated ? COLORS.error : COLORS.textGray} 
                          />
                        </TouchableOpacity>
                      </View>
                      
                      {item.resultsPublished && (
                        <View style={style.publishedIndicator}>
                          <Ionicons name="globe" size={14} color={COLORS.success} />
                          <Text style={style.publishedText}>Results Published</Text>
                        </View>
                      )}
                    </View>
                  );
                }}
                scrollEnabled={false}
              />
            )}
          </ScrollView>
        );
      
      case "Announcements":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>📣 Announcements</Text>
            <StyledButton title="Create Announcement" onPress={() => openModal("createAnnouncement")} iconName="chatbox-ellipses" />
            
            {announcements.length === 0 ? (
              <View style={style.emptyState}>
                <Ionicons name="megaphone-outline" size={48} color={COLORS.textGray} />
                <Text style={style.emptyStateText}>No announcements yet</Text>
              </View>
            ) : (
              <FlatList
                data={announcements}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <View style={[style.announcementCard]}>
                    <View style={style.announcementHeader}>
                      <Ionicons name="megaphone" size={24} color={COLORS.highlight} />
                      <Text style={style.announcementTitle}>{item.title}</Text>
                    </View>
                    <Text style={style.announcementMessage}>{item.message}</Text>
                    <Text style={style.announcementDate}>
                      <Ionicons name="time" size={12} /> 
                      {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : 'N/A'}
                    </Text>
                    <View style={style.announcementActions}>
                      <TouchableOpacity onPress={() => openModal("editAnnouncement", item)} style={[style.actionButton, { backgroundColor: COLORS.teal + '20' }]}>
                        <Ionicons name="create" size={18} color={COLORS.teal} />
                        <Text style={[style.actionButtonText, { color: COLORS.teal }]}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteAnnouncement(item.id)} style={[style.actionButton, { backgroundColor: COLORS.error + '20' }]}>
                        <Ionicons name="trash" size={18} color={COLORS.error} />
                        <Text style={[style.actionButtonText, { color: COLORS.error }]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                scrollEnabled={false}
              />
            )}
          </ScrollView>
        );
      
      case "Reports":
        return (
          <ScrollView style={containerStyle} showsVerticalScrollIndicator={false}>
            <Text style={style.sectionTitle}>📈 Data Reports</Text>
            <Text style={style.reportDescription}>Generate comprehensive CSV reports for analysis and record-keeping. Files will be saved to your device.</Text>
            
            <View style={style.reportCard}>
              <View style={style.reportIconContainer}>
                <Ionicons name="people" size={32} color={COLORS.teal} />
              </View>
              <View style={style.reportContent}>
                <Text style={style.reportTitle}>User Report</Text>
                <Text style={style.reportSubtitle}>Export all users with their details</Text>
              </View>
              <StyledButton 
                title="Generate" 
                onPress={() => generateReport("users")} 
                iconName="download" 
                color={COLORS.teal}
                size="small"
              />
            </View>

            <View style={style.reportCard}>
              <View style={style.reportIconContainer}>
                <Ionicons name="trophy" size={32} color={COLORS.purple} />
              </View>
              <View style={style.reportContent}>
                <Text style={style.reportTitle}>Candidates Report</Text>
                <Text style={style.reportSubtitle}>Export all candidates with vote counts</Text>
              </View>
              <StyledButton 
                title="Generate" 
                onPress={() => generateReport("candidates")} 
                iconName="download" 
                color={COLORS.purple}
                size="small"
              />
            </View>

            <View style={style.reportCard}>
              <View style={style.reportIconContainer}>
                <Ionicons name="podium" size={32} color={COLORS.success} />
              </View>
              <View style={style.reportContent}>
                <Text style={style.reportTitle}>Votes Report</Text>
                <Text style={style.reportSubtitle}>Export all votes cast in elections (single vote per user)</Text>
              </View>
              <StyledButton 
                title="Generate" 
                onPress={() => generateReport("votes")} 
                iconName="download" 
                color={COLORS.success}
                size="small"
              />
            </View>

            <View style={style.reportCard}>
              <View style={style.reportIconContainer}>
                <Ionicons name="analytics" size={32} color={COLORS.highlight} />
              </View>
              <View style={style.reportContent}>
                <Text style={style.reportTitle}>Election Results</Text>
                <Text style={style.reportSubtitle}>Export complete election results with winners</Text>
              </View>
              <StyledButton 
                title="Generate" 
                onPress={() => generateReport("results")} 
                iconName="download" 
                color={COLORS.highlight}
                size="small"
              />
            </View>
          </ScrollView>
        );
      
      default: 
        return null;
    }
  };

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
        <LinearGradient colors={[COLORS.overlay, COLORS.overlayEnd]} style={style.modalContainer}>
          <View style={style.modalContent}>
            <View style={style.modalHeader}>
              <Text style={style.modalTitle}>{modalTitle}</Text>
              <TouchableOpacity onPress={closeModal} style={style.modalClose}>
                <Ionicons name="close-circle" size={28} color={COLORS.textGray} />
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={false} style={style.modalBody}>
              {(modalType === "createUser" || modalType === "updateRole") && (
                <>
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Username *</Text>
                    <TextInput 
                      placeholder="Enter username" 
                      value={formData.username} 
                      onChangeText={(v) => handleFormChange("username", v)} 
                      style={style.input} 
                      placeholderTextColor={COLORS.textGray} 
                    />
                  </View>
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Email *</Text>
                    <TextInput 
                      placeholder="Enter email address" 
                      value={formData.email} 
                      onChangeText={(v) => handleFormChange("email", v)} 
                      style={style.input} 
                      placeholderTextColor={COLORS.textGray} 
                      keyboardType="email-address" 
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Role *</Text>
                    <TextInput 
                      placeholder="voter, admin, or candidate" 
                      value={formData.role} 
                      onChangeText={(v) => handleFormChange("role", v)} 
                      style={style.input} 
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
                      <View style={style.inputGroup}>
                        <Text style={style.inputLabel}>Election Name *</Text>
                        <TextInput 
                          placeholder="e.g., Student Union Election 2024" 
                          value={formData.name} 
                          onChangeText={(v) => handleFormChange("name", v)} 
                          style={style.input} 
                          placeholderTextColor={COLORS.textGray} 
                        />
                      </View>
                      <View style={style.inputGroup}>
                        <Text style={style.inputLabel}>Description</Text>
                        <TextInput 
                          placeholder="Brief description of the election" 
                          value={formData.description} 
                          onChangeText={(v) => handleFormChange("description", v)} 
                          style={[style.input, style.textArea]} 
                          multiline 
                          numberOfLines={3}
                          placeholderTextColor={COLORS.textGray} 
                        />
                      </View>
                      <View style={style.inputGroup}>
                        <Text style={style.inputLabel}>Positions (comma separated)</Text>
                        <TextInput 
                          placeholder={SOCIETY_POSITIONS.join(', ')} 
                          value={formData.positions} 
                          onChangeText={(v) => handleFormChange("positions", v)} 
                          style={style.input} 
                          placeholderTextColor={COLORS.textGray} 
                        />
                        <Text style={style.inputHint}>Leave empty to use default positions</Text>
                      </View>
                    </>
                  )}
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Society *</Text>
                    <TextInput
                      placeholder="e.g., Computer Science Society"
                      value={formData.society}
                      onChangeText={(v) => handleFormChange("society", v)}
                      style={style.input}
                      placeholderTextColor={COLORS.textGray}
                    />
                  </View>

                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Start Date *</Text>
                    <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, start: true })} style={style.datePickerButton}>
                      <Ionicons name="calendar" size={20} color={COLORS.teal} />
                      <Text style={style.datePickerText}>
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
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>End Date *</Text>
                    <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, end: true })} style={style.datePickerButton}>
                      <Ionicons name="calendar" size={20} color={COLORS.teal} />
                      <Text style={style.datePickerText}>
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
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Title *</Text>
                    <TextInput 
                      placeholder="Announcement title" 
                      value={formData.title} 
                      onChangeText={(v) => handleFormChange("title", v)} 
                      style={style.input} 
                      placeholderTextColor={COLORS.textGray} 
                    />
                  </View>
                  <View style={style.inputGroup}>
                    <Text style={style.inputLabel}>Message *</Text>
                    <TextInput 
                      placeholder="Your message to all users" 
                      value={formData.message} 
                      onChangeText={(v) => handleFormChange("message", v)} 
                      style={[style.input, style.textArea]} 
                      multiline 
                      numberOfLines={5}
                      placeholderTextColor={COLORS.textGray} 
                    />
                  </View>
                </>
              )}
              
              {modalType === "viewCandidate" && selectedItem && (
                <View style={style.profileView}>
                  <View style={style.profileItem}>
                    <Ionicons name="person" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Name:</Text>
                    <Text style={style.profileValue}>{selectedItem.userProfile?.username || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="mail" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Email:</Text>
                    <Text style={style.profileValue}>{selectedItem.userProfile?.email || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="briefcase" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Position:</Text>
                    <Text style={style.profileValue}>{selectedItem.position || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="thumbs-up" size={18} color={COLORS.success} />
                    <Text style={style.profileLabel}>Vote Count:</Text>
                    <Text style={[style.profileValue, { color: COLORS.success, fontWeight: 'bold' }]}>{selectedItem.voteCount || 0}</Text>
                  </View>
                  <View style={style.profileSection}>
                    <Text style={style.profileSectionTitle}>Description:</Text>
                    <Text style={style.profileDescription}>{selectedItem.description || 'No description provided.'}</Text>
                  </View>
                  {selectedItem.image && (
                    <View style={style.profileItem}>
                      <Ionicons name="image" size={18} color={COLORS.teal} />
                      <Text style={style.profileLabel}>Image:</Text>
                      <Text style={style.profileValue} numberOfLines={1} ellipsizeMode="middle">{selectedItem.image}</Text>
                    </View>
                  )}
                </View>
              )}

              {modalType === "viewApplication" && selectedItem && (
                <View style={style.profileView}>
                  <View style={style.profileItem}>
                    <Ionicons name="person" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Applicant:</Text>
                    <Text style={style.profileValue}>{selectedItem.userProfile?.username || selectedItem.fullName || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="mail" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Email:</Text>
                    <Text style={style.profileValue}>{selectedItem.email || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="card" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Reg No:</Text>
                    <Text style={style.profileValue}>{selectedItem.regNo || 'N/A'}</Text>
                  </View>
                  <View style={style.profileItem}>
                    <Ionicons name="briefcase" size={18} color={COLORS.teal} />
                    <Text style={style.profileLabel}>Position Applied:</Text>
                    <Text style={style.profileValue}>{selectedItem.position || 'N/A'}</Text>
                  </View>
                  <View style={style.profileSection}>
                    <Text style={style.profileSectionTitle}>Manifesto/Bio:</Text>
                    <Text style={style.profileDescription}>{selectedItem.manifesto || 'No manifesto provided.'}</Text>
                  </View>
                  
                  <View style={style.modalActionGroup}>
                    <StyledButton 
                      title="Approve" 
                      onPress={() => approveApplication(selectedItem)} 
                      iconName="checkmark-circle" 
                      color={COLORS.success} 
                    />
                    <StyledButton 
                      title="Reject" 
                      onPress={() => rejectApplication(selectedItem.id)} 
                      iconName="close-circle" 
                      color={COLORS.error} 
                    />
                  </View>
                </View>
              )}
            </ScrollView>

            {submitAction && (modalType !== "viewApplication" && modalType !== "viewCandidate") && (
              <View style={style.modalFooter}>
                <StyledButton 
                  title={submitButtonTitle} 
                  onPress={submitAction} 
                  iconName="checkmark-circle" 
                  color={COLORS.teal}
                />
              </View>
            )}
          </View>
        </LinearGradient>
      </Modal>
    );
  };

  return (
    <LinearGradient colors={[COLORS.darkBlue, '#1c2e4f']} style={style.container}>
      <StatusBar barStyle="light-content" />
    <SafeAreaView style={{ flex: 1 }}>
      <View style={style.header}>
        <View>
          <Text style={style.title}>Admin Dashboard</Text>
          <Text style={style.subtitle}>Welcome, Administrator</Text>
        </View>
        <TouchableOpacity style={style.logout} onPress={() => auth.signOut()}>
          <Ionicons name="log-out" size={26} color={COLORS.error} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={style.tabBar}
        contentContainerStyle={style.tabBarContent}
      >
        {["Dashboard", "Users", "Candidates", "Elections", "Voting", "Results", "Announcements", "Reports"].map((tab) => (
          <TouchableOpacity 
            key={tab} 
            onPress={() => setActiveTab(tab)} 
            style={[style.tab, activeTab === tab && style.activeTab]}
          >
            <Text style={[style.tabText, activeTab === tab && style.activeTabText]}>{tab}</Text>
            {activeTab === tab && <View style={style.tabIndicator} />}
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={style.contentArea}>
        {renderTabContent()}
      </View>

      {renderModal()}
      
      {loading && (
        <View style={style.loadingOverlay}>
          <ActivityIndicator size="large" color={COLORS.highlight} />
          <Text style={style.loadingText}>Processing...</Text>
        </View>
      )}
      </SafeAreaView>
    </LinearGradient>
    
  );
}

// --- ENHANCED STYLESHEET ---
const style = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.darkBlue },
  contentArea: { flex: 1 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    padding: 20, 
    paddingTop: 40, 
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.teal + '30'
  },
  title: { fontSize: 32, fontWeight: "800", color: COLORS.white, letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: COLORS.lightBlue, marginTop: 4, opacity: 0.8 },
  logout: { 
    padding: 8, 
    borderRadius: 8, 
    backgroundColor: COLORS.error + '20' 
  },
  
  // Tab Bar
  tabBar: { 
    maxHeight: 60,
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.teal + '20',
    backgroundColor: 'rgba(0,0,0,0.1)'
  },
  tabBarContent: {
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  tab: { 
    paddingVertical: 10, 
    paddingHorizontal: 16, 
    marginHorizontal: 4, 
    borderRadius: 8,
    position: 'relative'
  },
  activeTab: { 
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  tabText: { 
    color: COLORS.lightBlue, 
    fontWeight: "600", 
    fontSize: 14,
    opacity: 0.7
  },
  activeTabText: {
    color: COLORS.highlight,
    opacity: 1
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.highlight,
    borderRadius: 2
  },
  
  // Content Sections
  dashboardContainer: { padding: 20, flex: 1 },
  section: { padding: 20, flex: 1 },
  sectionTitle: { 
    fontSize: 26, 
    color: COLORS.white, 
    fontWeight: 'bold', 
    marginBottom: 20,
    letterSpacing: 0.5
  },
  subTitle: { 
    fontSize: 18, 
    color: COLORS.lightBlue, 
    marginTop: 20, 
    marginBottom: 12, 
    fontWeight: '600',
    borderLeftWidth: 4, 
    borderLeftColor: COLORS.teal, 
    paddingLeft: 12 
  },
  
  // Grid & Cards
  grid: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
    justifyContent: "space-between", 
    marginBottom: 20 
  },
  card: {
    backgroundColor: '#FFFFFf',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    width: '100%',
    
    // Multi-layer shadow
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 15,
    elevation: 10,
    borderColor: '#FFFFFF'
  },
  cardIconContainer: {
    marginBottom: 8
  },
  cardNumber: { 
    fontSize: 28, 
    color: COLORS.darkBlue, 
    fontWeight: "bold", 
    marginTop: 8,
    marginBottom: 4
  },
  cardLabel: { 
    color: COLORS.teal, 
    fontSize: 13,
    fontWeight: '500',
    opacity: 0.9
  },
  cardDetail: { 
    color: COLORS.teal, 
    fontSize: 11, 
    marginTop: -15,
    fontWeight: '600'
  },
  
  // Quick Actions
  quickActionsContainer: {
    marginVertical: 20
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 10
  },
  quickActionCard: {
    width: '48%',
    backgroundColor: COLORS.cardBg,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  quickActionText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8
  },
  
  // Stats Card
  statsCard: {
    backgroundColor: COLORS.cardBg,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: COLORS.teal + '40',
  },
  statsCardNumber: {
    fontSize: 42,
    color: COLORS.highlight,
    fontWeight: 'bold',
    marginVertical: 8
  },
  statsCardLabel: {
    color: COLORS.lightBlue,
    fontSize: 16,
    fontWeight: '600'
  },
  statsCardSubLabel: {
    color: COLORS.textGray,
    fontSize: 12,
    marginTop: 4,
    opacity: 0.8
  },
  
  // Buttons
  actionGroup: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginBottom: 20,
    gap: 10
  },
  styledButton: { 
    flexDirection: 'row', 
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14, 
    borderRadius: 12, 
    marginBottom: 10, 
    elevation: 3, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.25, 
    shadowRadius: 4,
    flex: 1
  },
  styledButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginHorizontal: 4
  },
  styledButtonText: { 
    color: COLORS.white, 
    fontSize: 15, 
    fontWeight: "700",
    letterSpacing: 0.3
  },
  styledButtonTextSmall: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600'
  },
  actionButton: {
    padding: 10,
    borderRadius: 10,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center'
  },
  actionButtonText: {
    marginLeft: 6,
    fontSize: 13,
    fontWeight: '600'
  },
  
  // List Items
  listItem: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    backgroundColor: COLORS.cardBg, 
    padding: 16, 
    borderRadius: 12, 
    marginBottom: 10, 
    borderLeftWidth: 4, 
    borderLeftColor: COLORS.teal,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  listItemText: { 
    color: COLORS.lightBlue, 
    fontSize: 13, 
    flexShrink: 1, 
    marginLeft: 4,
    opacity: 0.9
  },
  listItemTextSmall: {
    color: COLORS.lightBlue,
    fontSize: 11,
    opacity: 0.8
  },
  listItemTextBold: { 
    color: COLORS.white, 
    fontSize: 16, 
    fontWeight: '700',
    marginBottom: 4
  },
  
  // User Avatar
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.teal + '40',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.teal
  },
  userAvatarText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold'
  },
  
  // Badges & Status
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 4
  },
  badgeVoter: {
    backgroundColor: COLORS.textGray + '30'
  },
  badgeCandidate: {
    backgroundColor: COLORS.purple + '30'
  },
  badgeAdmin: {
    backgroundColor: COLORS.teal + '30'
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: 0.5
  },
  
  listItemStatus: { 
    paddingHorizontal: 10, 
    paddingVertical: 6,
    borderRadius: 8, 
    fontWeight: 'bold', 
    fontSize: 11 
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  statusActive: { 
    backgroundColor: COLORS.success + '30',
    borderWidth: 1,
    borderColor: COLORS.success
  },
  statusEnded: { 
    backgroundColor: COLORS.error + '30',
    borderWidth: 1,
    borderColor: COLORS.error
  },
  statusPending: { 
    backgroundColor: COLORS.warning + '30',
    borderWidth: 1,
    borderColor: COLORS.warning
  },
  
  rowActions: { 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  actionIcon: { 
    marginLeft: 12,
    padding: 6
  },
  
  // Vote Count
  voteCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4
  },
  voteCountText: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6
  },
  
  voteStatsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6
  },
  voteStatsText: {
    color: COLORS.teal,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8
  },
  voteSubText: {
    color: COLORS.textGray,
    fontSize: 11,
    marginTop: 2,
    opacity: 0.7
  },
  
  // Candidate Sections
  candidateSection: {
    marginBottom: 24
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12
  },
  countBadge: {
    backgroundColor: COLORS.warning + '30',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
    borderWidth: 1,
    borderColor: COLORS.warning
  },
  countBadgeText: {
    color: COLORS.warning,
    fontSize: 14,
    fontWeight: 'bold'
  },
  
  // Election Cards
  electionCard: {
    backgroundColor: COLORS.cardBg,
    padding: 18,
    borderRadius: 14,
    marginBottom: 14,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  electionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12
  },
  electionTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 6
  },
  societyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.purple + '20',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.purple + '40'
  },
  societyTagText: {
    color: COLORS.purple,
    fontSize: 12,
    fontWeight: '600'
  },
  electionDetail: {
    color: COLORS.lightBlue,
    fontSize: 13,
    marginBottom: 8,
    opacity: 0.9
  },
  electionDescription: {
    color: COLORS.textGray,
    fontSize: 13,
    marginTop: 8,
    fontStyle: 'italic'
  },
  electionActions: {
    flexDirection: 'row',
    marginTop: 12,
    flexWrap: 'wrap',
    gap: 8
  },
  
  // Result Cards
  resultCard: {
    backgroundColor: COLORS.cardBg,
    padding: 18,
    borderRadius: 14,
    marginBottom: 14,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  resultTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1
  },
  resultActions: {
    flexDirection: 'row',
    marginTop: 12,
    flexWrap: 'wrap',
    gap: 8
  },
  publishedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)'
  },
  publishedText: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6
  },
  
  // Announcement Cards
  announcementCard: {
    backgroundColor: COLORS.cardBg,
    padding: 18,
    borderRadius: 14,
    marginBottom: 14,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.highlight,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  announcementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12
  },
  announcementTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 12,
    flex: 1
  },
  announcementMessage: {
    color: COLORS.lightBlue,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10
  },
  announcementDate: {
    color: COLORS.textGray,
    fontSize: 12,
    marginBottom: 12,
    opacity: 0.8
  },
  announcementActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8
  },
  
  // Report Cards
  reportDescription: {
    color: COLORS.lightBlue,
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
    opacity: 0.8
  },
  reportCard: {
    backgroundColor: COLORS.cardBg,
    padding: 18,
    borderRadius: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4
  },
  reportIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16
  },
  reportContent: {
    flex: 1
  },
  reportTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 4
  },
  reportSubtitle: {
    color: COLORS.lightBlue,
    fontSize: 13,
    opacity: 0.8
  },
  
  // Modal Styles
  modalContainer: { 
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center",
    padding: 20
  },
  modalContent: { 
    backgroundColor: COLORS.white, 
    borderRadius: 20, 
    width: "100%", 
    maxHeight: "85%", 
    elevation: 20, 
    shadowColor: COLORS.highlight, 
    shadowOpacity: 0.4, 
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    overflow: 'hidden'
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderGray
  },
  modalTitle: { 
    fontSize: 22, 
    fontWeight: "bold", 
    color: COLORS.darkBlue,
    flex: 1
  },
  modalClose: {
    padding: 4
  },
  modalBody: {
    padding: 20,
    maxHeight: '70%'
  },
  modalFooter: {
    padding: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderGray
  },
  modalActionGroup: { 
    flexDirection: 'row', 
    justifyContent: 'space-around', 
    marginTop: 20,
    gap: 12
  },
  
  // Input Styles
  inputGroup: {
    marginBottom: 20
  },
  inputLabel: {
    color: COLORS.darkBlue,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8
  },
  inputHint: {
    color: COLORS.textGray,
    fontSize: 12,
    marginTop: 6,
    fontStyle: 'italic'
  },
  input: { 
    backgroundColor: COLORS.softGray, 
    borderRadius: 10, 
    padding: 14, 
    color: COLORS.darkBlue, 
    borderColor: COLORS.borderGray, 
    borderWidth: 1.5,
    fontSize: 15
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 12
  },
  datePickerButton: { 
    flexDirection: 'row', 
    alignItems: 'center',
    backgroundColor: COLORS.softGray,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.borderGray
  },
  datePickerText: { 
    marginLeft: 12, 
    color: COLORS.darkBlue,
    fontSize: 15,
    flex: 1
  },
  
  // Profile View (Modal)
  profileView: {
    gap: 16
  },
  profileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderGray
  },
  profileLabel: {
    color: COLORS.textGray,
    fontSize: 14,
    fontWeight: '600',
    minWidth: 80
  },
  profileValue: {
    color: COLORS.darkBlue,
    fontSize: 15,
    flex: 1,
    fontWeight: '500'
  },
  profileSection: {
    marginTop: 8
  },
  profileSectionTitle: {
    color: COLORS.darkBlue,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8
  },
  profileDescription: {
    color: COLORS.textGray,
    fontSize: 14,
    lineHeight: 22,
    backgroundColor: COLORS.softGray,
    padding: 14,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.teal
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    opacity: 0.6
  },
  emptyStateText: {
    color: COLORS.lightBlue,
    fontSize: 15,
    marginTop: 12,
    fontWeight: '500'
  },
  
  // Loading Overlay
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000
  },
  loadingText: {
    color: COLORS.white,
    fontSize: 16,
    marginTop: 12,
    fontWeight: '600'
  }
});