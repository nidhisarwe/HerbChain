import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

// Usage:
// FUND_FROM_PRIVATE_KEY=<privateKey> node fundAccount.js <toAddress> <amountInEther>

const main = async () => {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: node fundAccount.js <toAddress> <amountInEther>');
    process.exit(1);
  }

  const [to, amount] = args;
  const fromKey = process.env.FUND_FROM_PRIVATE_KEY;
  if (!fromKey) {
    console.error('Set FUND_FROM_PRIVATE_KEY in your environment (use one of Hardhat node private keys)');
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:8545');
  const wallet = new ethers.Wallet(fromKey, provider);

  console.log(`Sending ${amount} ETH from ${wallet.address} to ${to}...`);
  const tx = await wallet.sendTransaction({ to, value: ethers.parseEther(amount) });
  console.log('Tx hash:', tx.hash);
  const receipt = await tx.wait();
  console.log('Mined in block', receipt.blockNumber);
};

main().catch(err => { console.error(err); process.exit(1); });
