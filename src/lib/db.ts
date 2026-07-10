import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot 
} from "firebase/firestore";
import { db } from "./firebase";
import { Room, RoomMember, Transaction, TransactionCategory, IndividualItem } from "../types";

// Helper to save current user to Firestore
export async function saveUserProfile(user: { uid: string; email: string; displayName: string; photoURL?: string }) {
  try {
    const userRef = doc(db, "users", user.uid);
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL || "",
      createdAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.warn("Saving user profile to Firestore failed, continuing in fallback mode:", error);
  }
}

// Create a Room
export async function createRoom(roomName: string, creator: { uid: string; email: string; displayName: string; photoURL?: string }, currency: string): Promise<Room> {
  const roomId = "room_" + Math.random().toString(36).substring(2, 9);
  const newRoom: Room = {
    id: roomId,
    name: roomName,
    adminId: creator.uid,
    currency: currency,
    createdAt: new Date().toISOString()
  };

  try {
    // 1. Save Room
    await setDoc(doc(db, "rooms", roomId), newRoom);
    
    // 2. Save Creator as Member
    const memberDoc: RoomMember = {
      userId: creator.uid,
      email: creator.email,
      displayName: creator.displayName,
      photoURL: creator.photoURL || "",
      joinedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "rooms", roomId, "members", creator.uid), memberDoc);
    
    return newRoom;
  } catch (error) {
    console.warn("Creating room in Firestore failed, using local storage fallback:", error);
    // Fallback save in localStorage
    saveRoomLocal(newRoom, creator);
    return newRoom;
  }
}

// Join an existing room
export async function joinRoom(roomId: string, user: { uid: string; email: string; displayName: string; photoURL?: string }): Promise<Room | null> {
  try {
    const roomSnap = await getDoc(doc(db, "rooms", roomId));
    if (!roomSnap.exists()) {
      return null;
    }
    const room = roomSnap.data() as Room;

    // Save as member
    const memberDoc: RoomMember = {
      userId: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL || "",
      joinedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "rooms", roomId, "members", user.uid), memberDoc);
    return room;
  } catch (error) {
    console.warn("Joining room in Firestore failed, using local storage fallback:", error);
    // Try localStorage check
    const localRooms = getLocalRooms();
    const found = localRooms.find(r => r.id === roomId);
    if (found) {
      joinRoomLocal(found, user);
      return found;
    }
    return null;
  }
}

// Fetch Room Members Real-time
export function subscribeToMembers(roomId: string, callback: (members: RoomMember[]) => void, fallbackMembers: RoomMember[]) {
  try {
    const q = collection(db, "rooms", roomId, "members");
    return onSnapshot(q, (snapshot) => {
      const members: RoomMember[] = [];
      snapshot.forEach((doc) => {
        members.push(doc.data() as RoomMember);
      });
      callback(members);
    }, (error) => {
      console.warn("Firestore subscription failed for members, using local state:", error);
      callback(getLocalMembers(roomId, fallbackMembers));
    });
  } catch (error) {
    console.warn("Firestore subscription failed for members, using local state:", error);
    callback(getLocalMembers(roomId, fallbackMembers));
    return () => {};
  }
}

// Subscribe to Transactions Real-time
export function subscribeToTransactions(roomId: string, callback: (transactions: Transaction[]) => void) {
  try {
    const q = query(
      collection(db, "rooms", roomId, "transactions"),
      orderBy("createdAt", "desc")
    );
    return onSnapshot(q, (snapshot) => {
      const transactions: Transaction[] = [];
      snapshot.forEach((doc) => {
        transactions.push(doc.data() as Transaction);
      });
      callback(transactions);
    }, (error) => {
      console.warn("Firestore subscription failed for transactions, using local state:", error);
      callback(getLocalTransactions(roomId));
    });
  } catch (error) {
    console.warn("Firestore subscription failed for transactions, using local state:", error);
    callback(getLocalTransactions(roomId));
    return () => {};
  }
}

// Add transaction
export async function addTransaction(roomId: string, tx: Omit<Transaction, "id">): Promise<string> {
  const txId = "tx_" + Math.random().toString(36).substring(2, 9);
  const fullTx: Transaction = {
    ...tx,
    id: txId
  };

  try {
    await setDoc(doc(db, "rooms", roomId, "transactions", txId), fullTx);
    return txId;
  } catch (error) {
    console.warn("Firestore transaction addition failed, using local storage fallback:", error);
    saveTransactionLocal(roomId, fullTx);
    return txId;
  }
}

