import { groth16, type Groth16Proof } from "snarkjs";

export async function loadArtifacts() {
  const zkey = await fetch("/mixer_final.zkey").then(r => r.arrayBuffer());
  const wasmUrl = "/mixer.wasm";
  return { wasmUrl, zkey };
}

export async function prove(witnessInput: Record<string, string | number>) {
  const { wasmUrl, zkey } = await loadArtifacts();
  const { proof, publicSignals: outs } = await groth16.fullProve(
    witnessInput,
    wasmUrl,
    new Uint8Array(zkey)
  );
  return { proof, publicSignals: outs };
}

export async function verify(vkJson: unknown, proof: Groth16Proof, publicSignals: string[]) {
  return groth16.verify(vkJson, publicSignals, proof);
}