# Деплой на Ubuntu

Проверено для Ubuntu 24.04 LTS. Схема: Docker Compose (PostgreSQL + API + SPA + nginx) на одном сервере, TLS — через Caddy или внешний reverse proxy.

## 1. Подготовка сервера

```bash
# обновление
sudo apt update && sudo apt upgrade -y

# Docker Engine + Compose plugin (официальный репозиторий)
sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
  sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# отдельный пользователь для приложения
sudo adduser --disabled-password --gecos "" rinkly
sudo usermod -aG docker rinkly
sudo su - rinkly
```

Проверка: `docker run --rm hello-world`.

## 2. Код и конфигурация

```bash
sudo mkdir -p /opt/rinkly && sudo chown rinkly:rinkly /opt/rinkly
git clone <repo-url> /opt/rinkly
cd /opt/rinkly

cp .env.example .env
nano .env
```

Минимальный production `.env`:

```env
POSTGRES_USER=rinkly
POSTGRES_PASSWORD=<длинный случайный пароль>
POSTGRES_DB=rinkly
JWT_SECRET=<случайная строка 32+ символа>
JWT_EXPIRES_IN=7d
FRONTEND_URL=https://club.example.com
HTTP_PORT=8080
```

Сгенерировать секреты:

```bash
openssl rand -hex 32
```

Используйте hex/буквенно-цифровые значения: спецсимволы вроде `@`, `:`, `/` нужно percent-кодировать в `DATABASE_URL`.

`FRONTEND_URL` должен точно совпадать с адресом в браузере (схема + домен, без слэша). Если frontend и API на разных доменах — перечислите оба через запятую.

## 3. Запуск

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

Миграции применяются автоматически при старте backend. Демо-данные (только для первого показа):

```bash
docker compose exec backend npm run seed
```

После seed **смените пароли** демо-аккаунтов или пересоздайте базу без seed:

```bash
docker compose down -v
docker compose up -d
```

Проверка:

```bash
curl -fsS http://127.0.0.1:8080/api/health
curl -I http://127.0.0.1:8080/
```

## 4. Домен и TLS

### Вариант A — Caddy (рекомендуется)

Caddy сам получает и обновляет сертификаты Let's Encrypt.

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | \
  sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | \
  sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

`/etc/caddy/Caddyfile`:

```caddyfile
club.example.com {
    encode gzip
    reverse_proxy 127.0.0.1:8080
}
```

```bash
sudo systemctl reload caddy
```

В `.env`: `FRONTEND_URL=https://club.example.com`, `HTTP_PORT=8080`. Порты 80/443 должны быть открыты, DNS A-запись домена направлена на сервер.

### Вариант B — существующий nginx на хосте

```nginx
server {
    listen 443 ssl http2;
    server_name club.example.com;

    ssl_certificate     /etc/letsencrypt/live/club.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/club.example.com/privkey.pem;

    client_max_body_size 2m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Сертификаты — `sudo certbot --nginx -d club.example.com`.

## 5. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

Порт `8080` (edge-nginx) наружу не открывайте — только localhost/reverse proxy.

## 6. Обновление версии

```bash
cd /opt/rinkly
git pull --ff-only
docker compose build --pull
docker compose up -d
docker compose exec backend npx prisma migrate deploy
```

`migrate deploy` идемпотентен; в Docker он уже выполняется при старте, отдельный вызов — для явного контроля. Перед обновлением сделайте дамп БД.

## 7. Бэкапы

Ежедневный дамп в `/var/backups/rinkly`:

```bash
sudo mkdir -p /var/backups/rinkly
sudo chown rinkly:rinkly /var/backups/rinkly

# crontab -e для пользователя rinkly
0 3 * * * cd /opt/rinkly && docker compose exec -T postgres pg_dump -U rinkly -d rinkly -Fc > /var/backups/rinkly/rinkly-$(date +\%F).dump
```

Ротация (хранить 14 дней):

```bash
find /var/backups/rinkly -name 'rinkly-*.dump' -mtime +14 -delete
```

Копируйте дампы за пределы сервера (S3, Backblaze B2, другой сервер). Раз в месяц проверяйте восстановление на тестовой БД:

```bash
docker compose exec -T postgres pg_restore -U rinkly -d rinkly_test --clean --if-exists < dump
```

## 8. Мониторинг и логи

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 nginx
docker stats --no-stream
```

Healthcheck-и уже описаны в compose: PostgreSQL (`pg_isready`), backend (`/api/health`), frontend (HTTP 200). При падении контейнеры перезапускаются (`restart: unless-stopped`).

Для внешнего мониторинга добавьте Uptime Kuma / Better Stack на `https://club.example.com/api/health`.

## 9. Чек-лист безопасности

- [ ] `JWT_SECRET` и `POSTGRES_PASSWORD` уникальные, 32+ символа, не из примера.
- [ ] `.env` с правами `600`, владелец `rinkly`; файл не в git.
- [ ] TLS включён, HTTP редиректит на HTTPS.
- [ ] Демо-аккаунты удалены/пароли сменены.
- [ ] Порт PostgreSQL (5432) и edge-nginx (8080) закрыты наружу.
- [ ] Настроены ежедневные бэкапы и проверено восстановление.
- [ ] Обновления безопасности: `sudo apt upgrade`, `docker compose build --pull` раз в месяц.
- [ ] SSH: ключи вместо пароля, `PermitRootLogin no`, fail2ban.

## 10. Откат

```bash
cd /opt/rinkly
git log --oneline -5
git checkout <previous-commit>
docker compose up -d --build
# при необходимости восстановите БД из дампа
```

Миграции в обратную сторону не откатываются автоматически. Если новая версия изменила схему несовместимо, восстановите дамп, сделанный перед обновлением.
