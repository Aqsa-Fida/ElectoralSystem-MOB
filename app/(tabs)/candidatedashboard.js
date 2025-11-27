import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore"; // Added setDoc
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { auth, db } from "../../firebase/config"; // Ensure this path is correct

const { width } = Dimensions.get("window");

// --- THEME CONSTANTS (Adopted from SocietyScreen) ---
const COLORS = {
    darkBlue: '#0A1833',
    teal: '#007BA7',
    lightBlue: '#C6E5FF',
    redStart: '#FF6B6B',
    redEnd: '#FF8E53',
    white: '#FFFFFF',
    softGray: '#f8fafc', // Light background for inputs/manifesto
    gray: '#f5f5f5', // Main screen background
    borderGray: '#E5E9F0',
    textGray: '#8E9AAF',
    highlight: '#00D4FF', // Accent color
    overlay: 'rgba(10,24,51,0.8)', // Dark overlay
    overlayEnd: 'rgba(0,123,167,0.7)', // Teal overlay
};

export default function CandidateDashboard() {
    // --- STATE ---
    const [loading, setLoading] = useState(true);
    const [userData, setUserData] = useState({ name: "" });
    const [candidateData, setCandidateData] = useState({
        position: "",
        manifesto: "", // Mapped from 'description'
        image: null,
        brochures: [],
        videos: [],
        presentations: []
    });

    // Edit States
    const [isEditing, setIsEditing] = useState({
        profile: false, // Name & Position
        manifesto: false,
    });

    // Animation Refs
    const fadeAnim = useRef(new Animated.Value(0)).current;

    // --- DATA FETCHING & MAPPING ---
    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();

        if (!auth.currentUser) return;

        const userRef = doc(db, "users", auth.currentUser.uid);
        const candidateRef = doc(db, "candidates", auth.currentUser.uid);

        // Fetch User (Name)
        const unsubUser = onSnapshot(userRef, (docSnap) => {
            if (docSnap.exists()) {
                setUserData({ name: docSnap.data().username || "" });
            }
        });

        // Fetch Candidate Data (Manifesto, Position, Image, Media)
        const unsubCandidate = onSnapshot(candidateRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                setCandidateData({
                    position: data.position || "",
                    manifesto: data.description || "", // MAPPING: manifesto is saved as 'description'
                    image: data.image || null,
                    brochures: data.brochures || [],
                    videos: data.videos || [],
                    presentations: data.presentations || []
                });
            } else {
                // *** FIX: Initialize document if it doesn't exist to prevent update errors ***
                console.log("Candidate document not found, initializing...");
                
                const initialData = {
                    position: "Set Position",
                    description: "Enter your manifesto here...",
                    image: "",
                    brochures: [],
                    videos: [],
                    presentations: []
                };

                setDoc(candidateRef, initialData, { merge: true }).catch(e => {
                     console.error("Error initializing candidate doc:", e);
                });

                // Set local state to show placeholder data immediately
                setCandidateData(prev => ({ 
                    ...prev,
                    ...initialData,
                    manifesto: initialData.description // Map description to local manifesto state
                }));
            }
            setLoading(false);
        });

        return () => {
            unsubUser();
            unsubCandidate();
        };
    }, []);

    // --- HANDLERS ---

    const handleUpdate = async (field, value, isUserDoc = false) => {
        if (!auth.currentUser) return;
        try {
            const ref = isUserDoc
                ? doc(db, "users", auth.currentUser.uid)
                : doc(db, "candidates", auth.currentUser.uid);

            // MAPPING: If updating manifesto, update the 'description' field in Firestore
            const firestoreField = (field === 'manifesto') ? 'description' : field;

            // Using updateDoc is now safe because we ensure the document exists in useEffect
            await updateDoc(ref, { [firestoreField]: value });
        } catch (error) {
            Alert.alert("Update Error", `Could not update ${field}: ${error.message}`);
        }
    };

    const toggleEditProfile = () => {
        if (isEditing.profile) {
            // Save on toggle off
            handleUpdate("username", userData.name, true); // Save to users
            handleUpdate("position", candidateData.position, false); // Save to candidates
        }
        setIsEditing(prev => ({ ...prev, profile: !prev.profile }));
    };

    const toggleEditManifesto = () => {
        if (isEditing.manifesto) {
            handleUpdate("manifesto", candidateData.manifesto, false); // Save to candidates (as 'description')
        }
        setIsEditing(prev => ({ ...prev, manifesto: !prev.manifesto }));
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.6,
        });

        if (!result.canceled) {
            const uri = result.assets[0].uri;
            setCandidateData(prev => ({ ...prev, image: uri }));
            handleUpdate("image", uri, false); // Save to candidates
        }
    };

    const addDocument = async (type) => {
        const fileType = (type === 'image') ? ["application/pdf", "image/*"] : "application/pdf";
        const key = (type === 'image') ? 'brochures' : 'presentations';

        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: fileType,
                copyToCacheDirectory: true
            });

            if (!result.canceled) {
                const file = result.assets[0];
                const newItem = { name: file.name, uri: file.uri, type: file.mimeType || file.name.split('.').pop() };
                
                const updatedList = [...(candidateData[key] || []), newItem];
                setCandidateData(prev => ({ ...prev, [key]: updatedList }));
                handleUpdate(key, updatedList, false);
            }
        } catch (err) {
            Alert.alert("Error", "Failed to pick file");
        }
    };

    const addVideoLink = () => {
        Alert.prompt("Add Video", "Paste YouTube or Vimeo link", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Add",
                onPress: (url) => {
                    if (url) {
                        const updated = [...(candidateData.videos || []), { url, id: Date.now() }];
                        setCandidateData(prev => ({ ...prev, videos: updated }));
                        handleUpdate("videos", updated, false);
                    }
                }
            }
        ]);
    };

    if (loading) {
        return (
            <LinearGradient colors={[COLORS.darkBlue, COLORS.teal]} style={styles.centerContainer}>
                <ActivityIndicator size="large" color={COLORS.highlight} />
                <Text style={styles.loadingText}>Loading Profile...</Text>
            </LinearGradient>
        );
    }

    const candidateImage = candidateData.image || "https://via.placeholder.com/150/E5E9F0/8E9AAF?text=CANDIDATE";

    // --- RENDER COMPONENTS ---

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <StatusBar barStyle="light-content" backgroundColor={COLORS.darkBlue} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 50 }}
            >
                <Animated.View style={{ opacity: fadeAnim }}>
                    {/* --- HEADER SECTION (Gradient Background) --- */}
                    <LinearGradient
                        colors={[COLORS.darkBlue, COLORS.teal]}
                        style={styles.headerGradient}
                    >
                        <View style={styles.headerContent}>
                            <Text style={styles.headerTitle}>Campaign Dashboard</Text>
                            <TouchableOpacity onPress={() => auth.signOut()} style={styles.logoutBtnSmall}>
                                <Ionicons name="log-out-outline" size={24} color={COLORS.white} />
                            </TouchableOpacity>
                        </View>
                    </LinearGradient>

                    {/* --- FLOATING PROFILE CARD --- */}
                    <View style={styles.profileCardWrapper}>
                        <View style={styles.profileCard}>
                            {/* Profile Image (Top Center) */}
                            <View style={styles.avatarContainer}>
                                <TouchableOpacity onPress={pickImage} activeOpacity={0.8}>
                                    <Image
                                        source={{ uri: candidateImage }}
                                        style={styles.avatar}
                                    />
                                    <View style={styles.cameraBadge}>
                                        <Ionicons name="camera" size={18} color={COLORS.white} />
                                    </View>
                                </TouchableOpacity>
                            </View>

                            {/* Editable Info */}
                            <View style={styles.profileInfo}>
                                <View style={styles.editHeaderRow}>
                                    <Text style={styles.sectionLabel}>CANDIDATE PROFILE</Text>
                                    <TouchableOpacity onPress={toggleEditProfile}>
                                        <Ionicons
                                            name={isEditing.profile ? "checkmark-circle" : "create-outline"}
                                            size={26}
                                            color={isEditing.profile ? COLORS.teal : COLORS.darkBlue}
                                        />
                                    </TouchableOpacity>
                                </View>

                                {isEditing.profile ? (
                                    <View style={styles.editForm}>
                                        <TextInput
                                            value={userData.name}
                                            onChangeText={(t) => setUserData(prev => ({ ...prev, name: t }))}
                                            style={styles.inputField}
                                            placeholder="Full Name"
                                            placeholderTextColor={COLORS.textGray}
                                        />
                                        <TextInput
                                            value={candidateData.position}
                                            onChangeText={(t) => setCandidateData(prev => ({ ...prev, position: t }))}
                                            style={styles.inputField}
                                            placeholder="Position Running For"
                                            placeholderTextColor={COLORS.textGray}
                                        />
                                    </View>
                                ) : (
                                    <View style={{ alignItems: 'center' }}>
                                        <Text style={styles.candidateName}>{userData.name || "Candidate Name"}</Text>
                                        <LinearGradient
                                            colors={[COLORS.teal, COLORS.darkBlue]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={styles.positionBadge}
                                        >
                                            <Text style={styles.positionText}>{candidateData.position || "SET POSITION"}</Text>
                                        </LinearGradient>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>

                    {/* --- MANIFESTO SECTION --- */}
                    <View style={styles.contentSection}>
                        <View style={styles.sectionHeader}>
                            <View style={styles.iconTitleWrap}>
                                <Ionicons name="megaphone" size={24} color={COLORS.darkBlue} style={styles.sectionIcon} />
                                <Text style={styles.sectionTitle}>My Vision (Manifesto)</Text>
                            </View>
                            <TouchableOpacity onPress={toggleEditManifesto}>
                                <Text style={styles.editButtonText}>
                                    {isEditing.manifesto ? "SAVE" : "EDIT"}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.card}>
                            {isEditing.manifesto ? (
                                <TextInput
                                    multiline
                                    value={candidateData.manifesto}
                                    onChangeText={(t) => setCandidateData(prev => ({ ...prev, manifesto: t }))}
                                    style={styles.manifestoInput}
                                    placeholder="Write your detailed manifesto here..."
                                    placeholderTextColor={COLORS.textGray}
                                />
                            ) : (
                                <Text style={styles.manifestoText}>
                                    {candidateData.manifesto || "No manifesto added yet. Click EDIT to share your vision."}
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* --- MEDIA SECTIONS --- */}
                    <View style={styles.contentSection}>
                        <Text style={styles.mainSectionTitle}>Campaign Materials</Text>

                        {/* Brochures & Posters */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="images" size={20} color={COLORS.teal} />
                                <Text style={styles.mediaTitle}>Posters & Brochures</Text>
                                <TouchableOpacity onPress={() => addDocument('image')} style={styles.addMediaButton}>
                                    <Ionicons name="add-circle" size={30} color={COLORS.teal} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaScroll}>
                                {candidateData.brochures?.length > 0 ? candidateData.brochures.map((item, i) => (
                                    <View key={i} style={styles.mediaItem}>
                                        <Image source={{ uri: item.uri }} style={styles.mediaThumb} />
                                        <Text numberOfLines={1} style={styles.mediaLabel}>{item.name}</Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add images or PDFs of your promotional materials.</Text>
                                )}
                            </ScrollView>
                        </View>

                        {/* Videos */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="videocam" size={20} color={COLORS.darkBlue} />
                                <Text style={styles.mediaTitle}>Campaign Videos</Text>
                                <TouchableOpacity onPress={addVideoLink} style={styles.addMediaButton}>
                                    <Ionicons name="add-circle" size={30} color={COLORS.darkBlue} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaScroll}>
                                {candidateData.videos?.length > 0 ? candidateData.videos.map((item, i) => (
                                    <View key={i} style={styles.videoItem}>
                                        <View style={styles.videoPlaceholder}>
                                            <Ionicons name="play-circle" size={35} color={COLORS.highlight} />
                                        </View>
                                        <Text numberOfLines={1} style={styles.mediaLabel}>Video Link {i + 1}</Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add links (YouTube/Vimeo) to your campaign videos.</Text>
                                )}
                            </ScrollView>
                        </View>

                        {/* Presentations */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="document-text" size={20} color={COLORS.teal} />
                                <Text style={styles.mediaTitle}>Presentations (PDFs)</Text>
                                <TouchableOpacity onPress={() => addDocument('pdf')} style={styles.addMediaButton}>
                                    <Ionicons name="add-circle" size={30} color={COLORS.teal} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaScroll}>
                                {candidateData.presentations?.length > 0 ? candidateData.presentations.map((item, i) => (
                                    <View key={i} style={styles.mediaItem}>
                                        <View style={[styles.mediaThumb, { backgroundColor: COLORS.softGray, justifyContent: 'center', alignItems: 'center' }]}>
                                            <Ionicons name="reader" size={40} color={COLORS.teal} />
                                        </View>
                                        <Text numberOfLines={1} style={styles.mediaLabel}>{item.name}</Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add PDF files for your campaign presentations.</Text>
                                )}
                            </ScrollView>
                        </View>

                    </View>
                </Animated.View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    // --- CORE LAYOUT ---
    container: {
        flex: 1,
        backgroundColor: COLORS.gray, // Main screen background
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: COLORS.darkBlue,
    },
    loadingText: {
        color: COLORS.white,
        marginTop: 10,
        fontSize: 16
    },

    // --- HEADER ---
    headerGradient: {
        height: 180, // Reduced height for better space efficiency
        paddingTop: 60,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: COLORS.white,
        letterSpacing: 0.5,
    },
    logoutBtnSmall: {
        padding: 8,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 20,
    },

    // --- FLOATING PROFILE CARD ---
    profileCardWrapper: {
        marginTop: -100, // Overlap the header by moving up
        paddingHorizontal: 20,
        marginBottom: 30,
    },
    profileCard: {
        backgroundColor: COLORS.white,
        borderRadius: 20,
        padding: 20,
        paddingTop: 80, // Space for the avatar to sit on top
        shadowColor: COLORS.darkBlue,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 15,
        elevation: 10,
        alignItems: 'center',
    },
    avatarContainer: {
        position: 'absolute',
        top: -50,
        alignSelf: 'center',
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 5,
        borderColor: COLORS.white,
        backgroundColor: COLORS.softGray,
    },
    cameraBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: COLORS.teal,
        padding: 6,
        borderRadius: 15,
        borderWidth: 2,
        borderColor: COLORS.white,
    },
    profileInfo: {
        width: '100%',
        marginBottom: 10,
    },
    editHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.softGray,
        paddingBottom: 5
    },
    sectionLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: COLORS.textGray,
        letterSpacing: 1.2,
        textTransform: 'uppercase'
    },
    candidateName: {
        fontSize: 22,
        fontWeight: '900',
        color: COLORS.darkBlue,
        textAlign: 'center',
        marginBottom: 8,
    },
    positionBadge: {
        paddingHorizontal: 15,
        paddingVertical: 5,
        borderRadius: 20,
        marginBottom: 10,
    },
    positionText: {
        color: COLORS.white,
        fontWeight: '700',
        fontSize: 13,
        textTransform: 'uppercase'
    },

    // --- EDIT INPUTS ---
    editForm: {
        width: '100%',
        paddingTop: 5,
    },
    inputField: {
        borderWidth: 1,
        borderColor: COLORS.borderGray,
        borderRadius: 10,
        padding: 12,
        fontSize: 16,
        color: COLORS.darkBlue,
        backgroundColor: COLORS.softGray,
        marginBottom: 10,
    },

    // --- MANIFESTO SECTION ---
    contentSection: {
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    iconTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    sectionIcon: {
        marginRight: 8,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.darkBlue,
    },
    editButtonText: {
        color: COLORS.teal,
        fontWeight: '600',
        fontSize: 14,
        padding: 5,
    },
    card: {
        backgroundColor: COLORS.white,
        borderRadius: 12,
        padding: 15,
        shadowColor: COLORS.textGray,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    manifestoText: {
        fontSize: 15,
        lineHeight: 24,
        color: COLORS.textGray,
        fontStyle: 'italic',
    },
    manifestoInput: {
        minHeight: 120,
        textAlignVertical: 'top',
        color: COLORS.darkBlue,
        fontSize: 15,
        borderWidth: 1,
        borderColor: COLORS.teal,
        borderRadius: 8,
        padding: 10,
        backgroundColor: COLORS.softGray,
    },

    // --- MEDIA ITEMS ---
    mainSectionTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: COLORS.darkBlue,
        marginBottom: 15,
    },
    mediaContainer: {
        backgroundColor: COLORS.white,
        borderRadius: 12,
        padding: 15,
        marginBottom: 15,
        shadowColor: COLORS.textGray,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    mediaTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    mediaTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.darkBlue,
        marginLeft: 8,
        flex: 1,
    },
    addMediaButton: {
        padding: 5,
    },
    mediaScroll: {
        paddingVertical: 5,
    },
    mediaItem: {
        marginRight: 15,
        width: 100,
        alignItems: 'center',
    },
    mediaThumb: {
        width: 100,
        height: 80,
        borderRadius: 8,
        resizeMode: 'cover',
        borderWidth: 1,
        borderColor: COLORS.borderGray,
    },
    mediaLabel: {
        fontSize: 12,
        color: COLORS.darkBlue,
        marginTop: 5,
        textAlign: 'center',
    },
    videoItem: {
        marginRight: 15,
        width: 120,
        alignItems: 'center',
    },
    videoPlaceholder: {
        width: 100,
        height: 80,
        borderRadius: 8,
        backgroundColor: COLORS.darkBlue,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyText: {
        color: COLORS.textGray,
        fontSize: 14,
        paddingVertical: 10,
    }
});