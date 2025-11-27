// screens/PresidentsScreen.js
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef } from 'react';
import {
    Animated,
    Dimensions,
    Image,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');

const PresidentsScreen = ({ navigation }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Presidential candidates data
  const presidentialCandidates = [
    {
      id: 1,
      name: 'Dr. Sarah Chen',
      position: 'Presidential Candidate',
      image: 'https://thumbs.dreamstime.com/b/voting-young-woman-gives-her-vote-election-election-campaign-woman-voting-332688320.jpg',
      slogan: 'Innovate. Collaborate. Succeed.',
      year: '4th Year'
    },
    {
      id: 2,
      name: 'Maria Rodriguez',
      position: 'Presidential Candidate',
      image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdUkHQ0KyQ1Ra6UPuw86vhadhhCcKAhqFmNMZsS-J1nRCkqnWCUCEvZ025PY7w86Y5NiY&usqp=CAU',
      slogan: 'Empowering Future STEM Leaders',
      year: '3rd Year'
    },
    {
      id: 3,
      name: 'Emily Johnson',
      position: 'Presidential Candidate',
      image: 'https://images.unsplash.com/photo-1544725176-7c40e5a71c5e?w=300&h=300&fit=crop&crop=face',
      slogan: 'Building Bridges in STEM',
      year: '4th Year'
    },
    {
      id: 4,
      name: 'Dr. Priya Patel',
      position: 'Presidential Candidate',
      image: 'https://images.unsplash.com/photo-1554151228-14d9def656e4?w=300&h=300&fit=crop&crop=face',
      slogan: 'Data-Driven Leadership',
      year: 'PhD Candidate'
    },
    {
      id: 5,
      name: 'Lisa Wang',
      position: 'Presidential Candidate',
      image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&h=300&fit=crop&crop=face',
      slogan: 'Engineering Excellence',
      year: '3rd Year'
    },
    {
      id: 6,
      name: 'Aisha Khan',
      position: 'Presidential Candidate',
      image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&h=300&fit=crop&crop=face',
      slogan: 'AI for Social Good',
      year: '4th Year'
    }
  ];

  const handleViewProfile = (candidate) => {
    navigation.navigate('CandidateProfile', { candidate });
  };

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor="#0A1833" />
        
        {/* Enhanced Header */}
        <LinearGradient
          colors={['#0A1833', '#007BA7']}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
            
            <View style={styles.headerMain}>
              <Ionicons name="ribbon" size={32} color="#FFFFFF" />
              <Text style={styles.headerTitle}>Presidential Candidates</Text>
              <Text style={styles.headerSubtitle}>STEM Society Election 2024</Text>
            </View>
            
            <View style={styles.candidateCount}>
              <Text style={styles.countNumber}>{presidentialCandidates.length}</Text>
              <Text style={styles.countLabel}>Candidates</Text>
            </View>
          </View>
        </LinearGradient>

        <Animated.View 
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <ScrollView 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Stats Overview */}
            <View style={styles.statsOverview}>
              <View style={styles.statCard}>
                <Ionicons name="people" size={20} color="#007BA7" />
                <Text style={styles.statNumber}>1,247</Text>
                <Text style={styles.statLabel}>Eligible Voters</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="time" size={20} color="#007BA7" />
                <Text style={styles.statNumber}>48H</Text>
                <Text style={styles.statLabel}>Voting Ends</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="trophy" size={20} color="#007BA7" />
                <Text style={styles.statNumber}>1</Text>
                <Text style={styles.statLabel}>Position</Text>
              </View>
            </View>

            {/* Candidates Grid */}
            <View style={styles.candidatesGrid}>
              {presidentialCandidates.map((candidate, index) => (
                <Animated.View 
                  key={candidate.id}
                  style={[
                    styles.candidateCard,
                    {
                      opacity: fadeAnim,
                      transform: [
                        { 
                          translateY: slideAnim.interpolate({
                            inputRange: [0, 30],
                            outputRange: [0, 20 - (index * 5)],
                            extrapolate: 'clamp'
                          })
                        }
                      ]
                    }
                  ]}
                >
                  {/* Candidate Image with Gradient Overlay */}
                  <View style={styles.imageContainer}>
                    <Image
                      source={{ uri: candidate.image }}
                      style={styles.candidateImage}
                    />
                    <LinearGradient
                      colors={['transparent', 'rgba(10, 24, 51, 0.8)']}
                      style={styles.imageGradient}
                    />
                    
                    {/* Year Indicator */}
                    <View style={styles.yearIndicator}>
                      <Ionicons name="school" size={12} color="#FFFFFF" />
                      <Text style={styles.yearText}>{candidate.year}</Text>
                    </View>
                  </View>

                  {/* Candidate Info */}
                  <View style={styles.candidateInfo}>
                    <Text style={styles.candidateName}>{candidate.name}</Text>
                    <Text style={styles.candidatePosition}>{candidate.position}</Text>
                    
                    {/* Slogan */}
                    <View style={styles.sloganContainer}>
                      <Ionicons name="quote" size={12} color="#007BA7" />
                      <Text style={styles.sloganText}>"{candidate.slogan}"</Text>
                    </View>

                    {/* View Profile Button */}
                    <TouchableOpacity
                      style={styles.profileButton}
                      onPress={() => handleViewProfile(candidate)}
                    >
                      <LinearGradient
                        colors={['#007BA7', '#005A8F']}
                        style={styles.profileButtonGradient}
                      >
                        <Ionicons name="person-circle" size={16} color="#FFFFFF" />
                        <Text style={styles.profileButtonText}>View Profile</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              ))}
            </View>

            {/* Footer Space */}
            <View style={styles.footer} />
          </ScrollView>
        </Animated.View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: 20,
    paddingBottom: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 4,
  },
  headerMain: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 8,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#C6E5FF',
    marginTop: 4,
    textAlign: 'center',
  },
  candidateCount: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 12,
    borderRadius: 15,
  },
  countNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  countLabel: {
    fontSize: 12,
    color: '#C6E5FF',
    marginTop: 2,
  },
  content: {
    flex: 1,
    paddingTop: 20,
  },
  scrollContent: {
    paddingHorizontal: 15,
    paddingBottom: 30,
  },
  statsOverview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    padding: 15,
    borderRadius: 16,
    flex: 1,
    marginHorizontal: 5,
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#F0F4F8',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0A1833',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '600',
    textAlign: 'center',
  },
  candidatesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  candidateCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 20,
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F4F8',
  },
  imageContainer: {
    position: 'relative',
    height: 160,
  },
  candidateImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  yearIndicator: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  yearText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 4,
  },
  candidateInfo: {
    padding: 16,
  },
  candidateName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0A1833',
    marginBottom: 4,
    textAlign: 'center',
  },
  candidatePosition: {
    fontSize: 12,
    color: '#007BA7',
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  sloganContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sloganText: {
    fontSize: 11,
    color: '#888',
    fontStyle: 'italic',
    marginLeft: 4,
    flex: 1,
    textAlign: 'center',
  },
  profileButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  profileButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  profileButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  footer: {
    height: 30,
  },
});

export default PresidentsScreen;