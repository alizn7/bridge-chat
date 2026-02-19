# راهنمای تانل (Bridge Tunnel)

## گزینه ۱: Cloudflare Tunnel (توصیه شده)

### روی سرور داخل ایران:
```bash
# نصب cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o cloudflared.deb
sudo dpkg -i cloudflared.deb

# ورود به Cloudflare
cloudflared tunnel login

# ایجاد تانل
cloudflared tunnel create bridge-tunnel

# اجرا
cloudflared tunnel run --url http://localhost:80 bridge-tunnel
```

## گزینه ۲: Rathole (سرور relay خارج + داخل ایران)

### معماری:
```
کاربر خارج ← سرور relay (خارج ایران) ← Rathole ← سرور اصلی (ایران)
```

### نصب سریع با Docker Compose:
```bash
# روی سرور relay (خارج ایران):
docker compose -f docker-compose-relay.yml up -d

# روی سرور اصلی (ایران):
docker compose -f docker-compose-tunnel-client.yml up -d
```

## گزینه ۳: FRP (Fast Reverse Proxy)

### روی سرور خارج (frps.ini):
```ini
[common]
bind_port = 7000
token = YOUR_SECRET_TOKEN
```

### روی سرور داخل (frpc.ini):
```ini
[common]
server_addr = YOUR_RELAY_SERVER_IP
server_port = 7000
token = YOUR_SECRET_TOKEN

[bridge-http]
type = http
local_ip = 127.0.0.1
local_port = 80
custom_domains = your-domain.com
```
