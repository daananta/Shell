import { PropsWithChildren } from "react";
import { AptosWalletAdapterProvider } from "@aptos-labs/wallet-adapter-react";
import { Network } from "@aptos-labs/ts-sdk"; // Import chuẩn type
import { useToast } from "@/components/ui/use-toast";
import { APTOS_API_KEY, NETWORK } from "@/constants";

export function WalletProvider({ children }: PropsWithChildren) {
  const { toast } = useToast();

  return (
    <AptosWalletAdapterProvider
      autoConnect={true}
      dappConfig={{ 
        // Ép kiểu an toàn (Safe Cast) để không làm crash WalletCore
        network: NETWORK as Network, 
        aptosApiKeys: { [NETWORK]: APTOS_API_KEY } 
      }}
      onError={(error) => {
        toast({
          variant: "destructive",
          title: "Lỗi Ví",
          description: error || "Lỗi kết nối ví không xác định",
        });
      }}
    >
      {children}
    </AptosWalletAdapterProvider>
  );
}