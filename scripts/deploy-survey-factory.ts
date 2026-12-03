import { network } from 'hardhat';

const connection = await network.create();
const { ethers, networkName } = connection;
const { chainId } = await ethers.provider.getNetwork();
if (networkName === 'sepolia' && chainId !== 11155111n) {
  throw new Error(`Sepolia chain ID 11155111 expected; received ${chainId}. No transaction sent.`);
}
if (networkName !== 'sepolia' && (networkName !== 'localhost' || chainId !== 31337n)) {
  throw new Error('Only Sepolia and the local Hardhat network are permitted. No transaction sent.');
}

const pool = ethers.parseEther(process.env.FACTORY_MIN_POOL_ETH ?? '0.001');
const reward = ethers.parseEther(process.env.FACTORY_MIN_REWARD_ETH ?? '0.0001');
if (pool <= 0n || reward <= 0n) throw new Error('Factory minimums must be positive.');
const factory = await ethers.deployContract('SurveyFactory', [pool, reward]);
const receipt = await factory.deploymentTransaction()?.wait();
const address = await factory.getAddress();
if (!receipt || receipt.status !== 1 || await ethers.provider.getCode(address) === '0x') {
  throw new Error('Factory deployment could not be verified.');
}
console.log(JSON.stringify({ chain: networkName, chainId: Number(chainId), address, txHash: receipt.hash, block: receipt.blockNumber, minPoolWei: pool.toString(), minRewardWei: reward.toString() }, null, 2));
