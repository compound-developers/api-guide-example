// server.js
'use strict';

const express = require('express');
const Web3 = require('web3');
const config = require('./config.json');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- Web3 / Accounts ---------------------------------------------------------
const INFURA_KEY = process.env.INFURA_KEY || '_your_api_key_here_';
const RPC_URL = process.env.RPC_URL || `https://mainnet.infura.io/v3/${INFURA_KEY}`;
const WALLET_PRIVATE_KEY = process.env.WALLET_PRIVATE_KEY || process.env.walletPrivateKey;

if (!WALLET_PRIVATE_KEY) {
  throw new Error('WALLET_PRIVATE_KEY is required');
}

const web3 = new Web3(RPC_URL);
web3.eth.accounts.wallet.clear();
web3.eth.accounts.wallet.add(WALLET_PRIVATE_KEY);
const myWalletAddress = web3.eth.accounts.wallet[0].address;

// --- Contracts ---------------------------------------------------------------
const cEthAddress = config.cEthAddress;
const cEthAbi = config.cEthAbi;
const cEth = new web3.eth.Contract(cEthAbi, cEthAddress);

// --- Helpers -----------------------------------------------------------------
const toBN = web3.utils.toBN;

// Convert a decimal string to base units BN with given decimals (e.g., 8 for cTokens)
function decimalToUnits(amountStr, decimals) {
  if (typeof amountStr !== 'string') amountStr = String(amountStr);
  if (!/^\d+(\.\d+)?$/.test(amountStr)) {
    throw new Error('Invalid numeric amount');
  }
  const [ints, fracs = ''] = amountStr.split('.');
  if (fracs.length > decimals) {
    // trim extra precision instead of rounding to avoid overflows on-chain
    const trimmed = fracs.slice(0, decimals);
    return toBN(ints).mul(toBN(10).pow(toBN(decimals))).add(toBN(trimmed.padEnd(decimals, '0')));
  }
  return toBN(ints).mul(toBN(10).pow(toBN(decimals))).add(toBN(fracs.padEnd(decimals, '0')));
}

function isNumberLike(v) {
  return typeof v === 'string' ? /^\d+(\.\d+)?$/.test(v) : typeof v === 'number' && Number.isFinite(v);
}

// Default gas config (override via env if needed)
const GAS_PRICE_WEI = process.env.GAS_PRICE_WEI || null; // e.g., '20000000000'
const GAS_LIMIT = process.env.GAS_LIMIT || 500000;

// --- Routes ------------------------------------------------------------------

// Underlying ETH balance supplied in the protocol for this wallet
app.get('/protocol-balance/eth/', async (req, res) => {
  try {
    const result = await cEth.methods.balanceOfUnderlying(myWalletAddress).call({ from: myWalletAddress });
    const balanceEth = web3.utils.fromWei(result, 'ether');
    return res.send(balanceEth);
  } catch (error) {
    console.error('[protocol-balance] error:', error);
    return res.sendStatus(400);
  }
});

// Wallet ETH balance
app.get('/wallet-balance/eth/', async (req, res) => {
  try {
    const result = await web3.eth.getBalance(myWalletAddress);
    const ethBalance = web3.utils.fromWei(result, 'ether');
    return res.send(ethBalance);
  } catch (error) {
    console.error('[wallet-balance] error:', error);
    return res.sendStatus(400);
  }
});

// Wallet cETH balance (8 decimals)
app.get('/wallet-balance/ceth/', async (req, res) => {
  try {
    const result = await cEth.methods.balanceOf(myWalletAddress).call();
    // result is in base units (1e8)
    const whole = toBN(result).div(toBN(1e8)).toString();
    const frac = toBN(result).mod(toBN(1e8)).toString().padStart(8, '0').replace(/0+$/, '');
    return res.send(frac ? `${whole}.${frac}` : whole);
  } catch (error) {
    console.error('[wallet-ctoken-balance] error:', error);
    return res.sendStatus(400);
  }
});

// Supply ETH -> mint cETH
app.get('/supply/eth/:amount', async (req, res) => {
  try {
    const { amount } = req.params;
    if (!isNumberLike(amount)) return res.sendStatus(400);

    const valueWei = web3.utils.toWei(String(amount), 'ether');

    const tx = cEth.methods.mint();
    const txData = {
      from: myWalletAddress,
      value: valueWei,
      gas: GAS_LIMIT,
    };
    if (GAS_PRICE_WEI) txData.gasPrice = GAS_PRICE_WEI;

    await tx.send(txData);
    return res.sendStatus(200);
  } catch (error) {
    console.error('[supply] error:', error);
    return res.sendStatus(400);
  }
});

// Redeem cETH -> underlying ETH
app.get('/redeem/eth/:cTokenAmount', async (req, res) => {
  try {
    const { cTokenAmount } = req.params;
    if (!isNumberLike(cTokenAmount)) return res.sendStatus(400);

    // cETH has 8 decimals
    const amountUnits = decimalToUnits(String(cTokenAmount), 8);

    const tx = cEth.methods.redeem(amountUnits.toString());
    const txData = {
      from: myWalletAddress,
      gas: GAS_LIMIT,
    };
    if (GAS_PRICE_WEI) txData.gasPrice = GAS_PRICE_WEI;

    await tx.send(txData);
    return res.sendStatus(200);
  } catch (error) {
    console.error('[redeem] error:', error);
    return res.sendStatus(400);
  }
});

app.listen(port, () => {
  console.log(`API server running on port ${port}`);
});
