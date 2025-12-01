import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as DocumentPicker from "expo-document-picker";
import { LinearGradient } from "expo-linear-gradient";
import { addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, Timestamp, updateDoc, where } from "firebase/firestore";
import * as Papa from "papaparse";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { auth, db } from "../firebase/config";

// --- MANDATORY DEFAULT POSITIONS (Adopted from your input) ---
const SOCIETY_POSITIONS = [
    'President',
    'Vice president president', 
    'Secretary',
    'General Secretary',
    'Treasurer',
];
// ----------------------------------------------------------------

// New Color Palette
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
  overlay: 'rgba(10,24,51,0.92)',
  overlayEnd: 'rgba(0,123,167,0.88)',
  error: '#FF6B6B', // Use redStart
  success: '#007BA7', // Use teal
};

// Helper Component: StyledButton
const StyledButton = ({ title, onPress, color = COLORS.teal, iconName, disabled = false }) => (
  <TouchableOpacity 
    style={[
      style.styledButton, 
      { backgroundColor: disabled ? COLORS.textGray : color }
    ]} 
    onPress={onPress}
    disabled={disabled}
  >
    {iconName && <Ionicons name={iconName} size={18} color={COLORS.white} style={{ marginRight: 8 }} />}
    <Text style={style.styledButtonText}>{title}</Text>
  </TouchableOpacity>
);
// Helper Component: StatCard
const StatCard = ({ icon, number, label, detail }) => (
  <LinearGradient colors={['#1c2e4f', COLORS.darkBlue]} style={style.card}>
    <Ionicons name={icon} size={30} color={COLORS.highlight} />
    <Text style={style.cardNumber}>{number}</Text>
    <Text style={style.cardLabel}>{label}</Text>
    {detail && <Text style={style.cardDetail}>{detail}</Text>}
  </LinearGradient>
);

