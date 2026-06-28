import os
import uuid
import random
import string
from datetime import datetime
from contextlib import asynccontextmanager
from typing import Optional, List, Dict, Any

from fastapi import FastAPI, HTTPException, Depends, Query, File, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, Field, field_validator

from db import init_db, get_db_connection

# Generate a Route53 style Hosted Zone ID: e.g., Z0123456789ABC
def generate_hosted_zone_id() -> str:
    chars = string.ascii_uppercase + string.digits
    random_str = "".join(random.choices(chars, k=14))
    return f"Z{random_str}"

# Lifespan manager for db initialization
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(
    title="AWS Route53 Clone API",
    description="Backend API for Route53 clone with mock auth and BIND parsing",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware config
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify front-end origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mock Authentication Header
MOCK_API_KEY_HEADER = APIKeyHeader(name="Authorization", auto_error=False)

def get_current_user(auth_header: Optional[str] = Depends(MOCK_API_KEY_HEADER)) -> Dict[str, Any]:
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token"
        )
    token = auth_header.split(" ")[1]
    if token == "invalid-token":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid"
        )
    # Mock decoded user info
    return {
        "username": "admin-user",
        "account_id": "123456789012",
        "role": "AdministratorAccess",
        "email": "admin@example.com"
    }

# Pydantic Schemas
class LoginRequest(BaseModel):
    username: str
    password: str

class HostedZoneCreate(BaseModel):
    name: str
    comment: Optional[str] = ""
    type: str  # 'Public' or 'Private'
    vpc_id: Optional[str] = None
    vpc_region: Optional[str] = None

    @field_validator('type')
    def validate_type(cls, v):
        if v not in ('Public', 'Private'):
            raise ValueError("Type must be 'Public' or 'Private'")
        return v

class HostedZoneUpdate(BaseModel):
    comment: Optional[str] = ""

class DNSRecordCreate(BaseModel):
    name: str
    type: str
    ttl: int = Field(..., ge=0)
    value: str  # Multi-line text (newline-separated)
    routing_policy: str = "Simple"
    set_identifier: Optional[str] = None
    weight: Optional[int] = Field(None, ge=0, le=255)
    failover_type: Optional[str] = None
    health_check_id: Optional[str] = None

    @field_validator('type')
    def validate_type(cls, v):
        valid = {'A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA'}
        if v.upper() not in valid:
            raise ValueError(f"Type must be one of {valid}")
        return v.upper()

    @field_validator('routing_policy')
    def validate_policy(cls, v):
        valid = {'Simple', 'Weighted', 'Failover', 'Multivalue'}
        if v not in valid:
            raise ValueError(f"Routing policy must be one of {valid}")
        return v

    @field_validator('failover_type')
    def validate_failover(cls, v):
        if v is not None and v not in ('PRIMARY', 'SECONDARY'):
            raise ValueError("Failover type must be 'PRIMARY' or 'SECONDARY'")
        return v

class DNSRecordUpdate(BaseModel):
    ttl: int = Field(..., ge=0)
    value: str
    routing_policy: str = "Simple"
    set_identifier: Optional[str] = None
    weight: Optional[int] = Field(None, ge=0, le=255)
    failover_type: Optional[str] = None
    health_check_id: Optional[str] = None

    @field_validator('routing_policy')
    def validate_policy(cls, v):
        valid = {'Simple', 'Weighted', 'Failover', 'Multivalue'}
        if v not in valid:
            raise ValueError(f"Routing policy must be one of {valid}")
        return v

# Normalization Helper
def normalize_record_name(name: str, zone_name: str) -> str:
    if not zone_name.endswith("."):
        zone_name += "."
    
    name = name.strip()
    if not name or name == "@":
        return zone_name
        
    if not name.endswith("."):
        name += "."
        
    if not name.endswith(zone_name):
        name = f"{name}{zone_name}"
        
    return name

