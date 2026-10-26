const API_BASE = process.env.REACT_APP_API_BASE || '';

async function request(path, options) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data && data.error) || `Request to ${path} failed with ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export function getPeople() {
  return request('/api/people');
}

export function createPerson(name) {
  return request('/api/people', { method: 'POST', body: JSON.stringify({ name }) });
}

export function getExpenses() {
  return request('/api/expenses');
}

export function createExpense(payload) {
  return request('/api/expenses', { method: 'POST', body: JSON.stringify(payload) });
}

export function getBalances() {
  return request('/api/balances');
}

export function createSettlement(payload) {
  return request('/api/settlements', { method: 'POST', body: JSON.stringify(payload) });
}
