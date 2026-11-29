#!/bin/sh
# TTDarts 專用部署：Vercel 登入資料放在 ~/.vercel-ttdarts，
# 跟其他專案（例如 jiji）共用的預設登入分開，彼此切換帳號不會互相蓋掉。
# 第一次使用先登入一次：vercel login --global-config ~/.vercel-ttdarts
set -e
cd "$(dirname "$0")/.."
exec vercel deploy --prod --yes --global-config "$HOME/.vercel-ttdarts" "$@"
