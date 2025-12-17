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

// 👇👇👇 PASTE YOUR CLOUDINARY DETAILS HERE 👇👇👇
const CLOUD_NAME = "der53rpr0";       
const UPLOAD_PRESET = "ml_default"; 

// Limits: 10MB for videos to keep app fast (10 * 1024 * 1024)
const MAX_VIDEO_SIZE = 10485760; 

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
    const [uploading, setUploading] = useState(false); // New state specifically for upload spinner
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
            Alert.alert("Access Denied", "Please sign in to view your dashboard.");
            setLoading(false);
            return;
        }

        const uid = auth.currentUser.uid;
        
        const userRef = doc(db, "users", uid);
        const candidateRef = doc(db, "candidates", uid);

        const unsubUser = onSnapshot(userRef, (snap) => {
            if (snap.exists()) {
                setUserData({ name: snap.data().username || "Candidate" });
            }
        });

        const unsubCandidate = onSnapshot(candidateRef, (snap) => {
            if (snap.exists()) {
                const d = snap.data();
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
                setDoc(candidateRef, initData, { merge: true });
                setCandidateData(prev => ({ ...prev, ...initData, manifesto: initData.description }));
            }
            setLoading(false);
        }, (err) => {
            console.error(err);
            setLoading(false);
        });

        return () => {
            unsubUser();
            unsubCandidate();
        };
    }, []);

    const handleUpdate = async (field, value) => {
        if (!auth.currentUser) return;
        const uid = auth.currentUser.uid;
        // Check if updating user profile or candidate profile
        const isUserField = field === "username"; 
        const ref = isUserField ? doc(db, "users", uid) : doc(db, "candidates", uid);
        const firestoreField = field === "manifesto" ? "description" : field;

        try {
            await updateDoc(ref, { [firestoreField]: value });
        } catch (err) {
            Alert.alert("Save Failed", "Could not save your changes. Please check your internet connection.");
        }
    };

    const toggleEditProfile = () => {
        if (isEditing.profile) {
            handleUpdate("username", userData.name);
            handleUpdate("position", candidateData.position);
            handleUpdate("slogan", candidateData.slogan);
            handleUpdate("bio", candidateData.bio);
        }
        setIsEditing(p => ({ ...p, profile: !p.profile }));
    };

    const toggleEditManifesto = () => {
        if (isEditing.manifesto) {
            handleUpdate("manifesto", candidateData.manifesto);
        }
        setIsEditing(p => ({ ...p, manifesto: !p.manifesto }));
    };

    // --- SMART UPLOAD FUNCTION ---
    const uploadToCloudinary = async (fileUri, resourceType) => {
        if (!CLOUD_NAME || CLOUD_NAME === 'your_cloud_name') {
            Alert.alert("Configuration Error", "App developer needs to set Cloud Name.");
            return null;
        }

        const data = new FormData();
        data.append('file', {
            uri: fileUri,
            type: resourceType === 'video' ? 'video/mp4' : 'image/jpeg', 
            name: resourceType === 'video' ? 'upload.mp4' : 'upload.jpg',
        });
        
        data.append('upload_preset', UPLOAD_PRESET);

        // Dynamically choose endpoint based on file type (image vs video)
        // This fixes the "Invalid image format" error
        const endpointType = resourceType === 'video' ? 'video' : 'image';
        const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${endpointType}/upload`;

        try {
            const res = await fetch(apiUrl, {
                method: 'post',
                body: data
            });
            
            const result = await res.json();
            
            if (result.error) {
                console.log("Cloudinary Error:", result.error.message);
                // Friendly error mapping
                if (result.error.message.includes("File size too large")) {
                    throw new Error("This file is too big for the free server. Please compress it or choose a smaller one.");
                } else if (result.error.message.includes("Invalid image file")) {
                    throw new Error("Format not supported. Please try a standard JPG, PNG or MP4.");
                } else {
                    throw new Error("Server rejected the file. Please try again later.");
                }
            }

            if (result.secure_url) {
                return result.secure_url;
            } else {
                throw new Error("Upload failed. No link received.");
            }
        } catch (e) {
            throw e;
        }
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5, // Reduced quality for faster uploads
        });
        if (!result.canceled) {
            setUploading(true);
            try {
                // Profile pictures are always 'image'
                const url = await uploadToCloudinary(result.assets[0].uri, 'image');
                if (url) {
                    setCandidateData(p => ({ ...p, image: url }));
                    handleUpdate("image", url);
                }
            } catch (e) {
                Alert.alert("Upload Failed", e.message);
            } finally {
                setUploading(false);
            }
        }
    };

    const addDocument = async (key) => {
        // Define accepted types
        const typeMapping = {
            "brochures": ["image/*", "application/pdf"],
            "videos": ["video/*"],
            "presentations": ["application/pdf"]
        };
            
        const result = await DocumentPicker.getDocumentAsync({
            type: typeMapping[key],
            copyToCacheDirectory: true
        });

        if (result.canceled) return;

        const file = result.assets[0];

        // 1. SIZE CHECK: Prevent big files (Slow & Error prone)
        if (key === 'videos' && file.size > MAX_VIDEO_SIZE) {
            Alert.alert(
                "File Too Large", 
                "To ensure fast performance for students, please keep videos under 10MB. Try compressing your video or choose a shorter clip."
            );
            return;
        }

        setUploading(true);

        try {
            // 2. TYPE DETECTION
            // If it's the 'videos' key, FORCE 'video' type. Otherwise use 'image' (Cloudinary handles PDFs as images often)
            let resourceType = key === 'videos' ? 'video' : 'image';
            
            console.log(`Starting upload... Size: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
            
            const downloadUrl = await uploadToCloudinary(file.uri, resourceType);
            
            if (downloadUrl) {
                const newItem = {
                    name: file.name,
                    uri: downloadUrl, 
                    mimeType: file.mimeType,
                    uploadedAt: new Date().toISOString()
                };

                const updated = [...candidateData[key], newItem];
                setCandidateData(p => ({ ...p, [key]: updated }));
                await handleUpdate(key, updated);
                
                Alert.alert("Success", "File uploaded successfully!");
            }

        } catch (error) {
           Alert.alert("Upload Failed", error.message || "Something went wrong. Check your internet connection.");
        } finally {
            setUploading(false);
        }
    };

    const removeMedia = (key, index) => {
        Alert.alert("Remove Item", "Are you sure you want to delete this?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: () => {
                    const updated = candidateData[key].filter((_, i) => i !== index);
                    setCandidateData(p => ({ ...p, [key]: updated }));
                    handleUpdate(key, updated);
                }
            }
        ]);
    };

    const addVideoLink = () => {
        Alert.prompt("Add Video Link", "Paste a YouTube or Vimeo link here:", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Add Link",
                onPress: (url) => {
                    if (url && url.trim()) {
                        const newVideo = { 
                            name: "External Video Link", 
                            uri: url.trim(), 
                            id: Date.now(),
                            isExternal: true 
                        };
                        const updated = [...candidateData.videos, newVideo];
                        setCandidateData(p => ({ ...p, videos: updated }));
                        handleUpdate("videos", updated);
                    }
                }
            }
        ]);
    };

    // Full screen loading for initial data fetch
    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={COLORS.highlight} />
                <Text style={styles.loadingText}>Loading Dashboard...</Text>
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
            
            {/* Overlay Spinner for Uploads */}
            {uploading && (
                <View style={styles.uploadOverlay}>
                    <View style={styles.uploadBox}>
                        <ActivityIndicator size="large" color={COLORS.teal} />
                        <Text style={styles.uploadText}>Uploading...</Text>
                        <Text style={styles.uploadSubText}>Please wait, do not close app.</Text>
                    </View>
                </View>
            )}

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
                                    <View key={v.id || i} style={styles.videoItem}>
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
    // New Styles for Upload Overlay
    uploadOverlay: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000
    },
    uploadBox: {
        backgroundColor: COLORS.white,
        padding: 25,
        borderRadius: 16,
        alignItems: 'center',
        width: 200
    },
    uploadText: {
        marginTop: 15,
        fontSize: 16,
        fontWeight: 'bold',
        color: COLORS.darkBlue
    },
    uploadSubText: {
        fontSize: 12,
        color: COLORS.textGray,
        marginTop: 5,
        textAlign: 'center'
    },
    // Existing Styles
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