/**
 * A small stand-in for the Django backend, so the browser tests need no server and can never touch real files.
 *
 *   node e2e/stand-in-backend.mjs [port]
 *
 * Every date is counted back from NOW, so pages look the same on every run. Tests steer it through:
 *   POST /__reset  everything as at the start      POST /__down, /__up  stop and start answering
 *   GET  /__calls  the changes it was asked for since the last time this was read ("DELETE /api/media/m1/")
 */
import http from "node:http";

const PORT = Number(process.argv[2] || 8099);
export const NOW = Date.parse("2027-01-01T06:30:00Z");
const ago = (minutes) => new Date(NOW - minutes * 60_000).toISOString();
const list = (length, make) => Array.from({ length }, (_, i) => make(i));

const FILES = ["kyoto-temple-morning.jpg", "IMG_2041.HEIC", "ladakh-road.png", "santorini.jpg", "goa-beach.jpg", "reel-final.mp4"];
const isVideo = (i) => i % 6 === 5;
/** A drawn landscape, so pictures show without a network. */
const picture = (i, width = 1200, height = 900) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 4 3"><rect width="4" height="3" fill="hsl(${(i * 47) % 360} 40% 62%)"/><path d="M0 3V2l1.2-1 1 .9.8-.6L4 2.2V3z" fill="hsl(${(i * 47 + 30) % 360} 35% 30%)"/></svg>`)}`;
const thumbnails = (i) => (isVideo(i) || i % 5 === 3 ? [] : [720, 144].map((size) => ({ size, file_size: size * 60, width: size, height: size * 0.75, quality: 70, url: picture(i, size, size * 0.75) })));

const job = (i) => ({
  id: `3f9c1a2b-77aa-4c1e-9f0${i % 10}-aa11bb22cc${String(i).padStart(2, "0")}`,
  media_id: `m${i}`,
  media_filename: FILES[i % 6],
  media_type: isVideo(i) ? "VIDEO" : "IMAGE",
  original_size: 4_200_000 + i * 310_000,
  optimized_size: i % 4 === 3 ? null : 410_000 + i * 9_000,
  duration_seconds: 2.4 + i,
  job_type: isVideo(i) ? "VIDEO_PROCESSING" : "IMAGE_PROCESSING",
  status: ["SUCCESS", "PROCESSING", "SUCCESS", "FAILURE", "PENDING"][i % 5],
  attempts: 1,
  started_at: ago(i * 7),
  completed_at: ago(i * 7 - 1),
  created_at: ago(i * 7 + 1),
  error_message: i % 5 === 3 ? "HeadObject: 404 Not Found" : null,
  logs: [
    { stage: "Start", message: "Job started", timestamp: ago(i * 7) },
    { stage: "Download", message: `Downloaded uploads/2027/01/${FILES[i % 6]} (4.0 MB)`, timestamp: ago(i * 7 - 0.1) },
    ...(i % 5 === 3 ? [{ stage: "Error", message: "HeadObject: 404 Not Found", timestamp: ago(i * 7 - 0.2) }] : [{ stage: "Thumbnails", message: "Generated 720 and 144", timestamp: ago(i * 7 - 0.3) }]),
  ],
  media_url: isVideo(i) || i % 5 === 3 ? null : picture(i),
  thumbnails: thumbnails(i),
});

const asset = (i, changes = {}) => ({
  id: `m${i}`,
  status: i % 5 === 3 ? "ERROR" : "DONE",
  media_type: isVideo(i) ? "VIDEO" : "IMAGE",
  created_at: ago(i * 60),
  deleted_at: null,
  delete_reason: null,
  original: { filename: FILES[i % 6], content_type: "image/jpeg", size: 4_200_000, width: 4032, height: 3024, url: isVideo(i) ? null : picture(i) },
  optimized: i % 5 === 3 ? null : { url: isVideo(i) ? null : picture(i), content_type: "image/avif", file_size: 420_000, width: 2048, height: 1536, quality: 82 },
  blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
  completed_at: ago(i * 60 - 1),
  thumbnails: thumbnails(i),
  jobs: [job(i)],
  ...changes,
});

