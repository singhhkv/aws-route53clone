# AWS Route53 Clone Implementation Plan

An AWS Route53 clone featuring a Next.js (TypeScript) frontend, FastAPI (Python) backend, and SQLite persistent database. The project will replicate the look, feel, and workflows of the AWS Route53 console, including Hosted Zones and DNS record management.

## User Review Required

Please review the following architectural options:

> [!IMPORTANT]
> **1. Styling Framework Choice (Tailwind CSS vs. Vanilla CSS)**
> Recreating the complex AWS Route53 interface (consisting of dark navigation bars, global searches, left sidebars, split-pane tables, sliders, detail tabs, and creation drawers) is most efficiently done using Tailwind CSS.
> - **Option A (Recommended)**: Initialize the Next.js app with Tailwind CSS (v4) to achieve the exact AWS styling with clean, responsive utility code.
> - **Option B**: Use Vanilla CSS / CSS Modules.
> *Please specify your preference in your feedback.*

> [!NOTE]
> **2. BIND Zone File Parsing**
> We propose building a lightweight BIND zone file parser in the Python backend to support importing DNS records from standard `.zone` files and exporting hosted zones. Let us know if there are specific DNS records/directives you need supported beyond standard A, CNAME, TXT, MX, NS, SRV, AAAA, CAA, and PTR.

---

## Proposed System Architecture

### 1. Database Schema (SQLite)

We will use a SQLite database (`route53.db`) with two main tables. The schemas will support cascading deletes and Route53 specific configurations (like routing policies, weights, failover, etc.).

```sql
-- Table: hosted_zones
CREATE TABLE IF NOT EXISTS hosted_zones (
    id TEXT PRIMARY KEY,               -- e.g. 'Z0123456789ABCDEF' (Route53 style)
    name TEXT NOT NULL UNIQUE,         -- e.g. 'example.com.' (with trailing dot)
    comment TEXT,                      -- Description
    type TEXT NOT NULL CHECK(type IN ('Public', 'Private')),
    vpc_id TEXT,                       -- VPC ID (only for Private zones)
    vpc_region TEXT,                   -- VPC Region (only for Private zones)
    created_at TEXT NOT NULL,          -- ISO-8601 string
    updated_at TEXT NOT NULL           -- ISO-8601 string
);

-- Table: dns_records
CREATE TABLE IF NOT EXISTS dns_records (
    id TEXT PRIMARY KEY,               -- UUID
    hosted_zone_id TEXT NOT NULL,      -- Foreign key to hosted_zones
    name TEXT NOT NULL,                -- e.g. 'sub.example.com.'
    type TEXT NOT NULL CHECK(type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA')),
    ttl INTEGER NOT NULL,              -- TTL in seconds (e.g., 300, 3600)
    value TEXT NOT NULL,               -- Multi-line string (one record value per line)
    routing_policy TEXT NOT NULL CHECK(routing_policy IN ('Simple', 'Weighted', 'Failover', 'Multivalue')),
    set_identifier TEXT,               -- Unique identifier for weighted/failover records
    weight INTEGER,                    -- Weight (0-255) for Weighted records
    failover_type TEXT CHECK(failover_type IN ('PRIMARY', 'SECONDARY')),
    health_check_id TEXT,              -- Mocked health check association
    created_at TEXT NOT NULL,          -- ISO-8601 string
    updated_at TEXT NOT NULL,          -- ISO-8601 string
    FOREIGN KEY (hosted_zone_id) REFERENCES hosted_zones(id) ON DELETE CASCADE
);
```

### 2. Backend API (FastAPI)

The FastAPI application will reside in `backend/` and run on port `8000`.

**Endpoints:**
- **Authentication (Mocked)**
  - `POST /api/auth/login` -> Mocks session cookie/token creation.
  - `POST /api/auth/logout` -> Clears session.
  - `GET /api/auth/me` -> Retrieves current mocked IAM User context.
- **Hosted Zones**
  - `GET /api/hosted-zones` -> Paginated list, search by `name`, filter by `type`.
  - `POST /api/hosted-zones` -> Create a new hosted zone. *Note: Creating a hosted zone will automatically create the default NS (4 name servers) and SOA records.*
  - `GET /api/hosted-zones/{id}` -> Retrieve details.
  - `PUT /api/hosted-zones/{id}` -> Update comment/description.
  - `DELETE /api/hosted-zones/{id}` -> Delete the hosted zone and its associated records.
- **DNS Records**
  - `GET /api/hosted-zones/{zone_id}/records` -> List records inside a zone (search, filter by type/routing).
  - `POST /api/hosted-zones/{zone_id}/records` -> Create record(s). Supports validations (like verifying CNAME has a valid target, records for the same name/type have unique set identifiers if not simple routing, etc.).
  - `PUT /api/hosted-zones/{zone_id}/records/{record_id}` -> Update a specific record.
  - `DELETE /api/hosted-zones/{zone_id}/records/{record_id}` -> Delete a record.
- **Import / Export**
  - `POST /api/hosted-zones/{zone_id}/import` -> Accept a BIND zone file, parse it, and import the records.
  - `GET /api/hosted-zones/{zone_id}/export` -> Export hosted zone records in standard BIND or JSON format.

---

## Frontend Layout & Route53 Experience

We will create a multi-panel AWS-themed workspace in Next.js:
1. **AWS Console Header**:
   - Dark top navigation bar (`#1c2d3d` / `#232f3e`)
   - AWS Services search box in the center
   - Global region indicator (which displays "Global" as is standard for Route53)
   - Profile settings and user session controls (IAM User username, Sign Out button)
2. **Left Navigation Sidebar**:
   - Dashboard (coming soon)
   - Hosted zones (Active)
   - Traffic policies, Health checks, Resolver, Profiles (All "Coming Soon" tabs)
3. **Hosted Zones View**:
   - Search/Filter inputs with AWS table style (table header with grey background, pagination controls).
   - "Create hosted zone" triggers a drawer or form.
4. **Hosted Zone Details & Records View**:
   - Tabbed view: **Records**, **Hosted zone details**, **VPCs associated**
   - List of records with checkboxes for bulk delete/operations.
   - Drawer for **Create Record** and **Edit Record**:
     - Form changes fields dynamically based on selected Routing Policy (Simple vs. Weighted vs. Failover).
     - Live validation of names relative to the parent domain name.

---

## Verification Plan

### Automated Verification
- **Unit Tests**:
  - Python tests for BIND file parsing and CRUD SQLite operations.
  - Next.js component checks or API mock checks.

### Manual Verification
- **Authentication**: Perform login, verify session persists across reloads, and logout.
- **CRUD Hosted Zones**:
  - Create a public hosted zone (verify auto-generated NS and SOA records).
  - Create a private hosted zone associated with a mock VPC.
  - Search, paginate, and edit hosted zone details.
  - Delete a hosted zone and verify all cascading records are deleted.
- **CRUD DNS Records**:
  - Create records of different types (A, CNAME, TXT, MX) and routing policies (Simple, Weighted, Failover).
  - Verify validation rules (e.g. duplicate simple records check, validation of weight limits, set IDs).
  - Import a sample BIND file and export it to verify structure.
