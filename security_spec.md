# Security Specification - Chubuk Numerologist

## Data Invariants
1. A **User** profile must exist for every authenticated user, keyed by their UID.
2. An **Admin** is a user whose UID exists in the `/admins` collection.
3. A **Calculation** MUST belong to a specific user and contain a valid `userId` field matching the owner's UID.
4. **Feedback** can only be created by signed-in users.
5. Users can only read/write their own data in `users/{uid}/ calculations`.

## The "Dirty Dozen" Payloads (Calculations)

| Payload ID | Description | Target Path | Payload | Expected Result |
|------------|-------------|-------------|---------|-----------------|
| P1 | Unauthorized Create | `users/otherUID/calculations/calc1` | `{ "userId": "myUID", ... }` | DENIED |
| P2 | Identity Spoofing | `users/myUID/calculations/calc1` | `{ "userId": "otherUID", ... }` | DENIED |
| P3 | Shadow Field Inject | `users/myUID/calculations/calc1` | `{ "id": "123", "userId": "myUID", "timestamp": 123, "isAdmin": true }` | DENIED |
| P4 | Type Poisoning | `users/myUID/calculations/calc1` | `{ "id": "123", "userId": "myUID", "timestamp": "invalid" }` | DENIED |
| P5 | Size Attack | `users/myUID/calculations/calc1` | `{ "id": "VERY_LONG_ID...", ... }` | DENIED |
| P6 | PII Leak (List) | `users/otherUID/calculations` | `N/A (Query)` | DENIED |
| P7 | PII Leak (Get) | `users/otherUID/calculations/calc1` | `N/A (Read)` | DENIED |
| P8 | State Shortcut | `users/myUID/calculations/calc1` | `{ "userId": "myUID", "status": "completed" }` (without proper transition) | DENIED |
| P9 | Orphaned Record | `users/nonExistent/calculations/calc1` | `{ "userId": "nonExistent" }` | DENIED |
| P10 | Resource Exhaustion| `users/myUID/calculations/poison` | `{ "data": "1MB_STRING..." }` | DENIED |
| P11 | External Update | `users/myUID/calculations/calc1` | (Updating someone else's calc via collection group) | DENIED |
| P12 | Admin Escalation | `users/myUID` | `update: { isAdmin: true }` | DENIED |

## Test Runner Plan
- Implement `firestore.rules.test.ts` to verify these payloads using the Firebase Rules Unit Testing library.
