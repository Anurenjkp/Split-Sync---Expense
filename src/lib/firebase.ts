import { initializeApp } from "firebase/app";
import { getFirestore, getDocFromServer, doc } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCEuHNBQkAHEsu6_wrRKKlb7ePTGmrzu6k",
  authDomain: "splitsync-afa9c.firebaseapp.com",
  projectId: "splitsync-afa9c",
  storageBucket: "splitsync-afa9c.firebasestorage.app",
  messagingSenderId: "40080835390",
  appId: "1:40080835390:web:5d5a1bc7cb71081224226f",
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
