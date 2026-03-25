import { useState, useEffect, useCallback } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUploadBlobs } from "@shelby-protocol/react";
import { motion } from "framer-motion";
import { UserRound, Upload, Pencil, Save, ImagePlus, X, Sparkles, MapPin } from "lucide-react";

import { getShelbyClient } from "@/utils/shelbyClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { MODULE_ADDRESS } from "@/constants";
import { formatTimestamp, blobIdToName } from "@/utils/helpers";
import { hasProfile, getProfileInfo } from "@/utils/viewFunctions";

/** Hook to load an avatar image from Shelby */
function useShelbyAvatar(ownerAddr: string, blobId: string | number[] | undefined, refreshKey?: number) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerAddr || !blobId || (Array.isArray(blobId) && blobId.length === 0) || (typeof blobId === 'string' && blobId.length <= 2)) return;
    let cancelled = false;

    async function load() {
      try {
        const shelby = getShelbyClient();
        const blobName = blobIdToName(blobId!);
        if (!blobName) return;

        const blob = await shelby.download({ account: ownerAddr, blobName });
        const reader = blob.readable.getReader();
        const chunks: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) chunks.push(value);
        }
        if (cancelled) return;

        const imageBlob = new Blob(chunks as BlobPart[], { type: "image/jpeg" });
        setAvatarUrl(URL.createObjectURL(imageBlob));
      } catch (err) {
        console.error("Failed to load avatar:", err);
      }
    }

    load();
    return () => {
      cancelled = true;
      if (avatarUrl) URL.revokeObjectURL(avatarUrl);
    };
  }, [ownerAddr, blobId, refreshKey]);

  return avatarUrl;
}

