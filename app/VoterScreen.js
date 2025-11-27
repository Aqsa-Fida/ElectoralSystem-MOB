import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    FlatList,
    Image,
    ImageBackground,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');

export default function VoterScreen() {
  const navigation = useNavigation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const [activeTab, setActiveTab] = useState('announcements');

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

  // Enhanced Election data with Society Screen colors
  const electionData = {
    totalMembers: 500,
    totalCandidates: 32,
    votedMembers: 347,
    positions: [
      { 
        title: 'President', 
        count: 4, 
        route: 'PresidentScreen',
        icon: 'ribbon',
        gradient: ['#0A1833', '#007BA7']
      },
      { 
        title: 'Vice President', 
        count: 8, 
        route: 'VicePresidents',
        icon: 'people',
        gradient: ['#0A1833', '#005A8F']
      },
      { 
        title: 'Secretary', 
        count: 12, 
        route: 'Secretary',
        icon: 'document-text',
        gradient: ['#007BA7', '#0096C7']
      },
      { 
        title: 'General Secretary', 
        count: 8, 
        route: 'GeneralSecretary',
        icon: 'briefcase',
        gradient: ['#005A8F', '#007BA7']
      },
    ],
    announcements: [
      {
        id: '1',
        title: 'Upcoming Elections Schedule',
        description: 'Annual society elections scheduled for December 15, 2024. All positions are open for nominations.',
        time: '2 hours ago',
        type: 'important',
        image: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?ixlib=rb-4.0.3&w=400&q=80'
      },
      {
        id: '2',
        title: 'Nomination Process Started',
        description: 'Candidate nomination window is now open. Submit your applications before December 10, 2024.',
        time: '1 day ago',
        type: 'info',
        image: 'https://t4.ftcdn.net/jpg/03/13/59/83/360_F_313598300_k7FfloDsHTgVsghSCVIpW5vn9AfBgscG.jpg'
      },
      {
        id: '3',
        title: 'Election Committee Formed',
        description: 'Independent election committee has been formed to ensure fair and transparent elections.',
        time: '2 days ago',
        type: 'info',
        image: 'https://e4k4c4x9.delivery.rocketcdn.me/en/wp-content/uploads/sites/15/2024/06/AI.jpg'
      },
      {
        id: '4',
        title: 'Digital Voting System Ready',
        description: 'New secure digital voting platform is now operational for the upcoming elections.',
        time: '3 days ago',
        type: 'info',
        image: 'https://rejolut.com/wp-content/uploads/2022/02/voting7.png'
      }
    ]
  };

  const handlePositionPress = (route) => {
    navigation.navigate(route);
  };

  const handleVotePress = () => {
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 0.8,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      navigation.navigate('VoteScreen');
    });
  };

  const renderAnnouncementItem = ({ item }) => (
    <View style={[
      styles.announcementItem,
      item.type === 'important' && styles.importantAnnouncement,
    ]}>
      <Image source={{ uri: item.image }} style={styles.announcementImage} />
      <View style={styles.announcementContent}>
        <View style={styles.announcementHeader}>
          <Text style={styles.announcementTitle}>{item.title}</Text>
          <View style={[
            styles.announcementBadge,
            item.type === 'important' && styles.importantBadge,
          ]}>
            <Text style={styles.badgeText}>
              {item.type === 'important' ? 'Important' : 'Update'}
            </Text>
          </View>
        </View>
        <Text style={styles.announcementDescription}>{item.description}</Text>
        <View style={styles.announcementFooter}>
          <Ionicons name="time-outline" size={12} color="#8E9AAF" />
          <Text style={styles.announcementTime}>{item.time}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar backgroundColor="#0A1833" barStyle="light-content" />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.container}>
          
          {/* Enhanced Header Section */}
          <ImageBackground
            source={{
              uri: 'https://images.unsplash.com/photo-1418065460487-3e41a6c84dc5?ixlib=rb-4.0.3&w=1200&q=80',
            }}
            style={styles.headerBackground}
            imageStyle={styles.headerBackgroundImage}>
            <LinearGradient
              colors={['rgba(10,24,51,0.85)', 'rgba(0,123,167,0.75)']}
              style={styles.headerOverlay}>
              <View style={styles.headerContent}>
                <View style={styles.logoContainer}>
                  <Image
                    source={{
                      uri: 'https://cdn.moawin.pk/images/branches/2025/01/16/54854645646564_4zRfK.png',
                    }}
                    style={styles.societyLogo}
                  />
                  <View style={styles.liveIndicator}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>LIVE</Text>
                  </View>
                </View>
                <Text style={styles.headerTitle}>2024 Society Elections</Text>
                <Text style={styles.headerSubtitle}>Shape Your Society's Future</Text>
                <View style={styles.electionTimer}>
                  <Ionicons name="time" size={14} color="#00D4FF" />
                  <Text style={styles.timerText}>24h 15m remaining</Text>
                </View>
              </View>
            </LinearGradient>
          </ImageBackground>

          {/* Compact Stats Section */}
          <Animated.View 
            style={[
              styles.statsContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <View style={styles.statItem}>
              <Ionicons name="people" size={20} color="#0A1833" />
              <Text style={styles.statNumber}>{electionData.totalMembers}</Text>
              <Text style={styles.statLabel}>Members</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="person-add" size={20} color="#007BA7" />
              <Text style={styles.statNumber}>{electionData.totalCandidates}</Text>
              <Text style={styles.statLabel}>Candidates</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="checkmark-circle" size={20} color="#005A8F" />
              <Text style={styles.statNumber}>{electionData.votedMembers}</Text>
              <Text style={styles.statLabel}>Voted</Text>
            </View>
          </Animated.View>

          {/* Compact Positions Section */}
          <View style={styles.positionsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Election Positions</Text>
              <Text style={styles.sectionSubtitle}>Tap to view candidates</Text>
            </View>

            <View style={styles.positionsGrid}>
              {electionData.positions.map((position, index) => (
                <TouchableOpacity
                  key={position.title}
                  style={styles.positionCard}
                  onPress={() => handlePositionPress(position.route)}
                  activeOpacity={0.9}
                >
                  <LinearGradient
                    colors={position.gradient}
                    style={styles.positionGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <View style={styles.positionHeader}>
                      <Ionicons name={position.icon} size={24} color="#FFFFFF" />
                      <View style={styles.candidateCount}>
                        <Text style={styles.countText}>{position.count}</Text>
                      </View>
                    </View>
                    <Text style={styles.positionTitle}>{position.title}</Text>
                    <Text style={styles.positionCount}>{position.count} Candidates</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Compact Vote Now Section */}
          <Animated.View 
            style={[
              styles.voteSection,
              {
                opacity: fadeAnim,
                transform: [{ scale: fadeAnim }]
              }
            ]}
          >
            <LinearGradient
              colors={['#0A1833', '#007BA7']}
              style={styles.voteCard}
            >
              <View style={styles.voteHeader}>
                <Ionicons name="shield-checkmark" size={28} color="#FFFFFF" />
                <View style={styles.voteTextContainer}>
                  <Text style={styles.voteTitle}>Secure Voting Available</Text>
                  <Text style={styles.voteDescription}>
                    Cast your vote through our encrypted digital platform
                  </Text>
                </View>
              </View>
              
              <TouchableOpacity
                style={styles.voteButton}
                onPress={handleVotePress}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={['#FFFFFF', '#F5F7FA']}
                  style={styles.voteButtonGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Ionicons name="checkmark-done-circle" size={20} color="#007BA7" />
                  <Text style={styles.voteButtonText}>Vote Now</Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.voteStats}>
                <Ionicons name="lock-closed" size={12} color="#C6E5FF" />
                <Text style={styles.voteStatsText}>
                  {electionData.votedMembers} votes cast
                </Text>
              </View>
            </LinearGradient>
          </Animated.View>

          {/* Election Announcements Section */}
          <View style={styles.announcementsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Election Updates</Text>
              <Text style={styles.sectionSubtitle}>Latest announcements</Text>
            </View>

            <FlatList
              data={electionData.announcements}
              renderItem={renderAnnouncementItem}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          </View>

          {/* Compact Info Section */}
          <View style={styles.infoSection}>
            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons name="calendar" size={22} color="#007BA7" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Election Timeline</Text>
                <Text style={styles.infoDescription}>Nominations: Dec 1-10 | Voting: Dec 15</Text>
              </View>
            </View>
            
            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons name="document-text" size={22} color="#007BA7" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Voting Guidelines</Text>
                <Text style={styles.infoDescription}>• One vote per position</Text>
                <Text style={styles.infoDescription}>• Student ID required</Text>
                <Text style={styles.infoDescription}>• Results announced Dec 16</Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Compact Bottom Navigation */}
        <View style={styles.bottomNav}>
          <TouchableOpacity 
            style={styles.navItem}
            onPress={() => navigation.navigate('SocietyScreen')}
          >
            <Ionicons name="home" size={22} color="#8E9AAF" />
            <Text style={styles.navText}>Home</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.navItem}
            onPress={() => navigation.navigate('Candidates')}
          >
            <Ionicons name="people" size={22} color="#8E9AAF" />
            <Text style={styles.navText}>Candidates</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.navItem}
            onPress={handleVotePress}
          >
            <Ionicons name="checkmark-done" size={22} color="#007BA7" />
            <Text style={styles.navTextActive}>Vote</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem}>
            <Ionicons name="person-circle" size={22} color="#007BA7" />
            <Text style={styles.navTextActive}>Profile</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1, 
    backgroundColor: '#f8fafc',
  },
  container: { 
    paddingBottom: 70,
    paddingTop: 10,
  },
  
  // Compact Header Section
  headerBackground: {
    width: '100%',
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBackgroundImage: {
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerOverlay: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    padding: 15,
  },
  headerContent: {
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  societyLogo: {
    width: 70,
    height: 70,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginBottom: 8,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 212, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00D4FF',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00D4FF',
    marginRight: 6,
  },
  liveText: {
    color: '#00D4FF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#C6E5FF',
    textAlign: 'center',
    marginBottom: 10,
    fontWeight: '500',
  },
  electionTimer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  timerText: {
    color: '#00D4FF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  
  // Compact Stats Section
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 15,
    marginTop: -25,
    borderRadius: 18,
    padding: 15,
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#F0F4F8',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0A1833',
    marginTop: 4,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: '#666',
    fontWeight: '600',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#E5E9F0',
  },
  
  // Compact Positions Section
  positionsSection: {
    marginVertical: 20,
    paddingHorizontal: 15,
  },
  sectionHeader: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0A1833',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  positionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  positionCard: {
    width: '48%',
    height: 120,
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  positionGradient: {
    flex: 1,
    padding: 15,
    justifyContent: 'space-between',
  },
  positionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  candidateCount: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  countText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  positionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  positionCount: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '500',
  },
  
  // Compact Vote Section
  voteSection: {
    marginHorizontal: 15,
    marginVertical: 15,
  },
  voteCard: {
    borderRadius: 18,
    padding: 18,
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
  },
  voteHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  voteTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  voteTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  voteDescription: {
    fontSize: 12,
    color: '#C6E5FF',
    lineHeight: 16,
  },
  voteButton: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 10,
  },
  voteButtonGradient: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  voteButtonText: {
    color: '#007BA7',
    fontWeight: 'bold',
    fontSize: 14,
    marginLeft: 6,
  },
  voteStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voteStatsText: {
    color: '#C6E5FF',
    fontSize: 11,
    marginLeft: 4,
  },
  
  // Compact Announcements Section
  announcementsSection: {
    marginHorizontal: 15,
    marginVertical: 10,
  },
  announcementItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    flexDirection: 'row',
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 5,
    borderLeftWidth: 4,
    borderLeftColor: '#007BA7',
  },
  importantAnnouncement: {
    borderLeftColor: '#007BA7',
    backgroundColor: '#F0F8FF',
  },
  announcementImage: {
    width: 80,
    height: '100%',
  },
  announcementContent: {
    flex: 1,
    padding: 12,
  },
  announcementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  announcementTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0A1833',
    flex: 1,
    marginRight: 8,
    lineHeight: 18,
  },
  announcementBadge: {
    backgroundColor: '#007BA7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  importantBadge: {
    backgroundColor: '#007BA7',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
  announcementDescription: {
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
    marginBottom: 8,
  },
  announcementFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  announcementTime: {
    fontSize: 10,
    color: '#8E9AAF',
    marginLeft: 4,
  },
  
  // Compact Info Section
  infoSection: {
    marginHorizontal: 15,
    marginBottom: 20,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    alignItems: 'flex-start',
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 5,
  },
  infoIcon: {
    backgroundColor: '#F0F4F8',
    padding: 8,
    borderRadius: 10,
    marginRight: 12,
    marginTop: 2,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0A1833',
    marginBottom: 6,
  },
  infoDescription: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    marginBottom: 2,
  },
  
    // Enhanced Bottom Navigation
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderColor: '#E5E9F0',
    shadowColor: '#007BA7',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 15,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  navItem: { 
    alignItems: 'center', 
    flex: 1,
    paddingVertical: 6,
  },
 
  navText: {
    fontSize: 12,
    color: '#8E9AAF',
    marginTop: 4,
    fontWeight: '600',
  },
 
  navTextActive: {
    fontSize: 12,
    color: '#007BA7',
    marginTop: 4,
    fontWeight: 'bold',
  },
});