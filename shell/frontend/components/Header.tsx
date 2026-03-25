import { Shell } from "lucide-react";
import { WalletSelector } from "./WalletSelector";

export function Header() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#0a0a0f]/80 border-b border-white/[0.06]">
      <div className="flex items-center justify-between px-4 py-3 max-w-screen-xl mx-auto w-full">
        <div className="flex items-center gap-2.5 group cursor-default">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12">
            <Shell className="w-4.5 h-4.5 text-white" />
          </div>
          <h1 className="text-lg font-bold shell-gradient-text">
            Shell
          </h1>
        </div>
        <WalletSelector />
      </div>
    </header>
  );
}
