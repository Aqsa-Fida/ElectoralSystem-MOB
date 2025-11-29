import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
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
import { auth, db } from "../../firebase/config";

const { width } = Dimensions.get("window");

const COLORS = {
    darkBlue: '#0A1833',
    teal: '#007BA7',
    lightBlue: '#C6E5FF',
    white: '#FFFFFF',
    softGray: '#f8fafc',
    gray: '#f5f5f5',
    borderGray: '#E5E9F0',
    textGray: '#8E9AAF',
    highlight: '#00D4FF',
};

export default function CandidateDashboard() {
    const [loading, setLoading] = useState(true);
    const [userData, setUserData] = useState({ name: "" });
    const [candidateData, setCandidateData] = useState({
        position: "",
        manifesto: "",
        slogan: "",
        bio: "",
        image: null,
        brochures: [],
        videos: [],
        presentations: []
    });
    const [isEditing, setIsEditing] = useState({
        profile: false,
        manifesto: false,
    });

    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();

        if (!auth.currentUser) {
            Alert.alert("Error", "You are not signed in");
            setLoading(false);
            return;
        }

        const uid = auth.currentUser.uid;
        console.log("%c CURRENT USER UID → " + uid, "background: #00D4FF; color: black; font-size: 16px; font-weight: bold");

        const userRef = doc(db, "users", uid);
        const candidateRef = doc(db, "candidates", uid);

        const unsubUser = onSnapshot(userRef, (snap) => {
            if (snap.exists()) {
                setUserData({ name: snap.data().username || "Candidate" });
            }
        }, (err) => console.error("users snapshot error:", err));

        const unsubCandidate = onSnapshot(candidateRef, (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                console.log("Candidate data loaded:", d);
                setCandidateData({
                    position: d.position || "",
                    manifesto: d.description || "",
                    slogan: d.slogan || "Leading with Integrity",
                    bio: d.bio || "Computer Science Junior with 2 years of student council experience.",
                    image: d.image || null,
                    brochures: d.brochures || [],
                    videos: d.videos || [],
                    presentations: d.presentations || []
                });
            } else {
                console.log("candidates document missing → creating new one");
                const initData = {
                    position: "Set Position",
                    description: "Write your manifesto here...",
                    slogan: "Leading with Integrity",
                    bio: "Computer Science Junior with 2 years of student council experience.",
                    image: "",
                    brochures: [],
                    videos: [],
                    presentations: []
                };
                setDoc(candidateRef, initData, { merge: true })
                    .then(() => console.log("Candidate document created"))
                    .catch(e => console.error("Failed to create candidate doc:", e));
                setCandidateData(prev => ({
                    ...prev,
                    ...initData,
                    manifesto: initData.description
                }));
            }
            setLoading(false);
        }, (err) => {
            console.error("candidates snapshot error:", err);
            setLoading(false);
        });

        return () => {
            unsubUser();
            unsubCandidate();
        };
    }, []);

    const handleUpdate = async (field, value, isUserDoc = false) => {
        if (!auth.currentUser) return;
        const uid = auth.currentUser.uid;
        const ref = isUserDoc ? doc(db, "users", uid) : doc(db, "candidates", uid);
        const firestoreField = field === "manifesto" ? "description" : field;

        try {
            await updateDoc(ref, { [firestoreField]: value });
            console.log(`Updated ${firestoreField}:`, value);
        } catch (err) {
            console.error("Update failed:", err);
            Alert.alert("Error", "Failed to save changes");
        }
    };

    const toggleEditProfile = () => {
        if (isEditing.profile) {
            handleUpdate("username", userData.name, true);
            handleUpdate("position", candidateData.position, false);
            handleUpdate("slogan", candidateData.slogan, false);
            handleUpdate("bio", candidateData.bio, false);
        }
        setIsEditing(p => ({ ...p, profile: !p.profile }));
    };

    const toggleEditManifesto = () => {
        if (isEditing.manifesto) {
            handleUpdate("manifesto", candidateData.manifesto, false);
        }
        setIsEditing(p => ({ ...p, manifesto: !p.manifesto }));
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
        });
        if (!result.canceled) {
            const uri = result.assets[0].uri;
            setCandidateData(p => ({ ...p, image: uri }));
            handleUpdate("image", uri, false);
        }
    };

    const addDocument = async (key) => {
        const types = key === "brochures"
            ? ["image/*", "application/pdf"]
            : key === "videos"
            ? ["video/*"]
            : ["application/pdf"];
            
        const result = await DocumentPicker.getDocumentAsync({
            type: types,
            copyToCacheDirectory: true
        });
        if (result.canceled) return;

        const file = result.assets[0];
        const newItem = {
            name: file.name,
            uri: file.uri,
            mimeType: file.mimeType,
            uploadedAt: new Date().toISOString()
        };

        const updated = [...candidateData[key], newItem];
        setCandidateData(p => ({ ...p, [key]: updated }));
        handleUpdate(key, updated, false);
    };

    const removeMedia = (key, index) => {
        Alert.alert("Delete Item", "Are you sure you want to remove this?", [
            { text: "Cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: () => {
                    const updated = candidateData[key].filter((_, i) => i !== index);
                    setCandidateData(p => ({ ...p, [key]: updated }));
                    handleUpdate(key, updated, false);
                }
            }
        ]);
    };

    const addVideoLink = () => {
        Alert.prompt("Add Video", "Enter YouTube or Vimeo link", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Add",
                onPress: (url) => {
                    if (url && url.trim()) {
                        const newVideo = { url: url.trim(), id: Date.now() };
                        const updated = [...candidateData.videos, newVideo];
                        setCandidateData(p => ({ ...p, videos: updated }));
                        handleUpdate("videos", updated, false);
                    }
                }
            }
        ]);
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={COLORS.highlight} />
                <Text style={styles.loadingText}>Loading Profile...</Text>
            </View>
        );
    }

    const candidateImage = candidateData.image || "https://via.placeholder.com/150/E5E9F0/8E9AAF?text=CANDIDATE";

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <StatusBar barStyle="light-content" />
            <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
                <ScrollView showsVerticalScrollIndicator={false}>
                    {/* Profile Header */}
                    <LinearGradient
                        colors={[COLORS.darkBlue, COLORS.teal]}
                        style={styles.profileHeader}
                    >
                        <View style={styles.profileHeaderContent}>
                            <View style={styles.avatarSection}>
                                <Image source={{ uri: candidateImage }} style={styles.avatar} />
                                <TouchableOpacity onPress={pickImage} style={styles.cameraBadge}>
                                    <Ionicons name="camera" size={16} color={COLORS.white} />
                                </TouchableOpacity>
                            </View>

                            <View style={styles.profileHeaderInfo}>
                                <Text style={styles.candidateName}>{userData.name || "Candidate Name"}</Text>
                                <Text style={styles.candidateSlogan}>{candidateData.slogan}</Text>
                                <LinearGradient
                                    colors={[COLORS.teal, COLORS.darkBlue]}
                                    style={styles.positionBadge}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                >
                                    <Text style={styles.positionText}>{candidateData.position || "SET POSITION"}</Text>
                                </LinearGradient>
                            </View>

                            <TouchableOpacity onPress={toggleEditProfile} style={styles.editProfileButton}>
                                <Ionicons 
                                    name={isEditing.profile ? "checkmark-circle" : "create-outline"} 
                                    size={24} 
                                    color={COLORS.white} 
                                />
                            </TouchableOpacity>
                        </View>

                        {isEditing.profile && (
                            <View style={styles.editForm}>
                                <TextInput
                                    value={userData.name}
                                    onChangeText={(t) => setUserData({ name: t })}
                                    style={styles.inputField}
                                    placeholder="Full Name"
                                    placeholderTextColor={COLORS.lightBlue}
                                />
                                <TextInput
                                    value={candidateData.position}
                                    onChangeText={(t) => setCandidateData(p => ({ ...p, position: t }))}
                                    style={styles.inputField}
                                    placeholder="Position Running For"
                                    placeholderTextColor={COLORS.lightBlue}
                                />
                                <TextInput
                                    value={candidateData.slogan}
                                    onChangeText={(t) => setCandidateData(p => ({ ...p, slogan: t }))}
                                    style={styles.inputField}
                                    placeholder="Campaign Slogan"
                                    placeholderTextColor={COLORS.lightBlue}
                                />
                                <TextInput
                                    value={candidateData.bio}
                                    onChangeText={(t) => setCandidateData(p => ({ ...p, bio: t }))}
                                    style={[styles.inputField, styles.bioInput]}
                                    placeholder="Short Bio"
                                    placeholderTextColor={COLORS.lightBlue}
                                    multiline
                                />
                            </View>
                        )}
                    </LinearGradient>

                    {/* Bio Section */}
                    {!isEditing.profile && candidateData.bio && (
                        <View style={styles.bioSection}>
                            <Text style={styles.bioText}>{candidateData.bio}</Text>
                        </View>
                    )}

                    {/* Manifesto */}
                    <View style={styles.contentSection}>
                        <View style={styles.sectionHeader}>
                            <View style={styles.iconTitleWrap}>
                                <Ionicons name="document-text" size={22} color={COLORS.teal} style={styles.sectionIcon} />
                                <Text style={styles.sectionTitle}>My Vision (Manifesto)</Text>
                            </View>
                            <TouchableOpacity onPress={toggleEditManifesto}>
                                <Text style={styles.editButtonText}>{isEditing.manifesto ? "SAVE" : "EDIT"}</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.card}>
                            {isEditing.manifesto ? (
                                <TextInput
                                    value={candidateData.manifesto}
                                    onChangeText={(t) => setCandidateData(p => ({ ...p, manifesto: t }))}
                                    multiline
                                    style={styles.manifestoInput}
                                    placeholder="Write your detailed manifesto here..."
                                />
                            ) : (
                                <Text style={styles.manifestoText}>
                                    {candidateData.manifesto || "No manifesto added yet. Tap EDIT to write your vision."}
                                </Text>
                            )}
                        </View>
                    </View>

                    {/* Campaign Materials */}
                    <View style={styles.contentSection}>
                        <Text style={styles.mainSectionTitle}>Campaign Materials</Text>

                        {/* Brochures & Posters */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="images" size={20} color={COLORS.teal} />
                                <Text style={styles.mediaTitle}>Posters & Brochures</Text>
                                <TouchableOpacity onPress={() => addDocument("brochures")} style={styles.addMediaButton}>
                                    <Ionicons name="add-circle" size={28} color={COLORS.teal} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                {candidateData.brochures.length > 0 ? candidateData.brochures.map((item, i) => (
                                    <View key={i} style={styles.mediaItem}>
                                        <TouchableOpacity onPress={() => removeMedia("brochures", i)} style={styles.deleteBadge}>
                                            <Ionicons name="close-circle" size={24} color="red" />
                                        </TouchableOpacity>
                                        {item.mimeType?.includes("image") ? (
                                            <Image source={{ uri: item.uri }} style={styles.mediaThumb} />
                                        ) : (
                                            <View style={[styles.mediaThumb, { backgroundColor: COLORS.softGray, justifyContent: "center", alignItems: "center" }]}>
                                                <Ionicons name="document" size={30} color={COLORS.teal} />
                                            </View>
                                        )}
                                        <Text style={styles.mediaLabel} numberOfLines={1}>{item.name}</Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add images or PDFs</Text>
                                )}
                            </ScrollView>
                        </View>

                        {/* Videos */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="videocam" size={20} color={COLORS.teal} />
                                <Text style={styles.mediaTitle}>Campaign Videos</Text>
                                <View style={styles.videoButtons}>
                                    <TouchableOpacity onPress={() => addDocument("videos")} style={styles.videoAddButton}>
                                        <Ionicons name="film" size={18} color={COLORS.teal} />
                                        <Text style={styles.videoButtonText}>Upload</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={addVideoLink} style={styles.videoAddButton}>
                                        <Ionicons name="link" size={18} color={COLORS.teal} />
                                        <Text style={styles.videoButtonText}>Link</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                {candidateData.videos.length > 0 ? candidateData.videos.map((v, i) => (
                                    <View key={v.id} style={styles.videoItem}>
                                        <TouchableOpacity onPress={() => removeMedia("videos", i)} style={styles.deleteBadge}>
                                            <Ionicons name="close-circle" size={24} color="red" />
                                        </TouchableOpacity>
                                        <View style={styles.videoPlaceholder}>
                                            <Ionicons name="play-circle" size={40} color={COLORS.white} />
                                        </View>
                                        <Text style={styles.mediaLabel} numberOfLines={1}>
                                            {v.name || `Video ${i + 1}`}
                                        </Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add video files or links</Text>
                                )}
                            </ScrollView>
                        </View>

                        {/* Presentations */}
                        <View style={styles.mediaContainer}>
                            <View style={styles.mediaTitleRow}>
                                <Ionicons name="easel" size={20} color={COLORS.teal} />
                                <Text style={styles.mediaTitle}>Presentations (PDF)</Text>
                                <TouchableOpacity onPress={() => addDocument("presentations")} style={styles.addMediaButton}>
                                    <Ionicons name="add-circle" size={28} color={COLORS.teal} />
                                </TouchableOpacity>
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                {candidateData.presentations.length > 0 ? candidateData.presentations.map((item, i) => (
                                    <View key={i} style={styles.mediaItem}>
                                        <TouchableOpacity onPress={() => removeMedia("presentations", i)} style={styles.deleteBadge}>
                                            <Ionicons name="close-circle" size={24} color="red" />
                                        </TouchableOpacity>
                                        <View style={[styles.mediaThumb, { backgroundColor: COLORS.softGray, justifyContent: "center", alignItems: "center" }]}>
                                            <Ionicons name="document-text" size={30} color={COLORS.teal} />
                                        </View>
                                        <Text style={styles.mediaLabel} numberOfLines={1}>{item.name}</Text>
                                    </View>
                                )) : (
                                    <Text style={styles.emptyText}>Add PDF files</Text>
                                )}
                            </ScrollView>
                        </View>
                    </View>
                </ScrollView>
            </Animated.View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: COLORS.gray 
    },
    centerContainer: { 
        flex: 1, 
        justifyContent: "center", 
        alignItems: "center", 
        backgroundColor: COLORS.darkBlue

    },
    loadingText: { 
        color: COLORS.white, 
        marginTop: 10, 
        fontSize: 16 
    },
    profileHeader: { 
        paddingTop: 60,
        paddingBottom: 30,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30
    },
    profileHeaderContent: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 15
    },
    avatarSection: { 
        marginRight: 20,
        position: "relative"
    },
    avatar: { 
        width: 90, 
        height: 90, 
        borderRadius: 45, 
        borderWidth: 4, 
        borderColor: COLORS.lightBlue, 
        backgroundColor: COLORS.softGray 
    },
    cameraBadge: { 
        position: "absolute", 
        bottom: 0, 
        right: 0, 
        backgroundColor: COLORS.teal, 
        padding: 6, 
        borderRadius: 15, 
        borderWidth: 2, 
        borderColor: COLORS.white 
    },
    profileHeaderInfo: {
        flex: 1
    },
    candidateName: { 
        fontSize: 24, 
        fontWeight: "900", 
        color: COLORS.white, 
        marginBottom: 4 
    },
    candidateSlogan: {
        fontSize: 16,
        color: COLORS.lightBlue,
        fontStyle: "italic",
        marginBottom: 10
    },
    positionBadge: { 
        paddingHorizontal: 16, 
        paddingVertical: 8, 
        borderRadius: 20, 
        alignSelf: "flex-start" 
    },
    positionText: { 
        color: COLORS.white, 
        fontWeight: "700", 
        fontSize: 12, 
        textTransform: "uppercase" 
    },
    editProfileButton: {
        padding: 8,
        backgroundColor: "rgba(255,255,255,0.2)",
        borderRadius: 20
    },
    editForm: {
        backgroundColor: "rgba(255,255,255,0.1)",
        borderRadius: 12,
        padding: 15,
        marginTop: 10
    },
    inputField: {
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.3)",
        borderRadius: 10,
        padding: 12,
        fontSize: 15,
        color: COLORS.white,
        backgroundColor: "rgba(255,255,255,0.1)",
        marginBottom: 10
    },
    bioInput: {
        minHeight: 60,
        textAlignVertical: "top"
    },
    bioSection: {
        backgroundColor: COLORS.white,
        marginHorizontal: 20,
        marginTop: -10,
        padding: 15,
        borderRadius: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5
    },
    bioText: {
        fontSize: 14,
        lineHeight: 20,
        color: COLORS.darkBlue,
        textAlign: "center",
        fontStyle: "italic"
    },
    contentSection: { 
        paddingHorizontal: 20, 
        marginBottom: 20,
        marginTop: 20
    },
    sectionHeader: { 
        flexDirection: "row", 
        justifyContent: "space-between", 
        alignItems: "center", 
        marginBottom: 12 
    },
    iconTitleWrap: { 
        flexDirection: "row", 
        alignItems: "center" 
    },
    sectionIcon: { 
        marginRight: 8 
    },
    sectionTitle: { 
        fontSize: 18, 
        fontWeight: "700", 
        color: COLORS.darkBlue 
    },
    editButtonText: { 
        color: COLORS.teal, 
        fontWeight: "600", 
        fontSize: 14, 
        padding: 5 
    },
    card: { 
        backgroundColor: COLORS.white, 
        borderRadius: 12, 
        padding: 16, 
        shadowColor: COLORS.textGray, 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.08, 
        shadowRadius: 8, 
        elevation: 3 
    },
    manifestoText: { 
        fontSize: 15, 
        lineHeight: 24, 
        color: COLORS.textGray 
    },
    manifestoInput: { 
        minHeight: 120, 
        textAlignVertical: "top", 
        color: COLORS.darkBlue, 
        fontSize: 15, 
        borderWidth: 1, 
        borderColor: COLORS.teal, 
        borderRadius: 8, 
        padding: 12, 
        backgroundColor: COLORS.softGray 
    },
    mainSectionTitle: { 
        fontSize: 20, 
        fontWeight: "800", 
        color: COLORS.darkBlue, 
        marginBottom: 15 
    },
    mediaContainer: { 
        backgroundColor: COLORS.white, 
        borderRadius: 12, 
        padding: 15, 
        marginBottom: 15, 
        shadowColor: COLORS.textGray, 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.08, 
        shadowRadius: 8, 
        elevation: 3 
    },
    mediaTitleRow: { 
        flexDirection: "row", 
        alignItems: "center", 
        marginBottom: 12 
    },
    mediaTitle: { 
        fontSize: 16, 
        fontWeight: "600", 
        color: COLORS.darkBlue, 
        marginLeft: 8, 
        flex: 1 
    },
    videoButtons: {
        flexDirection: "row",
        alignItems: "center"
    },
    videoAddButton: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.softGray,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        marginLeft: 8
    },
    videoButtonText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.teal,
        marginLeft: 4
    },
    addMediaButton: { 
        padding: 4 
    },
    mediaItem: { 
        marginRight: 15, 
        width: 100, 
        alignItems: "center",
        position: "relative"
    },
    mediaThumb: { 
        width: 100, 
        height: 80, 
        borderRadius: 8, 
        resizeMode: "cover" 
    },
    mediaLabel: { 
        fontSize: 11, 
        color: COLORS.darkBlue, 
        marginTop: 5, 
        textAlign: "center",
        width: 100
    },
    videoItem: { 
        marginRight: 15, 
        width: 100, 
        alignItems: "center",
        position: "relative"
    },
    videoPlaceholder: { 
        width: 100, 
        height: 80, 
        borderRadius: 8, 
        backgroundColor: COLORS.darkBlue, 
        justifyContent: "center", 
        alignItems: "center" 
    },
    emptyText: { 
        color: COLORS.textGray, 
        fontSize: 14, 
        paddingVertical: 10,
        fontStyle: "italic"
    },
    deleteBadge: { 
        position: "absolute", 
        top: -8, 
        right: -8, 
        zIndex: 10, 
        backgroundColor: COLORS.white, 
        borderRadius: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 4
    }
});