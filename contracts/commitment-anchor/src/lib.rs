#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, BytesN, Env,
};

pub const PROTOCOL_VERSION: u32 = 1;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AnchorRecord {
    pub protocol_version: u32,
    pub ledger_sequence: u32,
    pub ledger_timestamp: u64,
}

#[contractevent(topics = ["AXIOM", "anchor"], data_format = "single-value")]
pub struct AnchorEvent {
    #[topic]
    pub protocol_version: u32,
    pub commitment: BytesN<32>,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Commitment(BytesN<32>),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AnchorError {
    InvalidCommitment = 1,
    UnsupportedProtocol = 2,
    DuplicateCommitment = 3,
}

#[contract]
pub struct CommitmentAnchor;

#[contractimpl]
impl CommitmentAnchor {
    /// Record one opaque AXIOM commitment. This method is permissionless,
    /// append-only, and stores no private decision data.
    pub fn anchor(
        e: Env,
        commitment: BytesN<32>,
        protocol_version: u32,
    ) -> Result<(), AnchorError> {
        if commitment == BytesN::from_array(&e, &[0u8; 32]) {
            return Err(AnchorError::InvalidCommitment);
        }
        if protocol_version != PROTOCOL_VERSION {
            return Err(AnchorError::UnsupportedProtocol);
        }

        let key = DataKey::Commitment(commitment.clone());
        if e.storage().persistent().has(&key) {
            return Err(AnchorError::DuplicateCommitment);
        }

        let record = AnchorRecord {
            protocol_version,
            ledger_sequence: e.ledger().sequence(),
            ledger_timestamp: e.ledger().timestamp(),
        };
        e.storage().persistent().set(&key, &record);
        AnchorEvent {
            protocol_version,
            commitment,
        }
        .publish(&e);
        Ok(())
    }

    pub fn get_anchor(e: Env, commitment: BytesN<32>) -> Option<AnchorRecord> {
        e.storage()
            .persistent()
            .get(&DataKey::Commitment(commitment))
    }
}

#[cfg(test)]
mod test {
    use super::{AnchorError, CommitmentAnchor, CommitmentAnchorClient, PROTOCOL_VERSION};
    use soroban_sdk::{
        symbol_short,
        testutils::{Events, Ledger},
        xdr::{ContractEventBody, ScVal},
        BytesN, Env, FromVal, IntoVal,
    };

    fn commitment(env: &Env, value: u8) -> BytesN<32> {
        BytesN::from_array(env, &[value; 32])
    }

    #[test]
    fn anchors_once_and_exposes_record() {
        let env = Env::default();
        let id = env.register(CommitmentAnchor, ());
        let client = CommitmentAnchorClient::new(&env, &id);
        let value = commitment(&env, 7);
        env.ledger().set_sequence_number(42);
        env.ledger().set_timestamp(1_700_000_000);

        client.anchor(&value, &PROTOCOL_VERSION);
        let all_events = env.events().all();
        let emitted = all_events.events();
        assert_eq!(emitted.len(), 1);
        assert!(emitted[0].contract_id.is_some());
        let body = match &emitted[0].body {
            ContractEventBody::V0(body) => body,
        };
        assert_eq!(body.topics.len(), 3);
        assert_eq!(body.topics[0], ScVal::from(&symbol_short!("AXIOM")));
        assert_eq!(body.topics[1], ScVal::from(&symbol_short!("anchor")));
        let protocol_val: soroban_sdk::Val = PROTOCOL_VERSION.into_val(&env);
        assert_eq!(body.topics[2], ScVal::from_val(&env, &protocol_val));
        assert_eq!(body.data, ScVal::from_val(&env, &value.to_val()));
        let record = client.get_anchor(&value).expect("record");
        assert_eq!(record.protocol_version, PROTOCOL_VERSION);
        assert_eq!(record.ledger_sequence, 42);
        assert_eq!(record.ledger_timestamp, 1_700_000_000);
    }

    #[test]
    fn rejects_zero_unsupported_and_duplicate() {
        let env = Env::default();
        let id = env.register(CommitmentAnchor, ());
        let client = CommitmentAnchorClient::new(&env, &id);
        let zero = commitment(&env, 0);
        assert_eq!(
            client
                .try_anchor(&zero, &PROTOCOL_VERSION)
                .unwrap_err()
                .unwrap(),
            AnchorError::InvalidCommitment
        );

        let value = commitment(&env, 8);
        assert_eq!(
            client.try_anchor(&value, &99).unwrap_err().unwrap(),
            AnchorError::UnsupportedProtocol
        );
        client.anchor(&value, &PROTOCOL_VERSION);
        assert_eq!(
            client
                .try_anchor(&value, &PROTOCOL_VERSION)
                .unwrap_err()
                .unwrap(),
            AnchorError::DuplicateCommitment
        );
    }
}
