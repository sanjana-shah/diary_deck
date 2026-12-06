import psycopg

from .config import get_database_url

def get_connection():
    return psycopg.connect(get_database_url(), connect_timeout=15)
    
