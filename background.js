// 根据 URL 判断页面类型，返回应该显示的图标路径
function getIconForUrl(url) {
  const host = url.hostname;
  const pathname = url.pathname;
  if (host === 'github.com' && pathname.includes('/blob/')) {
    return 'icons/icon48.png';         // 绿色，blob 视图
  } else if (host === 'raw.githubusercontent.com') {
    return 'icons/icon48-raw.png';     // 橙色，raw 视图
  }
  // 其他页面不显示特殊图标，默认绿色
  return 'icons/icon48.png';
}

// 更新指定标签页的图标
async function updateIcon(tabId, url) {
  if (!url) return;
  try {
    const iconPath = getIconForUrl(new URL(url));
    await chrome.action.setIcon({ tabId, path: iconPath });
  } catch (e) {
    console.warn('更新图标失败', e);
  }
}

// 核心切换逻辑：返回切换后的 URL，如果没有则返回 null
function getSwitchedUrl(currentUrl) {
  const url = new URL(currentUrl);
  const { host, pathname } = url;

  // blob → raw
  if (host === 'github.com' && pathname.includes('/blob/')) {
    const newUrl = new URL(url);
    newUrl.host = 'raw.githubusercontent.com';
    newUrl.pathname = pathname.replace('/blob/', '/');
    return newUrl.toString();
  }
  // raw → blob
  else if (host === 'raw.githubusercontent.com') {
    const parts = pathname.split('/').filter(p => p);
    if (parts.length >= 3) {
      const [user, repo, branch, ...rest] = parts;
      const filePath = rest.join('/');
      return `https://github.com/${user}/${repo}/blob/${branch}/${filePath}`;
    } else {
      // 保底替换
      return currentUrl.replace('raw.githubusercontent.com', 'github.com').replace('/raw/', '/blob/');
    }
  }
  return null;
}

// 执行切换（工具栏点击或快捷键触发）
async function performSwitch(tab) {
  const switchedUrl = getSwitchedUrl(tab.url);
  if (switchedUrl) {
    await chrome.tabs.update(tab.id, { url: switchedUrl });
  } else {
    console.log('当前页面不支持切换');
  }
}

// 监听工具栏图标点击
chrome.action.onClicked.addListener((tab) => {
  performSwitch(tab);
});

// 监听快捷键命令
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'switch-view') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) performSwitch(tab);
  }
});

// 监听标签页更新，实时更新图标
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    updateIcon(tabId, tab.url);
  }
});

// 监听标签页激活（切换标签页时更新图标）
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  if (tab.url) updateIcon(activeInfo.tabId, tab.url);
});