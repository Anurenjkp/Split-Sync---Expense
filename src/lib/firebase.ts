import { initializeApp } from "firebase/app";
import { getFirestore, getDocFromServer, doc } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyB2ZdUFoADuwTXSay5ubE-rW0tLRpfSbf4",
  authDomain: "herculian-amplifier-2gtt6.firebaseapp.com",
  projectId: "herculian-amplifier-2gtt6",
  storageBucket: "herculian-amplifier-2gtt6.firebasestorage.app",
  messagingSenderId: "208255867702",
  appId: "1:208255867702:web:c991e5aaa72181d7013197",
  databaseId: "ai-studio-splitcommon-2e4bf60a-aec9-4bd8-98f1-f174d4c152e0"
};

const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom database ID
export const db = getFirestore(app, firebaseConfig.databaseId);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Connection verification according to skill guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("offline")) {
      console.warn("Please check your Firebase configuration or network status.");
    }
  }
}
testConnection();
