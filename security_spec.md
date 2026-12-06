# Firestore Security Specification & Adversarial TDD Spec

## Data Invariants
1. **User Ownership**: A user can only read, write, update, or delete documents located under their own `/users/{userId}/` subtree. Cross-user modification or reading is completely blocked.
2. **Strict Schema Constraints**: No shadow fields or unverified properties of arbitrary size are allowed (e.g. `isVerified: true` or custom roles).
3. **Immutability of Key Metadata**: Fields such as `id`, `userId`, and `createdAt` must never be changed after document creation.
4. **Valid Timestamps**: All update and creation timestamps must be validated against `request.time` to prevent client time manipulation.
5. **No Anonymous/Unverified Writing**: Only authenticated and verified Google users can modify documents.

## The Dirty Dozen Payloads

### Bookmark Collection Rules
1. **Bookmark Spoofing Payload**: Try to create a bookmark in user Alice`s dashboard with `userId: "bob"`. (Blocked by matching incoming `userId` with `request.auth.uid`).
2. **Bookmark Rogue Tag Bloat**: Try to create a bookmark containing 5,000 rogue tags. (Blocked by list size validation `<= 50`).
3. **Bookmark Shadow Update (Ghost Fields)**: Try to update a bookmark with an additional field `adminApproved: true`. (Blocked by strict `affectedKeys().hasOnly()` during updates).
4. **Bookmark Timestamp Hijack**: Try to set a custom future/past `createdAt` on bookmark creation. (Blocked by `incoming().createdAt == request.time`).

### Email Card Rules
5. **Email Card Unauthorized Read**: User Eve attempts to read user Bob`s email contact directory at `/users/bob/emails/some-domain`. (Blocked by path authentication match).
6. **Email Disposable State Escalation**: Attempting to bypass disposable detection by sending `isDisposable: false` on an unverified spam domain. (Verified on creation via validation rule, blocked on update by preventing direct mutability on verification flags).
7. **Email Notes Overflow Attack**: Attempting to inject a 10MB string into the notes field. (Blocked by `incoming().notes.size() <= 2000`).

### Folders and Tags
8. **Folder Path Poisoning**: Attempting to create a folder with `parentId` pointing to a non-existent or malicious path pattern. (Blocked by ID path validation helpers).
9. **Folder Type Mutation**: Attempting to alter a folder's `type` (e.g., from `bookmark` to `email`) after creation. (Blocked by field immutability constraints).
10. **Tag Color Poisoning**: Injecting raw HTML or scripts in the `color` attribute of a tag. (Blocked by strict string regex validation or whitelisting rules).

### Chat Logic & Prompts
11. **Chat Log History Corruption**: Trying to bulk overwrite another user's `ChatMessage` lines or inject assistant-role content pretending to be the user. (Blocked by `userId` checks and role field rules).
12. **Prompts Title Abuse**: Trying to upload a prompt with no Arabic/English title or oversized content fields. (Blocked by length and string shape checks).

### API Tokens & Keys Vault
13. **Cross-User Token Exfiltration**: Any unauthenticated or non-owner read/list/write attempt on `/users/{userId}/tokens/{tokenId}` is strictly denied (`isOwner(userId)` + `isUserVerified()`).
14. **Oversized or Unverified Provider Token Injection**: Rejected via strict `hasAll`/`hasOnly` keys, provider/environment enum allowlists, immutable `id`/`userId`/`createdAt`, and bounded string sizes.

---

## Zero-Trust Verification Checklist
- **Identity Integrity Check**: Passed. Users are strictly bound to `/users/$(request.auth.uid)`.
- **Update-Gap Shield**: Passed. Every update is bound to specific fields using `hasAll`/`hasOnly` and immutability pattern.
- **Token Vault Isolation**: Passed. `/users/{userId}/tokens/{tokenId}` requires owner + verified email for all reads and writes.
