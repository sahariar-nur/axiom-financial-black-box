#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN, Env,
};

const INSTANCE_TTL_THRESHOLD: u32 = 100;
const INSTANCE_TTL_EXTEND_TO: u32 = 6_312_000;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum ApprovalStatus {
    Submitted,
    UnderReview,
    Allowed,
    Rejected,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ApprovalRequest {
    pub commitment: BytesN<32>,
    pub requester: Address,
    pub reviewer: Address,
    pub approver: Address,
    pub status: ApprovalStatus,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ApprovalRoles {
    pub requester: Address,
    pub reviewer: Address,
    pub approver: Address,
}

#[contractevent(topics = ["AXIOM", "human_approval"], data_format = "single-value")]
pub struct ApprovalEvent {
    #[topic]
    pub request_id: BytesN<32>,
    #[topic]
    pub status: ApprovalStatus,
    pub commitment: BytesN<32>,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Roles,
    Request(BytesN<32>),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ApprovalError {
    RolesAlreadyInitialized = 1,
    DistinctRolesRequired = 2,
    InvalidRequestId = 3,
    InvalidCommitment = 4,
    DuplicateRequest = 5,
    RequestNotFound = 6,
    InvalidTransition = 7,
}

#[contract]
pub struct HumanApprovalGate;

fn is_zero(value: &BytesN<32>) -> bool {
    value.to_array() == [0u8; 32]
}

fn extend_request_ttl(e: &Env, key: &DataKey) {
    e.storage()
        .persistent()
        .extend_ttl(key, INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);
}

#[contractimpl]
impl HumanApprovalGate {
    /// Configure immutable workflow roles. No private decision material is stored.
    pub fn __constructor(
        e: Env,
        requester: Address,
        reviewer: Address,
        approver: Address,
    ) -> Result<(), ApprovalError> {
        if requester == reviewer || requester == approver || reviewer == approver {
            return Err(ApprovalError::DistinctRolesRequired);
        }
        let key = DataKey::Roles;
        if e.storage().instance().has(&key) {
            return Err(ApprovalError::RolesAlreadyInitialized);
        }
        e.storage().instance().set(
            &key,
            &ApprovalRoles {
                requester,
                reviewer,
                approver,
            },
        );
        Ok(())
    }

    pub fn roles(e: Env) -> Result<ApprovalRoles, ApprovalError> {
        e.storage()
            .instance()
            .get(&DataKey::Roles)
            .ok_or(ApprovalError::RolesAlreadyInitialized)
    }

    pub fn submit(
        e: Env,
        request_id: BytesN<32>,
        commitment: BytesN<32>,
    ) -> Result<(), ApprovalError> {
        if is_zero(&request_id) {
            return Err(ApprovalError::InvalidRequestId);
        }
        if is_zero(&commitment) {
            return Err(ApprovalError::InvalidCommitment);
        }
        let roles = Self::roles(e.clone())?;
        roles.requester.require_auth();
        let key = DataKey::Request(request_id.clone());
        if e.storage().persistent().has(&key) {
            return Err(ApprovalError::DuplicateRequest);
        }
        e.storage().persistent().set(
            &key,
            &ApprovalRequest {
                commitment: commitment.clone(),
                requester: roles.requester,
                reviewer: roles.reviewer,
                approver: roles.approver,
                status: ApprovalStatus::Submitted,
            },
        );
        extend_request_ttl(&e, &key);
        ApprovalEvent {
            request_id,
            status: ApprovalStatus::Submitted,
            commitment,
        }
        .publish(&e);
        Ok(())
    }

    pub fn review(e: Env, request_id: BytesN<32>) -> Result<(), ApprovalError> {
        Self::transition(&e, request_id, ApprovalStatus::UnderReview)
    }

    pub fn allow(e: Env, request_id: BytesN<32>) -> Result<(), ApprovalError> {
        Self::transition(&e, request_id, ApprovalStatus::Allowed)
    }

    pub fn reject(e: Env, request_id: BytesN<32>) -> Result<(), ApprovalError> {
        Self::transition(&e, request_id, ApprovalStatus::Rejected)
    }

    pub fn get_request(e: Env, request_id: BytesN<32>) -> Option<ApprovalRequest> {
        let key = DataKey::Request(request_id);
        let result = e.storage().persistent().get(&key);
        if result.is_some() {
            extend_request_ttl(&e, &key);
        }
        result
    }

    fn transition(
        e: &Env,
        request_id: BytesN<32>,
        next: ApprovalStatus,
    ) -> Result<(), ApprovalError> {
        let key = DataKey::Request(request_id.clone());
        let mut request: ApprovalRequest = e
            .storage()
            .persistent()
            .get(&key)
            .ok_or(ApprovalError::RequestNotFound)?;
        let roles = Self::roles(e.clone())?;
        match next {
            ApprovalStatus::UnderReview => {
                roles.reviewer.require_auth();
                if request.status != ApprovalStatus::Submitted {
                    return Err(ApprovalError::InvalidTransition);
                }
            }
            ApprovalStatus::Allowed | ApprovalStatus::Rejected => {
                roles.approver.require_auth();
                if request.status != ApprovalStatus::UnderReview {
                    return Err(ApprovalError::InvalidTransition);
                }
            }
            ApprovalStatus::Submitted => return Err(ApprovalError::InvalidTransition),
        }
        request.status = next.clone();
        e.storage().persistent().set(&key, &request);
        extend_request_ttl(e, &key);
        ApprovalEvent {
            request_id,
            status: next,
            commitment: request.commitment,
        }
        .publish(e);
        Ok(())
    }
}

#[cfg(test)]
mod test {
    use super::{ApprovalError, ApprovalStatus, HumanApprovalGate, HumanApprovalGateClient};
    use soroban_sdk::{testutils::Address as _, Address, BytesN, Env};

    fn setup() -> (Env, Address, Address, Address, Address) {
        let env = Env::default();
        let requester = Address::generate(&env);
        let reviewer = Address::generate(&env);
        let approver = Address::generate(&env);
        let id = env.register(HumanApprovalGate, (&requester, &reviewer, &approver));
        (env, id, requester, reviewer, approver)
    }

    fn value(env: &Env, byte: u8) -> BytesN<32> {
        BytesN::from_array(env, &[byte; 32])
    }

    #[test]
    fn requires_distinct_roles_and_authenticates_each_transition() {
        let (env, id, requester, reviewer, approver) = setup();
        let client = HumanApprovalGateClient::new(&env, &id);
        let id = value(&env, 1);
        let commitment = value(&env, 2);
        env.mock_all_auths();
        client.submit(&id, &commitment);
        assert_eq!(
            client.get_request(&id).unwrap().status,
            ApprovalStatus::Submitted
        );
        assert_eq!(
            client.try_allow(&id).unwrap_err().unwrap(),
            ApprovalError::InvalidTransition
        );
        client.review(&id);
        client.allow(&id);
        assert_eq!(
            client.try_reject(&id).unwrap_err().unwrap(),
            ApprovalError::InvalidTransition
        );
        let record = client.get_request(&id).unwrap();
        assert_eq!(record.status, ApprovalStatus::Allowed);
        assert_eq!(record.requester, requester);
        assert_eq!(record.reviewer, reviewer);
        assert_eq!(record.approver, approver);
    }

    #[test]
    fn rejects_duplicate_requests_and_terminal_replay() {
        let (env, id, _, _, _) = setup();
        let client = HumanApprovalGateClient::new(&env, &id);
        let id = value(&env, 3);
        let commitment = value(&env, 4);
        assert_eq!(
            client
                .try_submit(&value(&env, 0), &commitment)
                .unwrap_err()
                .unwrap(),
            ApprovalError::InvalidRequestId
        );
        assert_eq!(
            client
                .try_submit(&id, &value(&env, 0))
                .unwrap_err()
                .unwrap(),
            ApprovalError::InvalidCommitment
        );
        env.mock_all_auths();
        client.submit(&id, &commitment);
        assert_eq!(
            client.try_submit(&id, &commitment).unwrap_err().unwrap(),
            ApprovalError::DuplicateRequest
        );
        assert_eq!(
            client.try_allow(&id).unwrap_err().unwrap(),
            ApprovalError::InvalidTransition
        );
        client.review(&id);
        assert_eq!(
            client.try_review(&id).unwrap_err().unwrap(),
            ApprovalError::InvalidTransition
        );
        client.reject(&id);
        assert_eq!(
            client.get_request(&id).unwrap().status,
            ApprovalStatus::Rejected
        );
        assert_eq!(
            client.try_allow(&id).unwrap_err().unwrap(),
            ApprovalError::InvalidTransition
        );
    }

    #[test]
    fn missing_auth_is_rejected_by_host() {
        let (env, id, _, _, _) = setup();
        let client = HumanApprovalGateClient::new(&env, &id);
        let id = value(&env, 5);
        let commitment = value(&env, 6);
        let result = client.try_submit(&id, &commitment);
        assert!(result.is_err());
    }
}
