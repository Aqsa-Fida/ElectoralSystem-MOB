import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from 'expo-video';
import { doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Linking,
    Modal,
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

const { width, height } = Dimensions.get("window");

// 👇 CLOUDINARY CONFIG
const CLOUD_NAME = "der53rpr0"; 
const UPLOAD_PRESET = "ml_default";
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50MB

// 👇 THEME COLORS
const THEME_GRADIENT = ['#0A1833', '#007BA7']; 
const COLORS = {
    navy: '#0A1833',
    teal: '#007BA7',
    white: '#FFFFFF',
    bg: '#F0F4F8',
    textMain: '#1A202C',
    textSub: '#718096',
    border: '#E2E8F0',
    inputBg: '#F7FAFC',
    danger: '#E53E3E',
};

// --- HELPER: Gradient Add Button ---
const GradientAddButton = ({ onPress }) => (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        <LinearGradient
            colors={THEME_GRADIENT}
            start={{x:0, y:0}} end={{x:1, y:1}}
            style={styles.gradientBtnSmall}
        >
            <Ionicons name="add" size={24} color="white" />
        </LinearGradient>
    </TouchableOpacity>
);

// --- HELPER: Gradient Section Icon ---
const GradientIconBox = ({ icon }) => (
    <LinearGradient
        colors={THEME_GRADIENT}
        start={{x:0, y:0}} end={{x:1, y:1}}
        style={styles.gradientIconBox}
    >
        <Ionicons name={icon} size={18} color="white" />
    </LinearGradient>
);

// --- VIDEO COMPONENT (FIXED) ---
const SingleVideo = ({ uri }) => {
    const player = useVideoPlayer(uri, player => {
        player.loop = false;
        player.pause(); 
    });

    return (
        <View style={styles.videoContainer}>
            <VideoView 
                style={styles.videoView} 
                player={player} 
                contentFit="cover"
                nativeControls={true} 
            />
            {/* 👇 FIX 1: pointerEvents="none" allows clicks to pass through to the video */}
            <View style={styles.videoOverlay} pointerEvents="none">
                <Ionicons name="play-circle" size={30} color="rgba(255,255,255,0.8)" />
            </View>
        </View>
    );
};

export default function CandidateDashboard() {
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    
    // Viewer State
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedImage, setSelectedImage] = useState(null);

    const [userData, setUserData] = useState({ name: "", department: "...", semester: "..." });
    const [candidateData, setCandidateData] = useState({
        position: "", manifesto: "", slogan: "", bio: "",
        image: null, brochures: [], videos: [], presentations: []
    });

    const [isEditing, setIsEditing] = useState({ profile: false, manifesto: false });
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
        if (!auth.currentUser) { setLoading(false); return; }

        const uid = auth.currentUser.uid;
        
        const unsubUser = onSnapshot(doc(db, "users", uid), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                setUserData({ 
                    name: d.username || "Candidate", 
                    department: d.department || "N/A", 
                    semester: d.semester || "N/A" 
                });
            }
        });

        const unsubCandidate = onSnapshot(doc(db, "candidates", uid), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                setCandidateData({
                    position: d.position || "", manifesto: d.description || "",
                    slogan: d.slogan || "Leading with Integrity", bio: d.bio || "",
                    image: d.image || null, brochures: d.brochures || [],
                    videos: d.videos || [], presentations: d.presentations || []
                });
            } else {
                setDoc(doc(db, "candidates", uid), { description: "" }, { merge: true });
            }
            setLoading(false);
        });

        return () => { unsubUser(); unsubCandidate(); };
    }, []);

    const handleUpdate = async (field, value) => {
        const uid = auth.currentUser.uid;
        try {
            if (["username", "department", "semester"].includes(field)) {
                await updateDoc(doc(db, "users", uid), { [field]: value });
            } else {
                const fField = field === "manifesto" ? "description" : field;
                await updateDoc(doc(db, "candidates", uid), { [fField]: value });
            }
        } catch (e) { console.log("Update Error:", e); }
    };

    const saveProfile = () => {
        handleUpdate("username", userData.name);
        handleUpdate("department", userData.department);
        handleUpdate("semester", userData.semester);
        handleUpdate("position", candidateData.position);
        handleUpdate("slogan", candidateData.slogan);
        handleUpdate("bio", candidateData.bio);
        setIsEditing(p => ({ ...p, profile: false }));
    };

    const uploadToCloudinary = async (fileUri, resourceType) => {
        if (!CLOUD_NAME) throw new Error("Cloud Name not set");

        const data = new FormData();
        const filename = fileUri.split('/').pop();
        
        data.append('file', {
            uri: fileUri,
            name: filename,
            type: resourceType === 'video' ? 'video/mp4' : 'image/jpeg' 
        });
        data.append('upload_preset', UPLOAD_PRESET);

        const endpointType = resourceType === 'video' ? 'video' : 'image';
        const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${endpointType}/upload`;

        try {
            const res = await fetch(apiUrl, { method: 'post', body: data });
            const result = await res.json();
            
            if (result.error) {
                console.log("Cloudinary Error:", result);
                throw new Error(result.error.message);
            }
            return result.secure_url;
        } catch (e) {
            console.log("Fetch Error:", e);
            throw e;
        }
    };

    const handleFileUpload = async (key) => {
        try {
            let result;
            let uploadType = 'image';

            if (key === 'brochures' || key === 'image') {
                result = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ImagePicker.MediaTypeOptions.Images, 
                    allowsEditing: key === 'image',
                    aspect: key === 'image' ? [1,1] : undefined,
                    quality: 0.8,
                });
            } else {
                const typeMap = { 'videos': 'video/*', 'presentations': 'application/pdf' };
                result = await DocumentPicker.getDocumentAsync({ type: typeMap[key], copyToCacheDirectory: true });
                if (key === 'videos') uploadType = 'video';
            }

            if (!result || result.canceled || !result.assets || result.assets.length === 0) {
                return; 
            }

            const file = result.assets[0];

            if (key === 'videos' && file.size > MAX_VIDEO_SIZE) {
                Alert.alert("Too Large", "Video must be under 50MB");
                return;
            }

            setUploading(true);
            const url = await uploadToCloudinary(file.uri, uploadType);

            if (url) {
                if (key === 'image') {
                    setCandidateData(p => ({ ...p, image: url }));
                    handleUpdate("image", url);
                } else {
                    const safeName = file.name || file.fileName || file.uri.split('/').pop();
                    let safeMime = file.mimeType;
                    if (!safeMime) {
                        if (key === 'videos') safeMime = 'video/mp4';
                        else if (key === 'presentations') safeMime = 'application/pdf';
                        else safeMime = 'image/jpeg';
                    }

                    const newItem = {
                        name: safeName, 
                        uri: url,
                        mimeType: safeMime,
                        id: Date.now()
                    };

                    const updated = [...candidateData[key], newItem];
                    setCandidateData(p => ({ ...p, [key]: updated }));
                    handleUpdate(key, updated);
                }
            }
        } catch (e) {
            Alert.alert("Upload Failed", e.message || "Please check your internet connection.");
        } finally {
            setUploading(false);
        }
    };

    const removeItem = (key, index) => {
        Alert.alert("Delete", "Remove this item?", [
            { text: "Cancel" },
            { text: "Delete", style: 'destructive', onPress: () => {
                const updated = candidateData[key].filter((_, i) => i !== index);
                setCandidateData(p => ({ ...p, [key]: updated }));
                handleUpdate(key, updated);
            }}
        ]);
    };

    const handleOpenMedia = (item) => {
        if (!item.uri) return;
        if (item.mimeType?.includes('pdf') || item.uri.endsWith('.pdf')) {
            Linking.openURL(item.uri).catch(() => Alert.alert("Error", "Cannot open PDF"));
            return;
        }
        setSelectedImage(item.uri);
        setModalVisible(true);
    };

    if (loading) return <View style={styles.center}><ActivityIndicator color={COLORS.teal} size="large"/></View>;

    const profileImg = candidateData.image || "https://via.placeholder.com/150/0A1833/FFFFFF?text=IMG";

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />
            
            <Modal visible={modalVisible} transparent={true} animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={styles.modalClose} onPress={() => setModalVisible(false)}>
                        <Ionicons name="close-circle" size={44} color={COLORS.white} />
                    </TouchableOpacity>
                    {selectedImage && <Image source={{ uri: selectedImage }} style={styles.modalImage} resizeMode="contain" />}
                </View>
            </Modal>

            {uploading && (
                <View style={styles.loaderOverlay}>
                    <View style={styles.loaderBox}>
                        <ActivityIndicator color={COLORS.teal} size="large" />
                        <Text style={styles.loaderText}>Uploading...</Text>
                    </View>
                </View>
            )}

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{flex: 1}}>
                <ScrollView contentContainerStyle={{paddingBottom: 40}} showsVerticalScrollIndicator={false}>
                    
                    {/* 1. CURVED HEADER (No Text) */}
                    <LinearGradient 
                        colors={THEME_GRADIENT}
                        start={{x:0, y:0}} end={{x:1, y:1}}
                        style={styles.headerGradient}
                    />
                        
                    {/* 2. PROFILE CARD */}
                    <View style={styles.profileCard}>
                        <View style={styles.profileHeader}>
                            <LinearGradient colors={THEME_GRADIENT} style={styles.avatarBorder}>
                                <Image source={{ uri: profileImg }} style={styles.avatar} />
                                <TouchableOpacity onPress={() => handleFileUpload('image')} style={styles.camButton}>
                                    <Ionicons name="camera" size={12} color={COLORS.white} />
                                </TouchableOpacity>
                            </LinearGradient>
                            
                            <View style={styles.profileTexts}>
                                <Text style={styles.profileName} numberOfLines={1}>{userData.name}</Text>
                                <LinearGradient colors={THEME_GRADIENT} start={{x:0, y:0}} end={{x:1, y:0}} style={styles.roleBadge}>
                                    <Text style={styles.roleText}>{candidateData.position || "POSITION UNSET"}</Text>
                                </LinearGradient>
                            </View>

                            <TouchableOpacity onPress={() => setIsEditing(p => ({...p, profile: !p.profile}))} style={styles.editBtn}>
                                <Ionicons name={isEditing.profile ? "close" : "pencil"} size={20} color={COLORS.teal} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.divider} />

                        {isEditing.profile ? (
                            <View style={styles.editSection}>
                                <Text style={styles.editLabel}>Personal Details</Text>
                                <TextInput style={styles.input} value={userData.name} onChangeText={t=>setUserData({...userData, name:t})} placeholder="Full Name" />
                                <View style={styles.row}>
                                    <TextInput style={[styles.input, {flex:1}]} value={userData.department} onChangeText={t=>setUserData({...userData, department:t})} placeholder="Dept" />
                                    <View style={{width:10}}/>
                                    <TextInput style={[styles.input, {flex:1}]} value={userData.semester} onChangeText={t=>setUserData({...userData, semester:t})} placeholder="Sem" />
                                </View>
                                
                                <Text style={styles.editLabel}>Campaign Details</Text>
                                <TextInput style={styles.input} value={candidateData.position} onChangeText={t=>setCandidateData({...candidateData, position:t})} placeholder="Running For..." />
                                <TextInput style={styles.input} value={candidateData.slogan} onChangeText={t=>setCandidateData({...candidateData, slogan:t})} placeholder="Slogan" />
                                <TextInput style={[styles.input, {height:80, textAlignVertical:'top'}]} multiline value={candidateData.bio} onChangeText={t=>setCandidateData({...candidateData, bio:t})} placeholder="Bio" />
                                
                                <TouchableOpacity activeOpacity={0.8} onPress={saveProfile}>
                                    <LinearGradient colors={THEME_GRADIENT} style={styles.primaryBtn}>
                                        <Text style={styles.primaryBtnText}>Save Profile</Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View style={styles.infoSection}>
                                <View style={styles.statsRow}>
                                    <View style={styles.statBox}>
                                        <Ionicons name="school-outline" size={14} color={COLORS.teal} />
                                        <Text style={styles.statText}>{userData.department}</Text>
                                    </View>
                                    <View style={styles.statBox}>
                                        <Ionicons name="calendar-outline" size={14} color={COLORS.teal} />
                                        <Text style={styles.statText}>{userData.semester}</Text>
                                    </View>
                                </View>
                                {candidateData.slogan ? <Text style={styles.sloganText}>"{candidateData.slogan}"</Text> : null}
                                <Text style={styles.bioText}>{candidateData.bio || "No bio description added yet."}</Text>
                            </View>
                        )}
                    </View>

                    {/* 3. SECTIONS */}
                    <View style={styles.contentContainer}>
                        
                        {/* MANIFESTO */}
                        <View style={styles.sectionCard}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <GradientIconBox icon="newspaper-outline" />
                                    <Text style={styles.sectionTitle}>Manifesto</Text>
                                </View>
                                <TouchableOpacity onPress={() => {
                                    if(isEditing.manifesto) handleUpdate("manifesto", candidateData.manifesto);
                                    setIsEditing(p=>({...p, manifesto: !p.manifesto}));
                                }}>
                                    <Text style={styles.linkText}>{isEditing.manifesto ? "Done" : "Edit"}</Text>
                                </TouchableOpacity>
                            </View>
                            {isEditing.manifesto ? (
                                <TextInput 
                                    style={styles.textArea} 
                                    multiline 
                                    value={candidateData.manifesto}
                                    onChangeText={t=>setCandidateData({...candidateData, manifesto:t})}
                                    placeholder="Write your manifesto..."
                                />
                            ) : (
                                <Text style={styles.contentText}>{candidateData.manifesto || "No manifesto added."}</Text>
                            )}
                        </View>

                        {/* GALLERY */}
                        <View style={styles.sectionCard}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <GradientIconBox icon="images-outline" />
                                    <Text style={styles.sectionTitle}>Gallery</Text>
                                </View>
                                <GradientAddButton onPress={() => handleFileUpload('brochures')} />
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical: 5}}>
                                {candidateData.brochures.map((item, i) => (
                                    <View key={i} style={styles.mediaWrap}>
                                        <TouchableOpacity onPress={() => handleOpenMedia(item)} activeOpacity={0.9}>
                                            <Image source={{uri: item.uri}} style={styles.mediaImg} />
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.deleteBadge} onPress={() => removeItem('brochures', i)}>
                                            <Ionicons name="trash" size={12} color="white" />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                                {candidateData.brochures.length === 0 && <Text style={styles.emptyText}>No photos.</Text>}
                            </ScrollView>
                        </View>

                        {/* VIDEOS */}
                        <View style={styles.sectionCard}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <GradientIconBox icon="videocam-outline" />
                                    <Text style={styles.sectionTitle}>Videos</Text>
                                </View>
                                <GradientAddButton onPress={() => handleFileUpload('videos')} />
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical: 5}}>
                                {candidateData.videos.map((item, i) => (
                                    <View key={i} style={styles.mediaWrap}>
                                        <SingleVideo uri={item.uri} />
                                        {/* 👇 FIX 2: Added zIndex: 10 so button is always clickable */}
                                        <TouchableOpacity style={styles.deleteBadge} onPress={() => removeItem('videos', i)}>
                                            <Ionicons name="trash" size={12} color="white" />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                                {candidateData.videos.length === 0 && <Text style={styles.emptyText}>No videos.</Text>}
                            </ScrollView>
                        </View>

                        {/* DOCUMENTS */}
                        <View style={styles.sectionCard}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <GradientIconBox icon="folder-open-outline" />
                                    <Text style={styles.sectionTitle}>Documents</Text>
                                </View>
                                <GradientAddButton onPress={() => handleFileUpload('presentations')} />
                            </View>
                            <View style={styles.docStack}>
                                {candidateData.presentations.map((item, i) => (
                                    <TouchableOpacity key={i} style={styles.docRow} onPress={() => handleOpenMedia(item)}>
                                        <LinearGradient colors={THEME_GRADIENT} style={styles.docIconBg}>
                                            <Ionicons name="document-text" size={18} color="white" />
                                        </LinearGradient>
                                        <Text numberOfLines={1} style={styles.docTitle}>{item.name}</Text>
                                        <TouchableOpacity onPress={() => removeItem('presentations', i)} style={styles.trashBtn}>
                                            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                                        </TouchableOpacity>
                                    </TouchableOpacity>
                                ))}
                                {candidateData.presentations.length === 0 && <Text style={styles.emptyText}>No documents.</Text>}
                            </View>
                        </View>

                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.bg },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    
    // Header
    headerContainer: { marginBottom: 20 },
    headerGradient: { 
        height: 150, 
        borderBottomLeftRadius: 30, 
        borderBottomRightRadius: 30,
        marginBottom: 20
    },
    
    // Profile Card
    profileCard: {
        marginTop: -90, 
        marginHorizontal: 16,
        backgroundColor: COLORS.white, 
        borderRadius: 20, 
        padding: 20,
        shadowColor: COLORS.navy, 
        shadowOffset: { width: 0, height: 8 }, 
        shadowOpacity: 0.15, 
        shadowRadius: 16, 
        elevation: 10,
        marginBottom: 20
    },
    profileHeader: { flexDirection: 'row', alignItems: 'center' },
    
    avatarBorder: {
        width: 80, height: 80, borderRadius: 40,
        justifyContent: 'center', alignItems: 'center',
        marginRight: 15
    },
    avatar: { 
        width: 72, height: 72, borderRadius: 36, 
        backgroundColor: '#E2E8F0', 
        borderWidth: 3, borderColor: COLORS.white 
    },
    camButton: { 
        position: 'absolute', bottom: 0, right: 0, 
        backgroundColor: COLORS.navy, 
        padding: 6, borderRadius: 20, 
        borderWidth: 2, borderColor: COLORS.white 
    },

    profileTexts: { flex: 1, justifyContent: 'center' },
    profileName: { fontSize: 20, fontWeight: '800', color: COLORS.navy, marginBottom: 4 },
    roleBadge: { 
        alignSelf: 'flex-start', 
        paddingHorizontal: 10, paddingVertical: 4, 
        borderRadius: 12 
    },
    roleText: { color: COLORS.white, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
    
    editBtn: { padding: 8, backgroundColor: COLORS.inputBg, borderRadius: 12 },
    divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 18 },
    
    // Info Section
    infoSection: { gap: 12 },
    statsRow: { flexDirection: 'row', gap: 12 },
    statBox: { 
        flexDirection: 'row', alignItems: 'center', gap: 6, 
        backgroundColor: COLORS.inputBg, 
        paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 
    },
    statText: { fontSize: 13, color: COLORS.textSub, fontWeight: '600' },
    sloganText: { fontSize: 16, fontStyle: 'italic', color: COLORS.teal, fontWeight: '500', textAlign: 'center' },
    bioText: { fontSize: 14, color: COLORS.textMain, lineHeight: 24 },

    // Edit Mode
    editSection: { gap: 12 },
    editLabel: { fontSize: 12, fontWeight: 'bold', color: COLORS.textSub, textTransform: 'uppercase', marginTop: 4 },
    input: { 
        backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 12, 
        fontSize: 14, color: COLORS.navy, borderWidth: 1, borderColor: COLORS.border 
    },
    row: { flexDirection: 'row' },
    primaryBtn: { 
        padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 
    },
    primaryBtnText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },

    // Content Cards
    contentContainer: { paddingHorizontal: 16, paddingBottom: 40 },
    sectionCard: { 
        backgroundColor: COLORS.white, borderRadius: 18, padding: 16, marginBottom: 16, 
        shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 8, elevation: 3 
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    
    gradientIconBox: { padding: 8, borderRadius: 10 },
    gradientBtnSmall: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
    
    sectionTitle: { fontSize: 17, fontWeight: '700', color: COLORS.navy },
    linkText: { color: COLORS.teal, fontWeight: '600', fontSize: 14 },
    
    textArea: { 
        backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, height: 110, 
        textAlignVertical: 'top', color: COLORS.navy, lineHeight: 22 
    },
    contentText: { fontSize: 15, color: COLORS.textMain, lineHeight: 24 },

    // Media
    mediaWrap: { 
        width: 140, height: 100, marginRight: 12, borderRadius: 12, overflow: 'hidden', 
        backgroundColor: '#000', borderWidth: 1, borderColor: COLORS.border 
    },
    mediaImg: { width: '100%', height: '100%' },
    videoContainer: { width: '100%', height: '100%', backgroundColor: 'black' },
    videoView: { width: '100%', height: '100%' },
    videoOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
    
    // 👇 FIX 2: Ensure zIndex is high so trash button sits ON TOP of video
    deleteBadge: { 
        position: 'absolute', top: 6, right: 6, 
        backgroundColor: 'rgba(229,62,62,0.9)', 
        padding: 6, borderRadius: 20,
        zIndex: 10, // Force on top
        elevation: 5 
    },
    emptyText: { color: COLORS.textSub, fontStyle: 'italic', fontSize: 13, marginLeft: 4 },

    // Documents
    docStack: { gap: 10 },
    docRow: { 
        flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, 
        padding: 12, borderRadius: 12, gap: 12 
    },
    docIconBg: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    docTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.navy },
    trashBtn: { padding: 4 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(10, 24, 51, 0.95)', justifyContent: 'center', alignItems: 'center' },
    modalClose: { position: 'absolute', top: 50, right: 20, zIndex: 10 },
    modalImage: { width: width, height: height * 0.7 },

    // Loader
    loaderOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', zIndex: 999 },
    loaderBox: { backgroundColor: COLORS.white, padding: 25, borderRadius: 16, alignItems: 'center', gap: 10 },
    loaderText: { color: COLORS.teal, fontWeight: '600' }
});