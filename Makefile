.PHONY: dev build test fmt demo clean

dev:            ## run the web demo locally at http://127.0.0.1:5173
	cd web && npm install && npm run dev

build:          ## typecheck + production build of the web demo
	cd web && npm install && npm run build

test:           ## install Solidity deps on first run, then run the 27 Foundry tests
	cd contracts && ([ -d lib/forge-std ] || forge install foundry-rs/forge-std@v1.18.0 --no-commit) && ([ -d lib/openzeppelin-contracts ] || forge install OpenZeppelin/openzeppelin-contracts@v5.1.0 --no-commit) && forge test

fmt:            ## check Solidity formatting
	cd contracts && forge fmt --check

demo:           ## deploy + claim + settle for real on a throwaway local anvil (chainId 1439)
	bash contracts/script/local-demo.sh

clean:          ## remove build artifacts
	rm -rf web/dist contracts/out contracts/cache contracts/broadcast
