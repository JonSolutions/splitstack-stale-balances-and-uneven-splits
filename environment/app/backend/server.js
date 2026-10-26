const express = require('express');
const cors = require('cors');
const store = require('./store');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/people', (req, res) => {
  res.json(store.listPeople());
});

app.post('/api/people', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }
  const person = store.createPerson(name);
  res.status(201).json(person);
});

app.get('/api/expenses', (req, res) => {
  res.json(store.listExpenses());
});

app.post('/api/expenses', (req, res) => {
  const { description, amount_cents: amountCents, paid_by: paidBy, participant_ids: participantIds } = req.body;

  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  if (!cleanDescription) {
    return res.status(400).json({ error: 'description is required' });
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount_cents must be a positive integer' });
  }
  if (!store.findPerson(paidBy)) {
    return res.status(400).json({ error: 'paid_by must reference an existing person' });
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participant_ids must be a non-empty array' });
  }
  for (const id of participantIds) {
    if (!store.findPerson(id)) {
      return res.status(400).json({ error: `participant_ids contains unknown person ${id}` });
    }
  }

  const expense = store.createExpense({
    description: cleanDescription,
    amountCents,
    paidBy,
    participantIds
  });
  res.status(201).json(expense);
});

app.get('/api/balances', (req, res) => {
  res.json(store.computeBalances());
});

app.get('/api/settlements', (req, res) => {
  res.json(store.listSettlements());
});

app.post('/api/settlements', (req, res) => {
  const { from_person: fromPerson, to_person: toPerson, amount_cents: amountCents } = req.body;

  if (!store.findPerson(fromPerson)) {
    return res.status(400).json({ error: 'from_person must reference an existing person' });
  }
  if (!store.findPerson(toPerson)) {
    return res.status(400).json({ error: 'to_person must reference an existing person' });
  }
  if (fromPerson === toPerson) {
    return res.status(400).json({ error: 'from_person and to_person must be different' });
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return res.status(400).json({ error: 'amount_cents must be a positive integer' });
  }

  const settlement = store.createSettlement({ fromPersonId: fromPerson, toPersonId: toPerson, amountCents });
  res.status(201).json(settlement);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`SplitStack backend listening on port ${PORT}`);
});

module.exports = app;
