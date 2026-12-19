# ArthaTrace encryption architecture

F14 implementation guide · Local preview for synthetic statements · Security review pending

ArthaTrace has no login server, signup, master password or remote recovery service. **Private Session** keeps the ledger in memory. **Encrypted vault** saves approved changes to IndexedDB under the current browser profile and origin. Changing the port, host or browser profile changes which database is visible. Vault creation is currently limited to secure loopback contexts with Web Crypto, IndexedDB and BroadcastChannel.

## Where the keys live

Each vault gets 32 independent random bytes from the browser. This data encryption key (DEK) encrypts the workspace. A key encryption key (KEK) derived from your passphrase protects the DEK. The encrypted DEK is called the wrapped key.

```mermaid
flowchart TB
  subgraph RAM["Browser memory"]
    P["Vault passphrase"] --> K["PBKDF2-HMAC-SHA-256<br/>600,000 iterations"]
    S["Random 16-byte salt"] --> K
    K --> W["AES-256-GCM wrapping key"]
    R["Random 32-byte DEK"] --> E["Encrypt the DEK"]
    W --> E
    R --> D["Non-extractable CryptoKey"]
    D --> A["Encrypt workspace snapshot"]
    T["Approved ledger and settings"] --> A
  end
  subgraph DB["IndexedDB · ArthaTraceVaults"]
    V["vaults · wrappedKey, wrapIV, salt,<br/>iterations, IDs, revision, version"]
    B["records · ciphertext, IV,<br/>IDs and version"]
  end
  S --> V
  E --> V
  A --> B
```

The app does not persist the passphrase, raw DEK or KEK. After importing the DEK as a non-extractable CryptoKey, the implementation overwrites the temporary byte array. JavaScript cannot guarantee physical memory erasure. A non-extractable key can still be used by code that controls the unlocked application.

## Create, unlock, save and lock

```mermaid
sequenceDiagram
  actor User
  participant App as Browser
  participant Crypto as Web Crypto
  participant DB as IndexedDB
  User->>App: Select vault and enter passphrase
  App->>DB: Read metadata by opaque ID
  DB-->>App: Salt, work factor and wrapped key
  App->>Crypto: Derive KEK and authenticate wrapped DEK
  alt Wrong passphrase or invalid key envelope
    Crypto-->>App: Reject unlock without writing
  else Authenticated key
    App->>DB: Read encrypted snapshot
    App->>Crypto: Authenticate and decrypt with DEK
    App->>App: Validate schema, references and revision
    User->>App: Approve a change
    App->>Crypto: Encrypt new snapshot with a fresh IV
    App->>DB: Compare prior records and atomically update both stores
    DB-->>App: Commit or abort
    App->>App: Publish new state only on success
    User->>App: Lock
    App->>App: Clear session, drop key reference and notify other tabs
  end
```

- **Create vault** generates fresh identifiers, salt and keys, then writes a new snapshot. Each vault is independent, even if passphrases coincide.
- **Unlock vault** checks authenticated encryption and validates the workspace before exposing it. Passphrases are 12–256 characters. Prefer a long, unique passphrase. A copied database permits offline guesses.
- **Save** rewrites one encrypted snapshot per vault. The workspace includes account aliases, posted transactions, import evidence, fingerprints, saved vault layouts and any stored feedback or model data. Original PDFs, preview text and temporary layouts are omitted. Temporary mode’s optional device layouts live separately in ArthaTraceFormats and are unencrypted.
- **Lock** runs manually, on navigation or reload, or after ten minutes idle. BroadcastChannel requests a lock in other open tabs of the same vault. An older tab cannot overwrite a newer snapshot. Reopen after a stale-write error.

Every encryption uses a fresh random 96-bit IV. AES-GCM authenticates the encrypted bytes and additional context. Key wrapping binds the purpose, version, vault ID, record ID, salt and iteration count. Snapshot encryption additionally binds the revision. Metadata and ciphertext are compared inside one Dexie write transaction. A failed write leaves the previous committed state intact. Unsupported formats are rejected. A full rollback of both stores to a prior valid copy cannot be detected without an independent trusted checkpoint.

## Export, restore and delete

```mermaid
flowchart LR
  A["Unlocked vault A"] --> S["Committed snapshot"]
  B["Separate backup passphrase<br/>and fresh salt"] --> K["PBKDF2-derived backup key"]
  K --> E["AES-256-GCM<br/>fresh IV"]
  S --> E
  E --> F["Downloaded .arthatrace file"]
  F --> C["Check format and size<br/>authenticate and validate"]
  P["Backup passphrase"] --> C
  C -->|Valid| N["Create vault B with new<br/>passphrase, salt and DEK"]
  C -->|Invalid| X["Stop without replacing a vault"]
```

1. **Export encrypted backup** downloads a point-in-time snapshot under a separate passphrase. The backup key directly encrypts the snapshot. The authenticated header includes file type, version, random ID, iteration count and salt. Store the file and password separately. Later changes require another export.
2. **Restore backup** accepts the file, backup passphrase and a new vault passphrase. It checks the version and fixed work factor before costly derivation, authenticates the payload and validates its structure. It creates an independent vault without replacing an existing one. The original vault passphrase is unnecessary. Snapshot plaintext is capped at 32 MiB and backup files at 48 MiB.
3. **Delete vault** works from the locked picker even if you forgot the passphrase. Confirm the vault identifier. The app broadcasts a lock, removes that vault’s ciphertext and metadata in one transaction, reopens the database and checks absence. Other vaults, exported files, original PDFs and independent device settings remain. This is application-level deletion with no forensic erasure guarantee.

## Security boundaries

Someone reading GitHub sees the implementation. Keys originate on the device. Inspecting locked storage exposes IDs, versions, work factor, salt, IVs, revisions, ciphertext sizes and vault count. A compromised deployment, extension, browser or device can capture secrets while you use the app. Anyone with access to the browser profile can delete its storage. Clearing site data or eviction can destroy a vault. Without a usable vault or backup and its corresponding passphrase, the data cannot be recovered.

## Code and verification

| Component | Implementation |
|---|---|
| Key derivation, authenticated encryption and backup validation | [protection.ts](../src/adapters/storage/protection.ts) |
| IndexedDB, revision checks and tab locks | [vault.ts](../src/adapters/storage/vault.ts) |
| Atomic workspace mutations | [memory.ts](../src/adapters/storage/memory.ts) |
| Create, unlock, restore and delete | [VaultPage.tsx](../src/app/VaultPage.tsx) |
| Download and object URL cleanup | [Backup.tsx](../src/app/Backup.tsx) |
| Failure and recovery checks | [Unit tests](../tests/protection.test.ts) and [Chromium tests](../e2e/vault.spec.ts) |

See [evidence](evidence.md) for test results and release limits. Diagrams use Mermaid and render in GitHub Markdown.
