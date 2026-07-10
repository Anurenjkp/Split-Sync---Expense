import { Transaction, RoomMember } from "../types";
import { X, Calendar, User, Tag, Layers, PersonStanding, Trash2, Edit } from "lucide-react";
import { getCurrencySymbol } from "../lib/calculations";

interface TransactionDetailModalProps {
  transaction: Transaction;
  members: RoomMember[];
  currency: string;
  currentUserUid: string;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (txId: string) => void;
}

export default function TransactionDetailModal({
  transaction,
  members,
  currency,
  currentUserUid,
  isAdmin,
  onClose,
  onEdit,
  onDelete
}: TransactionDetailModalProps) {
  const symbol = getCurrencySymbol(currency);
  const payer = members.find((m) => m.userId === transaction.payerId);
  const payerName = payer ? payer.displayName : "Unknown Roommate";

  // Date formatting
  const dateObj = new Date(transaction.createdAt);
  const formattedDate = dateObj.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const formattedTime = dateObj.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });

  // Calculate common split per participant
  const commonParticipantCount = transaction.commonSplitMembers.length;
  const commonPerPerson = commonParticipantCount > 0 
    ? Math.round((transaction.commonAmount / commonParticipantCount) * 100) / 100 
    : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" id="tx-detail-modal">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        {/* Backdrop overlay */}
        <div 
          onClick={onClose}
          className="fixed inset-0 transition-opacity bg-slate-900/60 backdrop-blur-xs" 
        />

        {/* Modal panel */}
        <div className="inline-block w-full max-w-lg my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-2xl rounded-2xl border border-slate-100">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                {transaction.category}
              </span>
              <h3 className="text-lg font-bold text-slate-800 tracking-tight leading-none">
                Expense Details
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Header description & total amount */}
            <div className="flex items-start justify-between space-x-4">
              <div className="min-w-0 flex-1">
                <h4 className="text-xl font-bold text-slate-900 leading-snug break-words">
                  {transaction.description}
                </h4>
                <div className="mt-1 flex flex-wrap items-center gap-y-1 gap-x-3 text-sm text-slate-500">
                  <span className="flex items-center">
                    <User className="h-4 w-4 mr-1 text-slate-400" />
                    Paid by <strong className="ml-1 text-slate-700">{payerName}</strong>
                  </span>
                  <span className="flex items-center">
                    <Calendar className="h-4 w-4 mr-1 text-slate-400" />
                    {formattedDate} at {formattedTime}
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total Paid</span>
                <span className="text-3xl font-black text-slate-900">
                  {symbol}{transaction.amount.toFixed(2)}
                </span>
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Split Breakdown */}
            <div className="space-y-4">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center">
                <Layers className="h-4 w-4 mr-1.5 text-slate-400" />
                Common Bill Portion ({symbol}{transaction.commonAmount.toFixed(2)})
              </h5>
              
              {transaction.commonAmount > 0 ? (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-3">
                  <div className="flex justify-between items-center text-sm font-semibold text-slate-700">
                    <span>Split Equally Among ({commonParticipantCount}):</span>
                    <span className="text-emerald-700 font-bold bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-full">
                      {symbol}{commonPerPerson.toFixed(2)} each
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {members.map((m) => {
                      const participates = transaction.commonSplitMembers.includes(m.userId);
                      return (
                        <div
                          key={m.userId}
                          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                            participates
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200 shadow-xs"
                              : "bg-slate-100 text-slate-400 border-transparent opacity-50"
                          }`}
                        >
                          <img
                            src={m.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${m.displayName}`}
                            alt={m.displayName}
                            className="h-4.5 w-4.5 rounded-full"
                          />
                          <span>{m.displayName}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic bg-slate-50 p-3 rounded-lg border border-dashed border-slate-200">
                  No portion was designated for common splitting.
                </p>
              )}
            </div>

            {/* Individual Itemized Portions */}
            <div className="space-y-3">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center">
                <PersonStanding className="h-4 w-4 mr-1.5 text-slate-400" />
                Individual Personal Items ({symbol}
                {transaction.individualItems.reduce((acc, i) => acc + i.amount, 0).toFixed(2)})
              </h5>
              
              {transaction.individualItems && transaction.individualItems.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {transaction.individualItems.map((item, idx) => {
                    const member = members.find((m) => m.userId === item.userId);
                    return (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-3 bg-indigo-50/40 rounded-xl border border-indigo-100 text-sm gap-2"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                          <img
                            src={member?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${member?.displayName}`}
                            alt={member?.displayName}
                            className="h-6 w-6 rounded-full border border-indigo-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 leading-none truncate">
                              {member?.displayName || "Unknown Member"}
                            </p>
                            <p className="text-xs text-slate-500 mt-1 truncate">
                              {item.description || "Personal purchase"}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-indigo-700 shrink-0">
                          +{symbol}{item.amount.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic bg-slate-50 p-3 rounded-lg border border-dashed border-slate-200">
                  No individual personal items were added.
                </p>
              )}
            </div>
          </div>

          {/* Actions panel */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <div>
              {isAdmin ? (
                <button
                  onClick={() => {
                    if (confirm("Are you sure you want to delete this expense? This action cannot be undone.")) {
                      onDelete(transaction.id);
                    }
                  }}
                  id="delete-tx-btn"
                  className="flex items-center space-x-1.5 text-xs font-bold text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl px-4 py-2.5 transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Expense</span>
                </button>
              ) : (
                <span className="text-xs text-slate-400 italic">
                  Only the Admin can delete expenses.
                </span>
              )}
            </div>
            
            <button
              onClick={() => onEdit(transaction)}
              id="edit-tx-btn"
              className="flex items-center space-x-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl px-4 py-2.5 transition-all"
            >
              <Edit className="h-4 w-4" />
              <span>Edit Transaction</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
