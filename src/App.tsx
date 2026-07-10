import React, { useState, useEffect } from "react";
import { Room, RoomMember, Transaction } from "./types";
import { saveUserProfile, createRoom, joinRoom, subscribeToMembers, subscribeToTransactions, addTransaction, editTransaction, deleteTransaction, updateRoomSettings, deleteRoom } from "./lib/db";
import { getCurrencySymbol } from "./lib/calculations";
import AuthScreen from "./components/AuthScreen";
import DashboardView from "./components/DashboardView";
import RoomSettingsView from "./components/RoomSettingsView";
import SplitEngine from "./components/SplitEngine";
import TransactionDetailModal from "./components/TransactionDetailModal";
import { Wallet, LogOut, ArrowRight, Compass, ShieldAlert, Sparkles, ChevronRight, RefreshCw, Layers, PlusCircle, Settings, Users, ArrowLeft, Home } from "lucide-react";

export default function App() {
  // Authentication state
  const [user, setUser] = useState<{ uid: string; email: string; displayName: string; photoURL?: string } | null>(() => {
    const savedUser = localStorage.getItem("splitcommon_user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  // Active Room State
  const [room, setRoom] = useState<Room | null>(() => {
    const savedRoom = localStorage.getItem("splitcommon_active_room");
    return savedRoom ? JSON.parse(savedRoom) : null;
  });

  // Room details synchronized in real-time
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Navigation state
  const [currentView, setCurrentView] = useState<"dashboard" | "settings" | "add_expense" | "edit_expense">("dashboard");
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  // Join/Create Room form inputs
  const [joinCode, setJoinCode] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomCurrency, setNewRoomCurrency] = useState("USD");
  const [roomActionError, setRoomActionError] = useState<string | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(false);

  // Persist user on change
  useEffect(() => {
    if (user) {
      localStorage.setItem("splitcommon_user", JSON.stringify(user));
      saveUserProfile(user); // Sync user in Firestore
    } else {
      localStorage.removeItem("splitcommon_user");
      localStorage.removeItem("splitcommon_active_room");
      setRoom(null);
    }
  }, [user]);

  // Persist room on change
  useEffect(() => {
    if (room) {
      localStorage.setItem("splitcommon_active_room", JSON.stringify(room));
    } else {
      localStorage.removeItem("splitcommon_active_room");
      setMembers([]);
      setTransactions([]);
    }
  }, [room]);

  // Sync Room Members and Transactions in Real-time when room is active
  useEffect(() => {
    if (!room) return;

    // Real-time synchronization
    const unsubscribeMembers = subscribeToMembers(
      room.id,
      (updatedMembers) => {
        setMembers(updatedMembers);
      },
      // Fallback: IfFirestore is offline or blocked, ensure current user is at least included
      user ? [{
        userId: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        joinedAt: new Date().toISOString()
      }] : []
    );

    const unsubscribeTransactions = subscribeToTransactions(
      room.id,
      (updatedTransactions) => {
        setTransactions(updatedTransactions);
      }
    );

    return () => {
      unsubscribeMembers();
      unsubscribeTransactions();
    };
  }, [room, user]);

  const handleLogin = (loggedInUser: { uid: string; email: string; displayName: string; photoURL?: string }) => {
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    setUser(null);
  };

  // Create a new room
  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!newRoomName.trim()) {
      setRoomActionError("Please enter a room name.");
      return;
    }

    setLoadingRoom(true);
    setRoomActionError(null);

    try {
      const created = await createRoom(newRoomName.trim(), user, newRoomCurrency);
      setRoom(created);
      setCurrentView("dashboard");
    } catch (err: any) {
      setRoomActionError(err.message || "Failed to create room.");
    } finally {
      setLoadingRoom(false);
    }
  };

  // Join an existing room
  const handleJoinRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanCode = joinCode.trim();
    if (!cleanCode) {
      setRoomActionError("Please enter a room invite code.");
      return;
    }

    setLoadingRoom(true);
    setRoomActionError(null);

    try {
      const joined = await joinRoom(cleanCode, user);
      if (joined) {
        setRoom(joined);
        setCurrentView("dashboard");
      } else {
        setRoomActionError("Invite code not found or invalid.");
      }
    } catch (err: any) {
      setRoomActionError(err.message || "Failed to join room.");
    } finally {
      setLoadingRoom(false);
    }
  };

  // Add or edit transaction save trigger
  const handleSaveTransaction = async (txData: Omit<Transaction, "id" | "createdAt" | "updatedAt">) => {
    if (!room || !user) return;

    try {
      if (currentView === "edit_expense" && editingTransaction) {
        await editTransaction(room.id, editingTransaction.id, {
          ...txData,
          updatedAt: new Date().toISOString()
        });
      } else {
        await addTransaction(room.id, {
          ...txData,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
      setCurrentView("dashboard");
      setEditingTransaction(null);
    } catch (err) {
      console.error("Error saving transaction:", err);
    }
  };

  // Delete transaction trigger (Admin only)
  const handleDeleteTransaction = async (txId: string) => {
    if (!room) return;
    const isAdmin = user?.uid === room.adminId;
    if (!isAdmin) {
      alert("Only the Room Creator/Admin can delete expenses!");
      return;
    }

    try {
      await deleteTransaction(room.id, txId);
      setSelectedTransaction(null);
    } catch (err) {
      console.error("Error deleting transaction:", err);
    }
  };

  // Update room settings (Admin only)
  const handleUpdateRoomSettings = async (updates: Partial<Room>) => {
    if (!room) return;
    const isAdmin = user?.uid === room.adminId;
    if (!isAdmin) {
      alert("Only the Room Creator/Admin can edit settings.");
      return;
    }

    try {
      await updateRoomSettings(room.id, updates);
      setRoom({ ...room, ...updates });
    } catch (err) {
      console.error("Error updating room settings:", err);
    }
  };

  // Delete entire room (Admin only)
  const handleDeleteRoom = async () => {
    if (!room) return;
    const isAdmin = user?.uid === room.adminId;
    if (!isAdmin) return;

    try {
      await deleteRoom(room.id);
      setRoom(null);
    } catch (err) {
      console.error("Error deleting room:", err);
    }
  };

  // Leave room (Member only)
  const handleLeaveRoom = () => {
    setRoom(null);
  };

  // Switch to another room (Exit room sandbox but keep login)
  const handleExitToLobby = () => {
    setRoom(null);
    setCurrentView("dashboard");
  };

  // If user is not logged in, show AuthScreen
  if (!user) {
    return <AuthScreen onLogin={handleLogin} />;
  }

  // If user is logged in, but has not selected/created a room, show Room Lobby selection screen
  if (!room) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto w-full max-w-md flex justify-between items-center px-4 sm:px-0">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 bg-emerald-600 rounded-lg flex items-center justify-center shadow-xs">
              <Wallet className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="font-extrabold text-slate-900 tracking-tight text-lg">Split&Sync</span>
          </div>
          <button
            onClick={handleLogout}
            id="lobby-logout-btn"
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center space-x-1 border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg shadow-2xs transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="mt-8 sm:mx-auto w-full max-w-md">
          <div className="bg-white py-8 px-4 shadow-xl border border-slate-100 rounded-2xl sm:px-10 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Roommate Setup Lobby</h2>
              <p className="text-xs text-slate-500 mt-1">
                Create a new roommate sharing room or enter an invitation code to join an existing apartment or trip group.
              </p>
            </div>

            {roomActionError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-lg font-medium">
                {roomActionError}
              </div>
            )}

            {/* TWO ACTION FORMS */}
            <div className="space-y-6 divide-y divide-slate-100">
              {/* JOIN EXISTING ROOM */}
              <form onSubmit={handleJoinRoomSubmit} className="space-y-3 pt-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center">
                  <Compass className="h-4 w-4 mr-1.5 text-indigo-500" />
                  Join Room
                </h3>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    required
                    placeholder="Enter Room Invite Code (e.g. room_abc123)"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-semibold placeholder-slate-400 text-slate-800 transition"
                  />
                  <button
                    type="submit"
                    disabled={loadingRoom}
                    id="join-room-submit-btn"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1"
                  >
                    <span>Join</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>

              {/* CREATE A ROOM */}
              <form onSubmit={handleCreateRoomSubmit} className="space-y-4 pt-5">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center">
                  <PlusCircle className="h-4 w-4 mr-1.5 text-emerald-600" />
                  Create a New Shared Room
                </h3>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="lobby-room-name" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Room Name
                    </label>
                    <input
                      type="text"
                      id="lobby-room-name"
                      required
                      placeholder="e.g. Apartment 405, Europe Road Trip"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-semibold placeholder-slate-400 text-slate-800 transition"
                    />
                  </div>

                  <div>
                    <label htmlFor="lobby-room-currency" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                      Base Currency
                    </label>
                    <select
                      id="lobby-room-currency"
                      value={newRoomCurrency}
                      onChange={(e) => setNewRoomCurrency(e.target.value)}
                      className="w-full py-2.5 px-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-bold text-slate-800 bg-white cursor-pointer transition"
                    >
                      <option value="USD">USD ($) - US Dollar</option>
                      <option value="EUR">EUR (€) - Euro</option>
                      <option value="GBP">GBP (£) - British Pound</option>
                      <option value="INR">INR (₹) - Indian Rupee</option>
                      <option value="JPY">JPY (¥) - Japanese Yen</option>
                      <option value="CAD">CAD (C$) - Canadian Dollar</option>
                      <option value="AUD">AUD (A$) - Australian Dollar</option>
                      <option value="AED">AED (د.إ) - UAE Dirham</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={loadingRoom}
                    id="create-room-submit-btn"
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition"
                  >
                    {loadingRoom ? "Creating Room..." : "Create Room"}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="mt-4 text-center">
            <p className="text-xs text-slate-400">
              Welcome, <span className="font-semibold text-slate-500">{user.displayName}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Active room status and calculations
  const isAdmin = user.uid === room.adminId;
  const currencySymbol = getCurrencySymbol(room.currency);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans" id="app-root">
      {/* GLOBAL MASTER HEADER */}
      <header className="bg-white border-b border-slate-100 shadow-xs shrink-0 relative sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <button 
              onClick={() => setCurrentView("dashboard")}
              className="flex items-center space-x-2 text-left hover:opacity-85 transition-opacity"
            >
              <div className="h-9 w-9 bg-emerald-600 rounded-xl flex items-center justify-center shadow-xs">
                <Wallet className="h-5 w-5 text-white" />
              </div>
              <div className="hidden sm:block">
                <span className="font-extrabold text-slate-900 tracking-tight text-sm block">Split&Sync</span>
                <span className="text-[10px] text-slate-400 font-bold block -mt-1 uppercase tracking-wide">Splitting Room</span>
              </div>
            </button>
            
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            
            {/* Active Room Badge */}
            <div className="bg-slate-100/80 border border-slate-200 px-3 py-1 rounded-lg flex items-center space-x-1.5 shrink-0">
              <Home className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-xs font-bold text-slate-700 truncate max-w-[120px] sm:max-w-[180px]">
                {room.name}
              </span>
            </div>
          </div>

          {/* Nav / Actions */}
          <div className="flex items-center space-x-3">
            {currentView === "dashboard" ? (
              <>
                <button
                  onClick={() => setCurrentView("settings")}
                  id="nav-to-settings-btn"
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 rounded-xl transition flex items-center space-x-1 text-xs font-bold"
                  title="Room Settings"
                >
                  <Settings className="h-4.5 w-4.5" />
                  <span className="hidden md:inline">Settings</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setCurrentView("dashboard");
                  setEditingTransaction(null);
                }}
                id="nav-to-dashboard-btn"
                className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 transition flex items-center space-x-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Dashboard</span>
              </button>
            )}

            <div className="h-4 w-px bg-slate-200" />

            {/* Profile Menu & Switch room trigger */}
            <div className="flex items-center space-x-2.5">
              <img
                src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user.displayName}`}
                alt={user.displayName}
                className="h-8.5 w-8.5 rounded-full border border-slate-200 bg-slate-50"
              />
              <div className="hidden lg:block text-left min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate leading-none">{user.displayName}</p>
                <span className="text-[9px] font-semibold text-slate-400 block mt-1 uppercase tracking-wider">
                  {isAdmin ? "Room Creator (Admin)" : "Room Member"}
                </span>
              </div>
              
              <button
                onClick={handleExitToLobby}
                id="exit-to-lobby-btn"
                className="p-1.5 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 hover:border-rose-200 rounded-lg text-slate-400 transition"
                title="Exit Room / Back to Lobby"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* CORE CONTAINER STAGE */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        {/* Render Form: Adding/Editing Expense */}
        {currentView === "add_expense" || currentView === "edit_expense" ? (
          <div className="max-w-3xl mx-auto animate-fade-in">
            <div className="mb-4 flex items-center justify-between">
              <button
                onClick={() => {
                  setCurrentView("dashboard");
                  setEditingTransaction(null);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center space-x-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to dashboard feed</span>
              </button>
              {currentView === "edit_expense" && (
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full animate-pulse">
                  Modifying Transaction
                </span>
              )}
            </div>

            <SplitEngine
              members={members}
              currency={room.currency}
              payerId={user.uid}
              initialTransaction={editingTransaction}
              onSave={handleSaveTransaction}
              onCancel={() => {
                setCurrentView("dashboard");
                setEditingTransaction(null);
              }}
            />
          </div>
        ) : currentView === "settings" ? (
          /* Render Form: Room Settings page */
          <div className="max-w-2xl mx-auto animate-fade-in space-y-4">
            <button
              onClick={() => setCurrentView("dashboard")}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center space-x-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Dashboard Ledger</span>
            </button>
            <RoomSettingsView
              room={room}
              members={members}
              currentUserUid={user.uid}
              isAdmin={isAdmin}
              onUpdateSettings={handleUpdateRoomSettings}
              onDeleteRoom={handleDeleteRoom}
              onLeaveRoom={handleLeaveRoom}
            />
          </div>
        ) : (
          /* Default: Render central Roommate Dashboard */
          <div className="animate-fade-in">
            <DashboardView
              room={room}
              members={members}
              transactions={transactions}
              currentUserUid={user.uid}
              onSelectTransaction={(tx) => setSelectedTransaction(tx)}
              onAddExpenseTrigger={() => {
                setEditingTransaction(null);
                setCurrentView("add_expense");
              }}
            />
          </div>
        )}
      </main>

      {/* DETAIL VIEW OVERLAY MODAL */}
      {selectedTransaction && (
        <TransactionDetailModal
          transaction={selectedTransaction}
          members={members}
          currency={room.currency}
          currentUserUid={user.uid}
          isAdmin={isAdmin}
          onClose={() => setSelectedTransaction(null)}
          onEdit={(tx) => {
            setEditingTransaction(tx);
            setSelectedTransaction(null);
            setCurrentView("edit_expense");
          }}
          onDelete={handleDeleteTransaction}
        />
      )}
    </div>
  );
}

