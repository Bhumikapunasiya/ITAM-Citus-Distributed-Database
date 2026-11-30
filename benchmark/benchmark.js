import sql from "k6/x/sql";
import postgres from "k6/x/sql/driver/postgres";
import { sleep } from "k6";
import { Trend, Counter } from "k6/metrics";

const db = sql.open(postgres, __ENV.DB_URL);

const queryNo = Number(__ENV.QUERY || "1");
const mode = __ENV.MODE || "latency";

const sqlLatency = new Trend("sql_latency_ms", true);
const sqlOperations = new Counter("sql_operations");

const isThroughput = mode === "throughput" && queryNo !== 5;

export const options = isThroughput
    ? {
        vus: 5,
        duration: "10s",
        summaryTrendStats: ["avg", "med", "min", "max", "p(90)", "p(95)"]
      }
    : {
        vus: 1,
        iterations: (mode === "throughput" && queryNo === 5) ? 1 : 5,
        summaryTrendStats: ["avg", "med", "min", "max", "p(90)", "p(95)"]
      };

export function setup() {
    const users = db.query(
        "SELECT id::text AS id FROM app_user ORDER BY id LIMIT 1"
    );

    if (users.length === 0) {
        throw new Error("No user found in app_user");
    }

    return { userId: users[0].id };
}

export default function (data) {
    const start = Date.now();

    switch (queryNo) {

        case 1:
            db.query(`
                SELECT id, name, serial_number
                FROM device_asset
                WHERE responsible_user_id = $1
                LIMIT 1000
            `, data.userId);
            break;

        case 2:
            db.query(`
                SELECT a.id, a.name, s.name AS status
                FROM device_asset a
                JOIN asset_status s
                ON a.asset_status_id = s.id
                WHERE a.responsible_user_id = $1
                LIMIT 1000
            `, data.userId);
            break;

        case 3:
            db.query(`
                SELECT a.id, a.name,
                       s.name AS status,
                       t.name AS asset_type
                FROM device_asset a
                JOIN asset_status s
                ON a.asset_status_id = s.id
                JOIN asset_type t
                ON a.asset_type_id = t.id
                WHERE a.responsible_user_id = $1
                LIMIT 1000
            `, data.userId);
            break;

        case 4:
            db.query(`
                SELECT COUNT(*)
                FROM device_asset
                WHERE responsible_user_id = $1
            `, data.userId);
            break;

        case 5:
            db.exec(`
                INSERT INTO device_asset
                    (name, serial_number, responsible_user_id)
                SELECT
                    'Benchmark Device ' || g,
                    'BENCH-' || gen_random_uuid()::text,
                    $1
                FROM generate_series(1, 10000) AS g
            `, data.userId);
            break;

        default:
            throw new Error("Invalid QUERY. Use 1 to 5.");
    }

    sqlLatency.add(Date.now() - start);
    sqlOperations.add(1);

    if (mode === "latency") {
        sleep(1);
    }
}

export function teardown() {
    db.close();
}
