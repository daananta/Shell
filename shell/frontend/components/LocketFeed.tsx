import { useState, useEffect, useCallback, useRef } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUploadBlobs } from "@shelby-protocol/react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { Send, ImagePlus, Heart, Clock, Rocket, X, MessageCircle, Film, Music, FileUp } from "lucide-react";

import { getShelbyClient } from "@/utils/shelbyClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { MODULE_ADDRESS } from "@/constants";
import { truncateAddr, timeAgo, blobIdToName } from "@/utils/helpers";
import { getInbox, getLikes, getProfileInfo, getComments, type MomentData, type CommentData } from "@/utils/viewFunctions";

// ─── Helpers ───
type MediaType = "image" | "video" | "audio" | "unknown";

function getMediaTypeFromFile(file: File): MediaType {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return "unknown";
}

function getMediaTypeFromBlobName(blobName: string): MediaType {
  if (blobName.includes("moment_video")) return "video";
  if (blobName.includes("moment_audio")) return "audio";
  if (blobName.includes("moment_image") || blobName.includes("moment_")) return "image";
  return "image";
}

function getMimeForMediaType(mediaType: MediaType): string {
  switch (mediaType) {
    case "video": return "video/mp4";
    case "audio": return "audio/mpeg";
    default: return "image/jpeg";
  }
}

// ─── CommentRow: single comment with real avatar + username ───
function CommentRow({ comment }: { comment: CommentData }) {
  const [name, setName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const info = await getProfileInfo(comment.sender);
        if (cancelled || !info) return;
        setName(info.username);

        if (info.avatarBlobId && (Array.isArray(info.avatarBlobId) ? info.avatarBlobId.length > 0 : info.avatarBlobId.length > 2)) {
          const shelby = getShelbyClient();
          const blobName = blobIdToName(info.avatarBlobId);
          if (!blobName) return;

          const blob = await shelby.download({ account: comment.sender, blobName });
          const reader = blob.readable.getReader();
          const chunks: Uint8Array[] = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) chunks.push(value);
          }
          if (!cancelled) {
            const imgBlob = new Blob(chunks as BlobPart[], { type: "image/jpeg" });
            setAvatarUrl(URL.createObjectURL(imgBlob));
          }
        }
      } catch { /* ok */ }
    }
    load();
    return () => { cancelled = true; };
  }, [comment.sender]);

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-start gap-2.5 py-2"
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
      ) : (
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-[10px] text-white font-bold shrink-0">
          {name ? name.charAt(0).toUpperCase() : "?"}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="text-xs font-semibold text-white">{name || truncateAddr(comment.sender)}</span>
          <span className="text-[10px] text-gray-500">{timeAgo(comment.timestamp)}</span>
        </div>
        <p className="text-sm text-gray-300 mt-0.5 leading-snug break-words">{comment.text}</p>
      </div>
    </motion.div>
  );
}

