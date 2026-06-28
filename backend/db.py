import os
import sqlite3
from typing import Generator, List, Dict, Any, Optional

DB_PATH = os.path.join(os.path.dirname(__file__), "route53.db")

def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create hosted_zones table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS hosted_zones (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        comment TEXT,
        type TEXT NOT NULL CHECK(type IN ('Public', 'Private')),
        vpc_id TEXT,
        vpc_region TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    """)
    
    # Create dns_records table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS dns_records (
        id TEXT PRIMARY KEY,
        hosted_zone_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA', 'SOA')),
        ttl INTEGER NOT NULL,
        value TEXT NOT NULL,
        routing_policy TEXT NOT NULL CHECK(routing_policy IN ('Simple', 'Weighted', 'Failover', 'Multivalue')),
        set_identifier TEXT,
        weight INTEGER,
        failover_type TEXT CHECK(failover_type IN ('PRIMARY', 'SECONDARY')),
        health_check_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (hosted_zone_id) REFERENCES hosted_zones(id) ON DELETE CASCADE
    );
    """)
    
    conn.commit()
    conn.close()
