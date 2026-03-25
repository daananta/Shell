import { Network } from "@aptos-labs/ts-sdk";
import { NetworkInfo, isAptosNetwork } from "@aptos-labs/wallet-adapter-react";

export const isValidNetworkName = (network: NetworkInfo | null) => {
  if (isAptosNetwork(network)) {
    return Object.values<string | undefined>(Network).includes(network?.name);
  }
  // If the configured network is not an Aptos network, i.e is a custom network
  // we resolve it as a valid network name
  return true;
};

// Hàm hỗ trợ chuyển đổi Blob ID từ dạng Hex String (Shelby) sang mảng byte (Aptos)
export function hexToUint8Array(hexString: string): Uint8Array {
  // Loại bỏ tiền tố 0x nếu có
  const cleanHex = hexString.startsWith("0x") ? hexString.slice(2) : hexString;
  
  // Chia chuỗi thành các cặp 2 ký tự (tương ứng với 1 byte)
  const match = cleanHex.match(/.{1,2}/g);
  
  // Chuyển đổi sang mảng Uint8Array
  return new Uint8Array(match ? match.map((byte) => parseInt(byte, 16)) : []);
}