// ─── CommentModal ───
function CommentModal({
  moment,
  onClose,
}: {
  moment: MomentData;
  onClose: () => void;
}) {
  const { account, signAndSubmitTransaction } = useWallet();
  const { toast } = useToast();
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  // Load comments
  useEffect(() => {
    async function load() {
      setLoadingComments(true);
      const data = await getComments(moment.blob_id);
      setComments(data);
      setLoadingComments(false);
    }
    load();
  }, [moment.blob_id]);

  // Scroll to bottom when comments change
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  const handleSendComment = useCallback(async () => {
    if (!account || !commentText.trim()) return;
    setIsSending(true);

    try {
      const blobNameBytes = typeof moment.blob_id === "string"
        ? Array.from(new TextEncoder().encode(blobIdToName(moment.blob_id)))
        : moment.blob_id;

      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::locket_moment::add_comment`,
          typeArguments: [],
          functionArguments: [blobNameBytes, commentText.trim()],
        },
      });

      // Optimistic update
      setComments((prev) => [
        ...prev,
        {
          sender: account.address.toString(),
          text: commentText.trim(),
          timestamp: (Date.now() * 1000).toString(),
        },
      ]);
      setCommentText("");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsSending(false);
    }
  }, [account, commentText, moment.blob_id, signAndSubmitTransaction, toast]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Modal */}
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md bg-[#12121a] border border-white/10 rounded-t-3xl sm:rounded-3xl max-h-[80vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-pink-400" />
            Comments
            <span className="text-xs text-gray-500 font-normal">({comments.length})</span>
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments list */}
        <div className="flex-1 overflow-y-auto px-5 py-2 min-h-[120px] max-h-[50vh]">
          {loadingComments ? (
            <div className="flex items-center justify-center py-8">
              <div className="shell-spinner" />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500">
              <MessageCircle className="w-8 h-8 mb-2 text-gray-600" />
              <span className="text-sm">No comments yet</span>
              <span className="text-xs text-gray-600 mt-1">Be the first to comment!</span>
            </div>
          ) : (
            comments.map((c, i) => <CommentRow key={`${c.sender}-${c.timestamp}-${i}`} comment={c} />)
          )}
          <div ref={commentsEndRef} />
        </div>

        {/* Input area */}
        <div className="px-4 py-3 border-t border-white/[0.06] flex gap-2">
          <Input
            placeholder="Write a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendComment()}
            className="shell-input flex-1 text-sm"
            maxLength={300}
          />
          <Button
            onClick={handleSendComment}
            disabled={!commentText.trim() || isSending}
            className="shell-btn-primary shrink-0 px-3"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── MomentCard ───
function MomentCard({ moment, index }: { moment: MomentData; index: number }) {
  const { account, signAndSubmitTransaction } = useWallet();
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<MediaType>("image");
  const [loadError, setLoadError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Sender profile state
  const [senderName, setSenderName] = useState<string | null>(null);
  const [senderAvatarUrl, setSenderAvatarUrl] = useState<string | null>(null);

  // Heart state
  const [showHeart, setShowHeart] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [isLiking, setIsLiking] = useState(false);
  const lastTapRef = useRef(0);

  // Comment modal state
  const [showComments, setShowComments] = useState(false);
  const [commentCount, setCommentCount] = useState(0);

  const userAddr = account?.address?.toString() || "";

  // Load sender profile
  useEffect(() => {
    let cancelled = false;
    async function loadSenderProfile() {
      try {
        const info = await getProfileInfo(moment.sender);
        if (cancelled || !info) return;
        setSenderName(info.username);

        if (info.avatarBlobId && info.avatarBlobId.length > 0) {
          const shelby = getShelbyClient();
          const blobName = blobIdToName(info.avatarBlobId);
          if (!blobName) return;

          const blob = await shelby.download({ account: moment.sender, blobName });
          const reader = blob.readable.getReader();
          const chunks: Uint8Array[] = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) chunks.push(value);
          }
          if (!cancelled) {
            const imgBlob = new Blob(chunks as BlobPart[], { type: "image/jpeg" });
            setSenderAvatarUrl(URL.createObjectURL(imgBlob));
          }
        }
      } catch { /* ok */ }
    }
    loadSenderProfile();
    return () => { cancelled = true; };
  }, [moment.sender]);

  // Load media
  useEffect(() => {
    let cancelled = false;
    async function loadMedia() {
      try {
        const shelby = getShelbyClient();
        const blobName = blobIdToName(moment.blob_id);
        const detectedType = getMediaTypeFromBlobName(blobName);
        setMediaType(detectedType);

        const blob = await shelby.download({ account: moment.sender, blobName });
        const reader = blob.readable.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) chunks.push(value);
        }
        if (cancelled) return;
        const mediaBlob = new Blob(chunks as BlobPart[], { type: getMimeForMediaType(detectedType) });
        setMediaUrl(URL.createObjectURL(mediaBlob));
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadMedia();
    return () => { cancelled = true; };
  }, [moment.sender, moment.blob_id]);

  // Load likes + comment count
  useEffect(() => {
    async function loadInteractions() {
      try {
        const [likers, cmts] = await Promise.all([
          getLikes(moment.blob_id),
          getComments(moment.blob_id),
        ]);
        setLikeCount(likers.length);
        setIsLiked(likers.includes(userAddr));
        setCommentCount(cmts.length);
      } catch { /* ok */ }
    }
    if (userAddr) loadInteractions();
  }, [moment.blob_id, userAddr]);

  // Double-tap handler
  const handleDoubleTap = useCallback(async () => {
    const now = Date.now();
    const timeDiff = now - lastTapRef.current;
    lastTapRef.current = now;

    if (timeDiff < 350) {
      if (isLiked || isLiking || !account) return;
      setShowHeart(true);
      setTimeout(() => setShowHeart(false), 1000);
      setIsLiking(true);
      setIsLiked(true);
      setLikeCount((c) => c + 1);

      try {
        const blobNameBytes = typeof moment.blob_id === "string"
          ? Array.from(new TextEncoder().encode(blobIdToName(moment.blob_id)))
          : moment.blob_id;
        await signAndSubmitTransaction({
          data: {
            function: `${MODULE_ADDRESS}::locket_moment::like_moment`,
            typeArguments: [],
            functionArguments: [blobNameBytes],
          },
        });
      } catch {
        setIsLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
      } finally {
        setIsLiking(false);
      }
    }
  }, [isLiked, isLiking, account, moment.blob_id, signAndSubmitTransaction]);

  // Like toggle
  const handleLikeToggle = useCallback(async () => {
    if (isLiking || !account) return;
    setIsLiking(true);

    const blobNameBytes = typeof moment.blob_id === "string"
      ? Array.from(new TextEncoder().encode(blobIdToName(moment.blob_id)))
      : moment.blob_id;

    if (!isLiked) {
      setIsLiked(true);
      setLikeCount((c) => c + 1);
      setShowHeart(true);
      setTimeout(() => setShowHeart(false), 1000);
      try {
        await signAndSubmitTransaction({
          data: { function: `${MODULE_ADDRESS}::locket_moment::like_moment`, typeArguments: [], functionArguments: [blobNameBytes] },
        });
      } catch { setIsLiked(false); setLikeCount((c) => Math.max(0, c - 1)); }
    } else {
      setIsLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
      try {
        await signAndSubmitTransaction({
          data: { function: `${MODULE_ADDRESS}::locket_moment::unlike_moment`, typeArguments: [], functionArguments: [blobNameBytes] },
        });
      } catch { setIsLiked(true); setLikeCount((c) => c + 1); }
    }
    setIsLiking(false);
  }, [isLiked, isLiking, account, moment.blob_id, signAndSubmitTransaction]);

  const tilt = ((index * 7 + 3) % 5) - 2;

  const renderMedia = () => {
    if (isLoading) return <div className="absolute inset-0 shell-skeleton" />;
    if (loadError) return (
      <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500">
        <FileUp className="w-8 h-8 mb-2 text-gray-600" />
        <span className="text-xs">Unable to load media</span>
      </div>
    );
    if (!mediaUrl) return null;

    switch (mediaType) {
      case "video":
        return <video src={mediaUrl} controls className="w-full h-full object-cover" playsInline preload="metadata" />;
      case "audio":
        return (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-pink-900/20 to-rose-900/20 p-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center mb-4 shell-glow">
              <Music className="w-10 h-10 text-white" />
            </div>
            <audio src={mediaUrl} controls className="w-full max-w-[240px]" preload="metadata" />
          </div>
        );
      default:
        return <img src={mediaUrl} alt="Moment" className="w-full h-full object-cover" draggable={false} />;
    }
  };

  const mediaIcon = mediaType === "video" ? <Film className="w-3 h-3" /> : mediaType === "audio" ? <Music className="w-3 h-3" /> : null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 30, rotate: tilt }}
        animate={{ opacity: 1, y: 0, rotate: tilt }}
        transition={{ delay: index * 0.08, duration: 0.5, ease: "easeOut" }}
        whileHover={{ rotate: 0, scale: 1.02, y: -4 }}
        className="shell-polaroid"
      >
        <div
          className="relative aspect-[3/4] bg-gray-800/50 cursor-pointer select-none overflow-hidden"
          onClick={handleDoubleTap}
        >
          {renderMedia()}

          {mediaIcon && (
            <div className="absolute top-2 left-2 z-10 px-2 py-1 rounded-full bg-black/50 backdrop-blur-sm flex items-center gap-1 text-white text-[10px] font-medium">
              {mediaIcon}
              {mediaType === "video" ? "Video" : "Audio"}
            </div>
          )}

          <AnimatePresence>
            {showHeart && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <Heart className="w-24 h-24 text-pink-500 fill-pink-500 heart-burst" />
                <div className="absolute w-24 h-24 rounded-full border-4 like-ring-burst" />
              </div>
            )}
          </AnimatePresence>
        </div>

        <div className="p-3.5 space-y-2">
          {moment.message && (
            <p className="text-sm text-gray-200 leading-snug flex items-start gap-1.5">
              <MessageCircle className="w-3.5 h-3.5 text-pink-400/60 mt-0.5 shrink-0" />
              {moment.message}
            </p>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {senderAvatarUrl ? (
                <img src={senderAvatarUrl} alt="" className="w-6 h-6 rounded-full object-cover" />
              ) : (
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-[10px] text-white font-bold">
                  {senderName ? senderName.charAt(0).toUpperCase() : truncateAddr(moment.sender, 1).charAt(2).toUpperCase()}
                </div>
              )}
              <span className="text-xs text-gray-300 font-medium">
                {senderName || truncateAddr(moment.sender)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Comment button */}
              <button
                onClick={() => setShowComments(true)}
                className="flex items-center gap-1 text-gray-500 hover:text-pink-400 transition-all duration-200"
              >
                <MessageCircle className="w-4 h-4" />
                {commentCount > 0 && <span className="text-xs font-medium">{commentCount}</span>}
              </button>

              {/* Like button */}
              <button
                onClick={handleLikeToggle}
                disabled={isLiking}
                className={`flex items-center gap-1 transition-all duration-200 ${isLiked ? "text-pink-500" : "text-gray-500 hover:text-pink-400"}`}
              >
                <Heart className={`w-4 h-4 transition-transform duration-200 ${isLiked ? "fill-pink-500 scale-110" : ""}`} />
                {likeCount > 0 && <span className="text-xs font-medium">{likeCount}</span>}
              </button>

              <span className="text-xs text-gray-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {timeAgo(moment.timestamp)}
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Comment Modal */}
      <AnimatePresence>
        {showComments && (
          <CommentModal
            moment={moment}
            onClose={() => {
              setShowComments(false);
              // Refresh comment count
              getComments(moment.blob_id).then((cmts) => setCommentCount(cmts.length)).catch(() => {});
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ─── LocketFeed ───
type UploadStep = "idle" | "uploading" | "saving";

export function LocketFeed() {
  const wallet = useWallet();
  const { account, signAndSubmitTransaction } = wallet;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileMediaType, setFileMediaType] = useState<MediaType>("image");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [uploadStep, setUploadStep] = useState<UploadStep>("idle");

  const userAddr = account?.address?.toString() || "";

  const shelbyClient = (() => { try { return getShelbyClient(); } catch { return null; } })();
  const uploadBlobs = useUploadBlobs({
    client: shelbyClient!,
    onError: (err) => console.error("Shelby upload error:", err),
  });

  const { data: moments = [], isLoading: loadingFeed } = useQuery({
    queryKey: ["inbox", userAddr],
    queryFn: () => getInbox(userAddr),
    enabled: !!userAddr,
    refetchInterval: 15000,
  });

  const handleFileSelect = useCallback((selectedFile: File | null) => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(selectedFile);
    if (selectedFile) {
      setFileMediaType(getMediaTypeFromFile(selectedFile));
      setPreview(URL.createObjectURL(selectedFile));
    } else {
      setFileMediaType("image");
      setPreview(null);
    }
  }, [preview]);

  const shootConfetti = () => {
    const count = 200;
    const defaults = { origin: { y: 0.7 }, zIndex: 9999 };
    confetti({ ...defaults, spread: 26, startVelocity: 55, particleCount: Math.floor(count * 0.25), colors: ['#ec4899', '#f43f5e', '#fb7185'] });
    confetti({ ...defaults, spread: 60, particleCount: Math.floor(count * 0.2), colors: ['#f472b6', '#fda4af'] });
    confetti({ ...defaults, spread: 100, decay: 0.91, scalar: 0.8, particleCount: Math.floor(count * 0.35), colors: ['#ec4899', '#f43f5e', '#fbbf24'] });
    confetti({ ...defaults, spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2, particleCount: Math.floor(count * 0.1), colors: ['#a855f7', '#ec4899'] });
    confetti({ ...defaults, spread: 120, startVelocity: 45, particleCount: Math.floor(count * 0.1), colors: ['#fb923c', '#ec4899'] });
  };

  const handleSendMoment = useCallback(async () => {
    if (!account || !file) return;
    setIsSending(true);

    try {
      setUploadStep("uploading");
      const buffer = await file.arrayBuffer();
      const blobData = new Uint8Array(buffer);
      const blobName = `shell/moment_${fileMediaType}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (shelbyClient) {
        await uploadBlobs.mutateAsync({
          signer: { account: account.address, signAndSubmitTransaction },
          blobs: [{ blobName, blobData }],
          expirationMicros: Date.now() * 1000 + 30 * 86400_000_000,
        });
      }

      setUploadStep("saving");
      const blobNameBytes = new TextEncoder().encode(blobName);
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::locket_moment::send_moment`,
          typeArguments: [],
          functionArguments: [Array.from(blobNameBytes), message.trim()],
        },
      });

      shootConfetti();

      const typeLabels: Record<MediaType, string> = { image: "Photo", video: "Video", audio: "Audio", unknown: "File" };
      toast({ title: `${typeLabels[fileMediaType]} Sent!`, description: "Your moment has been delivered to your friends." });
      handleFileSelect(null);
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsSending(false);
      setUploadStep("idle");
    }
  }, [account, file, fileMediaType, message, signAndSubmitTransaction, toast, handleFileSelect, queryClient, shelbyClient, uploadBlobs]);

  const sortedMoments = [...moments].reverse();

  const steps: { key: UploadStep; label: string; icon: React.ReactNode }[] = [
    { key: "uploading", label: "Upload to Shelby", icon: <Rocket className="w-3 h-3" /> },
    { key: "saving", label: "Save on-chain", icon: <Send className="w-3 h-3" /> },
  ];

  const getStepState = (stepKey: UploadStep): "done" | "active" | "pending" => {
    const order: UploadStep[] = ["uploading", "saving"];
    const currentIdx = order.indexOf(uploadStep);
    const stepIdx = order.indexOf(stepKey);
    if (stepIdx < currentIdx) return "done";
    if (stepIdx === currentIdx) return "active";
    return "pending";
  };

  const renderPreview = () => {
    if (!preview) return null;
    switch (fileMediaType) {
      case "video": return <video src={preview} className="w-full h-full object-cover" playsInline muted />;
      case "audio": return (
        <div className="flex flex-col items-center justify-center h-full bg-gradient-to-br from-pink-900/10 to-rose-900/10">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center mb-3">
            <Music className="w-8 h-8 text-white" />
          </div>
          <audio src={preview} controls className="w-full max-w-[200px]" />
        </div>
      );
      default: return <img src={preview} alt="Preview" className="w-full h-full object-cover" />;
    }
  };

  const uploadIcon = fileMediaType === "video" ? <Film className="w-10 h-10 mb-2" /> : fileMediaType === "audio" ? <Music className="w-10 h-10 mb-2" /> : <ImagePlus className="w-10 h-10 mb-2" />;

  return (
    <div className="space-y-6">
      <div className="shell-card p-5">
        <h3 className="shell-section-title mb-4">
          <div className="shell-icon-container"><FileUp className="shell-icon" /></div>
          Share a Moment
        </h3>

        <div className="flex flex-col items-center gap-4">
          <label className="relative w-full max-w-xs aspect-[3/4] rounded-2xl overflow-hidden cursor-pointer border-2 border-dashed border-white/10 hover:border-pink-500/50 transition-all group">
            {preview ? renderPreview() : (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 group-hover:text-pink-400 transition-colors">
                {uploadIcon}
                <span className="text-sm">Tap to choose media</span>
                <span className="text-[10px] text-gray-600 mt-1">Photo, Video, or Audio</span>
              </div>
            )}
            <input type="file" accept="image/*,video/*,audio/*" onChange={(e) => handleFileSelect(e.target.files?.[0] || null)} className="hidden" />
          </label>

          {file && (
            <div className="flex items-center gap-2 text-xs text-gray-400">
              {fileMediaType === "image" && <ImagePlus className="w-3.5 h-3.5 text-pink-400" />}
              {fileMediaType === "video" && <Film className="w-3.5 h-3.5 text-pink-400" />}
              {fileMediaType === "audio" && <Music className="w-3.5 h-3.5 text-pink-400" />}
              <span className="capitalize">{fileMediaType}</span>
              <span className="text-gray-600">·</span>
              <span className="text-gray-500 truncate max-w-[200px]">{file.name}</span>
              <span className="text-gray-600">·</span>
              <span className="text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
            </div>
          )}

          <Input placeholder="Add a message... (optional)" value={message} onChange={(e) => setMessage(e.target.value)} className="shell-input w-full max-w-xs" maxLength={200} />

          {isSending && uploadStep !== "idle" && (
            <div className="w-full max-w-xs p-3 rounded-lg bg-pink-500/10 border border-pink-500/20">
              <div className="shell-step-indicator justify-center">
                {steps.map((s, i) => {
                  const state = getStepState(s.key);
                  return (
                    <div key={s.key} className="flex items-center gap-1.5">
                      <div className={`shell-step-dot ${state}`}>{state === "done" ? "✓" : s.icon}</div>
                      <span className={`text-xs ${state === "active" ? "text-pink-300" : state === "done" ? "text-green-400" : "text-gray-500"}`}>{s.label}</span>
                      {i < steps.length - 1 && <div className={`w-6 h-px mx-1 ${state === "done" ? "bg-green-600" : "bg-white/10"}`} />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex gap-2 w-full max-w-xs">
            {file && (
              <Button variant="outline" onClick={() => handleFileSelect(null)} className="flex-1 border-white/10 text-gray-400 hover:text-white gap-1">
                <X className="w-4 h-4" /> Cancel
              </Button>
            )}
            <Button onClick={handleSendMoment} disabled={!file || isSending} className={`shell-btn-primary gap-1.5 ${file ? "flex-1" : "w-full max-w-xs"}`}>
              {isSending ? "Uploading..." : <><Send className="w-4 h-4" /> Send to Friends</>}
            </Button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="shell-section-title mb-4 px-1">
          <div className="shell-icon-container"><Clock className="shell-icon" /></div>
          Your Feed
          <span className="ml-auto text-xs text-gray-500">{sortedMoments.length} moments</span>
        </h3>

        {loadingFeed ? (
          <div className="flex items-center justify-center py-12"><div className="shell-spinner" /></div>
        ) : sortedMoments.length === 0 ? (
          <div className="shell-card p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-white/5 mx-auto mb-3 flex items-center justify-center">
              <ImagePlus className="w-7 h-7 text-gray-600" />
            </div>
            <p className="text-gray-400">No moments yet.</p>
            <p className="text-gray-500 text-xs mt-1">When friends send you photos, they'll appear here!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {sortedMoments.map((moment, i) => (
              <MomentCard key={`${moment.sender}-${moment.timestamp}-${i}`} moment={moment} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}