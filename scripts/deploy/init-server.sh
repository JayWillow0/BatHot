#!/usr/bin/env bash
# One-time init for a fresh Aliyun ECS (or any bare Ubuntu 24.04 LTS box) reproducing the
# verified server setup of 2026-10-21 (docs/deploy-aliyun.md). Run as root. Idempotent:
# every step checks before changing anything, so re-running after a partial failure is safe.
#
#   timezone -> swap 4G -> ufw (SSH only) -> sshd key-only hardening -> fail2ban ->
#   docker-ce (Tencent mirror: the Aliyun docker repo was mid-sync on 2026-10-21) ->
#   daemon.json (public registry mirrors + log rotation) -> clone BatHot to /opt/bathot
#
# Key material is NOT handled here: the read-only deploy key and the two .env files are
# created by LiuYang only (AGENTS.md red line) - the checklist at the end lists them.
set -euo pipefail

ROOT="${ROOT:-/opt/bathot}"
REPO="${REPO:-git@github.com:JayWillow0/BatHot.git}"

[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 1; }

echo "== [1/8] timezone =="
timedatectl set-timezone Asia/Shanghai

echo "== [2/8] swap 4G =="
if [ -z "$(swapon --show)" ]; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
else
  echo "  already present, skipped"
fi

echo "== [3/8] ufw (SSH only) + fail2ban install =="
apt-get -o DPkg::Lock::Timeout=180 update -qq
apt-get -o DPkg::Lock::Timeout=180 install -y -qq ufw fail2ban >/dev/null
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow 22/tcp >/dev/null
ufw --force enable >/dev/null

echo "== [4/8] sshd key-only hardening =="
cat > /etc/ssh/sshd_config.d/99-bathot-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
sshd -t && systemctl restart ssh

echo "== [5/8] fail2ban =="
systemctl enable --now fail2ban >/dev/null 2>&1 || true

echo "== [6/8] docker-ce via Tencent mirror =="
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.asc] https://mirrors.cloud.tencent.com/docker-ce/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
  apt-get -o DPkg::Lock::Timeout=180 update -qq
  DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=180 install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi
systemctl enable --now docker >/dev/null 2>&1 || true

echo "== [7/8] daemon.json (registry mirrors + log rotation) =="
mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ]; then
  MIRRORS=""
  for m in https://docker.m.daocloud.io https://docker.1ms.run https://hub.rat.dev; do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "$m/v2/" || echo 000)
    if [ "$code" != "000" ] && [ "$code" != "404" ]; then MIRRORS="${MIRRORS} \"$m\","; fi
  done
  cat > /etc/docker/daemon.json <<EOF
{
  "registry-mirrors": [${MIRRORS%,}],
  "log-driver": "json-file",
  "log-opts": { "max-size": "20m", "max-file": "3" }
}
EOF
  systemctl restart docker
fi

echo "== [8/8] clone =="
if [ ! -d "$ROOT/.git" ]; then
  mkdir -p "$(dirname "$ROOT")"
  git clone "$REPO" "$ROOT"
fi

cat <<'EOF'

init-server done. Remaining steps (by hand, LiuYang only for key material):

  1. deploy key: put the read-only pull key at ~/.ssh/id_ed25519_bathot_pull (chmod 600)
     and ~/.ssh/config:
         Host github.com
             HostName github.com
             User git
             IdentityFile ~/.ssh/id_ed25519_bathot_pull
             IdentitiesOnly yes
     fallback when port 22 degrades: HostName ssh.github.com + Port 443
  2. ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts
  3. create /opt/bathot/.env and /opt/bathot/.env.acad (see docs/deploy-aliyun.md §1)
  4. cd /opt/bathot && docker compose up -d
  5. docker compose --env-file .env.acad -f docker-compose.acad.yml up -d
  6. verify: bash scripts/deploy/sync-and-deploy.sh   (reports "no change" + health)
EOF
