import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { createContext, useEffect, useState } from 'react';
// NOTE: Ensure your path to the Firebase config is correct
import { auth, db } from '../firebase/config';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null); // Stores the user's custom Firestore role
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                try {
                    // Fetch the custom role from Firestore
                    const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
                    
                    const userRole = userDoc.exists() ? userDoc.data().role : null;
                    
                    setUser(firebaseUser);
                    setRole(userRole);
                } catch (error) {
                    console.error("Error fetching user role:", error);
                    // Critical failure handling
                    setUser(null);
                    setRole(null);
                }
            } else {
                setUser(null);
                setRole(null);
            }
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, []);

    // Value exposed to consuming components via useAuth()
    const value = { user, role, isLoading };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};