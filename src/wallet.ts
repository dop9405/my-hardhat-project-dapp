import { BrowserProvider, Contract, parseEther } from 'ethers';
import type { Eip1193Provider, JsonRpcSigner, TransactionResponse } from 'ethers';
import { attachmentMessage, FACTORY_ABI, SURVEY_ABI } from '../shared/surveys';
import type { ChainInfo, Draft } from '../shared/surveys';

export async function connectWallet(chain: ChainInfo) {
  const ethereum = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
  if (!ethereum) throw Error('브라우저에 MetaMask 같은 지갑을 설치한 뒤 다시 시도해 주세요.');
  const expected = `0x${chain.id.toString(16)}`;
  if (await ethereum.request({ method: 'eth_chainId' }) !== expected) {
    try { await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: expected }] }); }
    catch { throw Error(`지갑에서 ${chain.name} 네트워크를 선택한 뒤 다시 시도해 주세요.`); }
  }
  const provider = new BrowserProvider(ethereum);
  if ((await provider.getNetwork()).chainId !== BigInt(chain.id)) throw Error('지갑 네트워크가 설문 네트워크와 다릅니다.');
  return provider.getSigner();
}

export function validatePool(input: string, target: number, chain: ChainInfo) {
  const value = input.trim();
  if (!/^\d{1,10}(\.\d{1,18})?$/.test(value)) throw Error('보상 풀을 ETH 단위 소수로 입력해 주세요.');
  const pool = parseEther(value);
  if (pool < BigInt(chain.minPool) || pool / BigInt(target) < BigInt(chain.minReward)) throw Error('보상 풀이 전체 최소 금액 또는 1인당 최소 보상보다 적어요.');
  return pool;
}

export async function publishSurvey(signer: JsonRpcSigner, chain: ChainInfo, draft: Draft, value: bigint): Promise<TransactionResponse> {
  return new Contract(chain.factory, FACTORY_ABI, signer).createSurvey(draft, { value });
}

export async function signAttachment(signer: JsonRpcSigner, chain: ChainInfo, hash: string, cover?: File) {
  const digest = cover ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await cover.arrayBuffer())), b => b.toString(16).padStart(2, '0')).join('') : 'none';
  return signer.signMessage(attachmentMessage(chain, hash, digest));
}

export async function submitAnswer(signer: JsonRpcSigner, address: string, answers: number[]) {
  const tx: TransactionResponse = await new Contract(address, SURVEY_ABI, signer).submitAnswer(answers);
  const receipt = await tx.wait(1, 90_000);
  if (!receipt || receipt.status !== 1) throw Error('응답 거래를 확인하지 못했어요. 지갑에서 거래 상태를 확인해 주세요.');
}