export function UserProfile() {
  const wallet = useWallet();
  const { account, signAndSubmitTransaction } = wallet;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [username, setUsername] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<"idle" | "uploading" | "registering">("idle");

  // Edit profile states
  const [isEditing, setIsEditing] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [editAvatarFile, setEditAvatarFile] = useState<File | null>(null);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [avatarRefreshKey, setAvatarRefreshKey] = useState(0);

  const userAddr = account?.address?.toString() || "";

  // Shelby upload hook
  const shelbyClient = (() => { try { return getShelbyClient(); } catch { return null; } })();
  const uploadBlobs = useUploadBlobs({
    client: shelbyClient!,
    onError: (err) => console.error("Shelby upload error:", err),
  });

  const { data: profileExists, isLoading: checkingProfile } = useQuery({
    queryKey: ["hasProfile", userAddr],
    queryFn: () => hasProfile(userAddr),
    enabled: !!userAddr,
  });

  const { data: profileInfo } = useQuery({
    queryKey: ["profileInfo", userAddr],
    queryFn: () => getProfileInfo(userAddr),
    enabled: !!userAddr && profileExists === true,
  });

  const avatarUrl = useShelbyAvatar(userAddr, profileInfo?.avatarBlobId, avatarRefreshKey);

  const stepLabels: Record<string, string> = {
    idle: "",
    uploading: "Uploading avatar to Shelby...",
    registering: "Creating profile on-chain...",
  };

  // ─── Registration handler ───
  const handleRegister = async () => {
    if (!account || !file || !username.trim()) return;
    setIsLoading(true);

    try {
      setStep("uploading");
      const buffer = await file.arrayBuffer();
      const blobData = new Uint8Array(buffer);
      const blobName = `shell/avatar_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (shelbyClient) {
        await uploadBlobs.mutateAsync({
          signer: { account: account.address, signAndSubmitTransaction },
          blobs: [{ blobName, blobData }],
          expirationMicros: Date.now() * 1000 + 365 * 86400_000_000,
        });
      }

      const blobNameBytes = new TextEncoder().encode(blobName);

      setStep("registering");
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::user_module::register`,
          typeArguments: [],
          functionArguments: [username.trim(), Array.from(blobNameBytes)],
        },
      });

      toast({ title: "Welcome to Shell!", description: "Your profile has been created." });

      queryClient.invalidateQueries({ queryKey: ["hasProfile"] });
      queryClient.invalidateQueries({ queryKey: ["profileInfo"] });
      setFile(null);
      setUsername("");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsLoading(false);
      setStep("idle");
    }
  };

  // ─── Update Username handler ───
  const handleUpdateUsername = useCallback(async () => {
    if (!account || !editUsername.trim()) return;
    setIsSavingUsername(true);

    try {
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::user_module::update_username`,
          typeArguments: [],
          functionArguments: [editUsername.trim()],
        },
      });

      toast({ title: "Username Updated", description: `Your new name is "${editUsername.trim()}"` });
      queryClient.invalidateQueries({ queryKey: ["profileInfo"] });
      setEditUsername("");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsSavingUsername(false);
    }
  }, [account, editUsername, signAndSubmitTransaction, toast, queryClient]);

  // ─── Update Avatar handler ───
  const handleUpdateAvatar = useCallback(async () => {
    if (!account || !editAvatarFile) return;
    setIsSavingAvatar(true);

    try {
      const buffer = await editAvatarFile.arrayBuffer();
      const blobData = new Uint8Array(buffer);
      const blobName = `shell/avatar_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (shelbyClient) {
        await uploadBlobs.mutateAsync({
          signer: { account: account.address, signAndSubmitTransaction },
          blobs: [{ blobName, blobData }],
          expirationMicros: Date.now() * 1000 + 365 * 86400_000_000,
        });
      }

      const blobNameBytes = new TextEncoder().encode(blobName);
      await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::user_module::update_avatar`,
          typeArguments: [],
          functionArguments: [Array.from(blobNameBytes)],
        },
      });

      toast({ title: "Avatar Updated", description: "Your new avatar has been saved." });
      queryClient.invalidateQueries({ queryKey: ["profileInfo"] });
      setEditAvatarFile(null);
      setAvatarRefreshKey((k) => k + 1);
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setIsSavingAvatar(false);
    }
  }, [account, editAvatarFile, signAndSubmitTransaction, toast, queryClient, shelbyClient, uploadBlobs]);

  if (checkingProfile) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="shell-spinner" />
        <span className="ml-3 text-gray-400">Checking profile...</span>
      </div>
    );
  }

  // ─── Profile Card (already registered) ───
  if (profileExists && profileInfo) {
    return (
      <div className="space-y-6">
        {/* Profile Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="shell-card p-6 text-center"
        >
          {/* Avatar */}
          <div className="relative mx-auto mb-4 w-24 h-24">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={profileInfo.username}
                className="w-24 h-24 shell-avatar"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center text-3xl text-white font-bold shell-glow">
                {profileInfo.username.charAt(0).toUpperCase()}
              </div>
            )}
            {/* Online indicator */}
            <div className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-[#0a0a0f]" />
          </div>

          <h2 className="text-xl font-bold text-white">{profileInfo.username}</h2>
          <p className="text-sm text-gray-400 mt-1 flex items-center justify-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            Joined {formatTimestamp(profileInfo.createdAt)}
          </p>
          <div className="mt-4 px-4 py-2 rounded-lg bg-white/5 text-xs text-gray-500 font-mono break-all">
            {userAddr}
          </div>

          {/* Edit Profile Toggle */}
          <Button
            variant="outline"
            onClick={() => {
              setIsEditing(!isEditing);
              if (!isEditing) setEditUsername(profileInfo.username);
            }}
            className="mt-4 border-white/10 text-gray-400 hover:text-white hover:border-pink-500/50 transition-all gap-1.5"
          >
            {isEditing ? <><X className="w-4 h-4" /> Cancel</> : <><Pencil className="w-4 h-4" /> Edit Profile</>}
          </Button>
        </motion.div>

        {/* Edit Profile Panel */}
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="shell-card p-5 space-y-5"
          >
            <h3 className="shell-section-title">
              <div className="shell-icon-container">
                <Sparkles className="shell-icon" />
              </div>
              Edit Profile
            </h3>

            {/* Update Username */}
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Display Name</label>
              <div className="flex gap-2">
                <Input
                  placeholder="New display name"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="shell-input flex-1"
                />
                <Button
                  onClick={handleUpdateUsername}
                  disabled={!editUsername.trim() || editUsername.trim() === profileInfo.username || isSavingUsername}
                  className="shell-btn-primary shrink-0 gap-1"
                >
                  <Save className="w-4 h-4" />
                  {isSavingUsername ? "..." : "Save"}
                </Button>
              </div>
            </div>

            <div className="border-t border-white/[0.06]" />

            {/* Update Avatar */}
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Avatar</label>
              {editAvatarFile ? (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                  <img
                    src={URL.createObjectURL(editAvatarFile)}
                    alt="New avatar preview"
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  <span className="text-sm text-gray-300 truncate flex-1">{editAvatarFile.name}</span>
                  <button onClick={() => setEditAvatarFile(null)} className="text-gray-500 hover:text-red-400 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 h-16 rounded-lg border-2 border-dashed border-white/10 hover:border-pink-500/50 cursor-pointer transition-all hover:bg-white/[0.02]">
                  <Upload className="w-4 h-4 text-gray-500" />
                  <span className="text-sm text-gray-500">Click to choose new avatar</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setEditAvatarFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              )}
              {editAvatarFile && (
                <Button
                  onClick={handleUpdateAvatar}
                  disabled={isSavingAvatar}
                  className="w-full shell-btn-primary gap-1.5"
                >
                  <ImagePlus className="w-4 h-4" />
                  {isSavingAvatar ? "Uploading & Saving..." : "Update Avatar"}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  // ─── Registration Form ───
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="shell-card p-6 max-w-sm mx-auto"
    >
      <div className="text-center mb-6">
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-500 to-rose-500 mx-auto mb-3 flex items-center justify-center shell-glow"
        >
          <UserRound className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-xl font-bold shell-gradient-text">Create Your Profile</h2>
        <p className="text-sm text-gray-400 mt-1">Join the Shell network</p>
      </div>

      <div className="space-y-4">
        <Input
          placeholder="Display name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="shell-input"
        />
        <div className="relative">
          <label className="block text-sm text-gray-400 mb-1.5">Avatar</label>
          {file ? (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
              <img
                src={URL.createObjectURL(file)}
                alt="Preview"
                className="w-10 h-10 rounded-full object-cover"
              />
              <span className="text-sm text-gray-300 truncate flex-1">{file.name}</span>
              <button onClick={() => setFile(null)} className="text-gray-500 hover:text-red-400 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-2 h-20 rounded-lg border-2 border-dashed border-white/10 hover:border-pink-500/50 cursor-pointer transition-all hover:bg-white/[0.02]">
              <Upload className="w-5 h-5 text-gray-500" />
              <span className="text-sm text-gray-500">Click to upload avatar</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Step progress during registration */}
        {isLoading && step !== "idle" && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-pink-500/10 border border-pink-500/20">
            <div className="shell-spinner" style={{ width: 16, height: 16 }} />
            <span className="text-xs text-pink-300">{stepLabels[step]}</span>
          </div>
        )}

        <Button
          onClick={handleRegister}
          disabled={!file || !username.trim() || isLoading}
          className="w-full shell-btn-primary gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          {isLoading ? "Setting up..." : "Join Shell"}
        </Button>
      </div>
    </motion.div>
  );
}