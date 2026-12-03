# Deployment

The published API serves both the REST/SignalR backend **and** the built React app
(from `wwwroot`), so production is a single process on one origin.

## Required configuration

Provide these via environment variables (preferred) or `appsettings.Production.json`:

| Setting | Env var | Notes |
|---|---|---|
| JWT signing key | `Jwt__Key` | Long random secret (≥ 32 bytes). **Required.** |
| DB location | `ConnectionStrings__Default` | e.g. `Data Source=/data/irrigation.db` |
| Weather API key | `Weather__ApiKey` | Optional; omit to disable weather. |
| Weather location | `Weather__Latitude`, `Weather__Longitude` | Needed if weather enabled. |

First launch: create the initial admin once the API is up:

```bash
curl -X POST http://<host>:8080/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"<strong-password>"}'
```

## Option A — Docker (recommended)

Build and run (x86 dev machine):

```bash
docker build -t irrigation .
docker run -d --name irrigation \
  -p 8080:8080 \
  -v irrigation-data:/data \
  -e Jwt__Key="$(openssl rand -base64 48)" \
  -e Weather__ApiKey="<owm-key>" \
  -e Weather__Latitude=51.5074 -e Weather__Longitude=-0.1278 \
  irrigation
```

Open `http://<host>:8080`.

### Raspberry Pi (ARM64)

The base images are multi-arch. Either build on the Pi directly (`docker build -t irrigation .`),
or cross-build from another machine and push:

```bash
docker buildx build --platform linux/arm64 -t <registry>/irrigation:latest --push .
```

Run a 64-bit Raspberry Pi OS for `linux/arm64`.

## Option B — systemd (no Docker)

On the Pi (with the .NET 10 runtime installed):

```bash
# from a build machine
dotnet publish src/IrrigationSystem.Api -c Release -o publish
# (frontend dist must be copied into publish/wwwroot first: npm run build && cp -r frontend/dist/* publish/wwwroot/)
# copy publish/ to the Pi, e.g. /opt/irrigation
```

`/etc/systemd/system/irrigation.service`:

```ini
[Unit]
Description=Irrigation SCADA
After=network.target

[Service]
WorkingDirectory=/opt/irrigation
ExecStart=/usr/bin/dotnet /opt/irrigation/IrrigationSystem.Api.dll
Environment=ASPNETCORE_URLS=http://0.0.0.0:8080
Environment=ConnectionStrings__Default=Data Source=/opt/irrigation/irrigation.db
Environment=Jwt__Key=<long-random-secret>
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now irrigation
```

## TLS

The container/service serves plain HTTP on 8080. Terminate TLS at a reverse proxy
(Caddy, nginx, Traefik) in front of it. HTTPS redirection is disabled outside Development
so the proxy owns TLS.
