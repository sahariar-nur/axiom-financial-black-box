// Published synthetic test vector. Its timestamps are fixture values, never live records.
export const canonicalRecord = "{\"agentId\":\"40000000-0000-4000-8000-000000000001\",\"authorization\":{\"authorizedAmountMinor\":\"250\",\"humanAuthorizedAt\":null,\"humanAuthorizedBy\":null,\"humanDecision\":null,\"humanReason\":null,\"status\":\"policy_allowed\"},\"decisionId\":\"60000000-0000-4000-8000-000000000001\",\"history\":[],\"policy\":{\"criteria\":{\"allowedCategories\":[\"purchase\"],\"allowedCurrencies\":[\"USD\"],\"maxAmountMinor\":\"1000\",\"reviewThresholdMinor\":null},\"evaluatedAt\":\"2026-12-18T00:01:00.000Z\",\"evaluatorVersion\":\"axiom-policy-evaluator/1\",\"limitComparisons\":{\"actionCategoryAllowed\":true,\"currencyAllowed\":true,\"humanReviewRequired\":false,\"maximumAmountMinor\":\"1000\",\"requestedAmountMinor\":\"250\",\"reviewThresholdMinor\":null,\"withinMaximum\":true},\"name\":\"Default\",\"outcome\":\"policy_allowed\",\"reasonCodes\":[\"WITHIN_POLICY_LIMITS\"],\"version\":1,\"versionId\":\"50000000-0000-4000-8000-000000000001\"},\"recordVersion\":1,\"request\":{\"actionCategory\":\"purchase\",\"amountMinor\":\"250\",\"currency\":\"USD\",\"evidence\":[],\"metadata\":{\"a\":1,\"z\":\"last\"},\"purpose\":\"café\"},\"submission\":{\"agentId\":null,\"createdAt\":\"2026-12-18T00:00:00.000Z\",\"source\":\"human\",\"userId\":\"10000000-0000-4000-8000-000000000001\"},\"workspaceId\":\"20000000-0000-4000-8000-000000000001\"}";
export const validBundle = () => ({
  format: "axiom-proof-bundle-v1",
  protocolVersion: "axiom-decision-commitment-v1",
  canonicalization: "RFC8785-JCS",
  hashAlgorithm: "SHA-256",
  domainSeparator: "AXIOM:DECISION-COMMITMENT:v1",
  recordVersion: 1,
  commitment: "519a7684d8a482d0b44b94ea060dd5c8d90467dcd2a367ecf2c3f85f4f897510",
  saltBase64Url: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8",
  canonicalRecord,
});
