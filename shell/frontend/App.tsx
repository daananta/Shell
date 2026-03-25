import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { Header } from "@/components/Header";
import { UserProfile } from "@/components/UserProfile";
import { LocketFeed } from "@/components/LocketFeed";
import { Card, CardContent } from "@/components/ui/card";

function App() {
  const { connected } = useWallet();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Header />
      <main className="flex flex-col items-center justify-center p-4 pt-10">
        {!connected ? (
           <Card className="w-full max-w-md text-center py-10 mt-10">
             <h2 className="text-2xl font-bold mb-2">Chào mừng đến Locket Web3</h2>
             <p className="text-gray-500">Hãy kết nối ví Aptos để tiếp tục</p>
           </Card>
        ) : (
          <div className="w-full max-w-3xl flex flex-col gap-8">
            {/* Tạm thời hiển thị cả 2, sau này bạn có thể dùng useQuery kiểm tra has_profile để ẩn/hiện UserProfile */}
            <UserProfile />
            
            <div className="h-px bg-gray-200 w-full my-4" />
            
            <LocketFeed />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;