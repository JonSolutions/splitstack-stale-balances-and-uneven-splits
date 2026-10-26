import React, { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import './App.css';

function formatMoney(cents) {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

function BalanceLine({ balance }) {
  let label;
  let tone;
  if (balance.balance_cents > 0) {
    label = `is owed ${formatMoney(balance.balance_cents)}`;
    tone = 'credit';
  } else if (balance.balance_cents < 0) {
    label = `owes ${formatMoney(Math.abs(balance.balance_cents))}`;
    tone = 'debit';
  } else {
    label = 'settled up';
    tone = 'even';
  }
  return (
    <li className={`balance-line balance-line--${tone}`} data-testid={`balance-${balance.person_id}`}>
      <span className="balance-line__name">{balance.name}</span>
      <span className="balance-line__amount">{label}</span>
    </li>
  );
}

export default function App() {
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [error, setError] = useState('');

  const [personName, setPersonName] = useState('');

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [participants, setParticipants] = useState([]);

  const [settleFrom, setSettleFrom] = useState('');
  const [settleTo, setSettleTo] = useState('');
  const [settleAmount, setSettleAmount] = useState('');

  const fetchPeople = useCallback(async () => {
    setPeople(await api.getPeople());
  }, []);
  const fetchExpenses = useCallback(async () => {
    setExpenses(await api.getExpenses());
  }, []);
  const fetchBalances = useCallback(async () => {
    setBalances(await api.getBalances());
  }, []);

  useEffect(() => {
    Promise.all([fetchPeople(), fetchExpenses(), fetchBalances()]).catch((e) => setError(e.message));
  }, [fetchPeople, fetchExpenses, fetchBalances]);

  async function handleAddPerson(e) {
    e.preventDefault();
    setError('');
    const name = personName.trim();
    if (!name) return;
    try {
      await api.createPerson(name);
      setPersonName('');
      await fetchPeople();
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleParticipant(id) {
    setParticipants((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    setError('');
    const cents = Math.round(parseFloat(amount) * 100);
    if (!description.trim() || !paidBy || !Number.isFinite(cents) || cents <= 0 || participants.length === 0) {
      setError('Fill in a description, a positive amount, who paid, and who shares this expense.');
      return;
    }
    try {
      await api.createExpense({
        description: description.trim(),
        amount_cents: cents,
        paid_by: Number(paidBy),
        participant_ids: participants.map(Number)
      });
      setDescription('');
      setAmount('');
      setParticipants([]);
      await fetchExpenses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSettle(e) {
    e.preventDefault();
    setError('');
    const cents = Math.round(parseFloat(settleAmount) * 100);
    if (!settleFrom || !settleTo || settleFrom === settleTo || !Number.isFinite(cents) || cents <= 0) {
      setError('Choose two different people and a positive settlement amount.');
      return;
    }
    try {
      await api.createSettlement({
        from_person: Number(settleFrom),
        to_person: Number(settleTo),
        amount_cents: cents
      });
      setSettleAmount('');
      await fetchBalances();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>SplitStack</h1>
        <p className="app__tagline">Track shared costs and who still owes what.</p>
      </header>

      {error && (
        <div className="banner banner--error" data-testid="error-banner">
          {error}
        </div>
      )}

      <div className="layout">
        <section className="panel">
          <h2>People</h2>
          <ul className="people-list" data-testid="people-list">
            {people.map((p) => (
              <li key={p.id} data-testid={`person-${p.id}`}>
                {p.name}
              </li>
            ))}
          </ul>
          <form className="inline-form" data-testid="add-person-form" onSubmit={handleAddPerson}>
            <input
              type="text"
              placeholder="Add a person"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              data-testid="person-name-input"
            />
            <button type="submit">Add</button>
          </form>

          <h2>Add an expense</h2>
          <form className="stacked-form" data-testid="add-expense-form" onSubmit={handleAddExpense}>
            <label>
              Description
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                data-testid="expense-description-input"
              />
            </label>
            <label>
              Amount
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                data-testid="expense-amount-input"
              />
            </label>
            <label>
              Paid by
              <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} data-testid="expense-paid-by-select">
                <option value="">Choose a person</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="participants">
              <legend>Split among</legend>
              {people.map((p) => (
                <label key={p.id} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={participants.includes(p.id)}
                    onChange={() => toggleParticipant(p.id)}
                    data-testid={`participant-${p.id}`}
                  />
                  {p.name}
                </label>
              ))}
            </fieldset>
            <button type="submit">Add expense</button>
          </form>

          <h2>Settle up</h2>
          <form className="inline-form" data-testid="settle-form" onSubmit={handleSettle}>
            <select value={settleFrom} onChange={(e) => setSettleFrom(e.target.value)} data-testid="settle-from-select">
              <option value="">From</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select value={settleTo} onChange={(e) => setSettleTo(e.target.value)} data-testid="settle-to-select">
              <option value="">To</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Amount"
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              data-testid="settle-amount-input"
            />
            <button type="submit">Settle</button>
          </form>
        </section>

        <section className="panel">
          <h2>Balances</h2>
          <ul className="balances-list" data-testid="balances-panel">
            {balances.map((b) => (
              <BalanceLine key={b.person_id} balance={b} />
            ))}
          </ul>

          <h2>Expense history</h2>
          <ul className="expense-list" data-testid="expense-list">
            {expenses
              .slice()
              .reverse()
              .map((expense) => {
                const payer = people.find((p) => p.id === expense.paid_by);
                return (
                  <li key={expense.id} className="expense-item" data-testid={`expense-item-${expense.id}`}>
                    <div className="expense-item__row">
                      <span className="expense-item__description">{expense.description}</span>
                      <span className="expense-item__amount">{formatMoney(expense.amount_cents)}</span>
                    </div>
                    <div className="expense-item__meta">paid by {payer ? payer.name : 'someone removed'}</div>
                  </li>
                );
              })}
          </ul>
        </section>
      </div>
    </div>
  );
}
