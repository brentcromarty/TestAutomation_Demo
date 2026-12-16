import http from 'k6/http';
import { check, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';

import { startPacing, endPacing, thinkTime } from './utils/k6/timings.util.js';

const RESULTS_DIR = './k6_results/';
const HTML_REPORT_FILE = 'incidents-result.html';

const BASE_URL = 'http://localhost:3000';
const INCIDENTS_ENDPOINT = '/api/incidents';
const AUTH_ENDPOINT = '/api/auth/login';

const USERNAME = 'brent.cromarty';
const RESPONDER_ROLE = 'responder';

const NUMBER_SEED_RECORDS = 4;

const VU = __ENV.VU || 10;
const ITERATIONS = __ENV.ITERATIONS_PER_VU || 25;

const THINK_TIME_MIN = __ENV.THINK_TIME_MIN || 250;
const THINK_TIME_MAX = __ENV.THINK_TIME_MAX || 500;
const ITERATION_PACING = __ENV.ITERATION_PACING || 0;

// Custom metrics for requests
const get_incidents_fail_count = new Counter('get_incidents_fail_count');
const post_incidents_fail_count = new Counter('post_incidents_fail_count');
const patch_incidents_fail_count = new Counter(`patch_incidents_fail_count`);

const get_incidents_success = new Rate('get_incidents_success');
const post_incidents_success = new Rate('post_incidents_success');
const patch_incidents_success = new Rate('patch_incidents_success');

const get_incidents_time = new Trend('get_incidents_time', true);
const post_incidents_time = new Trend('post_incidents_time', true);
const patch_incidents_time = new Trend('patch_incidents_time', true);

export const options = {
  scenarios: {
    exact_per_vu: {
      executor: 'per-vu-iterations',
      vus: VU, // Number of concurrent VUs
      iterations: ITERATIONS, // Exact iterations EACH VU will run (10 * 20 = 200 total)
      maxDuration: '5m', // Safety timeout before forcing a stop (defaults to 10m)
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    get_incidents_success: ['rate>0.99'],
    post_incidents_success: ['rate>0.99'],
    patch_incidents_success: ['rate>0.99'],
  },
};

let authToken = null;

export default function () {
  const usernameWithIndex = USERNAME + __VU;
  if (!authToken) {
    const authURL = BASE_URL + AUTH_ENDPOINT;

    const payload = JSON.stringify({
      username: usernameWithIndex,
      role: RESPONDER_ROLE,
    });

    const json_content_type = {
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const res = http.post(authURL, payload, json_content_type);

    let authSuccess = check(res, {
      'Auth status is 200': (r) => r.status === 200,
    });

    if (authSuccess) {
      const data = res.json();
      authToken = data.token;
    }
  }

  let iterationStart = startPacing();

  group(`${INCIDENTS_ENDPOINT} endpoints`, function () {
    //Get current incidents, should be atleast "NUMBER_SEED_RECORDS" entries
    let headers = {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    };
    let res = http.get(BASE_URL + INCIDENTS_ENDPOINT, headers);

    get_incidents_time.add(res.timings.duration);

    // Verify response code
    let isSuccess = check(res, {
      'GET status is 200': (r) => r.status === 200,
      'GET returned incidents': (r) => r.json().length >= NUMBER_SEED_RECORDS,
    });

    // Track success rate
    get_incidents_success.add(isSuccess);

    if (!isSuccess) {
      // Increment error counter and add context metadata via tags
      get_incidents_fail_count.add(1, { tag_name: 'get_incidents_failure' });
    }

    //think time
    thinkTime(THINK_TIME_MIN, THINK_TIME_MAX);

    //Add a new incident
    headers = {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
    };

    const NEW_INCIDENT_PAYLOAD = {
      title: `New ${usernameWithIndex} ${__ITER}`,
      service: 'payment-gateway',
      severity: 'P1',
    };

    res = http.post(BASE_URL + INCIDENTS_ENDPOINT, JSON.stringify(NEW_INCIDENT_PAYLOAD), headers);

    post_incidents_time.add(res.timings.duration);

    // Verify response code
    isSuccess = check(res, {
      'POST status is 201': (r) => r.status === 201,
      'POST incident title': (r) => r.json().title === NEW_INCIDENT_PAYLOAD.title,
      'POST incident severity': (r) => r.json().severity === NEW_INCIDENT_PAYLOAD.severity,
      'POST incident status': (r) => r.json().status === 'Open',
    });

    // Track success rate
    post_incidents_success.add(isSuccess);

    //think time
    thinkTime(THINK_TIME_MIN, THINK_TIME_MAX);

    if (!isSuccess) {
      // Increment error counter and add context metadata via tags
      post_incidents_fail_count.add(1, { tag_name: 'post_incidents_failure' });
    } else {
      //Modify a new incident
      const newIncidentID = res.json().id;
      const PATCH_PAYLOAD = { status: 'Investigating' };
      console.log(`New id: ${newIncidentID}`);
      headers = {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      };
      res = http.patch(
        BASE_URL + INCIDENTS_ENDPOINT + '/' + newIncidentID,
        JSON.stringify(PATCH_PAYLOAD),
        headers,
      );

      patch_incidents_time.add(res.timings.duration);

      // Verify response code
      isSuccess = check(res, {
        'PATCH status is 200': (r) => r.status === 200,
        'PATCH incident id': (r) => r.json().id === newIncidentID,
        'PATCH incident status': (r) => r.json().status === PATCH_PAYLOAD.status,
      });

      // Track success rate
      patch_incidents_success.add(isSuccess);

      if (!isSuccess) {
        // Increment error counter and add context metadata via tags
        patch_incidents_fail_count.add(1, { tag_name: 'patch_incidents_failure' });
      }
    }
  });

  endPacing(iterationStart, ITERATION_PACING);
}

/*Call DB reset endpoint to clean-up incident DB once test is completed
export function teardown() {
  const loginRes = http.post(
    `${BASE_URL}${AUTH_ENDPOINT}`,
    JSON.stringify({ username: 'k6-teardown', role: RESPONDER_ROLE }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  const token = loginRes.json('token');
  http.post(`${BASE_URL}/api/test/reset`, null, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
*/

export function handleSummary(data) {
  return {
    [`${RESULTS_DIR}${HTML_REPORT_FILE}`]: htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}
