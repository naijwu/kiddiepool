import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { sepolia } from "viem/chains";

export const CONTRACT = import.meta.env.VITE_POOL as `0x${string}`;
export const RPC = import.meta.env.VITE_RPC_URL || "";

const abi = parseAbi([
  "function denomination() view returns (uint256)",
  "function currentRoot() view returns (uint256)",
  "function knownRoots(uint256) view returns (bool)",
  "function nullifiers(uint256) view returns (bool)",
  "function submitRoot(uint256 root) external",
  "function deposit(bytes32 commitment) external payable",
  "function withdraw(uint[2] a, uint[2][2] b, uint[2] c, uint256 root, uint256 nullifierHash, address recipient) external",
  "event Deposit(bytes32 indexed commitment, uint32 index, uint256 amount, address indexed sender)",
  "event RootSubmitted(uint256 indexed root, address indexed updater)",
  "event Withdraw(address indexed recipient, uint256 amount, uint256 indexed nullifierHash)"
]);

export const pub = createPublicClient({ chain: sepolia, transport: http(RPC) });

export function walletClient() {
  return createWalletClient({ chain: sepolia, transport: http(RPC) });
}

export async function getDenomination() {
  return pub.readContract({ address: CONTRACT, abi, functionName: "denomination" }) as Promise<bigint>;
}

export async function getCurrentRoot() {
  return pub.readContract({ address: CONTRACT, abi, functionName: "currentRoot" }) as Promise<bigint>;
}

export async function deposit(commitment: `0x${string}`, value: bigint, account: `0x${string}`) {
  const wc = walletClient();
  const hash = await wc.writeContract({
    account,
    address: CONTRACT,
    abi, functionName: "deposit",
    args: [commitment],
    value
  });
  return hash;
}
