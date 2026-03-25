module my_addr::locket_moment {
    use std::signer;
    use std::vector;

    use aptos_framework::timestamp;
    use aptos_framework::event;

    use my_addr::circle_of_friends;

    const MAX_INBOX_SIZE: u64 = 50;

    struct Moment has store, drop, copy {
        sender: address,
        blob_id: vector<u8>, 
        timestamp: u64,      
    }

    struct Inbox has key {
        moments: vector<Moment>,
    }

    #[event]
    struct MomentSentEvent has drop, store {
        sender: address,
        receivers_count: u64,
        timestamp: u64,
    }

    /// Gọi 1 lần duy nhất khi user đăng ký dApp
    public entry fun init_inbox(account: &signer) {
        let addr = signer::address_of(account);
        assert!(!exists<Inbox>(addr), 999);
        
        move_to(account, Inbox {
            moments: vector::empty(),
        });
    }

    ///Gửi ảnh cho vòng tròn bạn bè
    public entry fun send_moment(
        account: &signer, 
        blob_id: vector<u8>
    ) acquires Inbox {
        let sender_addr = signer::address_of(account);
        
        // Validate dữ liệu đầu vào
        assert!(!blob_id.is_empty(), 999);
        assert!(exists<Inbox>(sender_addr), 999);

        let now = timestamp::now_microseconds();
        
        // Đóng gói khoảnh khắc mới
        let new_moment = Moment {
            sender: sender_addr,
            blob_id, 
            timestamp: now,
        };

        // Lấy danh sách 20 người bạn từ module circle_of_friends
        let friends = circle_of_friends::get_friends(sender_addr);
        let friends_count = friends.length();
        
        
        let i = 0;
        while (i < friends_count) {
            let friend_addr = *friends.borrow(i);
            
            // Chỉ gửi nếu bạn bè đã khởi tạo Inbox
            if (exists<Inbox>(friend_addr)) {
                let friend_inbox = borrow_global_mut<Inbox>(friend_addr);
                
                // Bắn ảnh mới vào hộp thư của bạn
                friend_inbox.moments.push_back(new_moment);
                
                
                if (friend_inbox.moments.length() > MAX_INBOX_SIZE) {
                    friend_inbox.moments.remove(0); 
                };
            };
            i = i + 1;
        };

        // Lưu 1 bản vào chính hộp thư của mình để Frontend hiển thị "Ảnh tôi đã gửi"
        let my_inbox = borrow_global_mut<Inbox>(sender_addr);
        my_inbox.moments.push_back(new_moment);
        if (my_inbox.moments.length() > MAX_INBOX_SIZE) {
            my_inbox.moments.remove(0);
        };

        
        event::emit(MomentSentEvent {
            sender: sender_addr,
            receivers_count: friends_count,
            timestamp: now,
        });
    }
}