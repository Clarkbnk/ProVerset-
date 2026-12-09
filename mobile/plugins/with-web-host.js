// Plugin de configuration : embarque l'application web et autorise le serveur local.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withInfoPlist } = require('expo/config-plugins');

let synced = false;
function syncWeb(projectRoot) {
  if (synced) return;
  execFileSync(process.execPath, [path.join(projectRoot, 'scripts', 'sync-web.mjs')], { stdio: 'inherit' });
  synced = true;
}

const releaseNetworkConfig = `<?xml version="1.0" encoding="utf-8"?>
<!-- HTTP en clair autorisé uniquement vers le serveur local qui sert l'application web embarquée. -->
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">localhost</domain>
  </domain-config>
</network-security-config>
`;

// En debug, Metro est joint en HTTP sur l'adresse du poste : tout le trafic en clair reste permis.
const debugNetworkConfig = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

module.exports = function withWebHost(config) {
  config = withDangerousMod(config, ['ios', (cfg) => {
    syncWeb(cfg.modRequest.projectRoot);
    return cfg;
  }]);

  config = withDangerousMod(config, ['android', (cfg) => {
    syncWeb(cfg.modRequest.projectRoot);
    const app = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src');
    writeFile(path.join(app, 'main', 'res', 'xml', 'network_security_config.xml'), releaseNetworkConfig);
    writeFile(path.join(app, 'debug', 'res', 'xml', 'network_security_config.xml'), debugNetworkConfig);
    return cfg;
  }]);

  config = withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application?.[0];
    if (application) application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return cfg;
  });

  config = withInfoPlist(config, (cfg) => {
    const ats = cfg.modResults.NSAppTransportSecurity || {};
    ats.NSAllowsLocalNetworking = true;
    cfg.modResults.NSAppTransportSecurity = ats;
    return cfg;
  });

  return config;
};