const binned = (i) =>
  asset(i % 10, {
    id: `r${i}`,
    deleted_at: ago(i * 90),
    delete_reason: "Deleted via admin API",
    original: { ...asset(1).original, filename: `bin-${i}.jpg` },
  });

const service = (id, vendor, purpose, amount, status, tag) => ({
  id,
  vendor,
  purpose,
  plan: "Pro",
  isFree: amount === "0.00",
  amount,
  currency: "USD",
  billingFrequency: "Monthly",
  nextBillingDate: `2027-01-1${id.slice(1)}`,
  autoRenewal: "On",
  status,
  responsiblePerson: "",
  tags: [tag],
  createdAt: ago(90_000),
  updatedAt: ago(99),
});

const upload = (i) => ({
  id: `u${i}`,
  filename: FILES[i],
  original_size: 4_200_000,
  optimized_size: 410_000,
  savings_pct: 90,
  has_thumbnail: true,
  thumbnail_size: 30_000,
  is_compressed: i % 2 === 0,
  bucket_name: "travingat-assets",
  asset_url: i === 3 ? null : picture(i),
  status: i === 3 ? "ERROR" : "READY",
  tag: i === 3 ? "ERROR" : "PERMANENT",
  is_live: false,
  is_permanent: true,
  is_expired: false,
  remaining_seconds: 0,
  optimized_url: null,
  thumbnail_url: null,
  created_at: ago(i * 30),
  completed_at: ago(i * 30),
  expires_at: null,
  purged_at: null,
  logs: [{ stage: "Upload", message: "Stored in travingat-assets", timestamp: ago(i * 30) }],
  error_message: i === 3 ? "The file is damaged" : null,
});

const FORMATS = [
  { original_content_type: "image/jpeg", count: 14_210, total_size: 41e9 },
  { original_content_type: "image/heic", count: 2_300, total_size: 9e9 },
];
const TOTALS = {
  total_media: 17_191,
  images_count: 17_020,
  videos_count: 171,
  saved_bytes: 51e9,
  savings_pct: 87.4,
  original_size: 58.3e9,
  optimized_size: 7.3e9,
  thumb_size: 2.1e9,
  job_counts: { pending: 3, processing: 2, success: 18_231, failure: 14, retrying: 0 },
  format_breakdown: FORMATS,
  recent_jobs: [],
};
const BENCHMARKS = {
  global: { total_assets: 17_191, total_variants: 51_000, original_size: 58e9, optimized_size: 7e9, saved_bytes: 51e9, format_breakdown: FORMATS },
  recent_batches: list(4, (i) => ({
    batch_id: `batch-00aa11bb${i}`,
    user_handle: `traveller${i}`,
    image_count: 12 + i,
    start_time: ago(i * 200),
    end_time: ago(i * 199),
    total_duration_seconds: 40 + i,
    avg_per_image: 0.8 + i / 3,
  })),
};
const ORPHANS = {
  orphans: list(12, (i) => ({ key: `featured/draft/old-${i}.avif`, url: "", size: 310_000 + i * 999, lastModified: ago(i * 9_000) })),
  totalR2: 65_938,
  totalReferenced: 65_926,
  totalOrphaned: 12,
  totalOrphanedBytes: 3.8e6,
  scannedAt: ago(30),
  minAgeHours: 24,
};
const LIVE = {
  amount: "3.42",
  currency: "USD",
  periodStart: "2026-12-14",
  fetchedAt: ago(45),
  error: "",
  services: [
    { family: "Errors", name: "Errors", unit: "events", quantity: 61_204.5, cost: "3.42" },
    { family: "Replays", name: "Replays", unit: "replays", quantity: 48, cost: "0.00" },
  ],
};
const USAGE = {
  countedAt: ago(0),
  newDays: 30,
  activeDays: 14,
  users: { total: 412, new: 57, active: 138 },
  photos: { total: 17_020, new: 1_240, ofUsers: 14_008 },
  videos: { total: 171 },
  storedBytes: { photos: 8.4e9, videos: 1.1e9, deleted: 0.3e9 },
  photoChecks: { on: true, thisMonth: 1_240, limit: 20_000 },
  emails: { today: 372, limit: 500 },
};
const policy = (changes) => ({ version: "2026-12-30", number: "1.0", important: true, summary: ["The first version in this history."], updated_at: ago(60), updated_by: "", published_by: "", people: 24, ...changes });
const TERMS = "## Acceptance of terms\n\nBy using Travingat, you agree to these Terms. See the [Privacy policy](/privacy).\n\n- No unlawful content\n- **No** spam\n";
const policies = () => ({
  terms: { versions: [policy({ text: TERMS })] },
  privacy: {
    versions: [
      policy({ version: null, number: "2.0", summary: ["Names the services that handle your information.", "Says how long we keep it."], text: "## Who we are\n\n[FILL IN: legal name] runs Travingat.\n", people: 0 }),
      policy({ text: "## Information we collect\n\nYour email address.\n", people: 25 }),
    ],
  },
});
const SERVICES = [
  service("s1", "Cloudflare", "CDN, storage and access", "25.00", "Active", "Infrastructure"),
  service("s2", "Contabo", "Servers", "48.50", "Active", "Infrastructure"),
  service("s3", "Vercel", "Devportal hosting", "0.00", "Active", "Hosting"),
  {
    ...service("s4", "Sentry", "Error tracking", "26.00", "Trial", "Monitoring"),
    liveCost: LIVE,
    products: [{ name: "Errors", purpose: "Crashes in the app" }, { name: "Uptime", purpose: "" }],
    vendorUrl: "https://sentry.io",
    ownerEmail: "asha@travingat.com",
    notes: "Two projects: app and backend.",
  },
  service("s5", "Framer", "Marketing site", "30.00", "Paused", "Website"),
];

