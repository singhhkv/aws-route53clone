# AWS Route 53 Web Console Clone

A fully functional, pixel-perfect clone of the AWS Route 53 web interface, featuring persistent storage in SQLite, a FastAPI backend API, and a Next.js (TypeScript/Tailwind CSS) frontend dashboard.

This clone focuses on recreating the actual AWS Route 53 user experience, sidebar navigation, search filters, paginated tables, right-aligned side drawers for resource creation, BIND zone file bulk imports, zone exports (JSON/BIND), and complex DNS routing policy validations (Simple, Weighted, Failover, Multivalue).

---

## 🛠️ Tech Stack & Architecture

- **Frontend**: Next.js 15 (App Router, TypeScript, Tailwind CSS, Lucide Icons)
- **Backend**: FastAPI (Python 3.14, Pydantic v2, Uvicorn, Python-Multipart)
- **Database**: SQLite (SQL schema with relational mapping, foreign keys, and cascading deletes)

---

## 📁 Project Structure

```text
/
├── backend/
│   ├── db.py                     # SQLite schema initialization & connection setup
│   ├── main.py                   # FastAPI application routers, validations, and BIND parser
│   ├── test_db_and_parser.py     # Backend unit test suite
│   ├── requirements.txt          # Python dependencies
│   └── route53.db                # SQLite database (generated on startup)
│
├── frontend/
│   ├── src/
│   │   ├── app/                  # Next.js page routing configuration (App Router)
│   │   ├── components/           # Reusable UI layouts (ConsoleLayout with AWS nav menus)
│   │   ├── context/              # AuthContext for session management and IAM profiles
│   │   └── utils/                # API fetch helpers with auth headers
│   ├── package.json              # Frontend node packages
│   └── tailwind.config.ts        # Tailwind stylesheet settings
│
└── README.md                     # Documentation & Setup guide
```

---

## 🚀 Setup & Execution Guide

Follow these steps to run the application locally.

### 1. Start the FastAPI Backend

