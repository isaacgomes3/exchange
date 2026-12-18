"use strict";

const KEY = "tls_enabled";

const box = document.getElementById("enabled");

chrome.storage.local.get({ [KEY]: true }, (data) => {
  box.checked = data[KEY] !== false;
});

box.addEventListener("change", () => {
  const enabled = box.checked;
  chrome.storage.local.set({ [KEY]: enabled }, () => {
    chrome.tabs.query({ url: ["https://ticklay.com/*", "https://www.ticklay.com/*"] }, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, { type: "TLS_SET_ENABLED", enabled }).catch(() => {});
      }
    });
  });
});