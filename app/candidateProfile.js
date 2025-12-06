import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
    Dimensions,
    Image,
    Linking,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

// Helper component for attachments
const AttachmentItem = ({ icon, label, onPress }) => (
    <TouchableOpacity style={styles.attachmentItem} onPress={onPress}>
        <View style={styles.attachmentIcon}>
            <Ionicons name={icon} size={20} color="#007BA7" />
        </View>
        <Text style={styles.attachmentText} numberOfLines={1}>{label}</Text>
        <Ionicons name="download-outline" size={18} color="#666" />
    </TouchableOpacity>
);

export default function CandidateProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // Destructure with fallbacks
  const { 
    name = "Candidate Name", 
    position = "Position", 
    image, 
    slogan, 
    manifesto, // This maps to 'description' in your DB
    bio,       // This maps to 'bio' in your DB
    year,      // Maps to 'regNo' or 'semester'
    department,
    society,
    // JSON strings for arrays passed via params need parsing
    videos: videosStr,
    presentations: presentationsStr,
    brochures: brochuresStr
  } = params;

  // Parse JSON strings back to arrays safely
  const videos = videosStr ? JSON.parse(videosStr) : [];
  const presentations = presentationsStr ? JSON.parse(presentationsStr) : [];
  const brochures = brochuresStr ? JSON.parse(brochuresStr) : [];

  const handleBack = () => router.back();
  const handleVote = () => router.push('castVote');

  const openLink = (url) => {
      if (url) Linking.openURL(url).catch(err => console.error("Couldn't load page", err));
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor="#0A1833" />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          
          {/* HEADER IMAGE */}
          <View style={styles.imageHeader}>
            <Image 
              source={{ uri: image || 'https://via.placeholder.com/400' }} 
              style={styles.profileImage} 
            />
            <LinearGradient colors={['transparent', '#0A1833']} style={styles.gradient} />
            
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>

          {/* BODY CONTENT */}
          <View style={styles.body}>
            
            {/* Identity Card */}
            <View style={styles.identitySection}>
              <Text style={styles.positionTag}>{position}</Text>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.societyText}>{society || 'STEM Society'}</Text>
              
              <View style={styles.metaRow}>
                <View style={styles.badge}>
                    <Ionicons name="school" size={12} color="#00D4FF" />
                    <Text style={styles.badgeText}>{year || 'Student'}</Text>
                </View>
                {department && (
                    <View style={[styles.badge, {marginLeft: 8}]}>
                        <Ionicons name="business" size={12} color="#00D4FF" />
                        <Text style={styles.badgeText}>{department}</Text>
                    </View>
                )}
              </View>
            </View>

            {/* Slogan Quote */}
            {slogan ? (
              <View style={styles.quoteBox}>
                <Ionicons name="quote" size={20} color="#007BA7" style={{ marginBottom: 5 }} />
                <Text style={styles.quoteText}>{slogan.replace(/"/g, '')}</Text>
              </View>
            ) : null}

            {/* Bio Section */}
            {bio && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>About</Text>
                    <Text style={styles.bodyText}>{bio}</Text>
                </View>
            )}

            {/* Manifesto / Description */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Manifesto</Text>
              <Text style={styles.bodyText}>
                {manifesto || "No detailed manifesto provided."}
              </Text>
            </View>

            {/* Media & Attachments */}
            {(videos.length > 0 || presentations.length > 0 || brochures.length > 0) && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Campaign Materials</Text>
                    
                    {/* Videos */}
                    {videos.map((vid, idx) => (
                        <AttachmentItem 
                            key={`vid-${idx}`} 
                            icon="videocam" 
                            label={vid.name || `Video ${idx+1}`} 
                            onPress={() => openLink(vid.uri)} 
                        />
                    ))}

                    {/* Presentations */}
                    {presentations.map((pres, idx) => (
                        <AttachmentItem 
                            key={`pres-${idx}`} 
                            icon="easel" 
                            label={pres.name || `Presentation ${idx+1}`} 
                            onPress={() => openLink(pres.uri)} 
                        />
                    ))}

                    {/* Brochures */}
                    {brochures.map((broch, idx) => (
                        <AttachmentItem 
                            key={`broch-${idx}`} 
                            icon="document-text" 
                            label={broch.name || `Brochure ${idx+1}`} 
                            onPress={() => openLink(broch.uri)} 
                        />
                    ))}
                </View>
            )}

          </View>
        </ScrollView>

        {/* BOTTOM ACTION BAR */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.voteButton} onPress={handleVote}>
            <LinearGradient colors={['#007BA7', '#005A8F']} style={styles.voteGradient}>
              <Ionicons name="how-to-vote" size={22} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={styles.voteText}>Vote for {name.split(' ')[0]}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A1833' },
  
  imageHeader: { width: '100%', height: 320 },
  profileImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  gradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 180 },
  backButton: { position: 'absolute', top: 20, left: 20, backgroundColor: 'rgba(0,0,0,0.3)', padding: 10, borderRadius: 25 },

  body: { paddingHorizontal: 20, marginTop: -60 },
  
  identitySection: { alignItems: 'center', marginBottom: 25 },
  positionTag: { color: '#00D4FF', fontWeight: 'bold', letterSpacing: 1, marginBottom: 5, fontSize: 12, textTransform: 'uppercase' },
  name: { color: '#FFF', fontSize: 28, fontWeight: 'bold', textAlign: 'center', marginBottom: 4 },
  societyText: { color: '#94A3B8', fontSize: 14, marginBottom: 12 },
  
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  badgeText: { color: '#E2E8F0', marginLeft: 6, fontSize: 12, fontWeight: '600' },

  quoteBox: { backgroundColor: 'rgba(0, 123, 167, 0.15)', padding: 20, borderRadius: 16, marginBottom: 25, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0, 123, 167, 0.3)' },
  quoteText: { color: '#E2E8F0', fontSize: 16, fontStyle: 'italic', textAlign: 'center', lineHeight: 24 },

  section: { marginBottom: 30 },
  sectionTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 12, borderLeftWidth: 3, borderLeftColor: '#00D4FF', paddingLeft: 10 },
  bodyText: { color: '#CBD5E1', fontSize: 15, lineHeight: 24, textAlign: 'justify' },

  attachmentItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 12, marginBottom: 8 },
  attachmentIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0, 123, 167, 0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  attachmentText: { color: '#FFF', flex: 1, fontSize: 14 },

  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, backgroundColor: '#0A1833', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  voteButton: { borderRadius: 14, overflow: 'hidden', shadowColor: '#00D4FF', shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  voteGradient: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 16 },
  voteText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
});