# Authentication Endpoints
@app.post("/api/auth/login")
def login(req: LoginRequest):
    if req.username == "admin" and req.password == "admin":
        return {
            "token": "mock-aws-token-12345",
            "username": "admin",
            "account_id": "123456789012"
        }
    raise HTTPException(status_code=401, detail="Invalid username or password")

@app.post("/api/auth/logout")
def logout(user=Depends(get_current_user)):
    return {"message": "Successfully logged out"}

@app.get("/api/auth/me")
def get_me(user=Depends(get_current_user)):
    return user

# Hosted Zone Endpoints
@app.get("/api/hosted-zones")
def list_hosted_zones(
    query: Optional[str] = None,
    type: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1),
    user=Depends(get_current_user)
):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Build query
    sql = "SELECT hz.*, (SELECT COUNT(*) FROM dns_records WHERE hosted_zone_id = hz.id) as record_count FROM hosted_zones hz WHERE 1=1"
    params = []
    
    if query:
        sql += " AND (hz.name LIKE ? OR hz.id LIKE ? OR hz.comment LIKE ?)"
        params.extend([f"%{query}%", f"%{query}%", f"%{query}%"])
        
    if type:
        sql += " AND hz.type = ?"
        params.append(type)
        
    # Count total
    count_sql = f"SELECT COUNT(*) FROM ({sql})"
    cursor.execute(count_sql, params)
    total = cursor.fetchone()[0]
    
    # Add ordering and pagination
    sql += " ORDER BY hz.name ASC LIMIT ? OFFSET ?"
    params.extend([page_size, (page - 1) * page_size])
    
    cursor.execute(sql, params)
    zones = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    return {
        "zones": zones,
        "total": total,
        "page": page,
        "page_size": page_size
    }

