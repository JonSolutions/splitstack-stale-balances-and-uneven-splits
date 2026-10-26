# Balances won't update, and settling up makes what I owe worse

I split expenses with my friends Bob and Carol using SplitStack. Last night I paid for a $10.00 lunch and added it split three ways between the three of us. It showed up in the expense history right away, but the balances panel still showed all three of us at $0.00 — it didn't change until I reloaded the page.

Once it finally updated, the numbers still weren't right either. My balance, Bob's, and Carol's are supposed to net out to exactly $0.00 as a group — whatever I'm owed should exactly match what the other two owe between them. Instead, adding up all three balances came to $0.01, like a stray penny had come from nowhere.

Then Bob tried to settle up the $3.33 he owed me. Instead of his balance moving to $0.00, it got worse — it moved further into the negative, like paying me back counted against him instead of for him.

What I expect instead:

- The balances panel should update the moment an expense is added, without needing to reload the page.
- However many people are splitting an expense, and whether or not the amount divides evenly between them, their balances should always net out to exactly $0.00 as a group once the expense is included — never a stray cent left over.
- When someone settles up an amount they owe, their own balance should move toward zero by exactly what they paid, and the person who received the payment should see their balance move down by that same amount.

The screenshots below show what I'm seeing right now — balances stuck at $0.00 right after adding the expense, and a cent off once they do update — next to what it should look like once this is fixed, where the balances update immediately and always net out to zero.

<img src="/app/problem_assets/broken.png" alt="balances stuck at zero, then off by a cent after reloading" width="900" />

<img src="/app/problem_assets/target.png" alt="balances update immediately and net out to zero" width="900" />
