export const anchor = {
  contractId: "CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3",
  transactionHash: "cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00",
  commitment: "5d01d24ca6dd87100fe29183727f054b90b5239dcce7457cf11954525771c907",
  ledger: 6402452, protocol: 1,
};

export const gateContract = "CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67";
export const gateFlows = [
  {
    requestId: "01".repeat(32), commitment: "11".repeat(32),
    events: [
      ["Submitted", 6415058, "9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0"],
      ["UnderReview", 6415061, "33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6"],
      ["Allowed", 6415062, "18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f"],
    ],
  },
  {
    requestId: "02".repeat(32), commitment: "22".repeat(32),
    events: [
      ["Submitted", 6415065, "829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11"],
      ["UnderReview", 6415066, "47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce"],
      ["Rejected", 6415067, "35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad"],
    ],
  },
] as const;
