import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { LabelValueGrid } from "@/components/LabelValueGrid";

export function WalletDetails() {
  const { wallet } = useWallet();
  const walletInfo = wallet as any;
  return (
    <div className="flex flex-col gap-6">
      <h4 className="text-lg font-medium">Wallet Details</h4>
      <LabelValueGrid
        items={[
          {
            label: "Icon",
            value: walletInfo?.icon ? <img src={walletInfo.icon} alt={walletInfo.name} width={24} height={24} /> : "Not Present",
          },
          {
            label: "Name",
            value: <p>{walletInfo?.name ?? "Not Present"}</p>,
          },
          {
            label: "URL",
            value: walletInfo?.url ? (
              <a href={walletInfo.url} target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-300">
                {walletInfo.url}
              </a>
            ) : (
              "Not Present"
            ),
          },
        ]}
      />
    </div>
  );
}
