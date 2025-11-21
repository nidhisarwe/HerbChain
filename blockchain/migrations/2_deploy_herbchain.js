const HerbChain = artifacts.require("HerbChain");

module.exports = function (deployer) {
  deployer.deploy(HerbChain);
};
