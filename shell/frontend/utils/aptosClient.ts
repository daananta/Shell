import { NETWORK, APTOS_API_KEY } from "@/constants";
import { Aptos, AptosConfig, Network } from "@aptos-labs/ts-sdk";

const CUSTOM_RPC_URL = import.meta.env.VITE_CUSTOM_RPC_URL || "https://api.shelbynet.shelby.xyz/v1";

const config = NETWORK === "custom"
  ? new AptosConfig({
      network: Network.CUSTOM,
      fullnode: CUSTOM_RPC_URL,
      clientConfig: { API_KEY: APTOS_API_KEY },
    })
  : new AptosConfig({
      network: NETWORK as Network,
      clientConfig: { API_KEY: APTOS_API_KEY },
    });

const aptos = new Aptos(config);

// Reuse same Aptos instance to utilize cookie based sticky routing
export function aptosClient() {
  return aptos;
}
