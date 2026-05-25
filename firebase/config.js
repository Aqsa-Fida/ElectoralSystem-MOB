// Import the functions 
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";


const firebaseConfig = {
  apiKey: "AIzaSyAwFkZxBWSjbHlJFzwfBjhc9a-ntQMVYHg",
  authDomain: "uni-society-electoral-system.firebaseapp.com",
  projectId: "uni-society-electoral-system",
  storageBucket: "uni-society-electoral-system.appspot.com",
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

