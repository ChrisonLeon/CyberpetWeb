'use strict';

function getPlatform(navigator) {
  const {userAgent, platform, maxTouchPoints, userAgentData} = navigator;
  const hint = userAgentData?.platform;
  if (/iPhone|iPad|iPod/.test(userAgent) || platform === 'MacIntel' && maxTouchPoints > 1 || hint === 'iOS') return 'ios';
  if (/Windows Phone/.test(userAgent)) return 'other';
  if (/CrOS/.test(userAgent) || hint === 'Chrome OS') return 'chromeos';
  if (/Android/.test(userAgent) || hint === 'Android') return 'android';
  if (/Windows/.test(userAgent) || hint === 'Windows') return 'windows';
  if (/Macintosh|Mac OS X/.test(userAgent) || hint === 'macOS') return 'mac';
  if (/Linux/.test(userAgent) || hint === 'Linux') return 'linux';
  return 'other';
}

function getArchitecture(platform, agent, hints) {
  const {architecture, bitness, wow64} = hints;
  if (architecture === 'arm' && bitness === '32') return 'arm';
  if (architecture === 'arm' && (bitness === '64' || platform === 'mac')) return 'arm64';
  if (architecture === 'x86') {
    if (bitness === '64' || wow64) return 'x64';
    if (bitness === '32') return 'x86';
    if (platform === 'mac') return 'x64';
  }

  if (/\b(?:aarch64|arm64)\b/i.test(agent)) return 'arm64';
  if (/\barm(?:v[5-8][a-z]*|32)\b/i.test(agent)) return 'arm';
  // Chromium can advertise a generic x64 user-agent string. Safari's "Intel Mac"
  // string is also used on Apple silicon.
  if (platform === 'mac' || /\b(?:Chrome|Chromium|Edg|OPR)\//.test(agent)) return null;
  if (/WOW64|(?:Win64;\s*)?x64|x86_64|amd64/i.test(agent)) return 'x64';
  if (/\bi[3-6]86\b|\bx86\b/i.test(agent)) return 'x86';
  return null;
}

function getDownload(navigator, hints) {
  const platform = getPlatform(navigator);
  const agent = navigator.userAgent;
  const architecture = getArchitecture(platform, agent, hints);
  const recommendation = (id, title, description = '已高亮下方的对应安装包。你也可以为其他设备选择版本。') => ({
    state: 'recommended', id, title, description, options: []
  });
  const notice = (state, title, description, options = []) => ({state, title, description, options});

  switch (platform) {
    case 'mac': {
      // macOS 10.15.7 in the user-agent is frozen in several browsers.
      const [major, minor] = (hints.platformVersion || '').split('.').map(Number);
      if (major >= 11 && major < 13 || major === 10 && minor > 0) {
        return notice('unavailable', '这个 macOS 版本超出支持范围', 'Cyberpet 需要 macOS 13 或更新版本。也可以在线试玩。');
      }
      if (architecture === 'arm64') return recommendation('mac-arm64', '为你推荐 macOS arm64 · Apple 芯片');
      if (architecture === 'x64') return recommendation('mac-x64', '为你推荐 macOS x64 · Intel');
      return notice('choice', '在这台 Mac 上请选择芯片版本', '打开「 → 关于本机」。看到 Apple 芯片就选 arm64，看到 Intel 处理器就选 x64。', ['mac-arm64', 'mac-x64']);
    }
    case 'windows': {
      const version = /Windows NT (\d+(?:\.\d+)?)/.exec(agent)?.[1];
      if (version && Number(version) < 10) {
        return notice('unavailable', '这个 Windows 版本超出支持范围', '可选择 Windows 10 / 11 x64 或 Windows 11 ARM64 安装包，也可以在线试玩。');
      }
      if (architecture === 'x64') return recommendation('windows-x64', '为你推荐 Windows x64');
      if (architecture === 'arm64') {
        const platformVersion = Number.parseInt(hints.platformVersion, 10);
        if (platformVersion >= 1 && platformVersion < 13) {
          return notice('unavailable', 'Windows ARM64 安装包适用于 Windows 11', '检测到较早的 Windows 版本，你可以在线试玩。');
        }
        return recommendation('windows-arm64', '为你推荐 Windows ARM64', '请确认设备运行 Windows 11，再下载已高亮的 ARM64 安装包。');
      }
      if (architecture) return notice('unavailable', '当前没有适合此架构的 Windows 安装包', '32 位 Windows 暂无安装包，你可以在线试玩。');
      return notice('choice', '检测到 Windows，请核对系统类型', '在「设置 → 系统 → 关于」查看系统类型，然后选择 x64 或 Windows 11 ARM64。', ['windows-x64', 'windows-arm64']);
    }
    case 'linux':
      if (architecture === 'x64') return recommendation('linux-amd64', '为你推荐 Linux amd64');
      if (architecture === 'arm64') return recommendation('linux-arm64', '为你推荐 Linux ARM64', '已高亮 ARM64 的 DEB 安装包，安装验收使用 Ubuntu 24.04。');
      if (architecture) return notice('unavailable', '当前没有适合此架构的 Linux 安装包', '安装包支持 amd64 和 ARM64 桌面，你可以在线试玩。');
      return notice('choice', '检测到 Linux，请核对处理器架构', '在终端运行 uname -m。x86_64 选 amd64，aarch64 选 ARM64。', ['linux-amd64', 'linux-arm64']);
    case 'android': {
      const major = Number.parseInt(hints.platformVersion || /Android (\d+)/.exec(agent)?.[1], 10);
      if (major > 0 && major < 8) {
        return notice('unavailable', '这个 Android 版本超出支持范围', '安装包需要 Android 8.0 或更新版本。也可以在线试玩。');
      }
      return recommendation('android', '为你推荐 Android APK', '请在 Android 8.0 或更新版本上安装。已高亮下方的 Android 安装包。');
    }
    case 'ios':
      return notice('unavailable', 'iPhone 和 iPad 暂无安装包', '你可以在线试玩，也可以为其他设备手动选择安装包。');
    case 'chromeos':
      return notice('unavailable', 'ChromeOS 暂无官方安装包', '你可以在线试玩，也可以为其他设备手动选择安装包。');
    default:
      return notice('choice', '请选择要安装的设备', '浏览器未能确认系统。请在下方手动选择，或直接在线试玩。');
  }
}

async function detectDownload() {
  let hints = {};
  try {
    hints = await navigator.userAgentData?.getHighEntropyValues(['architecture', 'bitness', 'wow64', 'platformVersion']) ?? {};
  } catch {
    // Device details may be withheld by the browser or an embedding policy.
  }
  const match = getDownload(navigator, hints);
  document.querySelector('.device-status').dataset.state = match.state;
  document.getElementById('device-title').textContent = match.title;
  document.getElementById('device-description').textContent = match.description;

  for (const id of match.options) document.getElementById(id).classList.add('is-option');
  if (!match.id) return;
  const card = document.getElementById(match.id);
  card.classList.add('is-recommended');
  card.querySelector('.recommendation').hidden = false;
  const platform = card.querySelector('h3').textContent;
  const button = document.getElementById('hero-download');
  button.firstChild.textContent = '下载 ' + platform + ' ';
  button.href = '#' + match.id;
}

function selectCode(code) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(code);
  selection.removeAllRanges();
  selection.addRange(range);
}

const copyStatus = document.getElementById('copy-status');
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  let reset;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = '已复制';
      copyStatus.textContent = '已复制提取码 ' + button.dataset.copy;
    } catch {
      selectCode(button.previousElementSibling);
      button.textContent = '已选中';
      copyStatus.textContent = '提取码已选中，请手动复制。';
    }
    reset = setTimeout(() => { button.textContent = '复制'; }, 2300);
  });
}

const gallery = document.querySelector('.features');
const galleryVideos = gallery.querySelectorAll('video');
gallery.addEventListener('play', event => {
  for (const video of galleryVideos) {
    if (video !== event.target && !video.paused) video.pause();
  }
}, true);

detectDownload();