const BIN_PAGE = 20;
/** Any cookie value but this one is a signed-in admin. The code that signs in is 123456. */
export const REFUSED_SESSION = "expired";
/** And this one a super admin. */
export const SUPER_ADMIN = "super";
let state;
const reset = () => (state = { down: false, calls: [], bin: list(21, binned), services: SERVICES, unused: ORPHANS.orphans, uploads: list(4, upload), scans: 1, policies: policies() });
reset();

const page = (results, count = results.length * 8) => ({ count, next: null, previous: null, results });

function read(path, query) {
  if (path.includes("/media/stats")) return TOTALS;
  if (path.includes("recycle_bin")) {
    const from = (Number(query.get("page") || 1) - 1) * BIN_PAGE;
    return page(state.bin.slice(from, from + BIN_PAGE), state.bin.length);
  }
  if (path.includes("benchmarks")) return BENCHMARKS;
  if (path.includes("/media/queue")) {
    const [status, search] = [query.get("status"), query.get("search")];
    const jobs = list(12, job).filter((one) => (!status || one.status === status) && (!search || one.media_filename.includes(search)));
    return page(jobs, status || search ? jobs.length : undefined);
  }
  if (path.includes("orphans"))
    // Deleting makes the backend forget its scan until the next one.
    return state.scans ? { ...ORPHANS, orphans: state.unused, totalOrphaned: state.unused.length, totalOrphanedBytes: state.unused.reduce((sum, { size }) => sum + size, 0), scannedAt: ago(30 - state.scans) } : { pending: true };
  if (path.includes("/devportal/usage")) return USAGE;
  if (path.includes("/devportal/policies")) return state.policies;
  if (path.includes("service-payments")) return state.services;
  if (path.includes("uploads")) return { total: state.uploads.length, uploads: state.uploads };
  const one = path.match(/^\/api\/media\/m(\d+)/);
  if (one) return asset(Number(one[1]));
  if (path.startsWith("/api/media")) return page(list(12, (i) => asset(i)));
  return {};
}

