# Tactical ERP Core

**ERP & Gestor de Producción a Medida (Full Stack Transaccional)** diseñado para la manufactura bajo pedido de uniformes tácticos, policiales, médicos e industriales.

Construido con arquitectura modular orientada al dominio, precisión financiera estricta (`Decimal` + `ROUND_HALF_UP`), control de concurrencia pesimista (`select_for_update`), trazabilidad inmutable de estados y generación nativa de documentos PDF A4 (`WeasyPrint`).

---

## 1. Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend API** | Python 3.12, Django 5.1, Django REST Framework 3.15, `drf-spectacular` (OpenAPI 3), `django-filter`, `django-extensions` |
| **Motor Documental PDF** | `WeasyPrint` + Plantillas HTML5/CSS3 paginadas A4 (`quote.html`, `receipt.html`) |
| **Persistencia & Caché** | PostgreSQL 16 (`Decimal` estricto, constraints relacionales y bloqueos `FOR UPDATE`) + Redis 7 |
| **Calidad & Testing** | Backend: `pytest`, `pytest-django`, `pytest-cov` · Frontend: `vitest`, `@testing-library/react`, `eslint` |
| **Frontend** | React 18, TypeScript 5 (`strict: true`), Vite 6, Tailwind CSS 3, `@tanstack/react-query`, `axios`, `lucide-react` |
| **Infraestructura** | Docker, Docker Compose y `Makefile` reproducible en un solo comando |

---

## 2. Estructura del Monorepo

```text
tactical-erp-core/
├── backend/
│   ├── config/                 # settings.py, urls.py, wsgi.py, asgi.py
│   ├── apps/
│   │   ├── core/               # TimeStampedUUIDModel, excepciones de dominio y utilidades
│   │   ├── clients/            # Clientes corporativos/individuales y fichas antropométricas
│   │   ├── catalog/            # Materia prima (telas/insumos), prendas base y Bill of Materials (BOM)
│   │   ├── production/         # Órdenes de producción, ítems, máquina de estados y logs inmutables
│   │   └── finance/            # Tasas cambiarias (USD/VES), pagos fraccionados y generación PDF
│   ├── templates/pdf/          # Plantillas HTML/CSS para cotización formal y recibo de abono
│   ├── scripts/
│   │   └── seed_demo_data.py   # Script idempotente con datos realistas anonimizados
│   ├── tests/                  # Suite de pruebas unitarias e integración con pytest
│   ├── Dockerfile
│   ├── manage.py
│   └── requirements.txt
├── frontend/                   # Aplicación base React 18 + TypeScript + Vite + Tailwind CSS
├── docker-compose.yml
├── Makefile
├── .env.example
└── README.md
```

---

## 3. Inicio Rápido (Un Solo Comando)

### Requisitos previos
- Docker Engine 24+ y Docker Compose v2+
- GNU Make (opcional en Windows; puedes ejecutar los comandos equivalentes de `docker compose`)

### Despliegue automático con Make
```bash
make setup
```

### Equivalente directo con Docker Compose (Windows PowerShell / Linux / macOS)
```powershell
Copy-Item .env.example .env
docker compose up -d --build
docker compose exec backend python manage.py migrate --noinput
docker compose exec backend python manage.py runscript seed_demo_data
```

Una vez levantado el entorno:
- **Frontend Web App:** `http://localhost:5173`
- **Documentación Interactiva Swagger UI:** `http://localhost:8000/api/docs/`
- **Esquema OpenAPI 3 JSON/YAML:** `http://localhost:8000/api/schema/`
- **Django Admin:** `http://localhost:8000/admin/` (Usuario demo creado por seed: `admin` / `TacticalAdmin2026!`)

---

## 4. Reglas Críticas de Dominio Implementadas

1. **Máquina de Estados Determinista (`ProductionOrder.transition_to`)**:
   - Flujo principal: `DRAFT -> QUOTED -> IN_CUTTING -> EMBROIDERY -> ASSEMBLY -> QUALITY_CONTROL -> DELIVERED` (con salida controlada a `CANCELLED` antes de entrega).
   - Ejecución envuelta en `@transaction.atomic` con `select_for_update()`.
   - **Descuento Atómico por Explosión de Materiales (BOM)**: Al transicionar por primera vez a `IN_CUTTING` (`stock_deducted=False`), el motor calcula el requerimiento total de insumos según los ítems y el BOM de cada prenda, bloquea las filas de `RawMaterial` en orden determinístico de PK (previniendo deadlocks), verifica disponibilidad y descuenta el inventario. Si algún insumo es insuficiente, aborta la transacción completa con `ValidationError`.
   - **Auditoría Inmutable**: Cada cambio de estado registra una entrada en `OrderStatusLog` protegida contra modificación o borrado.

2. **Tesorería Bimonetaria y Abonos Fraccionados (`Payment`)**:
   - Congelamiento automático de `exchange_rate_applied` consultando `ExchangeRate.get_latest_rate()` si no se suministra una tasa explícita.
   - Cálculo de `amount_local_currency` usando `Decimal.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)`.
   - Bloqueo transaccional sobre la orden padre para impedir sobrepagos concurrentes por encima de `balance_due_usd`.

---

## 5. Catálogo de Endpoints REST (`/api/v1/`)

| Módulo | Método & Ruta | Descripción |
| :--- | :--- | :--- |
| **Clientes** | `GET / POST /api/v1/clients/` | CRUD de clientes corporativos e individuales (búsqueda y filtros) |
| **Medidas** | `GET / POST /api/v1/measurements/` | Fichas antropométricas en cm vinculadas a cada cliente |
| **Insumos** | `GET / POST /api/v1/materials/` | Inventario de telas/insumos (`?low_stock=true` filtra críticos) |
| **Alertas Stock** | `GET /api/v1/materials/alerts/` | Lista inmediata de materias primas con `current_stock <= minimum_stock` |
| **Catálogo BOM** | `GET / POST /api/v1/garments/` | Prendas tácticas base con lectura/escritura de `bom_items` anidados |
| **Órdenes** | `GET / POST /api/v1/orders/` | Órdenes con totales calculados (`total_amount_usd`, `total_paid_usd`, `balance_due_usd`, `payment_status`) |
| **Transición** | `POST /api/v1/orders/{id}/transition/` | Transición atómica de estado `{"to_status": "IN_CUTTING", "comment": "..."}` |
| **Cotización PDF** | `GET /api/v1/orders/{id}/quote-pdf/` | Descarga cotización formal A4 generada con WeasyPrint |
| **Tasas BCV/Manual** | `GET / POST /api/v1/exchange-rates/` | Historial cambiario USD/VES y endpoint `/latest/` |
| **Pagos / Abonos** | `GET / POST /api/v1/payments/` | Registro de pagos fraccionados multimoneda |
| **Recibo PDF** | `GET /api/v1/payments/{id}/receipt-pdf/` | Descarga comprobante de abono A4 con tasa congelada y saldo restante |

---

## 6. Ejecución de Pruebas Automatizadas

```bash
make test
# o directamente:
docker compose exec backend pytest -v
```
