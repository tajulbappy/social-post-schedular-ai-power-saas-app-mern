<!-- coderabbit-ai-generated:v1 -->

# Server configuration

- Set a non-empty `JWT_SECRET` before starting the server. Keep the existing secret to preserve tokens signed with it. Tokens signed with the old fallback require users to sign in again.
- Set `APP_URL` to the frontend origin (for example, `https://app.example.com`). OAuth redirects to `/accounts` on that origin. If a request sends an Origin header, it must match the configured origin.

## Before deploying the unique account index

Pause account sync writes and back up the database. Inspect duplicate Zernio IDs in `mongosh`:

```javascript
db.accounts.aggregate([
  { $match: { zernioAccountId: { $exists: true } } },
  { $group: { _id: "$zernioAccountId", count: { $sum: 1 }, owners: { $addToSet: "$user" } } },
  { $match: { count: { $gt: 1 } } }
]);
```

For each duplicate ID, confirm the correct owner, preserve the canonical account and any references to it, then remove the redundant records. For records without a Zernio account, unset explicit null IDs so the sparse index can skip them. If multiple users share a legacy Zernio profile, verify ownership and clear the incorrect mappings before allowing those users to reconnect.

The server waits for Mongoose to initialize the Account index before accepting traffic. If indexes are managed outside Mongoose, create the equivalent index before resuming writes:

```javascript
db.accounts.createIndex({ zernioAccountId: 1 }, { unique: true, sparse: true });
```
