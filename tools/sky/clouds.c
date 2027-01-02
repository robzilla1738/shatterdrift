// Paints the two skies by marching light through clouds, offline, so the game only looks up a picture.
// cc -O3 -march=native -ffast-math -pthread tools/sky/clouds.c -lm -o clouds && ./clouds crest|hollow width out.rgba [threads]
// Output: equirect rgba bytes; crest is the whole sphere, hollow the upper half. rgb = sqrt(c/(1+c)) of linear light c; a = how much is moving cloud (crest) or cloud cover with rgb premultiplied (hollow). Sun/moon sits at azimuth 0 (+Z), yaw grows toward +X with u.
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static V v(float x, float y, float z) { return (V){x, y, z}; }
static V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static V mul(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static V sc(V a, float s) { return v(a.x * s, a.y * s, a.z * s); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V norm(V a) { return sc(a, 1 / sqrtf(dot(a, a) + 1e-20f)); }
static V mixv(V a, V b, float t) { return add(sc(a, 1 - t), sc(b, t)); }
static float cl(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static float ss(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static float mixf(float a, float b, float t) { return a + (b - a) * t; }
static unsigned hash(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u * 31u + z * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
#define N 128
static float *A, *B; // A: billowy base (perlin lifted by worley), B: fine worley fractal
static float grad(unsigned h, float x, float y, float z) { h &= 15; float u = h < 8 ? x : y, w = h < 4 ? y : (h == 12 || h == 14) ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -w : w); }
static float perlin(float x, float y, float z, int p, int sd) {
  int i = floorf(x), j = floorf(y), k = floorf(z); x -= i; y -= j; z -= k; float a = x * x * x * (x * (x * 6 - 15) + 10), b = y * y * y * (y * (y * 6 - 15) + 10), c = z * z * z * (z * (z * 6 - 15) + 10), r = 0;
  for (int n = 0; n < 8; n++) { int dx = n & 1, dy = n >> 1 & 1, dz = n >> 2; r += (dx ? a : 1 - a) * (dy ? b : 1 - b) * (dz ? c : 1 - c) * grad(hash(((i + dx) % p + p) % p + sd, ((j + dy) % p + p) % p, ((k + dz) % p + p) % p), x - dx, y - dy, z - dz); }
  return r;
}
static float worley(float x, float y, float z, int p, int sd) { // 1 at a cell's heart, 0 at its border
  int i = floorf(x), j = floorf(y), k = floorf(z); float m = 9;
  for (int c = -1; c <= 1; c++) for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { unsigned h = hash(((i + a) % p + p) % p + sd, ((j + b) % p + p) % p, ((k + c) % p + p) % p); float dx = i + a + (h & 1023) / 1023.f - x, dy = j + b + (h >> 10 & 1023) / 1023.f - y, dz = k + c + (h >> 20 & 1023) / 1023.f - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
  return 1 - cl(sqrtf(m));
}
static int TH = 4;
static void *fill(void *q) { for (int k = (long)q; k < N; k += TH) for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
    float x = i / (float)N, y = j / (float)N, z = k / (float)N, pf = 0, am = 1, sm = 0; for (int o = 0, f = 4; o < 5; o++, f *= 2, am *= .55f) pf += am * perlin(x * f, y * f, z * f, f, o * 91), sm += am;
    pf = cl(pf / sm * .9f + .5f); float w = .625f * worley(x * 4, y * 4, z * 4, 4, 7) + .25f * worley(x * 8, y * 8, z * 8, 8, 17) + .125f * worley(x * 16, y * 16, z * 16, 16, 27);
    A[(k * N + j) * N + i] = mixf(pf, w, .52f); B[(k * N + j) * N + i] = .55f * worley(x * 6, y * 6, z * 6, 6, 37) + .28f * worley(x * 13, y * 13, z * 13, 13, 47) + .17f * worley(x * 26, y * 26, z * 26, 26, 57); }
  return 0; }
static float tex(const float *T, float x, float y, float z) { x = (x - floorf(x)) * N; y = (y - floorf(y)) * N; z = (z - floorf(z)) * N; int i = x, j = y, k = z; x -= i; y -= j; z -= k; i &= N - 1; j &= N - 1; k &= N - 1; int I = (i + 1) & (N - 1), J = (j + 1) & (N - 1), K = (k + 1) & (N - 1);
#define G(a, b, c) T[((c) * N + (b)) * N + (a)]
  return mixf(mixf(mixf(G(i, j, k), G(I, j, k), x), mixf(G(i, J, k), G(I, J, k), x), y), mixf(mixf(G(i, j, K), G(I, j, K), x), mixf(G(i, J, K), G(I, J, K), x), y), z); }
static float fb2(float x, float z, int oct) { float r = 0, a = .5f; for (int o = 0; o < oct; o++, a *= .5f, x *= 2.03f, z *= 2.03f) r += a * tex(A, x, .37f + o * .13f, z); return r; }

static int NIGHT; static V L, SUN, ZEN, MID, HOR, AMB_UP, AMB_DN; static float EYE = 0;
// --- clouds: kilometres -------------------------------------------------------
#define SEA_LO -.75f
static float seaTop(float x, float z) { float w = fb2(x * .035f, z * .035f, 2), b = fb2(x * .16f + 3, z * .16f, 3); return -.34f + (w - .38f) * .75f + (b - .4f) * .62f; }
// heaps: az (radians from the sun), distance, half-width, top
static const float H[][5] = {
  // Both squads look out between two banks at open blue (2.19 and -.95 from the sun), with low far clouds in the gap; near ones overhead show their grey undersides.
  {1.36f, 12, 4.6f, 4.0f, 3.4f}, {1.62f, 17, 5.2f, 5.2f, 3.6f}, {1.02f, 19, 6.4f, 5.6f, 4}, {2.88f, 13, 5, 4.2f, 3.4f}, {3.12f, 18, 6, 5.8f, 4}, {2.56f, 24, 5, 4.4f, 3.6f}, {1.42f, 6.6f, 3.6f, 2.5f, 2.0f}, {2.86f, 7, 3.8f, 2.6f, 2.0f}, {2.2f, 32, 7, 3.6f, 3.8f}, {1.9f, 29, 5, 3.4f, 3},
  {-1.78f, 12, 4.8f, 4.2f, 3.4f}, {-1.5f, 18, 5, 5.2f, 3.6f}, {-2.1f, 19, 6.6f, 6, 4.2f}, {-.26f, 13, 4.6f, 4.2f, 3.4f}, {-.0f, 20, 6, 5, 4}, {-1.72f, 6.8f, 3.6f, 2.5f, 2.0f}, {-.2f, 7, 3.6f, 2.5f, 2.0f}, {-1.05f, 32, 7, 3.6f, 3.8f}, {-.68f, 28, 5, 3.3f, 3}, {-2.6f, 20, 6, 5.2f, 4}, {-2.95f, 29, 7, 4.8f, 4}, {.42f, 26, 6, 4.2f, 3.8f}, {.74f, 15, 4.6f, 4.2f, 3.2f}, {-2.5f, 7.4f, 3.2f, 2.4f, 1.9f}, {.72f, 7.2f, 3.2f, 2.4f, 1.9f}, {1.3f, 8.2f, 4.4f, 2.9f, 2.6f}, {3.02f, 8.6f, 4.6f, 3, 2.6f}, {-1.86f, 8.4f, 4.6f, 3, 2.6f}, {-.1f, 8.6f, 4.6f, 3, 2.6f}};
static float cloud(V p, int fine) {
  float d = 0;
  if (!NIGHT && p.y < .35f) {
    float t = seaTop(p.x, p.z), h = (t - p.y) / .3f; if (h > -.2f) { float n = tex(A, p.x * .36f, p.y * .5f, p.z * .36f) * .7f + tex(A, p.x * .9f, p.y * 1.1f, p.z * .9f) * .3f; d = cl((h * .62f + n * 1.5f - .98f) * 2.4f); if (fine && d > 0 && d < 1) d = cl(d - (1 - d) * .9f * (1 - tex(B, p.x * 1.5f, p.y * 1.7f, p.z * 1.5f))); d *= 30; } }
  if (!NIGHT && p.y > .9f && p.y < 11.5f) {
    float cov = 0, top = 2.2f, w1 = tex(A, p.x * .045f + .3f, .21f + p.y * .05f, p.z * .045f) - .45f, w2 = tex(A, p.x * .045f, .71f + p.y * .05f, p.z * .045f + .6f) - .45f; for (unsigned i = 0; i < sizeof H / sizeof *H; i++) { float x = p.x - sinf(H[i][0]) * H[i][1] + w1 * 9, z = p.z - cosf(H[i][0]) * H[i][1] + w2 * 9, a = H[i][0], tx = x * cosf(a) - z * sinf(a), tz = x * sinf(a) + z * cosf(a), q = 1 - sqrtf(tx * tx / (H[i][2] * H[i][2]) + tz * tz / (H[i][4] * H[i][4])); if (q > 0) { if (q > cov) cov = q; top = fmaxf(top, mixf(1.9f, H[i][3] * 1.3f, ss(0, .8f, q) * (.72f + 1.1f * tex(A, p.x * .06f, .4f, p.z * .06f) * .6f))); } }
    float s = fb2(p.x * .05f + 9, p.z * .05f + 2, 2); cov = fmaxf(ss(0, .55f, cov) * .84f, ss(.47f, .62f, s) * .56f); // scattered small ones fill the gaps
    float h = (p.y - 1.25f) / (top - 1.25f); if (cov > .02f && h > -.05f && h < 1.15f) {
      float hc = cl(h), prof = ss(-.05f, .07f, h) * (1 - .88f * powf(hc, 1.15f)) * (1 + .25f * ss(.12f, .3f, h) * (1 - hc)), n = tex(A, p.x * .1f + p.y * .03f, p.y * .15f + .2f, p.z * .1f - p.y * .02f) * .6f + tex(A, p.x * .25f, p.y * .33f, p.z * .25f + p.y * .05f) * .4f + (tex(A, p.x * .62f + .2f, p.y * .8f, p.z * .62f) - .45f) * .34f, bs = (tex(A, p.x * .21f, .9f + p.y * .1f, p.z * .21f) - .45f) * .45f; h -= bs * .5f; float q = (n - (1 - fminf(cov * 1.12f, .95f) * (.2f + .8f * prof)) * .9f) * 3.6f * ss(-.05f, .1f, h);
      if (q > 0) { if (fine && q < 1.4f) { float e = tex(B, p.x * .36f, p.y * .38f, p.z * .36f) * .62f + tex(B, p.x * 1.05f + .3f, p.y * 1.1f, p.z * 1.05f) * .38f; e = mixf(1 - e, e, ss(-.1f, .2f, h)); q -= (1.4f - q) * .8f * (1 - e) * .8f; } if (q > 0) d += fminf(q, 1) * 9 * (.55f + .45f * cl(h * 2)); } } }
  if (p.y > 12 && p.y < 13) { // high combed ice
    float a = tex(A, p.x * .012f + p.z * .006f, .3f, p.z * .05f - p.x * .016f), b = tex(A, p.x * .05f, .7f, p.z * .16f), q = ss(.44f, .74f, a * .75f + b * .32f); d += q * (NIGHT ? .22f * ss(56, 26, sqrtf(p.x * p.x + p.z * p.z)) : .17f) * (1 - fabsf(p.y - 12.5f) * 2); }
  if (NIGHT && p.y > 1.5f && p.y < 4.6f) { // long soft banks with heaped tops, feathering out downwind
    float ux = tex(A, p.x * .05f + .2f, .33f, p.z * .05f) - .47f, uz = tex(A, p.x * .05f, .77f, p.z * .05f + .4f) - .47f, X = p.x + ux * 7, Z = p.z + uz * 7, w = tex(A, X * .020f + .13f, .15f, Z * .036f + .55f) * .62f + tex(A, X * .052f, .55f, Z * .085f) * .38f, D = sqrtf(p.x * p.x + p.z * p.z), m = ss(.468f, .61f, w) * ss(3, 8, D) * ss(48, 20, D), base = 1.95f + (tex(A, X * .03f, .4f, Z * .03f) - .47f) * 1.3f, h = (p.y - base) / (.35f + 1.75f * m);
    if (m > .01f && h > 0 && h < 1) { float n = tex(A, X * .13f + p.y * .05f, p.y * .17f, Z * .15f) * .55f + tex(A, X * .31f, p.y * .4f + .3f, Z * .33f) * .27f + tex(A, X * .78f + .4f, p.y * .9f, Z * .8f) * .18f, prof = ss(0, .22f, h) * (1 - h * h), q = (n * 1.5f - 1.24f + (m * .5f + .42f) * (.45f + .55f * prof)) * 1.9f; if (q > 0) { q = fminf(q, 1); d += q * q * (3 - 2 * q) * (.2f + .8f * m) * .8f * ss(0, .12f, prof); } } }
  return d;
}
// --- far peaks ---------------------------------------------------------------
static const float P[][4] = {{.35f, 5.2f, .20f, 1.5f}, {1.42f, 4.6f, .20f, 1.5f}, {1.95f, 7.4f, .26f, 2}, {2.95f, 5.4f, .24f, 1.7f}, {-2.3f, 7, .32f, 2.1f}, {-1.75f, 5, .22f, 1.5f}, {-.75f, 7.2f, .25f, 1.9f}, {-.2f, 5.2f, .2f, 1.5f}, {2.45f, 9.5f, .34f, 2.4f}, {-1.15f, 9.8f, .34f, 2.4f}};
// Behind the near isles lie three chains, each paler: nearest, farthest, height above the sea of cloud.
static const float R3[][3] = {{11, 17, 2.5f}, {21, 31, 5.0f}, {38, 54, 9.2f}};
static float crag(float x, float z, float f, int oct) { float r = 0, a = .5f; for (int o = 0; o < oct; o++, a *= .48f, f *= 2.13f) { float n = 1 - fabsf(tex(A, x * f + o * .3f, .1f + o * .17f, z * f) * 2 - .95f) * 1.75f; n = n < 0 ? 0 : n; r += a * n * n; } return r; }
static float peaks(float x, float z) { float h = -2, D = sqrtf(x * x + z * z);
  if (D < 14) { float wx = (tex(A, x * .11f, .3f, z * .11f) - .45f) * 1.9f, wz = (tex(A, x * .11f, .8f, z * .11f) - .45f) * 1.9f; for (unsigned i = 0; i < sizeof P / sizeof *P; i++) { float dx = x - sinf(P[i][0]) * P[i][1] + wx * P[i][3], dz = z - cosf(P[i][0]) * P[i][1] + wz * P[i][3], ca = cosf(i * 1.7f), sa = sinf(i * 1.7f), ex = (dx * ca - dz * sa) * .72f, ez = (dx * sa + dz * ca) * 1.7f, r = sqrtf(ex * ex + ez * ez) / (P[i][3] * 1.35f); if (r < 1.4f) { float k = mixf(P[i][2], -.95f, powf(r, 1.05f)); if (k > h) h = k; } }
    if (h > -1.2f) h = h * .92f + (crag(x, z, .105f, 6) - .42f) * (.62f + .35f * cl(h + .6f)); }
  for (int i = 0; i < 3; i++) { float a = R3[i][0], b = R3[i][1], m = (a + b) * .5f; if (D < a || D > b) continue; float e = ss(a, m, D) * ss(b, m, D), f = 1.5f / b, low = ss(.36f, .62f, fb2(x * .32f / m + i * .7f, z * .32f / m + .2f, 2)); h = fmaxf(h, -.9f + e * (.38f + .62f * low) * R3[i][2] * (.35f + 1.35f * crag(x + i * 40, z, f * .5f, 6))); }
  return h; }
static V sky(V d) {
  float h = fmaxf(d.y, 0), c = dot(d, L), g = expf(-h * 5.5f); V s = mixv(mixv(ZEN, MID, expf(-h * 2.1f)), HOR, g * .92f);
  if (!NIGHT) { s = add(s, sc(v(1, .80f, .52f), .30f * powf(cl(c), 6) + .5f * powf(cl(c), 48))); s = add(s, sc(v(.16f, .10f, .03f), g * (.5f + .5f * c))); } return s;
}
static float hg(float c, float g) { return (1 - g * g) / powf(1 + g * g - 2 * g * c, 1.5f) * .0796f; }
static float shade(V p) { static const float st[] = {.05f, .07f, .11f, .17f, .26f, .4f, .62f, .9f}; float o = 0, t = 0; for (int i = 0; i < 8; i++) { o += cloud(add(p, sc(L, t + st[i] * .5f)), i < 4) * st[i]; t += st[i]; } return o; }
static void ray(V d, float *out, unsigned seed) {
  V o = v(0, EYE, 0), col = v(0, 0, 0); float T = 1, mv = 0, hit = 0, c = dot(d, L), far = NIGHT ? 60 : 75, t = NIGHT ? 1.5f : .28f, wd = 0, ws = 0, jit = (hash(seed, seed >> 12, 5) & 1023) / 1023.f; V bg = sky(d);
  float ph[3]; for (int i = 0; i < 3; i++) { float k = powf(.5f, i); ph[i] = mixf(hg(c, .78f * k), hg(c, -.22f * k), .42f) * 12.57f; }
  int prevEmpty = 1; t += jit * .03f;
  while (t < far && T > .006f) {
    V p = add(o, sc(d, t)); if ((d.y > 0 && p.y > 13.1f) || p.y < -1.2f) break;
    float dt = fmaxf(.022f, t * .0085f);
    if (!NIGHT && p.y < 6) { float gh = peaks(p.x, p.z); if (p.y < gh) { float a = t - dt, b = t; for (int i = 0; i < 9; i++) { float m = (a + b) * .5f; V q = add(o, sc(d, m)); if (q.y < peaks(q.x, q.z)) b = m; else a = m; }
        V q = add(o, sc(d, b)); float e = fmaxf(.006f, b * .0016f), h0 = peaks(q.x, q.z); V n = norm(v(h0 - peaks(q.x + e, q.z), e, h0 - peaks(q.x, q.z + e))); float sl = ss(.45f, .72f, n.y + (tex(A, q.x * 2, .5f, q.z * 2) - .5f) * .5f); V al = mixv(v(.21f, .19f, .165f), v(.075f, .115f, .045f), sl); al = sc(al, .85f + .3f * tex(B, q.x * 3, q.y * 3, q.z * 3));
        float lit = cl(dot(n, L)) * expf(-shade(add(q, v(0, .03f, 0)))); V s = add(sc(mul(al, SUN), lit * .36f), mul(al, add(sc(AMB_UP, .7f + .5f * n.y), sc(AMB_DN, .35f)))); col = add(col, sc(s, T)); wd += T * b; ws += T; T = 0; hit = 1; break; } dt = fminf(dt, fmaxf(.02f + t * .0016f, (p.y - gh) * .6f)); }
    float de = cloud(p, 1);
    if (de > .001f) {
      if (prevEmpty) { prevEmpty = 0; t -= dt * .5f; continue; }
      float tr = expf(-de * dt), od = shade(p); float lg = 0, a = 1, b = 1; for (int i = 0; i < 3; i++) { lg += a * expf(-od * b) * ph[i]; a *= .52f; b *= .3f; }
      float pow_ = 1 - .62f * expf(-de * .35f - od * 1.3f) * (1 - .4f * ss(.2f, .9f, c)), hh = NIGHT ? .6f : cl((p.y + .5f) / 5);
      V s = add(sc(SUN, lg * (NIGHT ? 1 - .3f * expf(-od) : pow_) * .215f), add(sc(AMB_UP, (.34f + .44f * hh) * (1 - .4f * cl(od * .06f))), sc(AMB_DN, .16f * (1 - hh)))); col = add(col, sc(s, T * (1 - tr))); float w = T * (1 - tr); wd += w * t; ws += w; mv += w; T *= tr; t += dt; }
    else { prevEmpty = 1; float skip = 1; if (p.y > .35f && p.y < .9f && d.y <= 0) skip = 2; t += dt * (1.5f * skip); }
  }
  float dist = ws > 0 ? wd / ws : 0, ae = (1 - expf(-dist / (NIGHT ? 40 : 21))) * (1 - .5f * cl(d.y * 3)); V hz = sky(norm(v(d.x, fmaxf(d.y, .02f), d.z))); float cov = 1 - T;
  col = add(sc(col, 1 - ae), sc(hz, ae * cov * .97f));
  if (!NIGHT) { V q = d.y < 0 ? sc(hz, 1) : bg; col = add(col, sc(q, T)); out[3] = hit ? 0 : cl(mv * 1.3f); } else out[3] = cov;
  out[0] = col.x; out[1] = col.y; out[2] = col.z;
}
static int W, HH; static unsigned char *O; static int row; static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER;
static void *work(void *q) { (void)q; for (;;) { pthread_mutex_lock(&mu); int y = row++; pthread_mutex_unlock(&mu); if (y >= HH) return 0;
    for (int x = 0; x < W; x++) { float f[4], el = (.5f - (y + .5f) / (W / 2)) * (float)M_PI, az = ((x + .5f) / W - .5f) * 2 * (float)M_PI; V d = v(sinf(az) * cosf(el), sinf(el), cosf(az) * cosf(el)); ray(d, f, y * 7919 + x * 31); unsigned char *o = O + (y * W + x) * 4; for (int c = 0; c < 3; c++) o[c] = 255 * sqrtf(f[c] / (1 + f[c])) + .5f; o[3] = 255 * cl(f[3]) + .5f; } } }
int main(int n, char **a) {
  NIGHT = !strcmp(a[1], "hollow"); W = atoi(a[2]); HH = NIGHT ? W / 4 : W / 2; if (n > 4) TH = atoi(a[4]); A = malloc(N * N * N * 4); B = malloc(N * N * N * 4); pthread_t t[64]; for (long i = 0; i < TH; i++) pthread_create(t + i, 0, fill, (void *)i); for (int i = 0; i < TH; i++) pthread_join(t[i], 0);
  if (NIGHT) { L = norm(v(0, .5f, .86f)); SUN = v(.46f, .56f, .76f); ZEN = v(.006f, .013f, .032f); MID = v(.018f, .038f, .080f); HOR = v(.060f, .105f, .175f); AMB_UP = v(.021f, .037f, .074f); AMB_DN = v(.012f, .020f, .038f); }
  else { L = norm(v(0, .62f, .785f)); SUN = v(3.05f, 2.72f, 2.25f); ZEN = v(.050f, .150f, .40f); MID = v(.150f, .335f, .66f); HOR = v(.54f, .735f, .93f); AMB_UP = v(.25f, .34f, .52f); AMB_DN = v(.26f, .30f, .38f); EYE = .06f; }
  O = malloc((size_t)W * HH * 4); for (long i = 0; i < TH; i++) pthread_create(t + i, 0, work, 0); for (int i = 0; i < TH; i++) pthread_join(t[i], 0);
  FILE *f = fopen(a[3], "wb"); fwrite(O, 4, (size_t)W * HH, f); fclose(f); return 0;
}
