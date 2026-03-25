import { useState, useEffect, useCallback } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { UserPlus, Inbox, UsersRound, Check, UserSearch } from "lucide-react";

import { getShelbyClient } from "@/utils/shelbyClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { MODULE_ADDRESS } from "@/constants";
import { truncateAddr, blobIdToName } from "@/utils/helpers";
import { getFriends, getPendingRequests, getProfileInfo } from "@/utils/viewFunctions";

/** Small component showing a friend's avatar + username */
function FriendRow({
  addr,
  index,
  actionButton,
}: {
  addr: string;
  index: number;
  actionButton?: React.ReactNode;
}) {
  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      try {
        const info = await getProfileInfo(addr);
        if (cancelled || !info) return;
        setUsername(info.username);

        if (info.avatarBlobId && info.avatarBlobId.length > 0) {
          const shelby = getShelbyClient();
          const blobName = blobIdToName(info.avatarBlobId);
          if (!blobName) return;

          const blob = await shelby.download({ account: addr, blobName });
          const reader = blob.readable.getReader();
          const chunks: Uint8Array[] = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) chunks.push(value);
          }
          if (!cancelled) {
            const imageBlob = new Blob(chunks as BlobPart[], { type: "image/jpeg" });
            setAvatarUrl(URL.createObjectURL(imageBlob));
          }
        }
      } catch {
        // Profile not found — that's ok
      }
    }

    fetchProfile();
    return () => {
      cancelled = true;
      if (avatarUrl) URL.revokeObjectURL(avatarUrl);
    };
  }, [addr]);

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/[0.08] transition-colors"
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover shell-avatar" style={{ boxShadow: 'none' }} />
      ) : (
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-xs text-white font-bold shrink-0">
          {username ? username.charAt(0).toUpperCase() : (index + 1)}
        </div>
      )}
      <div className="flex-1 min-w-0">
        {username ? (
          <>
            <p className="text-sm text-white font-medium truncate">{username}</p>
            <p className="text-[11px] text-gray-500 font-mono truncate">{truncateAddr(addr, 6)}</p>
          </>
        ) : (
          <p className="text-sm text-gray-300 font-mono truncate">{truncateAddr(addr, 8)}</p>
        )}
      </div>
      {actionButton}
    </motion.div>
  );
}

export function FriendCircle() {
  const { account, signAndSubmitTransaction } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [friendAddr, setFriendAddr] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const userAddr = account?.address?.toString() || "";

  const { data: friends = [], isLoading: loadingFriends } = useQuery({
    queryKey: ["friends", userAddr],
    queryFn: () => getFriends(userAddr),
    enabled: !!userAddr,
    refetchInterval: 15000,
  });

  const { data: pendingRequests = [] } = useQuery({
    queryKey: ["pendingRequests", userAddr],
    queryFn: () => getPendingRequests(userAddr),
    enabled: !!userAddr,
    refetchInterval: 10000,
  });

  const handleSendRequest = useCallback(async () => {
    if (!account || !friendAddr.trim()) return;
    setIsSubmitting(true);

    try {
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::circle_of_friends::send_request`,
          typeArguments: [],
          functionArguments: [friendAddr.trim()],
        },
      });

      toast({ title: "Request Sent!", description: `Friend request sent to ${truncateAddr(friendAddr)}` });
      setFriendAddr("");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  }, [account, friendAddr, signAndSubmitTransaction, toast]);

  const handleAcceptRequest = useCallback(async (requesterAddr: string) => {
    if (!account) return;

    try {
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::circle_of_friends::accept_request`,
          typeArguments: [],
          functionArguments: [requesterAddr],
        },
      });

      toast({ title: "Friend Added!", description: `${truncateAddr(requesterAddr)} is now your friend.` });

      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["pendingRequests"] });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  }, [account, signAndSubmitTransaction, toast, queryClient]);

  return (
    <div className="space-y-6">
      {/* Add Friend Section */}
      <div className="shell-card p-5">
        <h3 className="shell-section-title mb-4">
          <div className="shell-icon-container">
            <UserPlus className="shell-icon" />
          </div>
          Add Friend
        </h3>
        <div className="flex gap-2">
          <Input
            placeholder="Paste wallet address (0x...)"
            value={friendAddr}
            onChange={(e) => setFriendAddr(e.target.value)}
            className="shell-input flex-1"
          />
          <Button
            onClick={handleSendRequest}
            disabled={!friendAddr.trim() || isSubmitting}
            className="shell-btn-primary shrink-0"
          >
            {isSubmitting ? "..." : "Send"}
          </Button>
        </div>
      </div>

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <div className="shell-card p-5">
          <h3 className="shell-section-title mb-4">
            <div className="shell-icon-container">
              <Inbox className="shell-icon" />
            </div>
            Pending Requests
            <span className="ml-auto shell-badge">
              {pendingRequests.length}
            </span>
          </h3>
          <div className="space-y-2">
            {pendingRequests.map((addr, i) => (
              <FriendRow
                key={addr}
                addr={addr}
                index={i}
                actionButton={
                  <Button
                    size="sm"
                    onClick={() => handleAcceptRequest(addr)}
                    className="shell-btn-primary text-xs px-3 shrink-0 gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </Button>
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* Friends List */}
      <div className="shell-card p-5">
        <h3 className="shell-section-title mb-4">
          <div className="shell-icon-container">
            <UsersRound className="shell-icon" />
          </div>
          My Circle
          <span className="ml-auto text-xs text-gray-400">
            {friends.length}/50
          </span>
        </h3>

        {loadingFriends ? (
          <div className="flex items-center justify-center py-8">
            <div className="shell-spinner" />
          </div>
        ) : friends.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-14 h-14 rounded-2xl bg-white/5 mx-auto mb-3 flex items-center justify-center">
              <UserSearch className="w-7 h-7 text-gray-600" />
            </div>
            <p className="text-gray-400 text-sm">No friends yet.</p>
            <p className="text-gray-500 text-xs mt-1">Paste a wallet address above to send a friend request!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {friends.map((addr, i) => (
              <FriendRow key={addr} addr={addr} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
