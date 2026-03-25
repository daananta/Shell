import { useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
// Giả định import từ Shelby SDK, bạn hãy điều chỉnh theo document của họ nhé
import { ShelbyClient } from "@shelby-protocol/sdk"; 
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { MODULE_ADDRESS } from "@/constants";
import { hexToUint8Array } from "@/utils/helpers";

export function UserProfile() {
  const { account, signAndSubmitTransaction } = useWallet();
  const { toast } = useToast();
  
  const [username, setUsername] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleRegister = async () => {
    if (!account || !file || !username) return;
    setIsUploading(true);

    try {
      // 1. GỌI SHELBY SDK: Upload ảnh avatar lên mạng phi tập trung
      const shelby = new ShelbyClient();
      // Code upload giả định, hàm thực tế phụ thuộc SDK
      const uploadResult = await shelby.upload(file); 
      const blobIdHex = uploadResult.id; // Ví dụ: "0xabc123..."

      // 2. CHUYỂN ĐỔI: Hex String -> vector<u8>
      const blobIdBytes = hexToUint8Array(blobIdHex);

      // 3. GỌI APTOS SDK: Đăng ký thông tin vào Smart Contract
      const response = await signAndSubmitTransaction({
        data: {
          function: `${MODULE_ADDRESS}::user_module::create_profile`,
          typeArguments: [],
          functionArguments: [username, blobIdBytes],
        },
      });

      toast({
        title: "Thành công!",
        description: `Profile đã tạo. Hash: ${response.hash}`,
      });
      
    } catch (error: any) {
      toast({ variant: "destructive", title: "Lỗi", description: error.message });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-sm mx-auto p-6 border rounded-xl shadow-sm">
      <h2 className="text-xl font-bold text-center">Tạo Hồ Sơ Locket</h2>
      <Input placeholder="Tên hiển thị (Username)" onChange={(e) => setUsername(e.target.value)} />
      <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <Button onClick={handleRegister} disabled={!file || !username || isUploading}>
        {isUploading ? "Đang xử lý..." : "Tham gia mạng lưới"}
      </Button>
    </div>
  );
}