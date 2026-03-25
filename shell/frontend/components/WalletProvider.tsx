import { PropsWithChildren } from "react";
import { AptosWalletAdapterProvider } from "@aptos-labs/wallet-adapter-react";
import { Network } from "@aptos-labs/ts-sdk";
import { APTOS_API_KEY, NETWORK } from "@/constants";
import { useToast } from "@/components/ui/use-toast";

export function WalletProvider({ children }: PropsWithChildren) {
  const { toast } = useToast();
  // IMPORTANT: AptosConnect (Google Wallet) does NOT support custom/shelby networks.
  // Passing Network.CUSTOM crashes the entire adapter. We pass Network.TESTNET
  // for the wallet UI, while the actual Aptos client uses the custom RPC.
  const walletNetwork = NETWORK === "custom" ? Network.TESTNET : (NETWORK as Network);

  return (
    <AptosWalletAdapterProvider
      autoConnect={true}
      dappConfig={{
        network: walletNetwork,
        aptosApiKeys: { [NETWORK]: APTOS_API_KEY },
      }}
      onError={(error) => {
        console.error("Wallet error:", error);
        toast({
          variant: "destructive",
          title: "Wallet Connection Error",
          description: error?.message || "Failed to connect to wallet. Make sure you are on the correct network.",
        });
      }}
    >
      {children}
    </AptosWalletAdapterProvider>
  );
}