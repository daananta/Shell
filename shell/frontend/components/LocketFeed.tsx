import { useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { ShelbyClient } from "@shelby-protocol/sdk"; 
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { MODULE_ADDRESS } from "@/constants";
import { hexToUint8Array } from "@/utils/helpers";

export function LocketFeed() {
  const { account, signAndSubmitTransaction } = useWallet();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);

  const handleSendMoment = async () => {
    if (!account || !file) return;

    try {
      // 1. Upload ảnh lên Shelby
      const shelby = new ShelbyClient();
      const uploadResult = await shelby.upload(file);
      const blobIdBytes = hexToUint8Array(uploadResult.id);

      // 2. Bắn ảnh cho vòng tròn bạn bè qua Smart Contract
      const response = await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::locket_moment::send_moment`,
          typeArguments: [],
          functionArguments: [blobIdBytes],
        },
      });

      toast({ title: "Đã gửi!", description: "Ảnh của bạn đã vào hộp thư bạn bè." });
      setFile(null); // Reset
    } catch (error: any) {
      toast({ variant: "destructive", title: "Lỗi", description: error.message });
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="w-64 h-80 border-2 border-dashed rounded-3xl flex items-center justify-center relative overflow-hidden bg-gray-50">
        {file ? (
          <img src={URL.createObjectURL(file)} alt="Preview" className="object-cover w-full h-full" />
        ) : (
          <p className="text-gray-400">Chưa có ảnh nào</p>
        )}
        <input 
          type="file" 
          accept="image/*" 
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </div>
      <Button size="lg" onClick={handleSendMoment} disabled={!file}>
        Gửi cho Bạn Bè 🚀
      </Button>
    </div>
  );
}