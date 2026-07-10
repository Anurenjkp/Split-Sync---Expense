import React, { useState } from "react";
import { Room, RoomMember } from "../types";
import { Coins, Copy, Check, Users, ShieldAlert, Trash2, LogOut, ArrowLeft } from "lucide-react";
import { CURRENCIES, getCurrencySymbol } from "../lib/calculations";

interface RoomSettingsViewProps {
  room: Room;
  members: RoomMember[];
  currentUserUid: string;
  isAdmin: boolean;
  onUpdateSettings: (updates: Partial<Room>) => void;
  onDeleteRoom: () => void;
  onLeaveRoom: () => void;
}

export default function RoomSettingsView({
  room,
  members,
  currentUserUid,
  isAdmin,
  onUpdateSettings,
  onDeleteRoom,
  onLeaveRoom
}: RoomSettingsViewProps) {
  const [selectedCurrency, setSelectedCurrency] = useState(room.currency);
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(room.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCur = e.target.value;
    setSelectedCurrency(nextCur);
    if (isAdmin) {
      onUpdateSettings({ currency: nextCur });
    } else {
      alert("Only the Room Admin can update the currency setting!");
      setSelectedCurrency(room.currency); // Reset
    }
  };

  const formattedJoinedDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-xl overflow-hidden font-sans space-y-6 p-6" id="room-settings-view">
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">Room Settings</h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure currencies, view members, and manage room administrative permissions
        </p>
      </div>

      <hr className="border-slate-100" />

      {/* Invitation Card */}
      <div className="bg-indigo-50/40 border border-indigo-100 rounded-2xl p-5 space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Invite Roommates</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Share this unique Room Invite Code with others. They can enter it on login to join your group.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex-1 bg-white border border-indigo-100 p-3.5 rounded-xl text-center font-mono font-bold text-slate-800 tracking-wider shadow-xs relative truncate text-sm sm:text-base">
            {room.id}
          </div>
          <button
            onClick={handleCopyCode}
            id="copy-invite-code-btn"
            className="p-3.5 rounded-xl border border-indigo-200 hover:bg-white text-indigo-700 font-bold text-sm bg-indigo-50 transition-all flex items-center space-x-1 shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-4.5 w-4.5 text-emerald-600" />
                <span className="text-emerald-700 text-xs">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4.5 w-4.5" />
                <span className="text-xs">Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Currency Selector */}
      <div className="space-y-3">
        <label htmlFor="currency-select" className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
          Currency Setup
        </label>
        
        <div className="flex flex-col sm:flex-row sm:items-center space-y-3 sm:space-y-0 sm:space-x-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div className="flex items-center space-x-3 sm:space-x-4 min-w-0 flex-1">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
              <Coins className="h-5 w-5 text-emerald-700" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">Selected Currency ({getCurrencySymbol(room.currency)})</p>
              <p className="text-[11px] text-slate-500 mt-0.5 sm:truncate">All bills and debts in this room will resolve in this currency</p>
            </div>
          </div>
          <div className="shrink-0 w-full sm:w-auto">
            <select
              id="currency-select"
              value={selectedCurrency}
              onChange={handleCurrencyChange}
              disabled={!isAdmin}
              className="w-full sm:w-auto py-2.5 px-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-xs font-bold text-slate-800 bg-white cursor-pointer disabled:bg-slate-100 disabled:cursor-not-allowed"
            >
              {CURRENCIES.map((curr) => (
                <option key={curr.code} value={curr.code}>
                  {curr.code} ({curr.symbol}) - {curr.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!isAdmin && (
          <p className="text-[10px] text-amber-600 font-semibold italic">
            * Note: Only the Room Creator/Admin can change the room currency.
          </p>
        )}
      </div>

      {/* Room Member List */}
      <div className="space-y-3.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center">
          <Users className="h-4.5 w-4.5 mr-1.5 text-slate-400" />
          Active Roommates ({members.length})
        </h3>

        <div className="border border-slate-100 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-xs">
          {members.map((member) => {
            const isCreator = member.userId === room.adminId;
            return (
              <div key={member.userId} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-slate-50/30 gap-2 sm:gap-4">
                <div className="flex items-center space-x-3 min-w-0">
                  <img
                    src={member.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${member.displayName}`}
                    alt={member.displayName}
                    className="h-9 w-9 rounded-full border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-800 flex items-center flex-wrap gap-1.5">
                      <span className="truncate">{member.displayName}</span>
                      {isCreator && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-100 rounded-md shrink-0">
                          Admin / Creator
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Joined on {formattedJoinedDate(member.joinedAt)}</div>
                  </div>
                </div>
                <span className="text-[11px] sm:text-xs text-slate-400 font-mono italic shrink-0">
                  Authenticated
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <hr className="border-slate-100" />

      {/* Destructive Admin actions */}
      <div className="bg-rose-50/30 border border-rose-100 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-rose-900 flex items-center space-x-1.5">
          <ShieldAlert className="h-4.5 w-4.5 text-rose-700 shrink-0" />
          <span>Danger Zone</span>
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          {isAdmin ? (
            <button
              onClick={() => {
                if (confirm("CRITICAL WARNING: Are you sure you want to delete this room? This will permanently erase all associated transactions and member records! This cannot be undone.")) {
                  onDeleteRoom();
                }
              }}
              id="delete-room-btn"
              className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors flex items-center justify-center space-x-1.5"
            >
              <Trash2 className="h-4.5 w-4.5" />
              <span>Delete Entire Room</span>
            </button>
          ) : (
            <button
              onClick={() => {
                if (confirm("Are you sure you want to leave this room? You will lose access to the current transactions unless you are invited back.")) {
                  onLeaveRoom();
                }
              }}
              id="leave-room-btn"
              className="flex-1 py-3 px-4 bg-rose-100 hover:bg-rose-200 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors flex items-center justify-center space-x-1.5"
            >
              <LogOut className="h-4.5 w-4.5 text-rose-600" />
              <span>Leave Room</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
