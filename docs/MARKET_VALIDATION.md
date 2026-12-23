# AXIOM market-validation note

**Status:** desk research only; no customer interviews, pilots, paying users, or partnerships have been reported. Checked 2026-12-23.

## Position

AXIOM is a governance and accountability layer for AI-agent financial decisions. Payment infrastructure enables an agent to pay; AXIOM records the proposed decision, governing policy, human authorization, and verifiable commitment evidence around a decision. AXIOM does not execute payments and has no x402 or MPP integration.

The positioning is adjacent to Stellar's agentic payment ecosystem. Rise In's Full Orbit program describes x402 and MPP as live mainnet payment protocols and invites projects across agent payments and other Stellar capabilities. This is ecosystem context, not evidence of demand for AXIOM ([Rise In program](https://www.risein.com/programs/stellar-hacks-full-orbit)).

## Target user profiles and problems to test

| Target profile | Problem hypothesis to validate |
|---|---|
| Fintech engineering teams | Agent payment proposals may need policy checks, human review, durable traces, and a way to inspect the record after an incident. |
| AI-agent platform builders | Integrators may need workspace and credential boundaries plus an auditable decision API that does not require their agents to custody keys. |
| Treasury and finance operations | Operators may need to distinguish proposals, approvals, denials, and external payment outcomes when reviewing agent activity. |
| Compliance and audit teams | Reviewers may need immutable decision history and independently checkable evidence references, while understanding what a hash does and does not prove. |

These are hypotheses, not validated customer requirements. AXIOM has not demonstrated financial transfer execution, regulated compliance certification, or truth validation for supplied evidence.

## Existing alternatives to compare in interviews

- Application logs and custom audit tables inside the agent platform.
- Human approval queues and role controls in treasury/payment operations software.
- Workflow engines and policy-as-code systems that enforce rules before downstream actions.
- Payment provider or wallet transaction histories, which record settlement activity but may not preserve the full proposal, policy version, and human decision context.
- General-purpose append-only logs, signed records, or on-chain hashes, which can establish integrity properties without independently establishing the truth of source information.

This is a category-level comparison, not a claim that AXIOM has completed a competitor feature-by-feature assessment. Specific alternatives and buying criteria should be named only after interviews establish the relevant workflow.

## Differentiation to test

AXIOM combines workspace isolation, versioned policy evaluation, human authorization/rejection, append-only lifecycle history, protected evidence references, salted commitments, durable outbox recovery, and a Soroban Testnet anchor in a browser-based workflow. The intended distinction is a governance record around an agent-proposed financial action, rather than an agent payment rail. Whether teams value this combination enough to adopt it is unvalidated.

## Interview questions

1. Which agent-proposed actions could move or allocate funds in your current or planned systems?
2. What records must be available to explain why an action was allowed, denied, or approved?
3. Who owns policy changes and human escalation, and how are policy versions tied to past decisions?
4. What evidence is retained today, and what must remain private?
5. How do you investigate a retry, uncertain external result, or duplicate submission?
6. What would an auditor need to verify independently, and what would a hash not establish for your team?
7. Which existing system already solves enough of this problem? What would make replacement or integration worthwhile?
8. What controls, certifications, integrations, and operational guarantees would be prerequisites for a pilot?
9. Would you prefer a governance API, a standalone browser console, or an extension to an existing platform? Why?
10. What would make this problem urgent, and who controls its budget?

## Feedback log

No real user interview feedback has been collected or provided for this note. Update this section only with attributable, permissioned feedback and date; do not infer validation from hackathon interest, website activity, or synthetic demo use.
