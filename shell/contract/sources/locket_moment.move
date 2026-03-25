module my_addr::locket_moment {
    use std::signer;
    use std::vector;
    use std::string::String; //tạm thời ko thêm Self, 
    //Về sau thử dùng object
    use aptos_framework::timestamp;
    use aptos_framework::event;
    use aptos_std::smart_table::{Self, SmartTable};

    use my_addr::circle_of_friends;

    const MAX_INBOX_SIZE: u64 = 50;

    // Lỗi
    const E_NOT_INITIALIZED: u64 = 1;
    const E_ALREADY_LIKED: u64 = 2;
    const E_NOT_LIKED: u64 = 3;
    const E_COMMENTS_NOT_INITIALIZED: u64 = 4;

    struct Moment has store, drop, copy {
        sender: address,
        blob_id: vector<u8>, 
        message: String,
        timestamp: u64,      
    }

    struct Inbox has key {
        moments: vector<Moment>,
    }

    /// Resource tập trung lưu trữ các lượt tương tác (Like) cho tất cả các Moments
    /// Sẽ được tạo ở account của người deploy contract
    struct MomentInteractions has key {
        // Key: blob_id, Value: danh sách các địa chỉ đã like
        likes: SmartTable<vector<u8>, vector<address>>,
    }

    struct Comment has store, drop, copy {
        sender: address,
        text: String,
        timestamp: u64,
    }

    /// Resource tập trung lưu trữ comments cho tất cả các Moments
    struct MomentComments has key {
        // Key: blob_id, Value: danh sách comments
        comments: SmartTable<vector<u8>, vector<Comment>>,
    }

    #[event]
    struct MomentSentEvent has drop, store {
        sender: address,
        receivers_count: u64,
        timestamp: u64,
    }

    #[event]
    struct MomentLikedEvent has drop, store {
        user: address,
        blob_id: vector<u8>,
    }

    #[event]
    struct MomentUnlikedEvent has drop, store {
        user: address,
        blob_id: vector<u8>,
    }

    #[event]
    struct CommentAddedEvent has drop, store {
        user: address,
        blob_id: vector<u8>,
        text: String,
    }

    /// Hàm khởi tạo bảng tương tác cho contract (Gọi bởi Admin/Người deploy 1 lần)
    public entry fun init_interactions(admin: &signer) {
        let admin_addr = signer::address_of(admin);
        // Ensure only the module publisher can initialize this
        assert!(admin_addr == @my_addr, 999);
        if (!exists<MomentInteractions>(admin_addr)) {
            move_to(admin, MomentInteractions {
                likes: smart_table::new(),
            });
        };
    }

    /// Gọi 1 lần duy nhất khi user đăng ký dApp
    public entry fun init_inbox(account: &signer) {
        let addr = signer::address_of(account);
        assert!(!exists<Inbox>(addr), 999);
        
        move_to(account, Inbox {
            moments: vector::empty(),
        });
    }

    /// Package-visible version for use by user_profile::register
    public(package) fun init_inbox_internal(account: &signer) {
        let addr = signer::address_of(account);
        if (!exists<Inbox>(addr)) {
            move_to(account, Inbox {
                moments: vector::empty(),
            });
        };
    }

    /// Gửi ảnh + message cho vòng tròn bạn bè
    public entry fun send_moment(
        account: &signer, 
        blob_id: vector<u8>,
        message: String
    ) acquires Inbox {
        let sender_addr = signer::address_of(account);
        
        assert!(!blob_id.is_empty(), 999);
        assert!(exists<Inbox>(sender_addr), 999);

        let now = timestamp::now_microseconds();
        
        let new_moment = Moment {
            sender: sender_addr,
            blob_id, 
            message,
            timestamp: now,
        };

        let friends = circle_of_friends::get_friends(sender_addr);
        let friends_count = friends.length();
        
        let i = 0;
        while (i < friends_count) {
            let friend_addr = *friends.borrow(i);
            
            if (exists<Inbox>(friend_addr)) {
                let friend_inbox = borrow_global_mut<Inbox>(friend_addr);
                friend_inbox.moments.push_back(new_moment);
                
                if (friend_inbox.moments.length() > MAX_INBOX_SIZE) {
                    friend_inbox.moments.remove(0); 
                };
            };
            i = i + 1;
        };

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

    /// Thả tim một bức ảnh
    public entry fun like_moment(user: &signer, blob_id: vector<u8>) acquires MomentInteractions {
        assert!(exists<MomentInteractions>(@my_addr), E_NOT_INITIALIZED);
        let interactions = borrow_global_mut<MomentInteractions>(@my_addr);
        
        let user_addr = signer::address_of(user);

        // Nếu ảnh chưa từng có ai like, tạo danh sách mới
        if (!smart_table::contains(&interactions.likes, blob_id)) {
            smart_table::add(&mut interactions.likes, blob_id, vector::empty<address>());
        };

        let likers = smart_table::borrow_mut(&mut interactions.likes, blob_id);
        
        // Kiểm tra xem đã like chưa
        let (is_liked, _) = vector::index_of(likers, &user_addr);
        assert!(!is_liked, E_ALREADY_LIKED);

        vector::push_back(likers, user_addr);

        event::emit(MomentLikedEvent {
            user: user_addr,
            blob_id,
        });
    }

    /// Hủy thả tim
    public entry fun unlike_moment(user: &signer, blob_id: vector<u8>) acquires MomentInteractions {
        assert!(exists<MomentInteractions>(@my_addr), E_NOT_INITIALIZED);
        let interactions = borrow_global_mut<MomentInteractions>(@my_addr);
        
        let user_addr = signer::address_of(user);
        assert!(smart_table::contains(&interactions.likes, blob_id), E_NOT_LIKED);

        let likers = smart_table::borrow_mut(&mut interactions.likes, blob_id);
        let (is_liked, index) = vector::index_of(likers, &user_addr);
        assert!(is_liked, E_NOT_LIKED);

        vector::remove(likers, index);

        event::emit(MomentUnlikedEvent {
            user: user_addr,
            blob_id,
        });
    }

    // --- VIEW FUNCTIONS FOR FRONTEND ---
    #[view]
    public fun get_inbox(user_addr: address): vector<Moment> acquires Inbox {
        assert!(exists<Inbox>(user_addr), 999);
        borrow_global<Inbox>(user_addr).moments
    }

    #[view]
    public fun get_likes(blob_id: vector<u8>): vector<address> acquires MomentInteractions {
        if (!exists<MomentInteractions>(@my_addr)) {
            return vector::empty<address>()
        };

        let interactions = borrow_global<MomentInteractions>(@my_addr);
        if (smart_table::contains(&interactions.likes, blob_id)) {
            *smart_table::borrow(&interactions.likes, blob_id)
        } else {
            vector::empty<address>()
        }
    }

    // COMMENT SYSTEM 

    /// Khởi tạo bảng comments (Admin gọi 1 lần sau khi deploy)
    public entry fun init_comments(admin: &signer) {
        let admin_addr = signer::address_of(admin);
        assert!(admin_addr == @my_addr, 999);
        if (!exists<MomentComments>(admin_addr)) {
            move_to(admin, MomentComments {
                comments: smart_table::new(),
            });
        };
    }

    /// Thêm comment vào một Moment
    public entry fun add_comment(
        user: &signer,
        blob_id: vector<u8>,
        text: String
    ) acquires MomentComments {
        assert!(exists<MomentComments>(@my_addr), E_COMMENTS_NOT_INITIALIZED);
        let moment_comments = borrow_global_mut<MomentComments>(@my_addr);

        let user_addr = signer::address_of(user);
        let now = timestamp::now_microseconds();

        let new_comment = Comment {
            sender: user_addr,
            text,
            timestamp: now,
        };

        if (!smart_table::contains(&moment_comments.comments, blob_id)) {
            smart_table::add(&mut moment_comments.comments, blob_id, vector::empty<Comment>());
        };

        let comments_list = smart_table::borrow_mut(&mut moment_comments.comments, blob_id);
        vector::push_back(comments_list, new_comment);

        event::emit(CommentAddedEvent {
            user: user_addr,
            blob_id,
            text: new_comment.text,
        });
    }

    #[view]
    public fun get_comments(blob_id: vector<u8>): vector<Comment> acquires MomentComments {
        if (!exists<MomentComments>(@my_addr)) {
            return vector::empty<Comment>()
        };

        let moment_comments = borrow_global<MomentComments>(@my_addr);
        if (smart_table::contains(&moment_comments.comments, blob_id)) {
            *smart_table::borrow(&moment_comments.comments, blob_id)
        } else {
            vector::empty<Comment>()
        }
    }
}