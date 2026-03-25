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

/** Convert a hex string (with or without 0x prefix) to Uint8Array */
export function hexToUint8Array(hexString: string): Uint8Array {
  const cleanHex = hexString.startsWith("0x") ? hexString.slice(2) : hexString;
  const match = cleanHex.match(/.{1,2}/g);
  return new Uint8Array(match ? match.map((byte) => parseInt(byte, 16)) : []);
}

/** Convert a Uint8Array (or number[]) to hex string with 0x prefix */
export function uint8ArrayToHex(bytes: Uint8Array | number[]): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return "0x" + Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Convert a blob_id (from the contract) to a blob name string.
 * The Aptos SDK returns `vector<u8>` as a hex string "0x7368656c6c..."
 * but it could also sometimes be a number[] depending on the SDK version.
 * This function handles both cases.
 */
export function blobIdToName(blobId: string | number[]): string {
  try {
    if (typeof blobId === "string") {
      // Hex string from Aptos SDK: "0x7368656c6c2f..."
      const hex = blobId.startsWith("0x") ? blobId.slice(2) : blobId;
      const bytes = new Uint8Array(
        (hex.match(/.{1,2}/g) || []).map((b) => parseInt(b, 16))
      );
      return new TextDecoder().decode(bytes);
    }
    // number[] array
    return new TextDecoder().decode(new Uint8Array(blobId));
  } catch {
    return "";
  }
}

/** Truncate an address for display: 0x1234...abcd */
export function truncateAddr(addr: string, chars = 4): string {
  if (addr.length <= chars * 2 + 4) return addr;
  return `${addr.slice(0, chars + 2)}...${addr.slice(-chars)}`;
}

/** Format a blockchain microsecond timestamp to a human-readable string */
export function formatTimestamp(microSeconds: number | string): string {
  const ms = typeof microSeconds === "string" ? parseInt(microSeconds) : microSeconds;
  const date = new Date(ms / 1000); // microseconds → milliseconds
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Format a blockchain microsecond timestamp to relative time ("2 min ago") */
export function timeAgo(microSeconds: number | string): string {
  const ms = typeof microSeconds === "string" ? parseInt(microSeconds) : microSeconds;
  const seconds = Math.floor((Date.now() - ms / 1000) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatTimestamp(microSeconds);
}