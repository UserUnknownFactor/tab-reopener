if (typeof browser !== "undefined" && browser.runtime && browser.runtime.onInstalled) {
  browser.runtime.onInstalled.addListener(function (details) {
    if (details.reason === "install") {
    }
  });
}