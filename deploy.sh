#!/data/data/com.termux/files/usr/bin/bash
set -e
npm run build
cp -r dist/* docs/
git add .
git commit -m "update $(date +%H:%M)"
git push
echo "✅ Обновлено! Через 1-2 минуты будет на сайте."
