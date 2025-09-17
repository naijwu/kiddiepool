import { ethers } from "hardhat";

async function main() {
  const pool = process.env.POOL!;
  const root = BigInt(process.argv[2]!); // pass a decimal or hex via CLI

  const Pool = await ethers.getContractAt("Pool", pool);
  const tx = await Pool.submitRoot(root);
  console.log("submitted root:", root.toString(), "tx:", tx.hash);
  await tx.wait();
}

main().catch((e) => { console.error(e); process.exit(1); });
