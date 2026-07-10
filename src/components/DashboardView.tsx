import { useState } from "react";
import { Room, RoomMember, Transaction, NetBalance, DebtRelation } from "../types";
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Calendar, 
  Filter, 
  ArrowRight, 
  CheckCircle, 
  Smile, 
  Layers, 
  ChevronRight,
  Sparkles,
  Download
} from "lucide-react";
import { calculateNetBalances, calculateDebtsToSettle, getCurrencySymbol } from "../lib/calculations";

interface DashboardViewProps {
  room: Room;
  members: RoomMember[];
  transactions: Transaction[];
  currentUserUid: string;
  onSelectTransaction: (tx: Transaction) => void;
  onAddExpenseTrigger: () => void;
}

type TimeFilter = "all" | "daily" | "weekly" | "monthly";

export default function DashboardView({
  room,
  members,
  transactions,
  currentUserUid,
  onSelectTransaction,
  onAddExpenseTrigger
}: DashboardViewProps) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const symbol = getCurrencySymbol(room.currency);

  // 1. Math: Net Balances & Debts
  const netBalances = calculateNetBalances(members, transactions);
  const simplifiedDebts = calculateDebtsToSettle(members, netBalances);

  // Current User's Net Balance
  const myBalanceObj = netBalances.find((b) => b.userId === currentUserUid);
  const myBalance = myBalanceObj ? myBalanceObj.balance : 0;

  // Filter Transactions by Timeframe
  const now = new Date();
  const filteredTransactions = transactions.filter((tx) => {
    const txDate = new Date(tx.createdAt);
    const diffTime = Math.abs(now.getTime() - txDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (timeFilter === "daily") {
      // Within 24 hours
      return diffDays <= 1;
    } else if (timeFilter === "weekly") {
      // Within 7 days
      return diffDays <= 7;
    } else if (timeFilter === "monthly") {
      // Within 30 days
      return diffDays <= 30;
    }
    return true; // "all"
  });

  // Calculate stats
  const totalRoomSpent = filteredTransactions.reduce((acc, tx) => acc + tx.amount, 0);

  // Format dates elegantly
  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handleExportCSV = () => {
    const headers = [
      "Date",
      "Description",
      "Total Amount",
      "Paid By",
      "Split Method",
      "Common Amount",
    ];

    const csvContent = [
      headers.join(","),
      ...filteredTransactions.map((tx) => {
        const d = new Date(tx.createdAt);
        const dateStr = d.toLocaleDateString("en-US", { year: 'numeric', month: 'short', day: 'numeric' });
        const paidByName = members.find(m => m.userId === tx.paidById)?.displayName || "Unknown";
        return [
          `"${dateStr}"`,
          `"${tx.description.replace(/"/g, '""')}"`, // Escape quotes
          tx.amount,
          `"${paidByName}"`,
          `"${tx.splitMethod}"`,
          tx.commonAmount,
        ].join(",");
      }),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `transactions_${room.name}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 font-sans" id="dashboard-view">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-gradient-to-r from-slate-900 to-slate-800 p-6 rounded-2xl text-white shadow-xl">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
            Active Room: {room.name}
          </span>
          <h1 className="text-2xl font-black mt-2 text-slate-100 tracking-tight leading-none">
            Balance Overview
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 font-medium">
            Room ID: <code className="text-emerald-300 font-mono select-all bg-emerald-500/5 px-1 rounded">{room.id}</code>
          </p>
        </div>

        <button
          onClick={onAddExpenseTrigger}
          id="trigger-add-expense-btn"
          className="self-start md:self-center py-3 px-5 font-bold text-xs uppercase tracking-wider bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-lg shadow-emerald-900/30 transition-all flex items-center space-x-1.5"
        >
          <Sparkles className="h-4 w-4 text-emerald-100" />
          <span>New Expense</span>
        </button>
      </div>

      {/* Net Balance Summary Card & Room Spend */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Current User's Net Balance status */}
        <div className={`p-5 rounded-2xl border ${
          myBalance > 0.01 
            ? "bg-emerald-50/70 border-emerald-100 text-emerald-900" 
            : myBalance < -0.01 
            ? "bg-rose-50/70 border-rose-100 text-rose-900" 
            : "bg-slate-50 border-slate-100 text-slate-800"
        } shadow-sm relative overflow-hidden flex flex-col justify-between h-36`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Your Position
            </span>
            {myBalance > 0.01 ? (
              <span className="p-1.5 bg-emerald-500 text-white rounded-lg"><ArrowUpRight className="h-4 w-4" /></span>
            ) : myBalance < -0.01 ? (
              <span className="p-1.5 bg-rose-500 text-white rounded-lg"><ArrowDownLeft className="h-4 w-4" /></span>
            ) : (
              <span className="p-1.5 bg-slate-300 text-slate-600 rounded-lg"><Smile className="h-4 w-4" /></span>
            )}
          </div>
          <div className="my-2">
            <span className="text-3xl font-black block leading-none">
              {symbol}{Math.abs(myBalance).toFixed(2)}
            </span>
            <span className="text-xs font-semibold text-slate-500 mt-1 block">
              {myBalance > 0.01 
                ? "You are owed overall" 
                : myBalance < -0.01 
                ? "You owe overall" 
                : "You are fully settled!"}
            </span>
          </div>
        </div>

        {/* Room Total Spent */}
        <div className="p-5 rounded-2xl border border-slate-100 bg-white shadow-sm flex flex-col justify-between h-36">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Filtered Room Spending
            </span>
            <span className="p-1.5 bg-slate-100 text-slate-600 rounded-lg"><TrendingUp className="h-4 w-4" /></span>
          </div>
          <div className="my-2">
            <span className="text-3xl font-black text-slate-900 block leading-none">
              {symbol}{totalRoomSpent.toFixed(2)}
            </span>
            <span className="text-xs font-semibold text-slate-500 mt-1 block">
              Aggregate spent by all roommates
            </span>
          </div>
        </div>

        {/* Room Members Summary count list */}
        <div className="p-5 rounded-2xl border border-slate-100 bg-white shadow-sm h-36 flex flex-col justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
            Roommate Ledger
          </span>
          <div className="space-y-1.5 overflow-y-auto max-h-20 pr-1">
            {netBalances.map((item) => {
              const mem = members.find((m) => m.userId === item.userId);
              return (
                <div key={item.userId} className="flex items-center justify-between text-xs font-semibold text-slate-700 gap-2">
                  <div className="flex items-center space-x-1.5 min-w-0 flex-1">
                    <img
                      src={mem?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${mem?.displayName}`}
                      alt={item.displayName}
                      className="h-4 w-4 rounded-full shrink-0"
                    />
                    <span className="truncate">{item.displayName}</span>
                  </div>
                  <span className={item.balance > 0.01 ? "text-emerald-600 font-bold shrink-0" : item.balance < -0.01 ? "text-rose-600 font-bold shrink-0" : "text-slate-400 font-medium shrink-0"}>
                    {item.balance > 0.01 ? "+" : ""}{symbol}{item.balance.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Simplified Debts Settlement panel */}
      <div className="p-5 rounded-2xl border border-indigo-100 bg-indigo-50/40 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Optimal Debt Settlements
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Simplifying roommate debts into minimal payment paths
            </p>
          </div>
          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest bg-indigo-100 text-indigo-800 rounded-full border border-indigo-200">
            Resolved Paths
          </span>
        </div>

        {simplifiedDebts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {simplifiedDebts.map((debt, idx) => (
              <div 
                key={idx} 
                className="flex items-center justify-between bg-white border border-indigo-100 p-3 rounded-xl shadow-xs text-xs font-medium gap-2"
              >
                <div className="flex items-center space-x-2 min-w-0 flex-1">
                  <span className="font-bold text-rose-600 truncate">{debt.fromName}</span>
                  <span className="text-slate-400 shrink-0">owes</span>
                  <span className="font-bold text-emerald-600 truncate">{debt.toName}</span>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-sm font-black text-slate-800 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-lg shrink-0">
                    {symbol}{debt.amount.toFixed(2)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-indigo-400 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 bg-white border border-dashed border-indigo-200/60 rounded-xl text-center text-xs text-slate-500 flex items-center justify-center space-x-2">
            <CheckCircle className="h-4.5 w-4.5 text-emerald-500" />
            <span>Everyone is fully settled up! No transactions needed.</span>
          </div>
        )}
      </div>

      {/* Expense feed section */}
      <div className="space-y-4">
        {/* Toggle timeframe filters */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center">
            <Layers className="h-5 w-5 mr-1.5 text-slate-400" />
            Expense Ledger Feed
          </h3>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <button
              onClick={handleExportCSV}
              className="py-1.5 px-3 rounded-lg text-xs font-bold text-slate-500 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-800 transition-all flex items-center shrink-0"
              title="Export as CSV"
            >
              <Download className="h-4 w-4 mr-1.5" />
              Export
            </button>
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl w-full sm:w-fit overflow-x-auto hide-scrollbar">
              {(["all", "daily", "weekly", "monthly"] as TimeFilter[]).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setTimeFilter(filter)}
                  className={`py-1.5 px-3.5 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap ${
                    timeFilter === filter
                      ? "bg-white text-slate-800 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Expense list cards */}
        {filteredTransactions.length > 0 ? (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => {
              const payerMember = members.find((m) => m.userId === tx.payerId);
              const payerName = payerMember ? payerMember.displayName : "Unknown Roommate";

              // Formatting the precise required string layout:
              // "[Name] paid [Total Amount] for [Description]"
              const cardSummaryText = `${payerName} paid ${symbol}${tx.amount.toFixed(2)} for ${tx.description}`;

              return (
                <button
                  key={tx.id}
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full text-left bg-white hover:bg-slate-50 border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4 group"
                >
                  <div className="flex items-center space-x-3.5 min-w-0 flex-1">
                    <div className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                      <span className="text-base text-slate-600">
                        {tx.category === "Food" ? "🍔" : tx.category === "Grocery" ? "🛒" : "📦"}
                      </span>
                    </div>

                    <div className="min-w-0">
                      {/* Precise Required Format */}
                      <p className="text-xs font-bold text-slate-800 leading-snug truncate">
                        {cardSummaryText}
                      </p>
                      
                      <div className="mt-1 flex items-center space-x-2 text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200">
                          {tx.category}
                        </span>
                        <span>•</span>
                        <span className="truncate">{formatDate(tx.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <div className="text-right">
                      <span className="text-sm font-black text-slate-900 block">
                        {symbol}{tx.amount.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {tx.commonAmount > 0 && `split common`}
                      </span>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-slate-500 transition-colors shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-8 border border-dashed border-slate-200 rounded-2xl text-center bg-slate-50/50">
            <Smile className="h-8 w-8 text-slate-400 mx-auto" />
            <h4 className="mt-2 text-sm font-bold text-slate-800">No transactions found</h4>
            <p className="text-xs text-slate-500 mt-1">
              {timeFilter === "all" 
                ? "Record your first room split expense to begin!" 
                : "No roommate expenses recorded in this timeframe filter."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
