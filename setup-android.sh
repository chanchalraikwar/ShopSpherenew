#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[[ -f angular.json && -f src/main.ts ]] || { echo 'Extract into shopsphere-ui first'; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<22 || (a===22 && b<22)) { console.error("Use Node 24 LTS or a compatible recent Node 22 release"); process.exit(1); }'
if [[ -d android || -f capacitor.config.ts || -f capacitor.config.js ]]; then
  echo 'Existing native project/config detected; review and merge configuration manually before continuing.'; exit 1
fi
npm install @capacitor/core@8 @capacitor/android@8 @capacitor/app@8
npm install -D @capacitor/cli@8
node <<'JS'
const fs=require('fs');
const p='package.json'; const pkg=JSON.parse(fs.readFileSync(p));
Object.assign(pkg.scripts,{'android:sync':'npm run build -- --configuration production && npx cap sync android','android:open':'npx cap open android'});
fs.writeFileSync(p,JSON.stringify(pkg,null,2)+'\n');
const main='src/main.ts'; let s=fs.readFileSync(main,'utf8');
if(!s.includes('./android-bootstrap')) {s="import './android-bootstrap';\n"+s;fs.writeFileSync(main,s);}
JS
npm run build -- --configuration production
[[ -f dist/shopsphere-ui/browser/index.html ]] || { echo 'Angular output differs from expected webDir'; exit 1; }
npx cap add android
npx cap sync android
npx cap open android
