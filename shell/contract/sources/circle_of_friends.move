module my_addr::circle_of_friends {
    use std::signer;
    use std::vector;

    use aptos_framework::event;


    const MAX_FRIENDS: u64 = 50;

    struct Circle has key {
        friends: vector<address>,
        pending_requests: vector<address>,
    }

    #[event]
    struct FriendAddedEvent has drop, store {
        user_1: address,
        user_2: address,
    }

    /// Gọi hàm này sau khi tạo UserProfile để mở khóa tính năng kết bạn
    public entry fun init_circle(account: &signer) {
        let addr = signer::address_of(account);
        assert!(!exists<Circle>(addr), 999);
        
        move_to(account, Circle {
            friends: vector::empty(),
            pending_requests: vector::empty(),
        });
    }

    /// Package-visible version for use by user_profile::register
    public(package) fun init_circle_internal(account: &signer) {
        let addr = signer::address_of(account);
        if (!exists<Circle>(addr)) {
            move_to(account, Circle {
                friends: vector::empty(),
                pending_requests: vector::empty(),
            });
        };
    }

    //Gửi yêu cầu kết bạn 
    public entry fun send_request(user: &signer, receiver_addr: address) {
        let sender_addr  = signer::address_of(user);
        
        assert!(exists<Circle>(sender_addr), 999);
        assert!(exists<Circle>(receiver_addr), 999);

        let receiver_circle = borrow_global_mut<Circle>(receiver_addr);

        assert!(!receiver_circle.friends.contains(&sender_addr), 999);
        assert!(!receiver_circle.pending_requests.contains(&sender_addr), 999);

        receiver_circle.pending_requests.push_back(sender_addr);
    }

    //Chấp nhận lời mời kết bạn 
    public entry fun accept_request(user: &signer, requester_addr: address) {
        let user_addr = signer::address_of(user);

        let my_circle = borrow_global_mut<Circle>(user_addr);

        let (is_req_exists, req_index) = my_circle.pending_requests.index_of(&requester_addr);
        assert!(is_req_exists, 999);

        assert!(my_circle.friends.length() < MAX_FRIENDS, 999);

        my_circle.pending_requests.remove(req_index);

        my_circle.friends.push_back(requester_addr);

        let requester_circle = borrow_global_mut<Circle>(requester_addr);

        requester_circle.friends.push_back(user_addr);

        event::emit(FriendAddedEvent {
            user_1: user_addr,
            user_2: requester_addr,
        });
    }

    // --- VIEW FUNCTIONS CHO FRONTEND ---
    #[view]
    public fun get_friends(user_addr: address): vector<address> acquires Circle {
        assert!(exists<Circle>(user_addr), 999);
        borrow_global<Circle>(user_addr).friends
    }

    #[view]
    public fun get_pending_requests(user_addr: address): vector<address> acquires Circle {
        assert!(exists<Circle>(user_addr), 999);
        borrow_global<Circle>(user_addr).pending_requests
    }

}