export default function AdminDashboard() {
  // --- STATE MANAGEMENT ---
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ totalUsers: 0, totalCandidates: 0, pendingApplications: 0, activeElections: 0 });
  const [users, setUsers] = useState([]);
  const [candidateApplications, setCandidateApplications] = useState([]);
  const [elections, setElections] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [votes, setVotes] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState("");
  const [formData, setFormData] = useState({});
  const [selectedItem, setSelectedItem] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState({ start: false, end: false });

  // --- DATA LOADING & SUBSCRIPTIONS ---
  useEffect(() => {
    loadData();
    // Real-time listeners. NOTE: Collection name candidateApplications is used.
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubApps = onSnapshot(collection(db, "candidateApplications"), (snap) => setCandidateApplications(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubElections = onSnapshot(collection(db, "elections"), (snap) => setElections(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubAnnouncements = onSnapshot(collection(db, "announcements"), (snap) => setAnnouncements(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubVotes = onSnapshot(collection(db, "votes"), (snap) => setVotes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubCands = onSnapshot(collection(db, "candidates"), (snap) => setCandidates(snap.docs.map(d => ({ id: d.id, ...d.data() }))));

    return () => { unsubUsers(); unsubApps(); unsubElections(); unsubAnnouncements(); unsubVotes(); unsubCands(); };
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
    // Handle date conversion for editing/updating
    const initialData = item ? { 
      ...item, 
      startDate: item.startDate?.toDate ? item.startDate.toDate() : (item.startDate instanceof Date ? item.startDate : null),
      endDate: item.endDate?.toDate ? item.endDate.toDate() : (item.endDate instanceof Date ? item.endDate : null),
      positions: item.positions ? item.positions.join(', ') : '' // Convert array back to string for input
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
  
  // Helper to get user details from user ID (which is the document ID in 'users')
  const findUserById = (userId) => users.find(u => u.id === userId) || {};
  
  // Helper to find user attached to an approved candidate document
  const findUserByCandidateId = (candidateId) => {
    const candidate = candidates.find(c => c.id === candidateId);
    return findUserById(candidate?.userId);
  };
  
  // FIX: Helper to find user attached to a pending application. Uses 'uid' field from application doc.
  const findUserByApplicationId = (applicationId) => {
    const application = candidateApplications.find(a => a.id === applicationId);
    // Based on Firebase screenshot, the user ID is stored in the 'uid' field
    const userId = application?.uid; 
    return findUserById(userId); 
  };

  const viewCandidateProfile = (item) => {
    const userProfile = findUserById(item.userId);
    openModal("viewCandidate", { ...item, userProfile });
  };
  
  const viewApplicationDetails = (item) => {
    // We use the 'uid' from the application document to find the user profile
    const userProfile = findUserById(item.uid);
    openModal("viewApplication", { 
        ...item, 
        userProfile, 
        // Use the fields from the application document for display:
        position: item.position,
        description: item.manifesto,
        image: item.photoUri,
        // The ID of the application document itself:
        id: item.id 
    });
  };
  

  // --- 1. USER MANAGEMENT ---
  const createUser = async () => {
    try {
      const newUserRef = doc(collection(db, "users"));
      await setDoc(newUserRef, {
        username: formData.username,
        email: formData.email,
        role: formData.role || "voter",
        createdAt: Timestamp.now(),
        active: true,
        // Assuming newUserRef.id serves as the uid/id
      });
      Alert.alert("Success", "User created!");
      closeModal();
    } catch (err) { Alert.alert("Error", err.message); }
  };
  const bulkImportUsers = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "text/csv" });
      if (result.assets && result.assets[0]) {
        const csvText = await (await fetch(result.assets[0].uri)).text();
        const parsed = Papa.parse(csvText, { header: true }).data;
        for (const row of parsed) {
          if (row.email && row.username) {
            const newUserRef = doc(collection(db, "users"));
            await setDoc(newUserRef, {
              username: row.username,
              email: row.email,
              role: row.role || "voter",
              createdAt: Timestamp.now(),
              active: true,
            });
          }
        }
        Alert.alert("Success", "Users imported!");
      }
    } catch (err) { Alert.alert("Error", err.message); }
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

  // --- 2. ELECTION SETUP (MODIFIED) ---
  const createElection = async () => {
    try {
      // 1. Determine the position list
      let finalPositions = [];
      const inputPositions = formData.positions ? formData.positions.split(",").map(p => p.trim()).filter(p => p) : [];
      
      // If the admin provides positions, use them. Otherwise, use the mandatory default list.
      if (inputPositions.length > 0) {
        finalPositions = inputPositions;
      } else {
        // Use the mandatory default list if the input is empty or just whitespace
        finalPositions = SOCIETY_POSITIONS;
      }

      // 2. Add the document to Firestore
      await addDoc(collection(db, "elections"), {
        name: formData.name,
        description: formData.description,
        startDate: formData.startDate,
        endDate: formData.endDate,
        type: formData.type || "general",
        status: "pending",
        // Store the final position list
        positions: finalPositions,
      });
      Alert.alert("Success", "Election created!");
      closeModal();
    } catch (err) { Alert.alert("Error", err.message); }
  };
  // --- END ELECTION SETUP MODIFIED ---

  const startElection = async (electionId) => {
    await updateDoc(doc(db, "elections", electionId), { status: "active" });
  };
  const endElection = async (electionId) => {
    await updateDoc(doc(db, "elections", electionId), { status: "ended" });
  };
  const updateElectionDates = async () => {
    await updateDoc(doc(db, "elections", selectedItem.id), {
      startDate: formData.startDate,
      endDate: formData.endDate,
    });
    closeModal();
  };
  const deleteElection = async (electionId) => {
    Alert.alert("Confirm", "Delete election?", [
      { text: "Cancel" },
      { text: "Delete", onPress: async () => {
        await deleteDoc(doc(db, "elections", electionId));
        loadData();
      } },
    ]);
  };

  // --- 3. CANDIDATE MANAGEMENT (Crucial Logic) ---
 const approveApplication = async (app) => {
  try {
    // 1. Promote user role in 'users' collection
    await updateDoc(doc(db, "users", app.uid), { 
      role: "candidate" 
    });

    // 2. CREATE CANDIDATE PROFILE USING UID AS DOCUMENT ID (CRITICAL!)
    const candidateRef = doc(db, "candidates", app.uid);  // ← THIS FIXES EVERYTHING

    await setDoc(candidateRef, {
      position: app.position,
      description: app.manifesto,
      image: app.photoUri || "",
      brochures: [],
      videos: [],
      presentations: [],
      approvedAt: Timestamp.now(),  // use serverTimestamp() not Timestamp.now()
      // Optional: save extra info
      fullName: app.fullName,
      regNo: app.regNo,
    });

    // 3. Delete the application
    await deleteDoc(doc(db, "candidateApplications", app.id));

    Alert.alert("Success", "Candidate approved and profile created!");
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

  const deleteCandidate = async (userId) => {
    Alert.alert("Confirm", "Remove candidate status?", [
      { text: "Cancel" },
      { text: "Delete", onPress: async () => {
        // 1. Demote User Role
        await updateDoc(doc(db, "users", userId), { role: "voter" });
        // 2. Delete Candidate Document(s)
        const candQuery = query(collection(db, "candidates"), where("userId", "==", userId));
        const candSnap = await getDocs(candQuery);
        candSnap.forEach(async (d) => await deleteDoc(d.ref));
        
        loadData();
      } },
    ]);
  };

  // --- 4. VOTING / RESULTS ---
  const calculateResults = async (electionId) => {
    const voteSnap = await getDocs(query(collection(db, "votes"), where("electionId", "==", electionId)));
    const tally = {};
    voteSnap.forEach(v => {
      const candId = v.data().candidateId;
      tally[candId] = (tally[candId] || 0) + 1;
    });
    // Store results
    await setDoc(doc(db, "results", electionId), { tally, calculatedAt: Timestamp.now() });
    Alert.alert("Results Calculated!");
  };

  const announceResults = async (electionId) => {
    await updateDoc(doc(db, "elections", electionId), { resultsPublished: true });
    await addDoc(collection(db, "announcements"), {
      title: "Results Announced",
      message: `Results for election ${electionId} are now public!`,
      createdAt: Timestamp.now(),
    });
    Alert.alert("Results Announced!");
  };

  // --- 5. COMMUNICATIONS ---
  const createAnnouncement = async () => {
    try {
      await addDoc(collection(db, "announcements"), {
        title: formData.title,
        message: formData.message,
        createdAt: Timestamp.now(),
      });
      Alert.alert("Announcement Sent!");
      closeModal();
    } catch (err) { Alert.alert("Error", err.message); }
  };

  // --- 6. REPORTS ---
  const generateReport = async (type) => {
    let data;
    if (type === "users") data = users;
    else if (type === "votes") data = votes;
    
    const csv = Papa.unparse(data);
    console.log("Report CSV:", csv); 
    Alert.alert("Report Generated", `Check console for ${type} CSV data`);
  };

  // --- RENDER FUNCTIONS (Scoped within AdminDashboard) ---

  const renderTabContent = () => {
    const containerStyle = activeTab === "Dashboard" ? style.dashboardContainer : style.section;

    switch (activeTab) {
      case "Dashboard":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>E-Voting System Overview 📊</Text>
            <View style={style.grid}>
              {loading ? <ActivityIndicator size="large" color={COLORS.highlight} /> : (
                <>
                  <StatCard icon="people" number={stats.totalUsers} label="Total Users" />
                  <StatCard icon="checkbox" number={stats.pendingApplications} label="Pending Apps" detail={`${stats.pendingApplications} waiting`} />
                  <StatCard icon="trophy" number={stats.totalCandidates} label="Candidates" />
                  <StatCard icon="calendar" number={stats.activeElections} label="Active Elections" />
                </>
              )}
            </View>
            <Text style={style.subTitle}>Recent Announcements</Text>
            <FlatList
              data={announcements.slice(0, 3)}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={[style.listItem, { backgroundColor: COLORS.lightBlue + '10' }]}>
                  <Ionicons name="megaphone" size={18} color={COLORS.highlight} style={{ marginRight: 10 }} />
                  <Text style={style.listItemTextBold}>{item.title}</Text>
                  <Text style={style.listItemText}> - {item.message.substring(0, 30)}...</Text>
                </View>
              )}
              scrollEnabled={false}
            />
          </View>
        );
      case "Users":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>User Management 👤</Text>
            <View style={style.actionGroup}>
              <StyledButton title="Create User" onPress={() => openModal("createUser")} iconName="person-add" />
              <StyledButton title="Bulk Import (CSV)" onPress={bulkImportUsers} iconName="cloud-upload" color={COLORS.teal} />
            </View>
            <FlatList
              data={users}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={style.listItem}>
                  <Text style={style.listItemTextBold}>{item.username}</Text>
                  <Text style={style.listItemText}>({item.role})</Text>
                  <View style={style.rowActions}>
                    <Text style={style.listItemText}>Active:</Text>
                    <Switch
                      trackColor={{ false: COLORS.textGray, true: COLORS.teal }}
                      thumbColor={COLORS.white}
                      ios_backgroundColor={COLORS.textGray}
                      value={item.active}
                      onValueChange={(val) => toggleUserActive(item.id, val)}
                    />
                    <TouchableOpacity onPress={() => openModal("updateRole", item)} style={style.actionIcon}>
                      <Ionicons name="create" size={20} color={COLORS.teal} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteUser(item.id)} style={style.actionIcon}>
                      <Ionicons name="trash" size={20} color={COLORS.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            />
          </View>
        );
      case "Candidates":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Candidate Management 🏆</Text>
            <Text style={style.subTitle}>Pending Applications ({candidateApplications.length})</Text>
            <FlatList
              data={candidateApplications}
              keyExtractor={item => item.id}
              renderItem={({ item }) => {
                const user = findUserByApplicationId(item.id);
                // Check if user object was successfully retrieved
                const userName = user?.username || item.fullName || 'Unknown User';
                
                return (
                  <View style={style.listItem}>
                    <Text style={style.listItemTextBold}>{userName}</Text>
                    <Text style={style.listItemText}>Position: {item.position}</Text>
                    <View style={style.rowActions}>
                      {/* Using the new detail viewer */}
                      <TouchableOpacity onPress={() => viewApplicationDetails(item)} style={style.actionIcon}>
                        <Ionicons name="eye" size={20} color={COLORS.teal} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => approveApplication(item)} style={style.actionIcon}>
                        <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => rejectApplication(item.id)} style={style.actionIcon}>
                        <Ionicons name="close-circle" size={20} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />
            <Text style={style.subTitle}>Approved Candidates ({candidates.length})</Text>
            <FlatList
              data={candidates}
              keyExtractor={item => item.id}
              renderItem={({ item }) => {
                const user = findUserByCandidateId(item.id);
                return (
                  <View style={style.listItem}>
                    <Text style={style.listItemTextBold}>{user.username || 'Unknown User'}</Text>
                    <Text style={style.listItemText}>Position: {item.position}</Text>
                    <View style={style.rowActions}>
                      <TouchableOpacity onPress={() => viewCandidateProfile(item)} style={style.actionIcon}>
                        <Ionicons name="information-circle" size={20} color={COLORS.highlight} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteCandidate(item.userId)} style={style.actionIcon}>
                        <Ionicons name="trash" size={20} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />
          </View>
        );
      case "Elections":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Election Management 🗳️</Text>
            <StyledButton title="Create Election" onPress={() => openModal("createElection")} iconName="add-circle" />
            <FlatList
              data={elections}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={style.listItem}>
                  <Text style={style.listItemTextBold}>{item.name}</Text>
                  <Text style={[style.listItemStatus, item.status === 'active' ? style.statusActive : item.status === 'ended' ? style.statusEnded : style.statusPending]}>
                    {item.status.toUpperCase()}
                  </Text>
                  <View style={style.rowActions}>
                    <StyledButton title="Start" onPress={() => startElection(item.id)} iconName="play" color={COLORS.success} disabled={item.status === "active"} />
                    <StyledButton title="End" onPress={() => endElection(item.id)} iconName="stop" color={COLORS.error} disabled={item.status !== "active"} />
                    <TouchableOpacity onPress={() => openModal("updateDates", item)} style={style.actionIcon}>
                      <Ionicons name="calendar" size={20} color={COLORS.teal} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            />
          </View>
        );
      case "Voting":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Voting Control 🔒</Text>
            <Text style={style.subTitle}>Elections where voting can be controlled:</Text>
            <FlatList
              data={elections.filter(e => e.status !== "ended")}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={style.listItem}>
                  <Text style={style.listItemTextBold}>{item.name}</Text>
                  <Text style={style.listItemStatus}>{item.status.toUpperCase()}</Text>
                  <View style={style.rowActions}>
                    <StyledButton title="Start" onPress={() => startElection(item.id)} iconName="play" color={COLORS.success} />
                    <StyledButton title="End" onPress={() => endElection(item.id)} iconName="stop" color={COLORS.error} />
                  </View>
                </View>
              )}
            />
          </View>
        );
      case "Results":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Results Management 🥇</Text>
            <FlatList
              data={elections.filter(e => e.status === "ended")}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={style.listItem}>
                  <Text style={style.listItemTextBold}>{item.name}</Text>
                  <View style={style.rowActions}>
                    <StyledButton title="Calculate" onPress={() => calculateResults(item.id)} iconName="calculator" color={COLORS.teal} />
                    <StyledButton title="Announce" onPress={() => announceResults(item.id)} iconName="megaphone" color={COLORS.highlight} />
                  </View>
                </View>
              )}
            />
          </View>
        );
      case "Announcements":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Announcements 📣</Text>
            <StyledButton title="Create Announcement" onPress={() => openModal("createAnnouncement")} iconName="chatbox-ellipses" />
            <FlatList
              data={announcements}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={style.listItem}>
                  <Text style={style.listItemTextBold}>{item.title}</Text>
                  <Text style={style.listItemText}>({item.message.substring(0, 50)}...)</Text>
                </View>
              )}
            />
          </View>
        );
      case "Reports":
        return (
          <View style={containerStyle}>
            <Text style={style.sectionTitle}>Data Reports 📈</Text>
            <StyledButton title="Generate User Report (CSV)" onPress={() => generateReport("users")} iconName="document-text" />
            <StyledButton title="Generate Vote Report (CSV)" onPress={() => generateReport("votes")} iconName="podium" />
          </View>
        );
      default: return null;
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
        submitButtonTitle = "Create";
        break;
      case "updateRole":
        modalTitle = `Update Role for ${selectedItem?.username || 'User'}`;
        submitAction = updateUserRole;
        submitButtonTitle = "Update Role";
        break;
      case "createElection":
        modalTitle = "Setup New Election";
        submitAction = createElection; 
        submitButtonTitle = "Create";
        break;
      case "updateDates":
        modalTitle = `Update Dates for ${selectedItem?.name || 'Election'}`;
        submitAction = updateElectionDates;
        submitButtonTitle = "Update Dates";
        break;
      case "createAnnouncement":
        modalTitle = "Send New Announcement";
        submitAction = createAnnouncement;
        submitButtonTitle = "Send";
        break;
      case "viewCandidate":
        modalTitle = `Candidate Profile: ${selectedItem?.userProfile?.username || 'N/A'}`;
        break;
      case "viewApplication":
        modalTitle = `Application Details: ${selectedItem?.userProfile?.username || selectedItem?.fullName || 'Unknown'}`;
        break;
      default:
        modalTitle = "Action";
    }

    return (
      <Modal visible={modalVisible} animationType="fade" transparent>
        <LinearGradient colors={[COLORS.overlay, COLORS.overlayEnd]} style={style.modalContainer}>
          <View style={style.modalContent}>
            <Text style={style.modalTitle}>{modalTitle} 📝</Text>
            
            {/* --- FORMS --- */}
            {(modalType === "createUser" || modalType === "updateRole") && (
              <>
                <TextInput placeholder="Username" value={formData.username} onChangeText={(v) => handleFormChange("username", v)} style={style.input} placeholderTextColor={COLORS.textGray} />
                <TextInput placeholder="Email" value={formData.email} onChangeText={(v) => handleFormChange("email", v)} style={style.input} placeholderTextColor={COLORS.textGray} keyboardType="email-address" />
                <TextInput placeholder="Role (voter/admin/candidate)" value={formData.role} onChangeText={(v) => handleFormChange("role", v)} style={style.input} placeholderTextColor={COLORS.textGray} />
              </>
            )}

            {(modalType === "createElection" || modalType === "updateDates") && (
              <>
                {modalType === "createElection" && (
                  <>
                    <TextInput placeholder="Name" value={formData.name} onChangeText={(v) => handleFormChange("name", v)} style={style.input} placeholderTextColor={COLORS.textGray} />
                    <TextInput placeholder="Description" value={formData.description} onChangeText={(v) => handleFormChange("description", v)} style={[style.input, { height: 80 }]} multiline placeholderTextColor={COLORS.textGray} />
                    <TextInput placeholder={`Positions (comma separated, defaults to: ${SOCIETY_POSITIONS.join(', ')})`} value={formData.positions} onChangeText={(v) => handleFormChange("positions", v)} style={style.input} placeholderTextColor={COLORS.textGray} />
                  </>
                )}
                {/* Date Pickers */}
                <View style={style.datePickerRow}>
                  <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, start: true })} style={style.datePickerButton}>
                    <Ionicons name="calendar-outline" size={20} color={COLORS.teal} />
                    <Text style={style.datePickerText}>Start Date: {formData.startDate?.toDateString() || "Select"}</Text>
                  </TouchableOpacity>
                  {showDatePicker.start && <DateTimePicker value={formData.startDate instanceof Date ? formData.startDate : new Date()} mode="date" onChange={(e, d) => { setShowDatePicker({ ...showDatePicker, start: false }); if(d) handleFormChange("startDate", d); }} />}
                </View>
                <View style={style.datePickerRow}>
                  <TouchableOpacity onPress={() => setShowDatePicker({ ...showDatePicker, end: true })} style={style.datePickerButton}>
                    <Ionicons name="calendar-outline" size={20} color={COLORS.teal} />
                    <Text style={style.datePickerText}>End Date: {formData.endDate?.toDateString() || "Select"}</Text>
                  </TouchableOpacity>
                  {showDatePicker.end && <DateTimePicker value={formData.endDate instanceof Date ? formData.endDate : new Date()} mode="date" onChange={(e, d) => { setShowDatePicker({ ...showDatePicker, end: false }); if(d) handleFormChange("endDate", d); }} />}
                </View>
              </>
            )}

            {modalType === "createAnnouncement" && (
              <>
                <TextInput placeholder="Title" value={formData.title} onChangeText={(v) => handleFormChange("title", v)} style={style.input} placeholderTextColor={COLORS.textGray} />
                <TextInput placeholder="Message" value={formData.message} onChangeText={(v) => handleFormChange("message", v)} style={[style.input, { height: 100 }]} multiline placeholderTextColor={COLORS.textGray} />
              </>
            )}
            
            {/* --- VIEWERS --- */}
            {modalType === "viewCandidate" && selectedItem && (
              <View>
                <Text style={style.modalDetailText}>**Name:** **{selectedItem.userProfile?.username || 'N/A'}**</Text>
                <Text style={style.modalDetailText}>**Email:** {selectedItem.userProfile?.email || 'N/A'}</Text>
                <Text style={style.modalDetailText}>**Position:** {selectedItem.position || 'N/A'}</Text>
                <Text style={style.modalDetailText}>**Description:** {selectedItem.description || 'No manifesto/description provided.'}</Text>
                <Text style={style.modalDetailText}>**Status:** Approved Candidate</Text>
                {selectedItem.image && <Text style={style.modalDetailText}>**Image URL:** {selectedItem.image}</Text>}
              </View>
            )}

            {modalType === "viewApplication" && selectedItem && (
              <View>
                <Text style={style.modalDetailText}>**Applicant:** **{selectedItem.userProfile?.username || selectedItem.fullName || 'N/A'}**</Text>
                <Text style={style.modalDetailText}>**Email:** {selectedItem.email || 'N/A'}</Text>
                <Text style={style.modalDetailText}>**Reg No:** {selectedItem.regNo || 'N/A'}</Text>
                <Text style={style.modalDetailText}>**Position Applied:** {selectedItem.position || 'N/A'}</Text>
                <Text style={style.modalDetailText}>**Manifesto/Bio:** {selectedItem.manifesto || 'No manifesto provided.'}</Text>
                
                <View style={style.modalActionGroup}>
                    <StyledButton title="Approve & Promote" onPress={() => approveApplication(selectedItem)} iconName="checkmark-circle" color={COLORS.success} />
                    <StyledButton title="Reject" onPress={() => rejectApplication(selectedItem.id)} iconName="close-circle" color={COLORS.error} />
                </View>
              </View>
            )}

            {/* General Action Buttons for Forms */}
            {submitAction && (modalType !== "viewApplication") && <StyledButton title={submitButtonTitle} onPress={submitAction} iconName="send" />}
            <StyledButton title="Close" onPress={closeModal} color={COLORS.redStart} iconName="close" />
           
          </View>
        </LinearGradient>
      </Modal>
    );
  };

  return (
    <LinearGradient colors={[COLORS.darkBlue, '#1c2e4f']} style={style.container}>
      <View style={style.header}>
        <Text style={style.title}>Admin Dashboard</Text>
        <Text style={style.subtitle}>Welcome, Administrator</Text>
        <TouchableOpacity style={style.logout} onPress={() => auth.signOut()}>
          <Ionicons name="log-out" size={24} color={COLORS.error} />
        </TouchableOpacity>
      </View>

      <View>
        
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={["Dashboard", "Users", "Candidates", "Elections", "Voting", "Results", "Announcements", "Reports"]}
          keyExtractor={item => item}
          renderItem={({ item: tab }) => (
            <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={[style.tab, activeTab === tab && style.activeTab]}>
              <Text style={style.tabText}>{tab}</Text>
            </TouchableOpacity>
          )}
          style={style.tabBar}
        />
      </View>

      <View style={style.contentArea}>
        {renderTabContent()}
      </View>

      {renderModal()}
    </LinearGradient>
  );
}

