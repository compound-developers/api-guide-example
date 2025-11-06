# Smart Contract API Example

Example code for building your own Ethereum smart contract API in Node.js (https://nodejs.org/en/download/).

## Setup

git clone git@github.com:compound-developers/api-guide-example.git
cd api-guide-example
npm install

**config.json**

The listed contract addresses and ABIs might be out of date. Confirm them here: https://compound.finance/docs#networks.

**server.js**

1. Set an environment variable for the Ethereum wallet private key.
2. Replace the HTTP Provider URL with your own (Infura provides free API keys: https://infura.io/).

Example snippet:

    const Web3 = require('web3');
    const walletPrivateKey = process.env.WALLET_PRIVATE_KEY;
    const web3 = new Web3('https://mainnet.infura.io/v3/_YOUR_API_KEY_HERE_');

## Running

node server.js

## API Endpoint Example Calls

These are example calls you can make with cURL (https://curl.se/download.html).

    curl localhost:3000/wallet-balance/eth/
    curl localhost:3000/wallet-balance/ceth/
    curl localhost:3000/supply/eth/9000
    curl localhost:3000/protocol-balance/eth/
    curl localhost:3000/redeem/eth/123

Here is an example of outputs for a series of API calls. The wallet started with 100 ETH.

    curl localhost:3000/wallet-balance/eth/
    > 100

    curl localhost:3000/wallet-balance/ceth/
    > 0

    curl localhost:3000/supply/eth/5
    > OK

    curl localhost:3000/protocol-balance/eth/
    > 4.999999999885010676

    curl localhost:3000/wallet-balance/eth/
    > 94.99788632

    curl localhost:3000/wallet-balance/ceth/
    > 249.85542658

    curl localhost:3000/redeem/eth/249.85542658
    > OK

    curl localhost:3000/protocol-balance/eth/
    > 0

    curl localhost:3000/wallet-balance/ceth/
    > 0

    curl localhost:3000/wallet-balance/eth/
    > 99.995909700269046879
