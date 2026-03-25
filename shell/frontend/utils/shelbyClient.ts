import { ShelbyClient } from "@shelby-protocol/sdk/browser";
import { Network } from "@aptos-labs/ts-sdk";
import { SHELBY_API_KEY } from "@/constants";

let _shelbyClient: ShelbyClient | null = null;

export function getShelbyClient(): ShelbyClient {
  if (!SHELBY_API_KEY || SHELBY_API_KEY.trim() === "") {
    throw new Error("SHELBY_API_KEY is not configured. Please check your .env file!");
  }

  if (!_shelbyClient) {
    _shelbyClient = new ShelbyClient({
      apiKey: SHELBY_API_KEY,
      network: Network.SHELBYNET,
    });
  }

  return _shelbyClient;
}