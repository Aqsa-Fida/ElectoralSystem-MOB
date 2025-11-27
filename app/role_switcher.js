import { Button, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../hooks/useAuth';

/**
 * Component used only for development and testing to quickly switch user roles.
 * Place this on the main screen of your app (e.g., inside the Custom Dashboards or Tab Screens).
 */
export default function RoleSwitcher() {
    // Get the testing tools from the context
    const { role, setTestingRole, logout, rolesList } = useAuth();
    const [isVisible, setIsVisible] = useState(false);

    // This makes the switcher highly visible in Dev Mode
    const isDevMode = true; // Set to false for production release!

    if (!isDevMode) return null;

    return (
        <>
            <TouchableOpacity 
                style={styles.floatingButton} 
                onPress={() => setIsVisible(true)}
            >
                <Text style={styles.buttonText}>DEV: {role.toUpperCase()}</Text>
            </TouchableOpacity>

            <Modal
                animationType="slide"
                transparent={true}
                visible={isVisible}
                onRequestClose={() => setIsVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.title}>Role Switcher (DEV MODE)</Text>
                        <Text style={styles.currentRole}>Current Role: {role.toUpperCase()}</Text>

                        {rolesList.map(r => (
                            <View key={r} style={styles.roleButton}>
                                <Button 
                                    title={`Switch to ${r.toUpperCase()}`}
                                    onPress={() => { setTestingRole(r); setIsVisible(false); }}
                                    color={role === r ? '#0D47A1' : '#4B5563'}
                                />
                            </View>
                        ))}

                        <View style={styles.logoutButton}>
                            <Button 
                                title="FORCE LOGOUT (Clear Session)"
                                onPress={logout}
                                color="#DC2626"
                            />
                        </View>
                        
                        <View style={styles.closeButton}>
                            <Button title="Close" onPress={() => setIsVisible(false)} color="#6B7280" />
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    floatingButton: {
        position: 'absolute',
        top: 50,
        right: 10,
        backgroundColor: '#FFD700',
        padding: 8,
        borderRadius: 5,
        zIndex: 1000,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    buttonText: {
        fontWeight: 'bold',
        color: '#1F2937',
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContent: {
        width: 300,
        backgroundColor: 'white',
        borderRadius: 10,
        padding: 20,
        alignItems: 'stretch',
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
        textAlign: 'center',
        color: '#0D47A1'
    },
    currentRole: {
        fontSize: 16,
        marginBottom: 20,
        textAlign: 'center',
        fontWeight: '600',
        color: '#10B981',
    },
    roleButton: {
        marginVertical: 5,
    },
    logoutButton: {
        marginTop: 15,
        marginBottom: 10,
    },
    closeButton: {
        marginTop: 10,
    }
});