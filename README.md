# Servicio de Administración de TechDistribution

Repositorio independiente de la aplicación de Administración. Contiene la
consola web, el servicio central de autenticación y usuarios, y la
infraestructura compartida de Kafka, proxy HTTPS y PostgreSQL para los
ambientes de test y producción.

## Identificación y procedencia

| Dato | Valor |
| --- | --- |
| Responsable | Alexandro Jesus Ceron Aviles (`AlexAviles345`) |
| Aplicación | `administration` |
| Repositorio | <https://github.com/AlexAviles345/servicio-administracion-inventario> |
| Repositorio origen | `C:\Users\CDS\Documents\Repositorios\inventory-purchases-platform` |
| Rama origen | `experiment/split-apps-without-gateway` |
| Commit origen | `64059842ee662c174225af21bc1969cb01e6385e` |
| Exportación | `tools/separated/export.mjs --app administration` |
| Dominio de producción | <https://tech-distribution.duckdns.org> |
| Rutas de test | <https://tech-distribution.duckdns.org/front-1-test/> (APIs en `/api-N-test/`) |
| Jobs Jenkins | `tech-distribution-administracion-test` / `tech-distribution-administracion-prod` |

El código se importó y adaptó desde el commit indicado; no se presenta como
una reimplementación desde cero. La [guía de separación](docs/plan-separacion.md)
conserva el alcance y las decisiones compartidas por los tres repositorios.

## Responsabilidades

- Auth centralizado: login, refresh, logout, cuenta, cambio de contraseña,
  usuarios, roles y asignaciones.
- Roles existentes: `ADMIN`, `INVENTORY_MANAGER` y `PURCHASES_AGENT`.
- Publicación transaccional de eventos de usuarios mediante outbox y Kafka.
- Consola administrativa React/PWA con tokens de acceso solo en memoria y
  cookies de refresh/CSRF.
- Proxy Nginx común para las tres interfaces y las tres APIs, sin API Gateway.
- Creación de Kafka y de las redes compartidas web, eventos y PostgreSQL.
- Propiedad del único PostgreSQL de test y prod (`postgres-shared`, proyecto
  `td-postgres`, `environments/deployment/compose.postgres.yml`), con
  `auth_db_<amb>` y `purchases_db_<amb>` aisladas por roles y por ambiente. Auth
  solo recibe credenciales de su `auth_db_<amb>`. Desplegar o detener la app no
  recrea ni detiene la base; `POSTGRES_ADMIN_PASSWORD` debe ser igual en test y
  prod.
- En desarrollo, PostgreSQL local de Auth publicado únicamente en
  `127.0.0.1:5432`.

Las rutas públicas comparten el mismo origen HTTPS: `/front-1/` (Administración),
`/front-2/` (Inventario), `/front-3/` (Compras), `/api-1/` (Auth), `/api-2/`
(Inventario) y `/api-3/` (Compras); `/` redirige a `/front-1/`. Nginx traduce cada
`/api-N/` a la ruta interna del servidor (`/api/auth`, `/api/inventory`,
`/api/purchases`), que no es accesible desde fuera.

Hay un único Nginx, en el despliegue de prod (`environments/deployment/compose.prod.yml`,
junto con Certbot). Escucha en `80/443` y tiene un `server` por dominio con las
mismas rutas (`nginx.conf.template` y `edge-server.conf`). Llega a los servicios de
cada ambiente por la red `td-ingress`, donde cada API y cliente de los tres repos
tiene un alias `td-prod-*` o `td-test-*`. Test no tiene Nginx ni publica puertos y
se abre como prod, sin puerto en la URL; sus bases y secretos siguen separados. Un
cambio de Nginx llega a ambos ambientes al desplegar prod.

## Estructura

```text
server/                          NestJS, TypeORM, PostgreSQL y outbox
client/                          React, Vite, PWA y Nginx del cliente
contracts/                       Contratos de eventos compartidos
environments/development/        PostgreSQL y Kafka para desarrollo local
environments/deployment/         Compose y ejemplos de test/prod
infrastructure/kafka/            Configuración del broker y tópicos
infrastructure/nginx/            Proxy HTTPS compartido
tools/                           Despliegue y seeds idempotentes
```

