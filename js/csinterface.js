/* Minimal, rock-solid Adobe CEP bridge with browser fallback */
(function (global) {
  function AECEPBridge() {
    this.cep = global.__adobe_cep__ || null;
  }

  AECEPBridge.prototype.inCEPHost = function () {
    return Boolean(this.cep && typeof this.cep.evalScript === "function");
  };

  AECEPBridge.prototype.evalScript = function (script, callback) {
    if (this.inCEPHost()) {
      this.cep.evalScript(script, function (res) {
        if (typeof callback === "function") {
          callback(res);
        }
      });
    } else if (typeof callback === "function") {
      callback("");
    }
  };

  AECEPBridge.prototype.openURL = function (url) {
    if (!url) return;
    if (this.cep && typeof this.cep.openURLInDefaultBrowser === "function") {
      this.cep.openURLInDefaultBrowser(url);
    } else {
      global.open(url, "_blank");
    }
  };

  global.AECEPBridge = AECEPBridge;
})(window);
