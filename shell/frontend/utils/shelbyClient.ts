import { ShelbyClient } from "@shelby-protocol/sdk";
import { SHELBY_API_KEY } from "@/constants";

export function getShelbyClient(): ShelbyClient {
  // Bắt lỗi ngay lập tức mà không làm sập React Component Tree
  if (!SHELBY_API_KEY || SHELBY_API_KEY.trim() === "") {
    throw new Error("Hệ thống chưa cấu hình SHELBY_API_KEY. Vui lòng kiểm tra file .env!");
  }
  
  // Chỉ khởi tạo khi chắc chắn có key
  return new ShelbyClient({ apiKey: SHELBY_API_KEY });
}