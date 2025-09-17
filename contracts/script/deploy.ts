import { ethers } from "hardhat";

async function main() {
  const verifierAddr = process.env.VERIFIER!;
  const denom = ethers.parseEther(process.env.DENOM_ETH ?? "0.1"); // 0.1 ETH default
  const updater = process.env.ROOT_UPDATER!; // your EOA or Worker key

  const Pool = await ethers.getContractFactory("Pool");
  const pool = await Pool.deploy(verifierAddr, denom, updater);
  await pool.waitForDeployment();

  console.log("Pool deployed:", await pool.getAddress());
  console.log("Verifier at:", verifierAddr);
  console.log("Denomination:", denom.toString());
  console.log("Root updater:", updater);
}

main().catch((e) => { console.error(e); process.exit(1); });
