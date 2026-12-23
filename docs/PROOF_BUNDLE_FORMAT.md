# AXIOM Proof Bundle Format v1

## Purpose

The proof bundle is a private, locally supplied export used to recompute an AXIOM decision commitment. It is not a public blockchain payload and it does not prove that the underlying decision, authorization, evidence, or financial claim was truthful.

The current bundle is intentionally limited to cryptographic and structural verification. It does not contain authoritative Stellar transaction history.

## Exact JSON schema

The top-level object must contain exactly these fields:

| Field | Type | Rule |
|---|---|---|
| format | string | `axiom-proof-bundle-v1` |
| protocolVersion | string | `axiom-decision-commitment-v1` |
| canonicalization | string | `RFC8785-JCS` |
| hashAlgorithm | string | `SHA-256` |
| domainSeparator | string | `AXIOM:DECISION-COMMITMENT:v1` |
| recordVersion | integer | `1` |
| commitment | string | Lowercase hexadecimal, exactly 64 characters |
| saltBase64Url | string | Unpadded base64url encoding of exactly 32 bytes |
| canonicalRecord | string | UTF-8 RFC 8785 JCS record, bounded to 192 KiB |

Unknown top-level fields are rejected. Duplicate JSON object fields are rejected.

## Canonical record

The canonical record contains exactly the finalized decision snapshot fields:

- `recordVersion`
- `decisionId`
- `workspaceId`
- `agentId`
- `submission`
- `request`
- `policy`
- `authorization`
- `history`

Nested object fields are allowlisted and unexpected fields are rejected. IDs, dates, amount strings, currency, action categories, evidence references, policy criteria, authorization metadata, and history event fields are validated against the existing approved production constraints. Metadata is limited to the approved primitive key/value form. Canonical record nesting is bounded at 32 levels; deeper input is rejected before recursive descent.

The submitted canonical JSON is parsed and independently canonicalized. The verifier requires the recomputed canonical bytes to match the submitted `canonicalRecord` exactly.

## Commitment construction

The independent verifier computes:

`SHA-256(UTF-8(domainSeparator) || 0x00 || salt32 || UTF-8(canonicalRecord))`

The digest is compared with the supplied 32-byte commitment using a constant-time comparison after encoding validation.

## Privacy

The salt and canonical record are private proof material. They must remain off public chains, ordinary APIs, logs, and frontend bundles. Anyone holding both can recompute the commitment and inspect the snapshot, so exports must be handled as sensitive data.

## Stellar boundary

The current v1 bundle has no authoritative transaction response, ledger proof, or event payload. The verifier therefore reports chain evidence as unavailable. It never labels claimed contract or transaction metadata as independently chain-verified.

A future bundle extension may add a separately specified anchor-evidence section. That extension requires a new format version and independent review.

## Persisted representation compatibility

The verifier checks the representation that AXIOM persists; it does not silently normalize a supplied snapshot before recomputing its commitment. Request `purpose`, evidence `label`, policy `name`, and human authorization `reason` must already equal the production NFC-normalized, trimmed form. Evidence `referenceKey` must already equal the production trimmed form. Control characters and unsupported values remain rejected.

Evidence and history records must satisfy the existing database-compatible identity rules. Each evidence record has exactly one of `createdByUserId` or `createdByAgentId`, and each history event has exactly one of `actorUserId` or `actorAgentId`. Evidence IDs and history event IDs must be unique within the snapshot. These checks preserve compatibility with the persisted record constraints without changing the v1 bundle format.