Las rutas originales `apps/backend/auth-service` y
`apps/frontend/admin-console` se conservan solo como evidencia de procedencia.
Este repositorio independiente no utiliza ni crea una carpeta `apps/`.

## Desarrollo local

Requisitos: Node.js 24, npm 11 y Docker Compose v2.

```powershell
npm run dev:infra

Set-Location server
Copy-Item .env.example .env
npm ci
npm run migration:run
npm run start:dev

Set-Location ../client
Copy-Item .env.example .env
npm ci
npm run dev
```

El `.env` de Auth debe definir un `JWT_SECRET` propio de desarrollo de al menos
32 bytes. No se versionan `.env` reales, contraseñas, tokens ni certificados.
Para detener la infraestructura local sin eliminar volúmenes:

```powershell
npm run dev:infra:down
```

## Validación

Servidor:

```powershell
Set-Location server
npm ci
npm run format:check
npm run lint
npm run build
npm test -- --runInBand
```

Cliente:

```powershell
Set-Location client
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

La prueba E2E del servidor requiere el PostgreSQL de desarrollo. Las pruebas de
Kafka que usan un broker real se habilitan explícitamente con `KAFKA_E2E=true`.

## Despliegue

Los ejemplos versionados están en `environments/deployment/`. Las copias reales
se almacenan fuera de Git como archivos secretos de Jenkins:

| Ambiente | Rama | Jenkinsfile | Credencial |
| --- | --- | --- | --- |
| Test | `test` | `Jenkinsfile.test` | `administration-test-env` |
| Producción | `prod` | `Jenkinsfile.prod` | `administration-prod-env` |

Para validar una configuración sin mostrar secretos:

```bash
TARGET_ENV=test ENV_FILE=/ruta/administration.test.env node tools/deploy.mjs config
TARGET_ENV=prod ENV_FILE=/ruta/administration.prod.env node tools/deploy.mjs config
```

Test ejecuta seeds del dominio `administration`; producción nunca ejecuta
seeds de demostración. La primera entrega coordinada se despliega en orden
Administración → Inventario → Compras.

## Flujo de ramas

`main` conserva solo el commit inicial. El desarrollo se integra mediante
`feature/*` o `fix/*` hacia `develop`; las promociones son `develop` → `test`
→ `prod`, siempre por pull request y con el check `application-ci` aprobado.

## Evidencia de integración

| Hito | Pull request | Merge en `develop` | Validación |
| --- | --- | --- | --- |
| Alcance y estructura | [#2](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/2) | `dc14433` | Exportación `client/` + `server/` |
| Servidor Auth | [#3](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/3) | `7005cc2` | Formato, lint, build y 137 pruebas |
| Cliente/PWA | [#4](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/4) | `80dd16a` | Formato, lint, tipos, build y 31 pruebas |
| PostgreSQL/Kafka/Nginx | [#5](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/5) | `b1e98f9` | Compose de desarrollo, test y producción |
| Seeds | [#6](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/6) | `4060b42` | Sintaxis y bloqueos de seguridad |
| CI/Jenkins | [#7](https://github.com/AlexAviles345/servicio-administracion-inventario/pull/7) | `dd54579` | `application-ci` aprobado |

El [CI de `develop`](https://github.com/AlexAviles345/servicio-administracion-inventario/actions/runs/47860736221)
validó definiciones de despliegue, cliente y servidor en 1m10s. El exportador
de procedencia corresponde a `64059842ee662c174225af21bc1969cb01e6385e`.

### Sincronización funcional posterior

El 7 de diciembre de 2026 se sincronizaron desde
`experiment/split-apps-without-gateway` las correcciones posteriores que
corresponden a Administración: rutas locales sin accesos cruzados, familias de
sesión renovable por aplicación y la nueva experiencia de perfil/Seguridad. La
referencia revisada fue `7fd256c4aec559d154def6e7b8e0251c893dae27`.

La sincronización se aplicó de forma selectiva sobre `client/` y `server/`; no
regeneró el repositorio ni reemplazó sus dominios, credenciales, pipelines,
Compose, Nginx, evidencia o documentación de procedencia.

Estas comprobaciones no se presentan como despliegue real. Siguen pendientes
la ejecución de Jenkins, DNS, certificados, `nginx -t`, seeds y recorrido
completo en EC2.
