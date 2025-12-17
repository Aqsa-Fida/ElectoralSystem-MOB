import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import {
    Alert,
    Animated,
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
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

// --- COLORS ---
const COLORS = {
    background: '#FFFFFF',
    surface: '#F8FAFC',
    primary: '#007BA7',
    secondary: '#005A8F',
    textDark: '#1E293B',
    textGray: '#64748B',
    border: 'rgba(0, 123, 167, 0.1)',
    white: '#FFFFFF',
    danger: '#FF4757',
    shadow: '#000'
};

// --- VIDEO PLAYER COMPONENT ---
function ModernVideoPlayer({ uri }) {
    const player = useVideoPlayer(uri, player => {
        player.loop = true;
        player.play();
    });

    return (
        <View style={styles.videoWrapper}>
            <VideoView 
                style={styles.videoPlayer} 
                player={player} 
                allowsFullscreen 
                allowsPictureInPicture 
                contentFit="contain"
            />
        </View>
    );
}

export default function CandidateProfileScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    
    // --- ANIMATION STATE ---
    const scrollY = useRef(new Animated.Value(0)).current;

    // Button Animation Interpolations
    const buttonWidth = scrollY.interpolate({
        inputRange: [0, 100],
        outputRange: [180, 56], // Wide at top, Circle when scrolled
        extrapolate: 'clamp'
    });

    const textOpacity = scrollY.interpolate({
        inputRange: [0, 60],
        outputRange: [1, 0], // Text fades out quickly
        extrapolate: 'clamp'
    });

    const [mediaModalVisible, setMediaModalVisible] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null); 

    const { 
        name = "Candidate Name", 
        position = "Position", 
        image, 
        slogan, 
        manifesto, 
        bio, 
        department,
        semester,
        society,
        videos: videosStr,
        presentations: presentationsStr,
        brochures: brochuresStr
    } = params;

    // --- ROBUST PARSING LOGIC ---
    const safeParse = (data) => {
        try {
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.log("Error parsing data:", e);
            return [];
        }
    };

    const videos = safeParse(videosStr);
    const presentations = safeParse(presentationsStr);
    const brochures = safeParse(brochuresStr);

    const handleBack = () => router.back();
    const handleVote = () => router.push('castVote');

    // --- MEDIA LOGIC ---
    const getThumbnailSource = (uri, type) => {
        if (!uri) return null;
        if (type === 'video') return { uri: uri.replace(/\.(mp4|mov|avi|mkv)$/i, '.jpg') };
        return { uri };
    };

    const handleOpenMedia = async (item, type) => {
        if (!item.uri) return;
        const secureUri = item.uri.replace('http://', 'https://');

        const isDoc = type === 'pdf' || type === 'ppt' || 
                      secureUri.endsWith('.pdf') || 
                      secureUri.endsWith('.pptx') || 
                      item.mimeType?.includes('application');

        if (isDoc) {
            try {
                await WebBrowser.openBrowserAsync(secureUri, {
                    toolbarColor: COLORS.primary,
                    controlsColor: COLORS.white,
                    presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN
                });
            } catch (error) {
                Alert.alert("Error", "Could not open document.");
            }
        } else if (type === 'video') {
            setSelectedItem({ type: 'video', uri: secureUri });
            setMediaModalVisible(true);
        } else {
            setSelectedItem({ type: 'image', uri: secureUri });
            setMediaModalVisible(true);
        }
    };

    // --- SUB-COMPONENT: MEDIA CARD ---
    const MediaCard = ({ item, type, label }) => {
        const thumbSource = getThumbnailSource(item.uri, type);
        return (
            <TouchableOpacity 
                style={styles.mediaCard} 
                onPress={() => handleOpenMedia(item, type)}
                activeOpacity={0.9}
            >
                {thumbSource ? (
                    <Image source={thumbSource} style={styles.mediaThumb} resizeMode="cover" />
                ) : (
                    <View style={[styles.mediaThumb, styles.emptyThumb]}>
                         <Ionicons name="document-text-outline" size={32} color={COLORS.primary} />
                    </View>
                )}
                <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.cardOverlay}>
                    <Ionicons name={type === 'video' ? "play-circle" : "image"} size={16} color={COLORS.white} style={{marginBottom:4}} />
                    <Text style={styles.mediaText} numberOfLines={1}>{item.name || label}</Text>
                </LinearGradient>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaProvider>
            <SafeAreaView style={styles.container} edges={['top']}>
                <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

                <Animated.ScrollView 
                    showsVerticalScrollIndicator={false} 
                    contentContainerStyle={{ paddingBottom: 120 }}
                    // --- SCROLL ANIMATION EVENT ---
                    onScroll={Animated.event(
                        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                        { useNativeDriver: false } // Fixes width animation crash
                    )}
                    scrollEventThrottle={16}
                >
                    
                    {/* HEADER */}
                    <View style={styles.headerContainer}>
                        <Image source={{ uri: image || 'https://via.placeholder.com/400' }} style={styles.headerImage} />
                        <LinearGradient colors={['rgba(0,0,0,0.4)', 'transparent']} style={styles.topGradient} />
                        
                        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
                            <Ionicons name="arrow-back" size={24} color={COLORS.white} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.body}>
                        {/* IDENTITY CARD */}
                        <View style={styles.identityCard}>
                            <View style={styles.idHeader}>
                                <Text style={styles.positionTag}>{position}</Text>
                                <Ionicons name="ribbon-outline" size={20} color={COLORS.primary} />
                            </View>
                            
                            <Text style={styles.name}>{name}</Text>
                            <Text style={styles.societyText}>{society || 'Society Member'}</Text>
                            
                            <View style={styles.divider} />
                            
                            <View style={styles.metaContainer}>
                                {semester && (
                                    <View style={styles.metaBadge}>
                                        <Ionicons name="school-outline" size={14} color={COLORS.textGray} />
                                        <Text style={styles.metaText}>{semester} Sem</Text>
                                    </View>
                                )}
                                {department && (
                                    <View style={styles.metaBadge}>
                                        <Ionicons name="business-outline" size={14} color={COLORS.textGray} />
                                        <Text style={styles.metaText}>{department}</Text>
                                    </View>
                                )}
                            </View>
                        </View>

                        {/* SLOGAN */}
                        {slogan ? (
                            <View style={styles.sloganBox}>
                                <MaterialIcons name="format-quote" size={24} color={COLORS.primary} />
                                <Text style={styles.sloganText}>{slogan.replace(/"/g, '')}</Text>
                            </View>
                        ) : null}

                        {/* BIO */}
                        {bio && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>About</Text>
                                <Text style={styles.bodyText}>{bio}</Text>
                            </View>
                        )}

                        {/* MANIFESTO */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Manifesto</Text>
                            <View style={styles.manifestoCard}>
                                <Text style={styles.bodyText}>
                                    {manifesto || "No detailed manifesto provided."}
                                </Text>
                            </View>
                        </View>

                        {/* GALLERY */}
                        {(videos.length > 0 || brochures.length > 0 || presentations.length > 0) && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Gallery & Docs</Text>
                                
                                {videos.length > 0 && (
                                    <View style={styles.galleryRow}>
                                        <Text style={styles.subTitle}>Videos</Text>
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                            {videos.map((vid, idx) => (
                                                <MediaCard key={idx} item={vid} type="video" label={`Video ${idx+1}`} />
                                            ))}
                                        </ScrollView>
                                    </View>
                                )}

                                {brochures.length > 0 && (
                                    <View style={styles.galleryRow}>
                                        <Text style={styles.subTitle}>Photos</Text>
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                            {brochures.map((broch, idx) => (
                                                <MediaCard key={idx} item={broch} type="image" label={`Photo ${idx+1}`} />
                                            ))}
                                        </ScrollView>
                                    </View>
                                )}

                                {presentations.length > 0 && (
                                    <View style={styles.docList}>
                                        <Text style={styles.subTitle}>Documents</Text>
                                        {presentations.map((pres, idx) => (
                                            <TouchableOpacity 
                                                key={idx} 
                                                style={styles.docItem}
                                                onPress={() => handleOpenMedia(pres, 'pdf')}
                                            >
                                                <View style={styles.docIconBox}>
                                                    <Ionicons name="document-text" size={22} color={COLORS.white} />
                                                </View>
                                                <Text style={styles.docName} numberOfLines={1}>{pres.name}</Text>
                                                <Ionicons name="open-outline" size={20} color={COLORS.primary} />
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}
                    </View>
                </Animated.ScrollView>

                {/* --- SMART FLOATING BUTTON (FAB) --- */}
                <TouchableOpacity 
                    activeOpacity={0.8} 
                    onPress={handleVote}
                    style={styles.fabContainer}
                >
                    <Animated.View style={[styles.fabButton, { width: buttonWidth }]}>
                        <LinearGradient 
                            colors={[COLORS.primary, COLORS.secondary]} 
                            start={{x: 0, y: 0}} end={{x: 1, y: 0}}
                            style={styles.fabGradient}
                        >
                            <MaterialIcons name="how-to-vote" size={24} color={COLORS.white} />
                            
                            {/* Animated Text: Fades out on scroll */}
                            <Animated.View style={{ opacity: textOpacity, marginLeft: 8 }}>
                                <Text style={styles.fabText} numberOfLines={1}>
                                    VOTE
                                </Text>
                            </Animated.View>
                        </LinearGradient>
                    </Animated.View>
                </TouchableOpacity>

                {/* --- MEDIA MODAL --- */}
                <Modal
                    visible={mediaModalVisible}
                    transparent={true}
                    animationType="fade"
                    onRequestClose={() => setMediaModalVisible(false)}
                >
                    <View style={styles.modalContainer}>
                        <TouchableOpacity 
                            style={styles.closeModalButton} 
                            onPress={() => setMediaModalVisible(false)}
                        >
                            <Ionicons name="close-circle" size={40} color={COLORS.white} />
                        </TouchableOpacity>

                        <View style={styles.modalContent}>
                            {selectedItem?.type === 'video' ? (
                                <ModernVideoPlayer uri={selectedItem.uri} />
                            ) : (
                                <Image 
                                    source={{ uri: selectedItem?.uri }} 
                                    style={{ width: '100%', height: '100%', resizeMode: 'contain' }}
                                />
                            )}
                        </View>
                    </View>
                </Modal>

            </SafeAreaView>
        </SafeAreaProvider>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    
    // Header
    headerContainer: { width: '100%', height: 320, position: 'relative' },
    headerImage: { width: '100%', height: '100%', resizeMode: 'cover' },
    topGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 120 },
    backButton: { 
        position: 'absolute', top: 20, left: 20, 
        backgroundColor: 'rgba(0,0,0,0.3)', padding: 10, borderRadius: 30,
        zIndex: 10
    },

    body: { paddingHorizontal: 20, marginTop: -50 },

    // Identity Card
    identityCard: {
        backgroundColor: COLORS.white,
        borderRadius: 20,
        padding: 24,
        shadowColor: COLORS.shadow,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 10,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: COLORS.border
    },
    idHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    positionTag: { color: COLORS.primary, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
    name: { color: COLORS.textDark, fontSize: 28, fontWeight: '800', lineHeight: 34, marginBottom: 4 },
    societyText: { color: COLORS.textGray, fontSize: 14, fontWeight: '500' },
    divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 15 },
    metaContainer: { flexDirection: 'row', gap: 10 },
    metaBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
    metaText: { color: COLORS.textDark, fontSize: 12, fontWeight: '600', marginLeft: 6 },

    // Slogan
    sloganBox: { 
        flexDirection: 'row', alignItems: 'center', 
        backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, 
        marginBottom: 30, borderLeftWidth: 4, borderLeftColor: COLORS.primary 
    },
    sloganText: { flex: 1, color: COLORS.textDark, fontSize: 16, fontStyle: 'italic', marginLeft: 10, fontWeight: '500' },

    // Section
    section: { marginBottom: 30 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textDark, marginBottom: 15, letterSpacing: 0.5 },
    bodyText: { color: COLORS.textGray, fontSize: 15, lineHeight: 24, textAlign: 'justify' },
    manifestoCard: { backgroundColor: COLORS.surface, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border },

    // Gallery
    galleryRow: { marginBottom: 20 },
    subTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textGray, marginBottom: 10, textTransform: 'uppercase' },
    mediaCard: {
        width: 200, height: 130,
        backgroundColor: COLORS.surface,
        borderRadius: 16, marginRight: 15,
        overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border,
        elevation: 3, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 5
    },
    mediaThumb: { width: '100%', height: '100%' },
    emptyThumb: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    cardOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 50, justifyContent: 'flex-end', padding: 10 },
    mediaText: { color: COLORS.white, fontSize: 12, fontWeight: '600' },

    // Docs
    docList: { gap: 10 },
    docItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
    docIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    docName: { flex: 1, color: COLORS.textDark, fontSize: 14, fontWeight: '600' },

    // --- FLOATING ACTION BUTTON ---
    fabContainer: {
        position: 'absolute',
        bottom: 30,
        right: 25,
        alignItems: 'flex-end',
        zIndex: 100,
    },
    fabButton: {
        height: 56,
        borderRadius: 18,
        overflow: 'hidden',
        elevation: 8,
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    fabGradient: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 0, 
    },
    fabText: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 1,
    },

    // Modal
    modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
    modalContent: { width: width, height: '100%', justifyContent: 'center', alignItems: 'center' },
    closeModalButton: { position: 'absolute', top: 50, right: 20, zIndex: 10 },
    videoWrapper: { width: '100%', height: 400, backgroundColor: '#000' },
    videoPlayer: { width: '100%', height: '100%' },
});