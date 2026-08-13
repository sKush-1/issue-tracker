// ============================================================
// db.js — CognoDB (Neo4j) singleton driver
// ============================================================
// Creates a single neo4j.Driver instance that is reused across
// all requests. Authentication is always 'cognodb' per spec.
// ============================================================

import 'dotenv/config';
import neo4j from 'neo4j-driver';

const { COGNODB_URI, COGNODB_PASSWORD } = process.env;

if (!COGNODB_URI || !COGNODB_PASSWORD) {
  throw new Error(
    'Missing required environment variables: COGNODB_URI and/or COGNODB_PASSWORD'
  );
}

// Create the singleton driver — connection is lazy (first query).
const driver = neo4j.driver(
  COGNODB_URI,
  neo4j.auth.basic('cognodb', COGNODB_PASSWORD),
  {
    // Reduce default timeout so the 503 response is snappy
    connectionAcquisitionTimeout: 5000,
    maxConnectionLifetime: 3 * 60 * 60 * 1000, // 3 hours
    maxConnectionPoolSize: 50,
  }
);

/**
 * Verifies connectivity to the database.
 * Throws if the database is unreachable, allowing the caller
 * to return a 503 Service Unavailable response.
 */
export async function verifyConnectivity() {
  await driver.verifyConnectivity();
}

/**
 * Opens a new Neo4j session.
 * The caller is responsible for closing it in a finally block.
 */
export function openSession() {
  return driver.session({ database: 'neo4j' });
}

export default driver;
