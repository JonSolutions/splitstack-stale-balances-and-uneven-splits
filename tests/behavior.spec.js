const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

const FIXTURE_PATH = '/logs/verifier/fixture.json';

const ARTIFACTS = process.env.ARTIFACTS_DIR || '/logs/artifacts';
try {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
} catch (e) {
  void e;
}

async function snap(page, name) {
  try {
    if (page && !page.isClosed()) {
      await page.screenshot({ path: path.join(ARTIFACTS, name), fullPage: true });
    }
  } catch (e) {
    void e;
  }
}

function writeJson(name, data) {
  try {
    fs.writeFileSync(path.join(ARTIFACTS, name), JSON.stringify(data, null, 2));
  } catch (e) {
    void e;
  }
}

function readFixture() {
  return JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
}

function uniqueId(tag) {
  return `qa.${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
}

function recordNetwork(page) {
  const events = [];
  page.on('response', (resp) => {
    events.push({
      method: resp.request().method(),
      url: resp.url(),
      status: resp.status()
    });
  });
  return events;
}

test('[F2P][D1] an equal split always adds up to the full expense amount, cent for cent', async ({ request }) => {
  const fixture = readFixture();
  const [alice, bob, carol] = fixture.people;

  // 1001 cents does not divide evenly by 3 -- this is exactly the case a
  // naive floor-division split silently loses a cent on.
  const amountCents = 1001;

  const balancesBeforeResp = await request.get(`${BACKEND}/api/balances`);
  expect(balancesBeforeResp.ok()).toBeTruthy();
  const balancesBefore = await balancesBeforeResp.json();
  const totalBefore = balancesBefore.reduce((sum, b) => sum + b.balance_cents, 0);

  const resp = await request.post(`${BACKEND}/api/expenses`, {
    data: {
      description: 'Grocery run (D1 check)',
      amount_cents: amountCents,
      paid_by: alice.id,
      participant_ids: [alice.id, bob.id, carol.id]
    }
  });
  expect(resp.ok(), 'creating the expense should succeed').toBeTruthy();
  const expense = await resp.json();
  writeJson('d1_expense.json', expense);

  const shareSum = (expense.shares || []).reduce((sum, s) => sum + s.share_cents, 0);
  expect(shareSum, 'the split shares must add up to the full expense amount').toBe(amountCents);

  const balancesAfterResp = await request.get(`${BACKEND}/api/balances`);
  const balancesAfter = await balancesAfterResp.json();
  writeJson('d1_balances_after.json', balancesAfter);
  const totalAfter = balancesAfter.reduce((sum, b) => sum + b.balance_cents, 0);

  expect(
    totalAfter - totalBefore,
    'adding an expense must not change the group total balance -- every cent paid must be assigned to someone\'s share'
  ).toBe(0);
});

test('[F2P][D2] settling up moves both balances toward zero by the settled amount', async ({ request }) => {
  const fixture = readFixture();
  const [alice, bob] = fixture.people;

  const beforeResp = await request.get(`${BACKEND}/api/balances`);
  const before = await beforeResp.json();
  const beforeMap = Object.fromEntries(before.map((b) => [b.person_id, b.balance_cents]));

  const amountCents = 150; // arbitrary, distinguishable from other tests' figures

  const resp = await request.post(`${BACKEND}/api/settlements`, {
    data: { from_person: bob.id, to_person: alice.id, amount_cents: amountCents }
  });
  expect(resp.ok(), 'creating the settlement should succeed').toBeTruthy();
  writeJson('d2_settlement.json', await resp.json());

  const afterResp = await request.get(`${BACKEND}/api/balances`);
  const after = await afterResp.json();
  writeJson('d2_balances_after.json', after);
  const afterMap = Object.fromEntries(after.map((b) => [b.person_id, b.balance_cents]));

  expect(
    afterMap[bob.id],
    'the person who paid the settlement should have their balance move up by the settled amount (they owe less / are owed more)'
  ).toBe(beforeMap[bob.id] + amountCents);
  expect(
    afterMap[alice.id],
    'the person who received the settlement should have their balance move down by the settled amount (they are owed less / owe more)'
  ).toBe(beforeMap[alice.id] - amountCents);
});

test('[F2P][D3] adding an expense updates the balances panel without a page reload', async ({ page }) => {
  const network = recordNetwork(page);
  try {
    await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });

    const fixture = readFixture();
    const [alice, bob] = fixture.people;

    const aliceRow = page.getByTestId(`balance-${alice.id}`);
    await expect(aliceRow, 'the balances panel should render for the seeded people').toBeVisible();
    const beforeText = await aliceRow.innerText();

    await page.getByTestId('expense-description-input').fill('Dinner (D3 check)');
    await page.getByTestId('expense-amount-input').fill('9.00');
    await page.getByTestId('expense-paid-by-select').selectOption(String(alice.id));
    await page.getByTestId(`participant-${alice.id}`).check();
    await page.getByTestId(`participant-${bob.id}`).check();
    await page.getByTestId('add-expense-form').locator('button[type="submit"]').click();

    await expect(
      aliceRow,
      'the balances panel must update immediately after adding an expense, without needing a page reload'
    ).not.toHaveText(beforeText, { timeout: 8000 });
  } finally {
    await snap(page, 'd3_final_page.png');
    writeJson('d3_network.json', network);
  }
});

test('[P2P] adding a new person appears in the people list and the payer dropdown', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('people-list')).toBeVisible();

  const uniqueName = uniqueId('person');
  await page.getByTestId('person-name-input').fill(uniqueName);
  await page.getByTestId('add-person-form').locator('button[type="submit"]').click();

  await expect(
    page.getByTestId('people-list'),
    'a newly added person should show up in the people list'
  ).toContainText(uniqueName);
  await expect(
    page.getByTestId('expense-paid-by-select'),
    'a newly added person should be selectable as who paid an expense'
  ).toContainText(uniqueName);
});

test('[P2P] the expense list shows a newly added expense with its description and amount', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const fixture = readFixture();
  const [alice, bob] = fixture.people;

  const uniqueDescription = uniqueId('expense');
  await page.getByTestId('expense-description-input').fill(uniqueDescription);
  await page.getByTestId('expense-amount-input').fill('5.00');
  await page.getByTestId('expense-paid-by-select').selectOption(String(alice.id));
  await page.getByTestId(`participant-${alice.id}`).check();
  await page.getByTestId(`participant-${bob.id}`).check();
  await page.getByTestId('add-expense-form').locator('button[type="submit"]').click();

  await expect(
    page.getByTestId('expense-list'),
    'the expense history should include the new expense description'
  ).toContainText(uniqueDescription);
  await expect(
    page.getByTestId('expense-list'),
    'the expense history should include the new expense amount'
  ).toContainText('$5.00');
});
