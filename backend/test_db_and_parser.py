import os
import unittest
import sqlite3
import uuid
from datetime import datetime

# Setup mock database environment before imports
import db
# Set database path to a separate test database
db.DB_PATH = os.path.join(os.path.dirname(__file__), "route53_test.db")

from main import (
    generate_hosted_zone_id,
    normalize_record_name,
    preprocess_bind_content,
    parse_bind_zone
)

class TestRoute53Backend(unittest.TestCase):
    
    def setUp(self):
        # Initialize test database
        if os.path.exists(db.DB_PATH):
            os.remove(db.DB_PATH)
        db.init_db()
        self.conn = db.get_db_connection()
        
    def tearDown(self):
        self.conn.close()
        if os.path.exists(db.DB_PATH):
            os.remove(db.DB_PATH)

    def test_hosted_zone_id_generation(self):
        hz_id = generate_hosted_zone_id()
        self.assertTrue(hz_id.startswith("Z"))
        self.assertEqual(len(hz_id), 15)

    def test_record_name_normalization(self):
        zone_name = "example.com."
        
        # Apex name cases
        self.assertEqual(normalize_record_name("", zone_name), "example.com.")
        self.assertEqual(normalize_record_name("@", zone_name), "example.com.")
        self.assertEqual(normalize_record_name("example.com", zone_name), "example.com.")
        self.assertEqual(normalize_record_name("example.com.", zone_name), "example.com.")
        
        # Subdomain cases
        self.assertEqual(normalize_record_name("www", zone_name), "www.example.com.")
        self.assertEqual(normalize_record_name("www.example.com", zone_name), "www.example.com.")
        self.assertEqual(normalize_record_name("sub.domain.example.com.", zone_name), "sub.domain.example.com.")

    def test_bind_preprocessor_parentheses(self):
        # Join lines inside parentheses
        raw_bind = """
        $ORIGIN example.com.
        @ IN SOA (
            ns1.example.com.
            hostmaster.example.com.
            2026062801 ; serial
            7200       ; refresh
            900        ; retry
            1209600    ; expire
            86400      ; minimum
        )
        @ IN NS ns1.example.com.
        """
        processed = preprocess_bind_content(raw_bind)
        
        # The SOA record should now be on a single line
        lines = [line.strip() for line in processed.splitlines() if line.strip()]
        self.assertEqual(len(lines), 3) # $ORIGIN, SOA, NS
        self.assertTrue("ns1.example.com." in lines[1])
        self.assertTrue("86400" in lines[1])

    def test_bind_parser(self):
        bind_content = """$ORIGIN example.net.
$TTL 1800
@   IN  SOA ns-2048.awsdns-64.com. hostmaster.amazon.com. 1 7200 900 1209600 86400
@   IN  NS  ns-2048.awsdns-64.com.
www 300 IN  A   192.0.2.10
mail    IN  MX  10 mailserver.example.net.
txtrec  IN  TXT "hello world txt"
"""
        records = parse_bind_zone(bind_content, "example.net.")
        
        self.assertEqual(len(records), 5)
        
        # Check index 2 (www A record)
        a_record = records[2]
        self.assertEqual(a_record["name"], "www.example.net.")
        self.assertEqual(a_record["type"], "A")
        self.assertEqual(a_record["ttl"], 300)
        self.assertEqual(a_record["value"], "192.0.2.10")

        # Check index 3 (mail MX record)
        mx_record = records[3]
        self.assertEqual(mx_record["name"], "mail.example.net.")
        self.assertEqual(mx_record["type"], "MX")
        self.assertEqual(mx_record["ttl"], 1800) # default ttl
        self.assertEqual(mx_record["value"], "10 mailserver.example.net.")

    def test_database_hosted_zone_crud(self):
        cursor = self.conn.cursor()
        
        # Insert hosted zone
        hz_id = "ZTEST12345"
        now = datetime.utcnow().isoformat()
        cursor.execute(
            "INSERT INTO hosted_zones (id, name, comment, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (hz_id, "testzone.org.", "Test comment", "Public", now, now)
        )
        self.conn.commit()
        
        # Fetch hosted zone
        cursor.execute("SELECT * FROM hosted_zones WHERE id = ?", (hz_id,))
        row = cursor.fetchone()
        self.assertIsNotNone(row)
        self.assertEqual(row["name"], "testzone.org.")
        self.assertEqual(row["comment"], "Test comment")
        
        # Insert DNS record associated with zone
        rec_id = str(uuid.uuid4())
        cursor.execute(
            """INSERT INTO dns_records (id, hosted_zone_id, name, type, ttl, value, routing_policy, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (rec_id, hz_id, "www.testzone.org.", "A", 300, "10.0.0.1", "Simple", now, now)
        )
        self.conn.commit()
        
        # Verify cascading delete
        cursor.execute("DELETE FROM hosted_zones WHERE id = ?", (hz_id,))
        self.conn.commit()
        
        cursor.execute("SELECT COUNT(*) FROM dns_records WHERE hosted_zone_id = ?", (hz_id,))
        self.assertEqual(cursor.fetchone()[0], 0)

if __name__ == "__main__":
    unittest.main()
