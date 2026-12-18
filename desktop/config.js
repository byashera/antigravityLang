const path = require('path');
const os = require('os');

function getPaths() {
  const home = os.homedir();
  const platform = process.platform;

  let desktopAppPath = null;
  let desktopUserConfigPath = null;

  if (platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');

    desktopAppPath = path.join(localAppData, 'Programs', 'Antigravity');
    desktopUserConfigPath = path.join(appData, 'Antigravity');
  } else if (platform === 'darwin') {

    desktopAppPath = '/Applications/Antigravity.app/Contents/Resources/app';
    desktopUserConfigPath = path.join(home, 'Library', 'Application Support', 'Antigravity');
  } else {
    // Linux

    desktopAppPath = '/opt/Antigravity/resources/app';
    desktopUserConfigPath = path.join(home, '.config', 'Antigravity');
  }

  return {
    platform,
    home,
    desktop: {
      appPath: desktopAppPath,
      backupPath: path.join(process.env.LOCALAPPDATA || home, "Antigravity Turkce", "backups"),
      userConfigPath: desktopUserConfigPath
    }
  };
}

module.exports = {
  getPaths
};
