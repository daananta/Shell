module my_addr::user_module {
    use std::signer;
    use std::vector;
    use std::string::{Self, String};
    
    use aptos_framework::timestamp;
    use aptos_framework::event;


    struct UserProfile has key {
        username: String,
        avatar_blob_id: vector<u8>,
        created_at: u64,
    }

    #[event]
    struct ProfileCreatedEvent has drop, store {
        user_addr: address,
        username: String,
    }

    public entry fun create_profile(user: &signer, username: String, avatar_blob_id: vector<u8>) {
        let user_addr = signer::address_of(user);

        assert!(!exists<UserProfile>(user_addr), 999);

        let now = timestamp::now_microseconds();

        let profile = UserProfile {
            username,
            avatar_blob_id,
            created_at: now
        };

        move_to(user, profile);

        event::emit(ProfileCreatedEvent {
            user_addr,
            username,
        })
    }

    public entry fun update_avatar(user: &signer, new_avatar_blob_id: vector<u8>) {
        let user_addr = signer::address_of(user);
        assert!(!exists<UserProfile>(user_addr), 999);

        let profile = borrow_global_mut<UserProfile>(user_addr);

        profile.avatar_blob_id = new_avatar_blob_id;
    }

    public entry fun update_username(user: &signer, new_username: String) {
        let user_addr = signer::address_of(user);
        assert!(!exists<UserProfile>(user_addr), 999);

        let profile = borrow_global_mut<UserProfile>(user_addr);
        profile.username = new_username;
    }


    /// VIEW FUNCTIONS 
    /// Frontend gọi hàm này để hiển thị thông tin user lên màn hình
    #[view] 
    public fun get_profile_info(user_addr: address): (String, vector<u8>, u64) {
        assert!(exists<UserProfile>(user_addr), 999);

        let profile = borrow_global<UserProfile>(user_addr);

        (profile.username, profile.avatar_blob_id, profile.created_at)
    }

    /// Hàm kiểm tra nhanh xem ví này đã đăng ký dApp chưa
    #[view]
    public fun has_profile(user_addr: address): bool {
        exists<UserProfile>(user_addr)
    }
}