1. Navigate to the root directory and install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
2. Launch the Uvicorn dev server:
   ```bash
   python backend/main.py
   ```
   The backend API will start running at [http://localhost:8000](http://localhost:8000).

### 2. Run Backend Unit Tests (Optional)

To verify SQLite database constraints and BIND parsing logic:
```bash
python backend/test_db_and_parser.py
```

### 3. Start the Next.js Frontend

1. Navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Launch the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your web browser.

4. Log in using the simulated AWS IAM credentials:
   - **Account ID**: `123456789012`
   - **IAM User Name**: `admin`
   - **Password**: `admin`

---

## 💾 Database Schema

The database (`backend/route53.db`) is automatically set up on startup. It is designed to mirror the relational layout of Route 53 domains and records.

### Hosted Zones Table (`hosted_zones`)
Stores details of Public and Private DNS zones.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` | Route 53 format: e.g. `Z0123456789ABC` |
| `name` | `TEXT` | `NOT NULL UNIQUE` | Domain name (e.g. `example.com.`) |
| `comment` | `TEXT` | | Description comment |
| `type` | `TEXT` | `CHECK(type IN ('Public', 'Private'))` | Public or Private hosted zone |
| `vpc_id` | `TEXT` | | Associated VPC ID (Private zones only) |
| `vpc_region` | `TEXT` | | Associated VPC Region (Private zones only) |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 Timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 Timestamp |

### DNS Records Table (`dns_records`)
Stores individual resource records. Uses foreign keys with `ON DELETE CASCADE` to delete all records when their parent zone is deleted.
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `hosted_zone_id`| `TEXT` | `FOREIGN KEY` references `hosted_zones(id)` | Parent Hosted Zone link |
| `name` | `TEXT` | `NOT NULL` | Fully qualified domain (e.g. `www.example.com.`) |
| `type` | `TEXT` | `CHECK(type IN ('A','AAAA','CNAME','TXT','MX','NS','PTR','SRV','CAA'))` | DNS Record Type |
| `ttl` | `INTEGER`| `NOT NULL` | Time to Live in seconds |
| `value` | `TEXT` | `NOT NULL` | Record value(s) (supports multiline) |
| `routing_policy`| `TEXT` | `CHECK(routing_policy IN ('Simple','Weighted','Failover','Multivalue'))` | Route 53 policy selector |
| `set_identifier`| `TEXT` | | Differentiator ID for Weighted/Failover |
| `weight` | `INTEGER`| `CHECK(weight >= 0 AND weight <= 255)` | Traffic ratio (Weighted policy only) |
| `failover_type` | `TEXT` | `CHECK(failover_type IN ('PRIMARY','SECONDARY'))` | Active/Passive role (Failover policy only) |
| `health_check_id`| `TEXT`| | Associated health monitor |
| `created_at` | `TEXT` | `NOT NULL` | ISO-8601 Timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO-8601 Timestamp |

---

## 🌐 API Endpoint Reference

All endpoints expect the header `Authorization: Bearer mock-aws-token-12345` except for the login route.

### Authentication
- `POST /api/auth/login` - Authenticate IAM credentials and return token
- `POST /api/auth/logout` - Clear user session
- `GET /api/auth/me` - Retrieve current mocked IAM profile info

### Hosted Zones CRUD
- `GET /api/hosted-zones` - Get paginated hosted zones list (supports query text & type filters)
- `POST /api/hosted-zones` - Create a new hosted zone *(Automatically injects default NS and SOA records)*
- `GET /api/hosted-zones/{id}` - Retrieve details of a hosted zone
- `PUT /api/hosted-zones/{id}` - Update zone description (name and type are immutable)
- `DELETE /api/hosted-zones/{id}` - Delete hosted zone and cascade delete all associated records

### DNS Records CRUD
- `GET /api/hosted-zones/{zone_id}/records` - List all records inside a zone (supports text query, type, and policy filters)
- `POST /api/hosted-zones/{zone_id}/records` - Create a new DNS record set
- `PUT /api/hosted-zones/{zone_id}/records/{record_id}` - Update a DNS record's values, TTL, or policy config
- `DELETE /api/hosted-zones/{zone_id}/records/{record_id}` - Delete a DNS record
- `POST /api/hosted-zones/{zone_id}/records/bulk-delete` - Delete multiple DNS records in a single transaction

### BIND Import & Export (Bonus features)
- `POST /api/hosted-zones/{zone_id}/import` - Accepts upload of standard BIND file, parses it, and creates records
- `GET /api/hosted-zones/{zone_id}/export` - Exports hosted zone records as a download (`format=bind` or `format=json`)

---

## 🌟 Advanced Features & Workflows

### ⌨️ Keyboard Shortcuts
Global hotkeys are supported to speed up DNS console navigation:
- **`N` / `n`**: Opens the Create Hosted Zone drawer (on list view) or Create Record drawer (on detail view).
- **`S` / `s`**: Focuses search/filter input instantly.
- **`E` / `e`**: Opens edit dialog/drawer for selected item (when exactly one row is checked).
- **`Delete` / `Backspace`**: Triggers bulk deletion confirmation for all selected rows.
- **`Escape`**: Closes modals, drawers, clears table selections, and unfocuses search elements.

### 🌗 Dark Mode Theme Toggle
- A theme switch button (Sun/Moon icon) is integrated next to the profile menu in the header.
- Uses standard CSS hue-rotation filters that cleanly invert backgrounds while preserving critical AWS console hues (keeping links blue and buttons orange).
- Disables double inversion on the main navigation panel to match the AWS native dark header style.

### 🗳️ Multi-Select Bulk Operations
- Fully supports selecting multiple rows from the records grid.
- Allows deleting custom records in batches.
- Checks and disables the batch delete action with tooltips if default apex NS/SOA records are selected in the deletion queue.

---

## 🔒 Simulated Route 53 Workflows & Validations

To keep the clone behaving like the authentic AWS Route 53 web console rather than a generic database editor, the following restrictions are implemented:

1. **Auto-generated Default Records**: When you create a hosted zone, the backend automatically generates a default **SOA** record and an **NS** record with four AWS DNS servers (e.g. `ns-2048.awsdns-64.com.`).
2. **Immutable System Records Protection**: The system prevents deleting the zone's default NS or SOA records, and blocks modifying their names or types.
3. **FQDN Normalization**: Record names are automatically completed. For example, typing `www` inside `example.com.` translates to `www.example.com.`.
4. **Collision and Mixed Routing Policy Controls**:
   - If a `Simple` record exists for a name/type, you cannot add another record for that name/type (you must edit the existing one to add values).
   - If a `Weighted`, `Failover`, or `Multivalue` record exists, all future records with the same name and type must share that policy and specify a unique **Set ID (Differentiator)**. You cannot mix `Simple` records with `Weighted` or `Failover` records.
5. **Private Zone VPC Isolation**: Private hosted zones require and display VPC associations (VPC ID and VPC Region), which are visualised in a dedicated sidebar/tab structure.
