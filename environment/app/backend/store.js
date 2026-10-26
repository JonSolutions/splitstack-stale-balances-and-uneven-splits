// In-memory data store for SplitStack.
// Kept intentionally simple (no external DB) since the app only needs to
// survive a single server process lifetime for this exercise.

let people = [];
let expenses = [];
let settlements = [];
let nextPersonId = 1;
let nextExpenseId = 1;
let nextSettlementId = 1;

function reset() {
  people = [];
  expenses = [];
  settlements = [];
  nextPersonId = 1;
  nextExpenseId = 1;
  nextSettlementId = 1;
}

function listPeople() {
  return people.slice();
}

function findPerson(id) {
  return people.find((p) => p.id === id) || null;
}

function createPerson(name) {
  const person = { id: nextPersonId++, name };
  people.push(person);
  return person;
}

/**
 * Split `amountCents` equally among `participantIds`, in cents.
 */
function splitEqually(amountCents, participantIds) {
  const n = participantIds.length;
  const share = Math.floor(amountCents / n);
  return participantIds.map((personId) => ({
    person_id: personId,
    share_cents: share
  }));
}

function listExpenses() {
  return expenses.slice();
}

function createExpense({ description, amountCents, paidBy, participantIds }) {
  const shares = splitEqually(amountCents, participantIds);
  const expense = {
    id: nextExpenseId++,
    description,
    amount_cents: amountCents,
    paid_by: paidBy,
    participant_ids: participantIds.slice(),
    shares,
    created_at: new Date().toISOString()
  };
  expenses.push(expense);
  return expense;
}

function listSettlements() {
  return settlements.slice();
}

/**
 * Record that `fromPersonId` paid `amountCents` to `toPersonId` to settle
 * an existing debt. This should move both balances *toward* zero: the
 * payer's balance goes up (they owe less / are owed more), the recipient's
 * balance goes down (they are owed less / owe more) by the same amount.
 */
function createSettlement({ fromPersonId, toPersonId, amountCents }) {
  const settlement = {
    id: nextSettlementId++,
    from_person: fromPersonId,
    to_person: toPersonId,
    amount_cents: amountCents,
    created_at: new Date().toISOString()
  };
  settlements.push(settlement);
  return settlement;
}

/**
 * Compute each person's net balance in cents, derived fresh from the
 * authoritative expense/settlement history every time it's called (never
 * cached), so it can never drift out of sync with the underlying data.
 *
 * Positive balance -> the group owes this person money.
 * Negative balance -> this person owes the group money.
 */
function computeBalances() {
  const balances = new Map();
  for (const person of people) {
    balances.set(person.id, 0);
  }

  for (const expense of expenses) {
    balances.set(expense.paid_by, (balances.get(expense.paid_by) || 0) + expense.amount_cents);
    for (const share of expense.shares) {
      balances.set(share.person_id, (balances.get(share.person_id) || 0) - share.share_cents);
    }
  }

  for (const settlement of settlements) {
    balances.set(
      settlement.from_person,
      (balances.get(settlement.from_person) || 0) - settlement.amount_cents
    );
    balances.set(
      settlement.to_person,
      (balances.get(settlement.to_person) || 0) + settlement.amount_cents
    );
  }

  return people.map((person) => ({
    person_id: person.id,
    name: person.name,
    balance_cents: balances.get(person.id) || 0
  }));
}

module.exports = {
  reset,
  listPeople,
  findPerson,
  createPerson,
  splitEqually,
  listExpenses,
  createExpense,
  listSettlements,
  createSettlement,
  computeBalances
};
