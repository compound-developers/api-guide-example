// app.js
const express = require('express');
const Web3 = require('web3');
const config = require('./config.json');

const INFURA_ID = process.env.INFURA_ID || '_your_api_key_here_';
const WALLET_PRIVATE_KEY = process.env.WALLET_PRIVATE_KEY || process.env.walletPrivateKey;

if (!WALLET_PRIVATE_KEY) {
  throw new Error('WALLET_PRIVATE_KEY env değişkeni eksik.');
}

const web3 = new Web3(`https://mainnet.infura.io/v3/${INFURA_ID}`);
const account = web3.eth.accounts.privateKeyToAccount(
  WALLET_PRIVATE_KEY.startsWith('0x') ? WALLET_PRIVATE_KEY : '0x' + WALLET_PRIVATE_KEY
);
web3.eth.accounts.wallet.clear();
web3.eth.accounts.wallet.add(account);
web3.eth.defaultAccount = account.address;

const cEthAddress = config.cEthAddress;
const cEthAbi = config.cEthAbi;
const cEthContract = new web3.eth.Contract(cEthAbi, cEthAddress);

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/protocol-balance/eth/', async (req, res) => {
  try {
    const result = await cEthContract.methods.balanceOfUnderlying(account.address).call();
    const balanceOfUnderlying = web3.utils.fromWei(result.toString(), 'ether');
    return res.send(balanceOfUnderlying);
  } catch (error) {
    return res.sendStatus(400);
  }
});

app.get('/wallet-balance/eth/', async (req, res) => {
  try {
    const result = await web3.eth.getBalance(account.address);
    const ethBalance = web3.utils.fromWei(result.toString(), 'ether');
    return res.send(ethBalance);
  } catch (error) {
    return res.sendStatus(400);
  }
});

app.get('/wallet-balance/ceth/', async (req, res) => {
  try {
    const result = await cEthContract.methods.balanceOf(account.address).call();
    const cTokenBalance = (Number(result) / 1e8).toString();
    return res.send(cTokenBalance);
  } catch (error) {
    return res.sendStatus(400);
  }
});

app.get('/supply/eth/:amount', async (req, res) => {
  const amountStr = String(req.params.amount).trim();
  const amount = parseFloat(amountStr);
  if (!isFinite(amount) || amount <= 0) {
    return res.sendStatus(400);
  }

  try {
    await cEthContract.methods.mint().send({
      from: account.address,
      gas: 500000,
      value: web3.utils.toWei(amountStr, 'ether')
    });
    return res.sendStatus(200);
  } catch (error) {
    return res.sendStatus(400);
  }
});

app.get('/redeem/eth/:cTokenAmount', async (req, res) => {
  const amtStr = String(req.params.cTokenAmount).trim();
  if (!/^\d+(\.\d+)?$/.test(amtStr)) {
    return res.sendStatus(400);
  }

  try {
    const mantissa = web3.utils.toBN('100000000');
    const base = web3.utils.toBN(web3.utils.toWei(amtStr, 'gwei')).div(web3.utils.toBN('1000000000')); // güvenli tam sayı dönüşümü
    const cTokenAmountScaled = base.mul(mantissa);

    await cEthContract.methods.redeem(cTokenAmountScaled).send({
      from: account.address,
      gas: 500000
    });
    return res.sendStatus(200);
  } catch (error) {
    return res.sendStatus(400);
  }
});

app.listen(port, () => console.log(`API server running on port ${port}`));