// --- STYLESHEET ---
const style = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.darkBlue },
  contentArea: { flex: 1, paddingBottom: 20 },
  header: { alignItems: "center", marginBottom: 10, padding: 20, paddingTop: 60, backgroundColor: 'rgba(0,0,0,0.1)' },
  title: { fontSize: 30, fontWeight: "800", color: COLORS.white },
  subtitle: { fontSize: 16, color: COLORS.lightBlue, marginTop: 5 },
  logout: { position: "absolute", right: 20, top: 60 },
  tabBar: { flexDirection: "row", marginBottom: 20, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: COLORS.teal + '30' },
  tab: { paddingVertical: 12, paddingHorizontal: 15, marginHorizontal: 5, borderRadius: 8 },
  activeTab: { borderBottomWidth: 3, borderBottomColor: COLORS.highlight, backgroundColor: 'rgba(255,255,255,0.05)' },
  tabText: { color: COLORS.white, fontWeight: "600" },
  dashboardContainer: { padding: 20, flex: 1 },
  section: { padding: 20, flex: 1 },
  sectionTitle: { fontSize: 24, color: COLORS.highlight, fontWeight: 'bold', marginBottom: 15 },
  subTitle: { fontSize: 18, color: COLORS.lightBlue, marginTop: 15, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: COLORS.teal, paddingLeft: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginBottom: 20 },
  card: { padding: 15, borderRadius: 10, alignItems: "flex-start", marginVertical: 8, width: '48%', borderColor: COLORS.teal, borderWidth: 1, shadowColor: COLORS.teal, shadowOpacity: 0.5, shadowRadius: 5 },
  cardNumber: { fontSize: 24, color: COLORS.white, fontWeight: "bold", marginTop: 5 },
  cardLabel: { color: COLORS.lightBlue, fontSize: 14 },
  cardDetail: { color: COLORS.highlight, fontSize: 12, marginTop: 3 },
  actionGroup: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  styledButton: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 3 },
  styledButtonText: { color: COLORS.white, fontSize: 16, fontWeight: "bold" },
  listItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: COLORS.softGray, padding: 15, borderRadius: 10, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: COLORS.teal },
  listItemText: { color: COLORS.darkBlue, fontSize: 14, flexShrink: 1, marginLeft: 5 },
  listItemTextBold: { color: COLORS.darkBlue, fontSize: 16, fontWeight: 'bold' },
  listItemStatus: { paddingHorizontal: 8, borderRadius: 5, fontWeight: 'bold', fontSize: 12 },
  statusActive: { backgroundColor: COLORS.success + '90', color: COLORS.white },
  statusEnded: { backgroundColor: COLORS.error + '90', color: COLORS.white },
  statusPending: { backgroundColor: COLORS.textGray + '90', color: COLORS.white },
  rowActions: { flexDirection: 'row', alignItems: 'center' },
  actionIcon: { marginLeft: 10 },
  modalContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  modalContent: { backgroundColor: COLORS.white, padding: 25, borderRadius: 12, width: "90%", elevation: 10, shadowColor: COLORS.highlight, shadowOpacity: 0.3, shadowRadius: 10 },
  modalTitle: { fontSize: 22, fontWeight: "bold", color: COLORS.darkBlue, marginBottom: 20, borderBottomWidth: 1, borderBottomColor: COLORS.borderGray, paddingBottom: 10 },
  modalDetailText: { fontSize: 16, color: COLORS.darkBlue, marginBottom: 8 },
  modalActionGroup: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 20, marginBottom: 10 },
  input: { backgroundColor: COLORS.softGray, borderRadius: 6, padding: 12, marginBottom: 15, color: COLORS.darkBlue, borderColor: COLORS.borderGray, borderWidth: 1 },
  datePickerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, padding: 10, backgroundColor: COLORS.softGray, borderRadius: 6, justifyContent: 'space-between' },
  datePickerButton: { flexDirection: 'row', alignItems: 'center' },
  datePickerText: { marginLeft: 10, color: COLORS.darkBlue },
});