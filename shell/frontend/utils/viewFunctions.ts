import { aptosClient } from "./aptosClient";
import { MODULE_ADDRESS } from "@/constants";
import { hexToUint8Array } from "./helpers";

const aptos = aptosClient();

// ─── user_module ─────────────────────────────────────────────
export async function hasProfile(userAddr: string): Promise<boolean> {
  try {
    const [result] = await aptos.view<[boolean]>({
      payload: {
        function: `${MODULE_ADDRESS}::user_module::has_profile`,
        typeArguments: [],
        functionArguments: [userAddr],
      },
    });
    return result;
  } catch {
    return false;
  }
}

export async function getProfileInfo(
  userAddr: string,
): Promise<{ username: string; avatarBlobId: string | number[]; createdAt: string } | null> {
  try {
    const result = await aptos.view<[string, string | number[], string]>({
      payload: {
        function: `${MODULE_ADDRESS}::user_module::get_profile_info`,
        typeArguments: [],
        functionArguments: [userAddr],
      },
    });
    return {
      username: result[0],
      avatarBlobId: result[1],
      createdAt: result[2],
    };
  } catch {
    return null;
  }
}

// ─── circle_of_friends ──────────────────────────────────────
export async function getFriends(userAddr: string): Promise<string[]> {
  try {
    const [result] = await aptos.view<[string[]]>({
      payload: {
        function: `${MODULE_ADDRESS}::circle_of_friends::get_friends`,
        typeArguments: [],
        functionArguments: [userAddr],
      },
    });
    return result;
  } catch {
    return [];
  }
}

export async function getPendingRequests(userAddr: string): Promise<string[]> {
  try {
    const [result] = await aptos.view<[string[]]>({
      payload: {
        function: `${MODULE_ADDRESS}::circle_of_friends::get_pending_requests`,
        typeArguments: [],
        functionArguments: [userAddr],
      },
    });
    return result;
  } catch {
    return [];
  }
}

// ─── locket_moment ───────────────────────────────────────────
export interface MomentData {
  sender: string;
  blob_id: string | number[];
  message: string;
  timestamp: string;
}

export async function getInbox(userAddr: string): Promise<MomentData[]> {
  try {
    const [result] = await aptos.view<[MomentData[]]>({
      payload: {
        function: `${MODULE_ADDRESS}::locket_moment::get_inbox`,
        typeArguments: [],
        functionArguments: [userAddr],
      },
    });
    return result;
  } catch {
    return [];
  }
}

export async function getLikes(blobId: string | number[]): Promise<string[]> {
  try {
    // If blobId is essentially empty, return empty
    if (!blobId || (Array.isArray(blobId) && blobId.length === 0) || (typeof blobId === "string" && blobId.length <= 2)) {
      return [];
    }
    
    let argBytes: number[] | Uint8Array;
    if (Array.isArray(blobId)) {
      argBytes = blobId;
    } else if (blobId.startsWith("0x")) {
      argBytes = hexToUint8Array(blobId);
    } else {
      argBytes = new TextEncoder().encode(blobId);
    }

    const [result] = await aptos.view<[string[]]>({
      payload: {
        function: `${MODULE_ADDRESS}::locket_moment::get_likes`,
        typeArguments: [],
        functionArguments: [Array.from(argBytes)],
      },
    });
    return result;
  } catch {
    return [];
  }
}

// ─── Comments ────────────────────────────────────────────────
export interface CommentData {
  sender: string;
  text: string;
  timestamp: string;
}

export async function getComments(blobId: string | number[]): Promise<CommentData[]> {
  try {
    if (!blobId || (Array.isArray(blobId) && blobId.length === 0) || (typeof blobId === "string" && blobId.length <= 2)) {
      return [];
    }

    let argBytes: number[] | Uint8Array;
    if (Array.isArray(blobId)) {
      argBytes = blobId;
    } else if (blobId.startsWith("0x")) {
      argBytes = hexToUint8Array(blobId);
    } else {
      argBytes = new TextEncoder().encode(blobId);
    }

    const [result] = await aptos.view<[CommentData[]]>({
      payload: {
        function: `${MODULE_ADDRESS}::locket_moment::get_comments`,
        typeArguments: [],
        functionArguments: [Array.from(argBytes)],
      },
    });
    return result;
  } catch {
    return [];
  }
}
