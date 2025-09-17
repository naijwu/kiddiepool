import { useEffect, useState } from "react";
import { getDenomination, getCurrentRoot, deposit } from "./lib/contract";
import "./App.css";

export default function App() {
  const [denom, setDenom] = useState<bigint>(0n);
  const [root, setRoot] = useState<bigint>(0n);
  const [commitment, setCommitment] = useState<string>("0x");

  useEffect(() => {
    (async () => {
      setDenom(await getDenomination());
      setRoot(await getCurrentRoot());
    })();
  }, []);

  return (
    <main
      style={{ maxWidth: 720, margin: "40px auto", fontFamily: "system-ui" }}
    >
      <h1>kiddie pool</h1>
      <p>Denomination (wei): {denom.toString()}</p>
      <p>Current Root: {root.toString()}</p>

      <hr />

      <h2>Deposit</h2>
      <input
        style={{ width: "100%" }}
        placeholder="commitment (bytes32 hex)"
        value={commitment}
        onChange={(e) => setCommitment(e.target.value as `0x${string}`)}
      />
      <button
        onClick={async () => {
          const tx = await deposit(commitment as `0x${string}`, denom);
          alert(`Deposit tx sent: ${tx}`);
        }}
      >
        Deposit
      </button>

      <p style={{ marginTop: 24, opacity: 0.7 }}>
        Off-chain indexer should rebuild Poseidon tree and call{" "}
        <code>submitRoot(root)</code>.
      </p>
    </main>
  );
}
