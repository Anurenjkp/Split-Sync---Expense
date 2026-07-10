import { Transaction, RoomMember, NetBalance, DebtRelation } from "../types";

/**
 * Calculates the net balance of each member in a room based on transactions.
 * Positive balance: They are owed money.
 * Negative balance: They owe money.
 */
export function calculateNetBalances(
  members: RoomMember[],
  transactions: Transaction[]
): NetBalance[] {
  const balances: { [userId: string]: number } = {};

  // Initialize all members with 0 balance
  members.forEach((m) => {
    balances[m.userId] = 0;
  });

  transactions.forEach((tx) => {
    const totalAmount = tx.amount;
    const payerId = tx.payerId;

    // Credit the payer
    if (balances[payerId] !== undefined) {
      balances[payerId] += totalAmount;
    }

    // Debit for the common split portion
    if (tx.commonAmount > 0 && tx.commonSplitMembers.length > 0) {
      const perPersonCommon = tx.commonAmount / tx.commonSplitMembers.length;
      tx.commonSplitMembers.forEach((memberId) => {
        if (balances[memberId] !== undefined) {
          balances[memberId] -= perPersonCommon;
        }
      });
    }

    // Debit for individual personal items
    if (tx.individualItems && tx.individualItems.length > 0) {
      tx.individualItems.forEach((item) => {
        if (balances[item.userId] !== undefined) {
          balances[item.userId] -= item.amount;
        }
      });
    }
  });

  return members.map((m) => ({
    userId: m.userId,
    displayName: m.displayName,
    balance: Math.round(balances[m.userId] * 100) / 100
  }));
}

/**
 * Greedy debt settlement algorithm.
 * Simplifies debts to find the minimum number of transactions needed to resolve balances.
 */
export function calculateDebtsToSettle(
  members: RoomMember[],
  balances: NetBalance[]
): DebtRelation[] {
  const debtors: { userId: string; displayName: string; amount: number }[] = [];
  const creditors: { userId: string; displayName: string; amount: number }[] = [];

  // Separate debtors and creditors
  balances.forEach((b) => {
    const memberName = b.displayName;
    // Allow for small floating-point roundoff (ignore values < 0.01)
    if (b.balance < -0.01) {
      debtors.push({ userId: b.userId, displayName: memberName, amount: -b.balance });
    } else if (b.balance > 0.01) {
      creditors.push({ userId: b.userId, displayName: memberName, amount: b.balance });
    }
  });

  // Sort: highest debtor first, highest creditor first
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements: DebtRelation[] = [];

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const amountToSettle = Math.min(debtor.amount, creditor.amount);

    if (amountToSettle > 0.01) {
      settlements.push({
        fromId: debtor.userId,
        fromName: debtor.displayName,
        toId: creditor.userId,
        toName: creditor.displayName,
        amount: Math.round(amountToSettle * 100) / 100
      });
    }

    debtor.amount -= amountToSettle;
    creditor.amount -= amountToSettle;

    if (debtor.amount < 0.01) dIdx++;
    if (creditor.amount < 0.01) cIdx++;
  }

  return settlements;
}

/**
 * Currency utility helper
 */
export const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" }
];

export function getCurrencySymbol(code: string): string {
  const c = CURRENCIES.find((curr) => curr.code === code);
  return c ? c.symbol : "$";
}
