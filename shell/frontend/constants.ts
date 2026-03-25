export const NETWORK = (import.meta.env.VITE_APP_NETWORK || "custom") as string;
export const MODULE_ADDRESS = import.meta.env.VITE_MODULE_PUBLISHER_ACCOUNT_ADDRESS || import.meta.env.VITE_MODULE_ADDRESS;
export const APTOS_API_KEY = import.meta.env.VITE_APTOS_API_KEY;
export const SHELBY_API_KEY = import.meta.env.VITE_SHELBY_API_KEY || "";