// Edit transaction
export async function editTransaction(roomId: string, transactionId: string, updates: Partial<Transaction>): Promise<void> {
  try {
    const docRef = doc(db, "rooms", roomId, "transactions", transactionId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.warn("Firestore transaction update failed, updating local storage fallback:", error);
    updateTransactionLocal(roomId, transactionId, updates);
  }
}

// Delete transaction
export async function deleteTransaction(roomId: string, transactionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "rooms", roomId, "transactions", transactionId));
  } catch (error) {
    console.warn("Firestore transaction deletion failed, deleting from local storage fallback:", error);
    deleteTransactionLocal(roomId, transactionId);
  }
}

// Update Room currency or settings
export async function updateRoomSettings(roomId: string, updates: Partial<Room>): Promise<void> {
  try {
    const docRef = doc(db, "rooms", roomId);
    await updateDoc(docRef, updates);
  } catch (error) {
    console.warn("Firestore room settings update failed, updating local storage fallback:", error);
    updateRoomLocal(roomId, updates);
  }
}

// Delete Room
export async function deleteRoom(roomId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "rooms", roomId));
  } catch (error) {
    console.warn("Firestore room deletion failed, deleting from local storage fallback:", error);
    deleteRoomLocal(roomId);
  }
}


// ==========================================
// LOCAL STORAGE FALLBACK IMPLEMENTATIONS
// ==========================================

const ROOMS_KEY = "splitcommon_rooms";
const MEMBERS_PREFIX = "splitcommon_members_";
const TRANSACTIONS_PREFIX = "splitcommon_txs_";

function getLocalRooms(): Room[] {
  try {
    return JSON.parse(localStorage.getItem(ROOMS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRoomLocal(room: Room, creator: { uid: string; email: string; displayName: string; photoURL?: string }) {
  const rooms = getLocalRooms();
  rooms.push(room);
  localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms));
  
  // Save member
  const member: RoomMember = {
    userId: creator.uid,
    email: creator.email,
    displayName: creator.displayName,
    photoURL: creator.photoURL,
    joinedAt: new Date().toISOString()
  };
  const members = [member];
  localStorage.setItem(`${MEMBERS_PREFIX}${room.id}`, JSON.stringify(members));
}

function joinRoomLocal(room: Room, user: { uid: string; email: string; displayName: string; photoURL?: string }) {
  const key = `${MEMBERS_PREFIX}${room.id}`;
  const members: RoomMember[] = JSON.parse(localStorage.getItem(key) || "[]");
  if (!members.some(m => m.userId === user.uid)) {
    members.push({
      userId: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      joinedAt: new Date().toISOString()
    });
    localStorage.setItem(key, JSON.stringify(members));
  }
}

function updateRoomLocal(roomId: string, updates: Partial<Room>) {
  const rooms = getLocalRooms();
  const updated = rooms.map(r => r.id === roomId ? { ...r, ...updates } : r);
  localStorage.setItem(ROOMS_KEY, JSON.stringify(updated));
}

function deleteRoomLocal(roomId: string) {
  const rooms = getLocalRooms();
  const filtered = rooms.filter(r => r.id !== roomId);
  localStorage.setItem(ROOMS_KEY, JSON.stringify(filtered));
  localStorage.removeItem(`${MEMBERS_PREFIX}${roomId}`);
  localStorage.removeItem(`${TRANSACTIONS_PREFIX}${roomId}`);
}

function getLocalMembers(roomId: string, defaultMembers: RoomMember[]): RoomMember[] {
  try {
    const stored = localStorage.getItem(`${MEMBERS_PREFIX}${roomId}`);
    if (stored) return JSON.parse(stored);
  } catch {}
  return defaultMembers;
}

function getLocalTransactions(roomId: string): Transaction[] {
  try {
    return JSON.parse(localStorage.getItem(`${TRANSACTIONS_PREFIX}${roomId}`) || "[]");
  } catch {
    return [];
  }
}

function saveTransactionLocal(roomId: string, tx: Transaction) {
  const txs = getLocalTransactions(roomId);
  txs.unshift(tx);
  localStorage.setItem(`${TRANSACTIONS_PREFIX}${roomId}`, JSON.stringify(txs));
}

function updateTransactionLocal(roomId: string, txId: string, updates: Partial<Transaction>) {
  const txs = getLocalTransactions(roomId);
  const updated = txs.map(t => t.id === txId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t);
  localStorage.setItem(`${TRANSACTIONS_PREFIX}${roomId}`, JSON.stringify(updated));
}

function deleteTransactionLocal(roomId: string, txId: string) {
  const txs = getLocalTransactions(roomId);
  const filtered = txs.filter(t => t.id !== txId);
  localStorage.setItem(`${TRANSACTIONS_PREFIX}${roomId}`, JSON.stringify(filtered));
}
