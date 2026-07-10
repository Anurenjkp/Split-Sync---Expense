export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: string;
}

export interface Room {
  id: string;
  name: string;
  adminId: string;
  currency: string; // e.g. "USD", "EUR", "GBP", "INR", "JPY"
  createdAt: string;
}

export interface RoomMember {
  userId: string;
  email: string;
  displayName: string;
  photoURL?: string;
  joinedAt: string;
}

export interface IndividualItem {
  userId: string;
  amount: number;
  description: string;
}

export type TransactionCategory = "Food" | "Grocery" | "Other";

export interface Transaction {
  id: string;
  payerId: string;
  amount: number;
  description: string;
  category: TransactionCategory;
  commonAmount: number;
  commonSplitMembers: string[]; // List of userIds participating in the split of commonAmount
  individualItems: IndividualItem[];
  createdAt: string;
  updatedAt: string;
}

// Client helper structures for debt calculations
export interface NetBalance {
  userId: string;
  displayName: string;
  balance: number; // Positive means they are owed money, negative means they owe money
}

export interface DebtRelation {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}