function change(method, path, body) {
  if (path.includes("service-payments")) {
    const id = path.match(/service-payments\/(\w+)/)?.[1];
    if (method === "DELETE") {
      state.services = state.services.filter((one) => one.id !== id);
      return null;
    }
    const subscription = { ...state.services.find((one) => one.id === id), ...JSON.parse(body), id: id ?? "s9" };
    // The backend knows a rule the page doesn't.
    if (subscription.vendor === "Refused") return { errors: { vendor: "There is a service with this name already." } };
    state.services = id ? state.services.map((one) => (one.id === id ? subscription : one)) : [subscription, ...state.services];
    return { subscription };
  }
  const [, document, action] = path.match(/devportal\/policies\/(\w+)\/(\w+)/) ?? [];
  if (document) {
    const { versions } = state.policies[document];
    const asked = JSON.parse(body || "{}"); // empty when the page closed while sending
    const draft = versions[0].version ? null : versions[0];
    if ((draft?.updated_at ?? null) !== asked.updated_at) return { status: 409, message: "Someone changed this draft in the meantime. Reload the page to see it." };
    if (action === "publish") Object.assign(draft, { version: asked.starts_on, published_by: "asha@travingat.com" });
    else {
      if (!asked.summary?.length) return { status: 400, field: "summary", message: "Write what changed. Members and the public see this." };
      if (draft) versions.shift();
      versions.unshift(policy({ ...asked, version: null, number: asked.important ? "2.0" : "1.1", people: 0, updated_at: new Date().toISOString() }));
    }
    return state.policies;
  }
  const gone = path.match(/uploads\/(\w+)\/delete/)?.[1];
  if (gone || path.includes("clear-logs")) {
    const before = state.uploads.length;
    state.uploads = state.uploads.filter(({ id, status }) => (gone ? id !== gone : status !== "ERROR"));
    return { success: true, deleted_count: before - state.uploads.length };
  }
  if (path.includes("orphans")) {
    if (method === "POST") {
      state.scans += 1;
      return { queued: true };
    }
    const { keys } = JSON.parse(body);
    state.unused = state.unused.filter(({ key }) => !keys.includes(key));
    state.scans = 0;
    return { deleted_count: keys.length, skipped_referenced: 0 };
  }
  if (path.includes("empty_recycle")) {
    const count = state.bin.length;
    state.bin = [];
    return { status: `Successfully deleted ${count} items` };
  }
  if (/hard_delete|\/restore/.test(path)) state.bin = state.bin.filter(({ id }) => !path.includes(`/${id}/`));
  if (method === "DELETE") return null;
  return { status: "success", jobs_purged: 14, assets_purged: 2, count: 14, reconciled_success: 1, marked_failed: 2 };
}

const server = http.createServer((request, response) => {
  const { pathname: path, searchParams: query } = new URL(request.url, "http://stand-in");
  const send = (body, status = 200, headers = {}) => {
    response.writeHead(status, { "content-type": "application/json", ...headers });
    response.end(body === null ? undefined : JSON.stringify(body));
  };

  if (path.startsWith("/__")) {
    if (path === "/__reset") reset();
    if (path === "/__down" || path === "/__up") state.down = path === "/__down";
    const calls = state.calls;
    if (path === "/__calls") state.calls = [];
    return send(calls);
  }

  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    if (path === "/api/admin/session") {
      const cookie = /(?:^|;\s*)admin_session=([^;]+)/.exec(request.headers.cookie ?? "")?.[1];
      if (request.method === "DELETE") return send({ ok: true });
      const signedIn = !!cookie && cookie !== REFUSED_SESSION;
      return send(signedIn ? { authenticated: true, account: { name: "Asha Rao", email: "asha@travingat.com", is_super_admin: cookie === SUPER_ADMIN } } : { authenticated: false }, signedIn ? 200 : 401);
    }
    if (path === "/api/admin/login/request-code") return send({ ok: true });
    if (path === "/api/admin/login/verify") {
      if (!body.includes("123456")) return send({ error: "That code is not right." }, 400);
      return send({ ok: true }, 200, { "set-cookie": "admin_session=signed-in; Path=/; HttpOnly; SameSite=Lax" });
    }
    // Down for the data, not for the sign-in check: otherwise every page would only show the login.
    if (state.down) return request.socket.destroy();
    if (request.method === "GET") return send(read(path, query));
    state.calls.push(`${request.method} ${path}`);
    const answer = change(request.method, path, body);
    return send(answer, answer === null ? 204 : answer.errors ? 400 : typeof answer.status === "number" ? answer.status : 200);
  });
});
server.listen(PORT, "127.0.0.1");
