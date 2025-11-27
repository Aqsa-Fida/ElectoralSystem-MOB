// Import the functions you need from the SDKs you need
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// TODO: Replace with your web app's Firebase configuration
// You must get these values from your Firebase Project Settings
const firebaseConfig = {
  apiKey: "AIzaSyAwFkZxBWSjbHlJFzwfBjhc9a-ntQMVYHg",
  authDomain: "uni-society-electoral-system.firebaseapp.com",
  projectId: "uni-society-electoral-system",
  storageBucket: "uni-society-electoral-system.firebasestorage.app",
  messagingSenderId: "488826829648",
  appId: "1:488826829648:web:17a4c56aa34d5b42448a55",
  measurementId: "G-BLTBRP9CDL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// Initialize Firebase Auth with React Native persistence
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});
// Initialize services
const db = getFirestore(app);
const storage = getStorage(app);

// Export the services so your components can use them
export { app, auth, db, storage };