@app.post("/api/hosted-zones", status_code=211) # Wait, let's use 201 Created
@app.post("/api/hosted-zones", status_code=201)
def create_hosted_zone(zone: HostedZoneCreate, user=Depends(get_current_user)):
    # Normalize name: ensure trailing dot
    name = zone.name.strip()
    if not name.endswith("."):
        name += "."
        
    zone_id = generate_hosted_zone_id()
    now_str = datetime.utcnow().isoformat() + "Z"
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check if duplicate name
    cursor.execute("SELECT id FROM hosted_zones WHERE name = ?", (name,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail=f"Hosted zone with name '{name}' already exists.")
        
    try:
        # Insert zone
        cursor.execute(
            """INSERT INTO hosted_zones (id, name, comment, type, vpc_id, vpc_region, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (zone_id, name, zone.comment, zone.type, zone.vpc_id, zone.vpc_region, now_str, now_str)
        )
        
        # Auto-create Default NS & SOA Records
        ns_id = str(uuid.uuid4())
        ns_servers = [
            "ns-2048.awsdns-64.com.",
            "ns-2049.awsdns-64.net.",
            "ns-2050.awsdns-64.org.",
            "ns-2051.awsdns-64.co.uk."
        ]
        cursor.execute(
            """INSERT INTO dns_records (id, hosted_zone_id, name, type, ttl, value, routing_policy, created_at, updated_at)
               VALUES (?, ?, ?, 'NS', 172800, ?, 'Simple', ?, ?)""",
            (ns_id, zone_id, name, "\n".join(ns_servers), now_str, now_str)
        )
        
        soa_id = str(uuid.uuid4())
        soa_value = "ns-2048.awsdns-64.com. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400"
        cursor.execute(
            """INSERT INTO dns_records (id, hosted_zone_id, name, type, ttl, value, routing_policy, created_at, updated_at)
               VALUES (?, ?, ?, 'SOA', 900, ?, 'Simple', ?, ?)""",
            (soa_id, zone_id, name, soa_value, now_str, now_str)
        )
        
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
        
    # Fetch created zone
    cursor.execute("SELECT hz.*, (SELECT COUNT(*) FROM dns_records WHERE hosted_zone_id = hz.id) as record_count FROM hosted_zones hz WHERE hz.id = ?", (zone_id,))
    created = dict(cursor.fetchone())
    conn.close()
    return created

@app.get("/api/hosted-zones/{id}")
def get_hosted_zone(id: str, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT hz.*, (SELECT COUNT(*) FROM dns_records WHERE hosted_zone_id = hz.id) as record_count FROM hosted_zones hz WHERE hz.id = ?", (id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Hosted zone not found")
    return dict(row)

@app.put("/api/hosted-zones/{id}")
def update_hosted_zone(id: str, update: HostedZoneUpdate, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT id FROM hosted_zones WHERE id = ?", (id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    now_str = datetime.utcnow().isoformat() + "Z"
    cursor.execute(
        "UPDATE hosted_zones SET comment = ?, updated_at = ? WHERE id = ?",
        (update.comment, now_str, id)
    )
    conn.commit()
    
    # Retrieve updated
    cursor.execute("SELECT hz.*, (SELECT COUNT(*) FROM dns_records WHERE hosted_zone_id = hz.id) as record_count FROM hosted_zones hz WHERE hz.id = ?", (id,))
    updated = dict(cursor.fetchone())
    conn.close()
    return updated

@app.delete("/api/hosted-zones/{id}")
def delete_hosted_zone(id: str, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT id FROM hosted_zones WHERE id = ?", (id,))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    try:
        cursor.execute("DELETE FROM hosted_zones WHERE id = ?", (id,))
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()
        
    return {"message": f"Hosted zone {id} and all its DNS records deleted successfully"}

# DNS Records Endpoints
@app.get("/api/hosted-zones/{zone_id}/records")
def list_dns_records(
    zone_id: str,
    query: Optional[str] = None,
    type: Optional[str] = None,
    routing_policy: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1),
    user=Depends(get_current_user)
):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Verify zone exists
    cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_row = cursor.fetchone()
    if not zone_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    sql = "SELECT * FROM dns_records WHERE hosted_zone_id = ?"
    params = [zone_id]
    
    if query:
        sql += " AND (name LIKE ? OR value LIKE ? OR set_identifier LIKE ?)"
        params.extend([f"%{query}%", f"%{query}%", f"%{query}%"])
        
    if type:
        sql += " AND type = ?"
        params.append(type.upper())
        
    if routing_policy:
        sql += " AND routing_policy = ?"
        params.append(routing_policy)
        
    # Count total
    count_sql = f"SELECT COUNT(*) FROM ({sql})"
    cursor.execute(count_sql, params)
    total = cursor.fetchone()[0]
    
    # Order by name, type, and pagination
    sql += " ORDER BY name ASC, type ASC LIMIT ? OFFSET ?"
    params.extend([page_size, (page - 1) * page_size])
    
    cursor.execute(sql, params)
    records = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    return {
        "records": records,
        "total": total,
        "page": page,
        "page_size": page_size
    }

@app.post("/api/hosted-zones/{zone_id}/records", status_code=201)
def create_dns_record(zone_id: str, record: DNSRecordCreate, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Verify zone
    cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_row = cursor.fetchone()
    if not zone_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    zone_name = zone_row['name']
    
    # Normalize record name
    name = normalize_record_name(record.name, zone_name)
    
    # Validations based on routing policy
    cursor.execute(
        "SELECT id, routing_policy, set_identifier FROM dns_records WHERE hosted_zone_id = ? AND name = ? AND type = ?",
        (zone_id, name, record.type)
    )
    existing = [dict(r) for r in cursor.fetchall()]
    
    if existing:
        first_policy = existing[0]['routing_policy']
        if first_policy != record.routing_policy:
            conn.close()
            raise HTTPException(
                status_code=400,
                detail=f"Cannot mix routing policies for the same name and type. Existing records use '{first_policy}' policy."
            )
            
        if record.routing_policy == "Simple":
            conn.close()
            raise HTTPException(
                status_code=400,
                detail="A Simple routing record with this name and type already exists. Modify it instead of creating a duplicate."
            )
            
        # For Weighted/Failover/Multivalue, set identifier is required
        if not record.set_identifier:
            conn.close()
            raise HTTPException(
                status_code=400,
                detail=f"Set identifier is required for '{record.routing_policy}' routing policy."
            )
            
        # Check duplicate set_identifier
        for r in existing:
            if r['set_identifier'] == record.set_identifier:
                conn.close()
                raise HTTPException(
                    status_code=400,
                    detail=f"A record with Set Identifier '{record.set_identifier}' already exists for this name and type."
                )
    else:
        # No existing record, but needs set_identifier if not Simple
        if record.routing_policy != "Simple" and not record.set_identifier:
            conn.close()
            raise HTTPException(
                status_code=400,
                detail=f"Set identifier is required for '{record.routing_policy}' routing policy."
            )
            
    # Routing specific fields validation
    if record.routing_policy == "Weighted" and record.weight is None:
        conn.close()
        raise HTTPException(status_code=400, detail="Weight (0-255) is required for Weighted routing policy.")
        
    if record.routing_policy == "Failover" and not record.failover_type:
        conn.close()
        raise HTTPException(status_code=400, detail="Failover type (PRIMARY or SECONDARY) is required for Failover routing policy.")
        
    record_id = str(uuid.uuid4())
    now_str = datetime.utcnow().isoformat() + "Z"
    
    try:
        cursor.execute(
            """INSERT INTO dns_records (id, hosted_zone_id, name, type, ttl, value, routing_policy, set_identifier, weight, failover_type, health_check_id, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                record_id, zone_id, name, record.type, record.ttl, record.value.strip(),
                record.routing_policy, record.set_identifier, record.weight, record.failover_type,
                record.health_check_id, now_str, now_str
            )
        )
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
        
    # Get created
    cursor.execute("SELECT * FROM dns_records WHERE id = ?", (record_id,))
    created = dict(cursor.fetchone())
    conn.close()
    return created

@app.put("/api/hosted-zones/{zone_id}/records/{record_id}")
def update_dns_record(zone_id: str, record_id: str, record: DNSRecordUpdate, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check if record exists
    cursor.execute("SELECT * FROM dns_records WHERE id = ? AND hosted_zone_id = ?", (record_id, zone_id))
    existing_record = cursor.fetchone()
    if not existing_record:
        conn.close()
        raise HTTPException(status_code=404, detail="DNS Record not found in this zone")
        
    existing_record = dict(existing_record)
    
    # If the record is the zone's default NS or SOA, prevent changing its routing policy or key variables
    if existing_record['name'] == existing_record['name'] and existing_record['type'] in ('NS', 'SOA') and existing_record['routing_policy'] == 'Simple':
        # Get zone details
        cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
        zone_name = cursor.fetchone()['name']
        if existing_record['name'] == zone_name:
            if record.routing_policy != 'Simple':
                conn.close()
                raise HTTPException(status_code=400, detail="Cannot change routing policy for default zone NS or SOA records.")
                
    # Validations
    if record.routing_policy != "Simple" and not record.set_identifier:
        conn.close()
        raise HTTPException(status_code=400, detail="Set identifier is required for non-Simple routing.")
        
    # Check if other records with same name and type conflict
    cursor.execute(
        "SELECT id, routing_policy, set_identifier FROM dns_records WHERE hosted_zone_id = ? AND name = ? AND type = ? AND id != ?",
        (zone_id, existing_record['name'], existing_record['type'], record_id)
    )
    others = [dict(r) for r in cursor.fetchall()]
    if others:
        other_policy = others[0]['routing_policy']
        if other_policy != record.routing_policy:
            conn.close()
            raise HTTPException(
                status_code=400,
                detail=f"Cannot change routing policy. Other records with this name and type use '{other_policy}' routing policy."
            )
            
        if record.routing_policy == "Simple":
            conn.close()
            raise HTTPException(
                status_code=400,
                detail="A Simple routing record already exists. Modify its value instead."
            )
            
        for r in others:
            if r['set_identifier'] == record.set_identifier:
                conn.close()
                raise HTTPException(
                    status_code=400,
                    detail=f"A record with Set Identifier '{record.set_identifier}' already exists."
                )
                
    if record.routing_policy == "Weighted" and record.weight is None:
        conn.close()
        raise HTTPException(status_code=400, detail="Weight (0-255) is required for Weighted routing policy.")
        
    if record.routing_policy == "Failover" and not record.failover_type:
        conn.close()
        raise HTTPException(status_code=400, detail="Failover type (PRIMARY or SECONDARY) is required for Failover routing policy.")
        
    now_str = datetime.utcnow().isoformat() + "Z"
    
    try:
        cursor.execute(
            """UPDATE dns_records
               SET ttl = ?, value = ?, routing_policy = ?, set_identifier = ?, weight = ?, failover_type = ?, health_check_id = ?, updated_at = ?
               WHERE id = ?""",
            (
                record.ttl, record.value.strip(), record.routing_policy, record.set_identifier,
                record.weight, record.failover_type, record.health_check_id, now_str, record_id
            )
        )
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
        
    # Get updated
    cursor.execute("SELECT * FROM dns_records WHERE id = ?", (record_id,))
    updated = dict(cursor.fetchone())
    conn.close()
    return updated

@app.delete("/api/hosted-zones/{zone_id}/records/{record_id}")
def delete_dns_record(zone_id: str, record_id: str, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check if record exists
    cursor.execute("SELECT * FROM dns_records WHERE id = ? AND hosted_zone_id = ?", (record_id, zone_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="DNS Record not found in this zone")
        
    record = dict(row)
    
    # Verify it is not the zone's default NS or SOA record
    cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_name = cursor.fetchone()['name']
    
    if record['name'] == zone_name and record['type'] in ('NS', 'SOA'):
        # Check if there are other NS/SOA records (i.e. make sure we are not deleting the default ones)
        # In Route53, you cannot delete the base NS/SOA records
        conn.close()
        raise HTTPException(status_code=400, detail="Cannot delete default zone NS or SOA records.")
        
    try:
        cursor.execute("DELETE FROM dns_records WHERE id = ?", (record_id,))
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()
        
    return {"message": f"DNS record {record_id} deleted successfully"}

class BulkDeleteRequest(BaseModel):
    record_ids: List[str]

@app.post("/api/hosted-zones/{zone_id}/records/bulk-delete")
def bulk_delete_dns_records(zone_id: str, req: BulkDeleteRequest, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check zone exists
    cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_row = cursor.fetchone()
    if not zone_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
    zone_name = zone_row['name']
    
    deleted_count = 0
    errors = []
    
    for r_id in req.record_ids:
        cursor.execute("SELECT name, type FROM dns_records WHERE id = ? AND hosted_zone_id = ?", (r_id, zone_id))
        row = cursor.fetchone()
        if not row:
            errors.append(f"Record {r_id} not found in this zone.")
            continue
            
        r_name = row['name']
        r_type = row['type']
        
        # Block deleting default NS/SOA apex
        if r_name == zone_name and r_type in ('NS', 'SOA'):
            errors.append(f"Cannot delete default NS or SOA records at apex ({r_name}).")
            continue
            
        try:
            cursor.execute("DELETE FROM dns_records WHERE id = ?", (r_id,))
            deleted_count += 1
        except Exception as err:
            errors.append(f"Failed to delete {r_name} ({r_type}): {str(err)}")
            
    conn.commit()
    conn.close()
    
    return {
        "message": f"Successfully deleted {deleted_count} record(s).",
        "errors": errors
    }

# BIND Import/Export Endpoints
def preprocess_bind_content(content: str) -> str:
    # Join parenthesized multiline values (like SOA records) into single line
    processed_lines = []
    in_parentheses = False
    temp_line = ""
    
    for line in content.splitlines():
        # Remove comments starting with ;
        comment_idx = line.find(";")
        if comment_idx != -1:
            line = line[:comment_idx]
            
        stripped = line.strip()
        if not stripped:
            continue
            
        if "(" in stripped and not in_parentheses:
            in_parentheses = True
            temp_line += " " + line.replace("(", " ")
        elif ")" in stripped and in_parentheses:
            in_parentheses = False
            temp_line += " " + line.replace(")", " ")
            processed_lines.append(temp_line.strip())
            temp_line = ""
        elif in_parentheses:
            temp_line += " " + line
        else:
            processed_lines.append(line)
            
    if temp_line:  # fallback if parens not closed
        processed_lines.append(temp_line.strip())
        
    return "\n".join(processed_lines)

def parse_bind_zone(content: str, zone_name: str) -> List[Dict[str, Any]]:
    records = []
    default_ttl = 300
    current_origin = zone_name
    last_name = zone_name
    
    preprocessed = preprocess_bind_content(content)
    
    for raw_line in preprocessed.splitlines():
        starts_with_whitespace = len(raw_line) > 0 and (raw_line[0] == " " or raw_line[0] == "\t" or raw_line[0] == "(")
        
        line = raw_line.strip()
        if not line:
            continue
            
        # Parse Directives
        if line.startswith("$"):
            parts = line.split()
            directive = parts[0].upper()
            if directive == "$TTL" and len(parts) > 1:
                try:
                    default_ttl = int(parts[1])
                except ValueError:
                    pass
            elif directive == "$ORIGIN" and len(parts) > 1:
                current_origin = parts[1]
                if not current_origin.endswith("."):
                    current_origin += "."
            continue
            
        # Standard Record Line
        
        parts = line.split()
        if not parts:
            continue
            
        if starts_with_whitespace:
            name = last_name
            start_idx = 0
        else:
            name_part = parts[0]
            if name_part == "@":
                name = current_origin
            elif name_part.endswith("."):
                name = name_part
            else:
                name = f"{name_part}.{current_origin}"
            start_idx = 1
            last_name = name
            
        remaining = parts[start_idx:]
        
        # Valid DNS Record Types
        VALID_TYPES = {"A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA", "SOA"}
        type_idx = -1
        record_type = None
        
        for i, part in enumerate(remaining):
            if part.upper() in VALID_TYPES:
                type_idx = i
                record_type = part.upper()
                break
                
        if type_idx == -1:
            continue
            
        # Extract TTL
        ttl = default_ttl
        for i in range(type_idx):
            part = remaining[i]
            if part.isdigit():
                ttl = int(part)
                break
                
        # Value is everything after type
        value = " ".join(remaining[type_idx+1:])
        
        # Simple cleanup
        value = value.strip('"')
        
        records.append({
            "name": name,
            "type": record_type,
            "ttl": ttl,
            "value": value
        })
        
    return records

@app.post("/api/hosted-zones/{zone_id}/import")
async def import_bind_file(zone_id: str, file: UploadFile = File(...), user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check zone exists
    cursor.execute("SELECT name FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_row = cursor.fetchone()
    if not zone_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    zone_name = zone_row['name']
    
    try:
        file_content = await file.read()
        content_str = file_content.decode("utf-8", errors="ignore")
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=400, detail=f"Failed to read file content: {str(e)}")
        
    parsed_records = parse_bind_zone(content_str, zone_name)
    imported_count = 0
    errors = []
    
    now_str = datetime.utcnow().isoformat() + "Z"
    
    for r in parsed_records:
        r_name = normalize_record_name(r['name'], zone_name)
        
        # Skip SOA and NS records matching the base zone domain to avoid overwriting default NS/SOA records during bulk imports,
        # or we can allow it if the user wants. In AWS, default records are created. Overwriting default zone records is usually restricted.
        if r_name == zone_name and r['type'] in ('NS', 'SOA'):
            continue
            
        # Validate that name lies within the zone
        if not r_name.endswith(zone_name):
            errors.append(f"Record {r_name} of type {r['type']} is outside the hosted zone domain {zone_name}.")
            continue
            
        # Perform duplicate checks / simple record validations
        cursor.execute(
            "SELECT id, routing_policy, value FROM dns_records WHERE hosted_zone_id = ? AND name = ? AND type = ?",
            (zone_id, r_name, r['type'])
        )
        existing = cursor.fetchone()
        
        try:
            if existing:
                existing = dict(existing)
                # If Simple, we append the value as a new line to the existing record
                if existing['routing_policy'] == 'Simple':
                    vals = existing['value'].split("\n")
                    if r['value'] not in vals:
                        new_value = existing['value'] + "\n" + r['value']
                        cursor.execute(
                            "UPDATE dns_records SET value = ?, updated_at = ? WHERE id = ?",
                            (new_value, now_str, existing['id'])
                        )
                        imported_count += 1
                else:
                    # Non-simple, skip or warn
                    pass
            else:
                record_id = str(uuid.uuid4())
                cursor.execute(
                    """INSERT INTO dns_records (id, hosted_zone_id, name, type, ttl, value, routing_policy, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, 'Simple', ?, ?)""",
                    (record_id, zone_id, r_name, r['type'], r['ttl'], r['value'], now_str, now_str)
                )
                imported_count += 1
        except Exception as insert_err:
            errors.append(f"Failed to import {r_name} ({r['type']}): {str(insert_err)}")
            
    conn.commit()
    conn.close()
    
    return {
        "message": f"Successfully imported {imported_count} record(s).",
        "errors": errors,
        "records_parsed": len(parsed_records)
    }

@app.get("/api/hosted-zones/{zone_id}/export")
def export_hosted_zone(zone_id: str, format: str = Query("bind", regex="^(bind|json)$"), user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check zone exists
    cursor.execute("SELECT name, comment FROM hosted_zones WHERE id = ?", (zone_id,))
    zone_row = cursor.fetchone()
    if not zone_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Hosted zone not found")
        
    zone_name = zone_row['name']
    zone_comment = zone_row['comment']
    
    # Get all records
    cursor.execute("SELECT * FROM dns_records WHERE hosted_zone_id = ? ORDER BY type ASC, name ASC", (zone_id,))
    records = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    if format == "json":
        return {
            "hosted_zone": {
                "id": zone_id,
                "name": zone_name,
                "comment": zone_comment
            },
            "records": records
        }
    
    # Generate BIND Format
    bind_lines = []
    bind_lines.append(f"; Zone export for {zone_name} (Zone ID: {zone_id})")
    bind_lines.append(f"; Created at: {datetime.utcnow().isoformat()}Z")
    if zone_comment:
        bind_lines.append(f"; Description: {zone_comment}")
    bind_lines.append("")
    bind_lines.append(f"$ORIGIN {zone_name}")
    bind_lines.append("$TTL 3600")
    bind_lines.append("")
    
    for r in records:
        # Check if record has multiple values
        values = r['value'].split("\n")
        # Format the record name. In BIND, if it's the origin zone itself, we can use '@' or the full name.
        name_field = r['name']
        if name_field == zone_name:
            name_field = "@"
        # If it's a subdomain, we can use the relative name
        elif name_field.endswith(zone_name):
            # relative name
            rel_name = name_field[:-len(zone_name)]
            if rel_name.endswith("."):
                rel_name = rel_name[:-1]
            if rel_name:
                name_field = rel_name
                
        for val in values:
            if r['type'] == 'TXT':
                # TXT values must be quoted in BIND
                val_formatted = f'"{val}"'
            elif r['type'] == 'SOA':
                val_formatted = f"( {val} )"
            else:
                val_formatted = val
                
            routing_comment = ""
            if r['routing_policy'] != "Simple":
                routing_comment = f" ; Policy={r['routing_policy']}, SetId={r['set_identifier']}"
                if r['weight'] is not None:
                    routing_comment += f", Weight={r['weight']}"
                if r['failover_type']:
                    routing_comment += f", Failover={r['failover_type']}"
                    
            bind_lines.append(f"{name_field:<20} {r['ttl']:<6} IN {r['type']:<6} {val_formatted}{routing_comment}")
            
    bind_content = "\n".join(bind_lines) + "\n"
    
    # We can return plain text directly
    from fastapi.responses import Response
    return Response(content=bind_content, media_type="text/plain", headers={
        "Content-Disposition": f"attachment; filename={zone_name}zone"
    })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
