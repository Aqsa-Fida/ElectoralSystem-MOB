import { Feather, FontAwesome5, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
    Alert,
    Dimensions,
    Image,
    Modal,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

const COLORS = {
    navy: '#011F4B',
    teal: '#08576d',
    background: '#F8FAFC',
    white: '#FFFFFF',
    textDark: '#011F4B', // Set to Navy for consistency
    textGray: '#64748B',
    border: 'rgba(0, 128, 128, 0.2)', // Teal-based border
    lightTeal: '#E6F2F2'
};

function ModernVideoPlayer({ uri, poster }) {
    const player = useVideoPlayer(uri, player => {
        player.loop = true;
        player.play();
    });

    return (
        <View style={styles.videoWrapper}>
            <VideoView 
                style={styles.videoPlayer} 
                player={player} 
                allowsPictureInPicture 
                contentFit="contain"
                // This ensures the video isn't black while loading
                posterSource={{ uri: poster }} 
            />
        </View>
    );
}

export default function CandidateProfileScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const [mediaModal, setMediaModal] = useState({ visible: false, uri: null, type: null, poster: null });

    // Explicitly extracting bio and department
    const { 
        fullName, name, position, image, slogan, 
        manifesto, bio, department, semester, society, 
        videos: vRaw, presentations: pRaw, brochures: bRaw 
    } = params;

    const parseMedia = (data) => {
        if (!data) return [];
        try {
            const parsed = typeof data === 'string' ? JSON.parse(data) : data;
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch (e) { return []; }
    };

    const videos = parseMedia(vRaw);
    const presentations = parseMedia(pRaw);
    const brochures = parseMedia(bRaw);

    const handleOpenMedia = async (item, type) => {
        const uri = item.uri || item.image || item;
        const poster = item.thumbnail || item.uri || item;
        
        if (!uri) return;

        if (type === 'doc') {
            try { await WebBrowser.openBrowserAsync(uri); } 
            catch (e) { Alert.alert("Error", "Could not open document."); }
        } else {
            setMediaModal({ visible: true, uri, type, poster });
        }
    };

    return (
        // <SafeAreaProvider>
            <SafeAreaView style={styles.container} edges={['top']}>
                <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
                
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
                    <View style={styles.imageContainer}>
                        <Image source={{ uri: image }} style={styles.profileImg} />
                        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                            <Ionicons name="arrow-back" size={24} color={COLORS.navy} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.body}>
                        {/* Identity Card */}
                        <View style={styles.idCard}>
                            <View style={styles.row}>
                                <View style={styles.posBadge}>
                                    <Text style={styles.posText}>{position || "Candidate"}</Text>
                                </View>
                                <Feather name="award" size={18} color={COLORS.teal} />
                            </View>
                            
                            <Text style={styles.nameText}>{fullName || name || "Candidate Name"}</Text>
                            
                            <View style={styles.metaRow}>
                                {society && <Text style={styles.metaText}><Ionicons name="people" color={COLORS.teal} /> {society}</Text>}
                                {department && <Text style={styles.metaText}><FontAwesome5 name="university" color={COLORS.teal} /> {department}</Text>}
                            </View>

                            {/* Extracted Bio Field */}
                            {bio && (
                                <View style={styles.bioContainer}>
                                    <Text style={styles.bioLabel}>Biography</Text>
                                    <Text style={styles.bioText}>{bio}</Text>
                                </View>
                            )}
                        </View>

                        {/* Navy Slogan Box */}
                        {slogan && (
                            <View style={styles.sloganBox}>
                                <Text style={styles.sloganText}>"{slogan}"</Text>
                            </View>
                        )}

                        {/* Manifesto */}
                        {manifesto && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Manifesto</Text>
                                <View style={styles.manifestoBox}>
                                    <Text style={styles.manifestoText}>{manifesto}</Text>
                                </View>
                            </View>
                        )}

                        {/* Videos - Now with better thumbnails */}
                        {videos.length > 0 && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Campaign Videos</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                    {videos.map((v, i) => (
                                        <TouchableOpacity key={i} style={styles.videoCard} onPress={() => handleOpenMedia(v, 'video')}>
                                            <Image source={{ uri: v.thumbnail || v.uri || v }} style={styles.mediaThumb} />
                                            <View style={styles.playIcon}>
                                                <View style={styles.playCircle}>
                                                    <Ionicons name="play" size={24} color={COLORS.white} />
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        {/* Brochures */}
                        {brochures.length > 0 && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Brochures & Media</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                    {brochures.map((b, i) => (
                                        <TouchableOpacity key={i} style={styles.brochureCard} onPress={() => handleOpenMedia(b, 'image')}>
                                            <Image source={{ uri: b.uri || b }} style={styles.mediaThumb} />
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        {/* Documents */}
                        {presentations.length > 0 && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Documents</Text>
                                {presentations.map((p, i) => (
                                    <TouchableOpacity key={i} style={styles.docRow} onPress={() => handleOpenMedia(p, 'doc')}>
                                        <MaterialIcons name="description" size={24} color={COLORS.teal} />
                                        <Text style={styles.docText} numberOfLines={1}>{p.name || `Document ${i + 1}`}</Text>
                                        <Feather name="external-link" size={16} color={COLORS.textGray} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                </ScrollView>

                {/* Fixed Navy to Teal Gradient FAB */}
                <TouchableOpacity style={styles.fab} onPress={() => router.push('castVote')}>
                    <LinearGradient colors={[COLORS.teal, COLORS.navy]} style={styles.fabGradient}>
                        <MaterialIcons name="how-to-vote" size={28} color={COLORS.white} />
                    </LinearGradient>
                </TouchableOpacity>

                {/* Media Modal */}
                <Modal visible={mediaModal.visible} transparent animationType="fade">
                    <View style={styles.modalBg}>
                        <TouchableOpacity style={styles.closeBtn} onPress={() => setMediaModal({ ...mediaModal, visible: false })}>
                            <Ionicons name="close-circle" size={45} color={COLORS.white} />
                        </TouchableOpacity>
                        <View style={styles.modalContent}>
                            {mediaModal.type === 'video' ? (
                                <ModernVideoPlayer uri={mediaModal.uri} poster={mediaModal.poster} />
                            ) : (
                                <Image source={{ uri: mediaModal.uri }} style={styles.fullImg} resizeMode="contain" />
                            )}
                        </View>
                    </View>
                </Modal>
            </SafeAreaView>
        // {/* </SafeAreaProvider> */}
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    imageContainer: { height: 300, width: '100%', backgroundColor: COLORS.navy },
    profileImg: { width: '100%', height: '100%', resizeMode: 'cover' },
    backBtn: { position: 'absolute', top: 20, left: 20, backgroundColor: COLORS.white, padding: 10, borderRadius: 15, elevation: 5 },
    body: { paddingHorizontal: 16, marginTop: -40 },
    idCard: { backgroundColor: COLORS.white, borderRadius: 24, padding: 20, elevation: 10, shadowColor: COLORS.navy, shadowOpacity: 0.15, shadowRadius: 15, borderWidth: 1, borderColor: COLORS.border },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    posBadge: { backgroundColor: COLORS.lightTeal, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    posText: { color: COLORS.teal, fontWeight: '800', fontSize: 12, textTransform: 'uppercase' },
    nameText: { fontSize: 26, fontWeight: '900', color: COLORS.navy, marginBottom: 8 },
    metaRow: { flexDirection: 'row', gap: 15, marginBottom: 15 },
    metaText: { fontSize: 14, color: COLORS.textGray, fontWeight: '600' },
    bioContainer: { borderTopWidth: 1, borderTopColor: COLORS.background, paddingTop: 15 },
    bioLabel: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
    bioText: { fontSize: 14, color: COLORS.textGray, lineHeight: 22 },
    sloganBox: { marginVertical: 25, padding: 18, backgroundColor: COLORS.navy, borderRadius: 16, borderLeftWidth: 5, borderLeftColor: COLORS.teal },
    sloganText: { color: COLORS.white, fontStyle: 'italic', textAlign: 'center', fontSize: 16, fontWeight: '600' },
    section: { marginBottom: 30 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.navy, marginBottom: 15, textTransform: 'uppercase', letterSpacing: 1 },
    manifestoBox: { backgroundColor: COLORS.white, padding: 20, borderRadius: 18, borderRightWidth: 4, borderRightColor: COLORS.teal, elevation: 2 },
    manifestoText: { fontSize: 15, color: COLORS.textGray, lineHeight: 24 },
    videoCard: { width: 180, height: 110, marginRight: 15, borderRadius: 15, overflow: 'hidden', backgroundColor: COLORS.navy },
    brochureCard: { width: 130, height: 180, marginRight: 15, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
    mediaThumb: { width: '100%', height: '100%', opacity: 0.9 },
    playIcon: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(1, 31, 75, 0.3)' },
    playCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.teal, justifyContent: 'center', alignItems: 'center', elevation: 5 },
    docRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, padding: 18, borderRadius: 15, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
    docText: { flex: 1, marginLeft: 15, color: COLORS.textDark, fontWeight: '700', fontSize: 15 },
    fab: { position: 'absolute', bottom: 35, right: 25, width: 65, height: 65, borderRadius: 32.5, elevation: 12, shadowColor: COLORS.navy, shadowOpacity: 0.4, shadowRadius: 10 },
    fabGradient: { flex: 1, borderRadius: 32.5, justifyContent: 'center', alignItems: 'center' },
    modalBg: { flex: 1, backgroundColor: 'rgba(1, 31, 75, 0.95)', justifyContent: 'center' },
    modalContent: { width: '100%', height: '60%' },
    closeBtn: { position: 'absolute', top: 50, right: 25, zIndex: 10 },
    fullImg: { width: '100%', height: '100%' },
    videoWrapper: { width: '100%', height: '100%', backgroundColor: '#000' },
    videoPlayer: { flex: 1 }
});