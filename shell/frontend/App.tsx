import { useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, Users, User, Shell } from "lucide-react";

import { Header } from "@/components/Header";
import { UserProfile } from "@/components/UserProfile";
import { LocketFeed } from "@/components/LocketFeed";
import { FriendCircle } from "@/components/FriendCircle";
import { hasProfile, getPendingRequests } from "@/utils/viewFunctions";

type Tab = "feed" | "friends" | "profile";

function App() {
  const { connected, account } = useWallet();
  const [activeTab, setActiveTab] = useState<Tab>("feed");

  const userAddr = account?.address?.toString() || "";

  const { data: profileExists } = useQuery({
    queryKey: ["hasProfile", userAddr],
    queryFn: () => hasProfile(userAddr),
    enabled: !!userAddr && connected,
  });

  // Fetch pending friend requests for badge count
  const { data: pendingRequests = [] } = useQuery({
    queryKey: ["pendingRequests", userAddr],
    queryFn: () => getPendingRequests(userAddr),
    enabled: !!userAddr && connected && profileExists === true,
    refetchInterval: 10000,
  });

  const pendingCount = pendingRequests.length;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "feed", label: "Feed", icon: <Camera className="w-5 h-5" /> },
    { id: "friends", label: "Friends", icon: <Users className="w-5 h-5" /> },
    { id: "profile", label: "Profile", icon: <User className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white relative">
      {/* Background image */}
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url(/bg.png)",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          opacity: 0.7,
        }}
      />
      {/* Dark overlay to keep text readable */}
      <div className="fixed inset-0 z-0 bg-[#0a0a0f]/20" />

      {/* Floating Particles Background */}
      <div className="shell-particles">
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
        <div className="shell-particle" />
      </div>

      <Header />

      <main className="relative z-10 flex flex-col items-center px-4 pb-24 pt-6">
        {!connected ? (
          /* ─── Welcome Screen ─── */
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="flex flex-col items-center justify-center mt-20 text-center max-w-md"
          >
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="w-28 h-28 rounded-3xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center mb-6 shell-glow"
            >
              <Shell className="w-14 h-14 text-white" />
            </motion.div>
            <h2 className="text-4xl font-bold shell-gradient-text mb-3">
              Welcome to Shell
            </h2>
            <p className="text-gray-400 mb-8 leading-relaxed text-lg">
              A decentralized photo-sharing network. Share moments with your circle of friends, on-chain.
            </p>
            <div className="shell-card px-6 py-3 shell-shimmer">
              <p className="text-sm text-gray-400">Connect your Aptos wallet to get started ↗</p>
            </div>
          </motion.div>
        ) : !profileExists ? (
          /* ─── Onboarding ─── */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-lg mt-6"
          >
            <UserProfile />
          </motion.div>
        ) : (
          /* ─── Main App ─── */
          <div className="w-full max-w-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                {activeTab === "feed" && <LocketFeed />}
                {activeTab === "friends" && <FriendCircle />}
                {activeTab === "profile" && <UserProfile />}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* ─── Bottom Tab Bar ─── */}
      {connected && profileExists && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 backdrop-blur-xl bg-[#0a0a0f]/80 border-t border-white/[0.06]">
          <div className="max-w-2xl mx-auto flex">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex flex-col items-center gap-1 py-3 relative transition-all duration-200 ${
                  activeTab === tab.id
                    ? "text-pink-400"
                    : "text-gray-500 hover:text-gray-300"
                }`}
              >
                <span className={`relative transition-transform duration-200 ${activeTab === tab.id ? "scale-110" : ""}`}>
                  {tab.icon}
                  {/* Notification badge on Friends tab */}
                  {tab.id === "friends" && pendingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center px-1 shadow-lg shadow-pink-500/40 animate-pulse">
                      {pendingCount > 9 ? "9+" : pendingCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-medium">{tab.label}</span>
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute top-0 w-12 h-0.5 bg-gradient-to-r from-pink-500 to-rose-500 rounded-full"
                  />
                )}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export default App;