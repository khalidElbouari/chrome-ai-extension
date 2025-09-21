// background.js
chrome.runtime.onInstalled.addListener(async () => {
  // Make the side panel open automatically when the toolbar icon is clicked
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// (Optional) also set on browser startup in case the worker was reloaded
chrome.runtime.onStartup.addListener(async () => {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});
