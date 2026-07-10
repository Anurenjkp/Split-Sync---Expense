import React, { useState, useEffect } from "react";
import { RoomMember, Transaction, TransactionCategory, IndividualItem } from "../types";
import { Tag, User, DollarSign, ListPlus, Trash, Sparkles, Check, CheckSquare, Square, Info } from "lucide-react";
import { getCurrencySymbol } from "../lib/calculations";

interface SplitEngineProps {
  members: RoomMember[];
  currency: string;
  payerId: string;
  initialTransaction?: Transaction | null; // For editing
  onSave: (txData: Omit<Transaction, "id" | "createdAt" | "updatedAt">) => void;
  onCancel: () => void;
}

export default function SplitEngine({
  members,
  currency,
  payerId,
  initialTransaction,
  onSave,
  onCancel
}: SplitEngineProps) {
  const symbol = getCurrencySymbol(currency);

  // Core Form State
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Grocery");
  const [selectedPayerId, setSelectedPayerId] = useState("");
  const [totalAmount, setTotalAmount] = useState<number | "">("");

  // Common Split State
  const [commonSplitMembers, setCommonSplitMembers] = useState<string[]>([]);
  
  // Individual Items State
  const [individualItems, setIndividualItems] = useState<IndividualItem[]>([]);

  // Individual Item Inputs (Temp fields for adding items)
  const [tempItemName, setTempItemName] = useState("");
  const [tempItemAmount, setTempItemAmount] = useState<number | "">("");
  const [tempItemUserId, setTempItemUserId] = useState("");

  // Initialize fields if editing
  useEffect(() => {
    if (initialTransaction) {
      setDescription(initialTransaction.description);
      setCategory(initialTransaction.category);
      setSelectedPayerId(initialTransaction.payerId);
      setTotalAmount(initialTransaction.amount);
      setCommonSplitMembers(initialTransaction.commonSplitMembers);
      setIndividualItems(initialTransaction.individualItems || []);
    } else {
      // Defaults for adding new
      setDescription("");
      setCategory("Grocery");
      setSelectedPayerId(payerId || (members[0]?.userId || ""));
      setTotalAmount("");
      setCommonSplitMembers(members.map((m) => m.userId));
      setIndividualItems([]);
    }
  }, [initialTransaction, members, payerId]);

  // Adjust selected payer if members list is loaded later
  useEffect(() => {
    if (!selectedPayerId && members.length > 0) {
      setSelectedPayerId(members[0].userId);
    }
    // Handle initial common split list when adding new
    if (commonSplitMembers.length === 0 && !initialTransaction && members.length > 0) {
      setCommonSplitMembers(members.map((m) => m.userId));
    }
  }, [members]);

  // Set default temp item assignee to first member
  useEffect(() => {
    if (!tempItemUserId && members.length > 0) {
      setTempItemUserId(members[0].userId);
    }
  }, [members]);

  // Math Calculations
  const numericTotalAmount = Number(totalAmount) || 0;
  const individualItemsSum = individualItems.reduce((acc, item) => acc + item.amount, 0);
  
  // Common split is the residual bill
  const commonAmount = Math.max(0, numericTotalAmount - individualItemsSum);
  const commonPerPerson = commonSplitMembers.length > 0 ? commonAmount / commonSplitMembers.length : 0;

  // Live summary of what each person owes for this transaction
  const liveOwedBreakdown = members.map((m) => {
    const isCommonParticipant = commonSplitMembers.includes(m.userId);
    const commonShare = isCommonParticipant ? commonPerPerson : 0;
    
    // Sum of individual items belonging to this member
    const personalShare = individualItems
      .filter((item) => item.userId === m.userId)
      .reduce((acc, item) => acc + item.amount, 0);

    const totalOwed = commonShare + personalShare;

    return {
      userId: m.userId,
      displayName: m.displayName,
      commonShare,
      personalShare,
      totalOwed
    };
  });

  // Adding an individual personal item to the transaction
  const handleAddIndividualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempItemName.trim()) return;
    const itemAmt = Number(tempItemAmount);
    if (!itemAmt || itemAmt <= 0) return;

    // Validation: make sure the sum of individual items doesn't exceed the overall total amount
    if (individualItemsSum + itemAmt > numericTotalAmount) {
      alert(`The total of individual items cannot exceed the overall Bill Amount (${symbol}${numericTotalAmount.toFixed(2)})! Please increase the Bill Amount first.`);
      return;
    }

    const newItem: IndividualItem = {
      userId: tempItemUserId || members[0]?.userId,
      amount: itemAmt,
      description: tempItemName.trim()
    };

    setIndividualItems([...individualItems, newItem]);
    
    // Reset item inputs
    setTempItemName("");
    setTempItemAmount("");
  };

  const handleRemoveIndividualItem = (index: number) => {
    const updated = [...individualItems];
    updated.splice(index, 1);
    setIndividualItems(updated);
  };

  const handleToggleCommonMember = (userId: string) => {
    if (commonSplitMembers.includes(userId)) {
      setCommonSplitMembers(commonSplitMembers.filter((id) => id !== userId));
    } else {
      setCommonSplitMembers([...commonSplitMembers, userId]);
    }
  };

  const handleToggleSelectAllCommon = () => {
    if (commonSplitMembers.length === members.length) {
      setCommonSplitMembers([]);
    } else {
      setCommonSplitMembers(members.map((m) => m.userId));
    }
  };

  // Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      alert("Please enter a description for the expense.");
      return;
    }
    if (!numericTotalAmount || numericTotalAmount <= 0) {
      alert("Please enter a valid bill total.");
      return;
    }

    if (Math.abs(individualItemsSum + commonAmount - numericTotalAmount) > 0.02) {
      alert("Warning: The splits do not sum up exactly to the total amount. Please verify your numbers.");
      return;
    }

    onSave({
      payerId: selectedPayerId,
      amount: numericTotalAmount,
      description: description.trim(),
      category,
      commonAmount: Math.round(commonAmount * 100) / 100,
      commonSplitMembers,
      individualItems
    });
  };

  const itemsSumExceeds = individualItemsSum > numericTotalAmount;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-xl overflow-hidden font-sans" id="split-engine-form">
      {/* Header */}
      <div className="px-6 py-4 bg-emerald-600 text-white flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Sparkles className="h-5 w-5 text-emerald-100 animate-pulse" />
          <h2 className="text-lg font-bold tracking-tight">
            {initialTransaction ? "Edit Expense" : "Add New Expense"}
          </h2>
        </div>
        <p className="text-xs text-emerald-100/80">
          Split & resolve on the fly
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {/* Core details row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Title and Category */}
          <div className="space-y-4">
            <div>
              <label htmlFor="tx-desc" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                What did you pay for?
              </label>
              <div className="relative">
                <input
                  type="text"
                  id="tx-desc"
                  required
                  placeholder="e.g. Weekly Groceries, Pizza Night, Uber Ride"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full pl-3 pr-3 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm placeholder-slate-400 font-medium text-slate-800 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Category
              </label>
              <div className="flex space-x-2">
                {(["Grocery", "Food", "Other"] as TransactionCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex-1 py-2 px-3 border rounded-xl text-xs font-bold text-center transition-all ${
                      category === cat
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-100"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Who paid and Total Amount */}
          <div className="space-y-4">
            <div>
              <label htmlFor="tx-payer" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Who paid?
              </label>
              <div className="relative">
                <select
                  id="tx-payer"
                  value={selectedPayerId}
                  onChange={(e) => setSelectedPayerId(e.target.value)}
                  className="w-full py-3 px-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm bg-white font-medium text-slate-800 transition-all"
                >
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="tx-amount" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Overall Bill Amount
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <span className="text-slate-400 font-bold text-sm">{symbol}</span>
                </div>
                <input
                  type="number"
                  id="tx-amount"
                  step="0.01"
                  required
                  min="0.01"
                  placeholder="0.00"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full pl-8 pr-3 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm font-semibold text-slate-800 transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        <hr className="border-slate-100" />

        {/* BUCKET 1: Individual Personal Items */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                1. Individual Personal Items (Itemized)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign specific costs to single roommates (e.g. protein powder, unique drinks)
              </p>
            </div>
            <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
              Itemized Sum: {symbol}{individualItemsSum.toFixed(2)}
            </span>
          </div>

          {/* List of existing individual items */}
          {individualItems.length > 0 && (
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {individualItems.map((item, idx) => {
                const itemMember = members.find((m) => m.userId === item.userId);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs gap-2"
                  >
                    <div className="flex items-center space-x-2 min-w-0 flex-1">
                      <img
                        src={itemMember?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${itemMember?.displayName}`}
                        alt={itemMember?.displayName}
                        className="h-5 w-5 rounded-full shrink-0"
                      />
                      <span className="font-semibold text-slate-800 whitespace-nowrap">{itemMember?.displayName}:</span>
                      <span className="text-slate-500 italic truncate">"{item.description}"</span>
                    </div>
                    <div className="flex items-center space-x-3 shrink-0">
                      <span className="font-bold text-slate-800">+{symbol}{item.amount.toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveIndividualItem(idx)}
                        className="text-slate-400 hover:text-red-500 p-0.5 rounded transition-colors shrink-0"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Form to add a new personal item */}
          <div className="bg-indigo-50/20 border border-indigo-100/40 p-4 rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-indigo-800 flex items-center">
              <ListPlus className="h-4 w-4 mr-1" />
              Add Personal Item to Bill
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <input
                  type="text"
                  placeholder="Item description (e.g. Salmon)"
                  value={tempItemName}
                  onChange={(e) => setTempItemName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-slate-700"
                />
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                  <span className="text-slate-400 font-bold text-xs">{symbol}</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Item Price"
                  value={tempItemAmount}
                  onChange={(e) => setTempItemAmount(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full pl-6 pr-2.5 p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-slate-700 font-semibold"
                />
              </div>
              <div>
                <select
                  value={tempItemUserId}
                  onChange={(e) => setTempItemUserId(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-slate-700"
                >
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      Assign to: {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddIndividualItem}
              className="py-2 px-3 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors flex items-center justify-center space-x-1"
            >
              <span>+ Itemize Item</span>
            </button>
          </div>
        </div>

        <hr className="border-slate-100" />

        {/* BUCKET 2: Common Split Portion */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                2. Common Split Portion (Residual)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Remaining bill is split equally among participating roommates
              </p>
            </div>
            <div className="text-right">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                itemsSumExceeds 
                  ? "bg-red-50 text-red-700 border-red-100" 
                  : "bg-emerald-50 text-emerald-800 border-emerald-100"
              }`}>
                {symbol}{commonAmount.toFixed(2)} remaining to split
              </span>
            </div>
          </div>

          {itemsSumExceeds && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-xs rounded-lg flex items-center space-x-2">
              <Info className="h-4 w-4 shrink-0" />
              <span>Warning: Your itemized items exceed the overall Bill Amount! Please increase the Bill Amount.</span>
            </div>
          )}

          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-200 pb-2">
              <span className="font-semibold text-slate-600">Select Who Participates in this Split:</span>
              <button
                type="button"
                onClick={handleToggleSelectAllCommon}
                className="text-emerald-700 hover:text-emerald-800 font-bold"
              >
                {commonSplitMembers.length === members.length ? "Deselect All" : "Select All"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {members.map((m) => {
                const isSelected = commonSplitMembers.includes(m.userId);
                return (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => handleToggleCommonMember(m.userId)}
                    className={`flex items-center space-x-3 p-2.5 rounded-lg border text-left transition-all ${
                      isSelected
                        ? "bg-white border-emerald-500 shadow-xs"
                        : "bg-slate-100/50 border-transparent opacity-60"
                    }`}
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4.5 w-4.5 text-slate-300 shrink-0" />
                    )}
                    <img
                      src={m.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${m.displayName}`}
                      alt={m.displayName}
                      className="h-6 w-6 rounded-full"
                    />
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{m.displayName}</p>
                      {isSelected && (
                        <p className="text-[10px] font-semibold text-emerald-700">
                          +{symbol}{commonPerPerson.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action triggers */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            id="cancel-split-engine-btn"
            className="py-2.5 px-5 border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-600 transition-colors"
          >
            Cancel
          </button>
          
          <button
            type="submit"
            disabled={itemsSumExceeds || numericTotalAmount <= 0}
            id="save-split-engine-btn"
            className="py-2.5 px-6 font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-100 transition-all"
          >
            {initialTransaction ? "Save Changes" : "Record Expense"}
          </button>
        </div>
      </form>
    </div>
  );
}
