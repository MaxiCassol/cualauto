#!/usr/bin/env bash
# Se ejecuta UNA vez en el VPS de Hostinger (Ubuntu con Node). Uso: bash deploy/setup-vps.sh tudominio.com.ar
set -euo pipefail
DOMINIO="${1:?Pasá el dominio, ej: cualauto.com.ar}"
APP_DIR="${APP_DIR:-/var/www/cualauto}"
REPO="${REPO:?Exportá REPO=git@github.com:usuario/cualauto.git}"

command -v node >/dev/null || { echo "Instalá Node 20+ primero (Hostinger tiene plantilla con Node)"; exit 1; }
sudo npm i -g pm2
sudo apt-get update -y && sudo apt-get install -y nginx certbot python3-certbot-nginx git

sudo mkdir -p "$APP_DIR" && sudo chown "$USER":"$USER" "$APP_DIR"
[ -d "$APP_DIR/.git" ] || git clone "$REPO" "$APP_DIR"
cd "$APP_DIR"
[ -f .env ] || { cp .env.example .env; echo ">> Editá $APP_DIR/.env con tus credenciales de InfoAuto"; }
npm ci --omit=dev
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
pm2 startup systemd -u "$USER" --hp "$HOME" | tail -1 | sudo bash || true

sudo sed "s/TU_DOMINIO/$DOMINIO/g" deploy/nginx.conf > /tmp/cualauto.conf
sudo mv /tmp/cualauto.conf /etc/nginx/sites-available/cualauto
sudo ln -sf /etc/nginx/sites-available/cualauto /etc/nginx/sites-enabled/cualauto
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d "$DOMINIO" -d "www.$DOMINIO" --non-interactive --agree-tos -m "admin@$DOMINIO" || echo ">> Certbot falló: revisá que el DNS apunte al VPS y volvé a correrlo"
echo ">> Listo. La app corre en pm2 (pm2 logs cualauto) detrás de nginx en https://$DOMINIO"
