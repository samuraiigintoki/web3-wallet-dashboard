/**
 * The Vaultline product identity, in one place.
 *
 * Every user-facing name, descriptor and deployment fact comes from here so a
 * rename is one edit. The GitHub repository keeps its historical name; this is
 * the public product brand only.
 */
export const BRAND = {
  name: 'Vaultline',
  descriptor: 'Multisig Operations Console',
  tagline: 'Multisig operations, clearly indexed.',
  positioning:
    'Monitor contract activity, review confirmation state and execute threshold-approved transactions without giving the application custody of your keys.',
  shortDescription:
    'Vaultline is an Ethereum multisig operations console for tracking contracts, reviewing indexed events and safely coordinating threshold-approved transactions.',
  metaDescription:
    'Track Sepolia multisig contracts, review indexed events and coordinate threshold-approved transactions without giving the application custody of private keys.',

  repositoryUrl: 'https://github.com/samuraiigintoki/web3-wallet-dashboard',
  contractAddress: '0x5B324F41E5889cf94CbA8e909089683a1a97c318',
  contractLabel: 'SolHuger Showcase Multisig',
  networkName: 'Ethereum Sepolia',
  chainId: 11155111,
  deploymentBlock: 11831568,
  deploymentTx:
    '0xb84eb64b139a63ef537ec2c30574fce3ec26cc6903127f47eea7f9297513118c',
} as const

export const CONTRACT_EXPLORER_URL = `https://sepolia.etherscan.io/address/${BRAND.contractAddress}`

export const DEPLOYMENT_TX_URL = `https://sepolia.etherscan.io/tx/${BRAND.deploymentTx}`

export function etherscanAddressUrl(address: string): string {
  return `https://sepolia.etherscan.io/address/${address}`
}

export function etherscanTxUrl(hash: string): string {
  return `https://sepolia.etherscan.io/tx/${hash}`
}
