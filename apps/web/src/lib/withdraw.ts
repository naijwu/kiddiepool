import { groth16 } from "snarkjs";
import { poseidon } from "circomlibjs";
import {
  type EIP1193Provider,
  createPublicClient,
  createWalletClient,
  http,
  parseAbi,
  type Address,
  custom,
} from "viem";
import { sepolia } from "viem/chains";

const RPC = import.meta.env.VITE_RPC_URL || "";

const abi = parseAbi([
  "function withdraw(uint[2] a, uint[2][2] b, uint[2] c, uint256 root, uint256 nullifierHash, address recipient) external",
  "function knownRoots(uint256) view returns (bool)",
]);

const pub = createPublicClient({
  chain: sepolia,
  transport: http(RPC),
});

const wallet = () =>
  createWalletClient({
    chain: sepolia,
    transport: (window as unknown as Window & { ethereum: EIP1193Provider })
      .ethereum
      ? custom(
          (window as unknown as Window & { ethereum: EIP1193Provider }).ethereum
        )
      : http(RPC),
  });

async function getSenderAccount(): Promise<Address> {
  const wc = wallet();
  const addrs = await wc.getAddresses();
  if (!addrs || addrs.length === 0) {
    throw new Error("No wallet connected. Please connect your wallet.");
  }
  return addrs[0] as Address;
}

export function addressToField(addr: Address): bigint {
  return BigInt(addr); // 160-bit -> OK
}

export function poseidon1(x: bigint): bigint {
  return BigInt(poseidon([x]).toString());
}
export function poseidon2(a: bigint, b: bigint): bigint {
  return BigInt(poseidon([a, b]).toString());
}

// Parse Groth16 proof for Solidity verifier
export function parseGroth16ProofForSolidity(proof: {
  pi_a: string[];
  pi_b: string[][];
  pi_c: string[];
}) {
  const a: [bigint, bigint] = [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])];
  const b: [[bigint, bigint], [bigint, bigint]] = [
    [BigInt(proof.pi_b[0][1]), BigInt(proof.pi_b[0][0])],
    [BigInt(proof.pi_b[1][1]), BigInt(proof.pi_b[1][0])],
  ];
  const c: [bigint, bigint] = [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])];
  return { a, b, c };
}

/**
 * Build witness inputs for pool.circom.
 * Public signals (order!) = [root, nullifierHash, recipientField]
 */
export function buildPoolInputs(
  root: bigint,
  recipient: Address,
  nullifier: bigint,
  secret: bigint,
  pathElements: bigint[],
  pathIndices: number[]
) {
  const nullifierHash = poseidon1(nullifier);
  const recipientField = addressToField(recipient);

  const toStrArr = (arr: (bigint | number)[]) => arr.map((x) => x.toString());

  const inputs = {
    root: root.toString(),
    nullifierHash: nullifierHash.toString(),
    recipient: recipientField.toString(),

    pathElements: toStrArr(pathElements),
    pathIndices: toStrArr(pathIndices),

    // private
    nullifier: nullifier.toString(),
    secret: secret.toString(),
  };

  return { inputs, root, nullifierHash, recipientField };
}

/**
 * Prove in browser (use URLs for both wasm & zkey).
 * snarkjs handles fetching internally.
 */
export async function provePool(inputs: {
  root: string;
  nullifierHash: string;
  recipient: string;
  pathElements: string[];
  pathIndices: string[];
  nullifier: string;
  secret: string;
}) {
  const wasmUrl = "/pool.wasm";
  const zkeyUrl = "/pool_final.zkey";

  const { proof, publicSignals } = await groth16.fullProve(
    inputs,
    wasmUrl,
    zkeyUrl
  );

  return { proof, publicSignals };
}

/**
 * Call Pool.withdraw(...) with generated proof.
 * Sender (account) is the connected wallet; recipient is the payout address.
 */
export async function callWithdraw(
  pool: Address,
  proof: { pi_a: string[]; pi_b: string[][]; pi_c: string[] },
  publicSignals: string[],
  root: bigint,
  nullifierHash: bigint,
  recipient: Address
) {
  const psRoot = BigInt(publicSignals[0]);
  const psNull = BigInt(publicSignals[1]);
  const psRec = BigInt(publicSignals[2]);

  if (
    psRoot !== root ||
    psNull !== nullifierHash ||
    psRec !== addressToField(recipient)
  ) {
    throw new Error(
      "Public signals mismatch. Check input ordering and encoding."
    );
  }

  const isKnown = (await pub.readContract({
    address: pool,
    abi,
    functionName: "knownRoots",
    args: [root],
  })) as boolean;

  if (!isKnown) {
    throw new Error(
      "Unknown Merkle root: submitRoot() must be called before withdrawing."
    );
  }

  const { a, b, c } = parseGroth16ProofForSolidity(proof);

  const wc = wallet();
  const sender = await getSenderAccount();

  const txHash = await wc.writeContract({
    address: pool,
    abi,
    functionName: "withdraw",
    args: [a, b, c, root, nullifierHash, recipient],
    account: sender,
  });

  return txHash;
}

/**
 * Full withdraw flow: build inputs -> prove -> call withdraw.
 */
export async function withdrawFlow(params: {
  pool: Address;
  root: bigint;
  recipient: Address;
  nullifier: bigint;
  secret: bigint;
  pathElements: bigint[];
  pathIndices: number[];
}) {
  const {
    pool,
    root,
    recipient,
    nullifier,
    secret,
    pathElements,
    pathIndices,
  } = params;

  const { inputs } = buildPoolInputs(
    root,
    recipient,
    nullifier,
    secret,
    pathElements,
    pathIndices
  );

  const { proof, publicSignals } = await provePool(inputs);

  const txHash = await callWithdraw(
    pool,
    proof,
    publicSignals,
    BigInt(inputs.root),
    BigInt(inputs.nullifierHash),
    recipient
  );

  return { txHash, proof, publicSignals };
}
