# Deploying CrateStream to Kubernetes (k3s)

A hands-on tutorial for deploying this Next.js app to a k3s cluster on a remote machine, managed from your laptop via Tailscale, with Docker images hosted on GitHub Container Registry.

```
Your Laptop                               2015 MacBook Pro (Ubuntu Server)
┌─────────────────┐    Tailscale VPN      ┌──────────────────────────┐
│  kubectl         │◄────────────────────►│  k3s cluster              │
│  docker build    │                      │  ┌─────────────────────┐  │
│  docker push     │                      │  │ cratestream pod     │  │
└────────┬─────────┘                      │  │ (pulls from ghcr.io)│  │
         │                                │  └─────────────────────┘  │
         ▼                                └──────────────────────────┘
┌─────────────────┐
│  ghcr.io         │  (public image)
│  (GitHub CR)     │
└─────────────────┘
```

---

## Phase 0: Infrastructure Setup (Outside This Repo)

These steps happen on your machines, not in code.

### On the 2015 MacBook Pro

**0.1: Install Ubuntu Server 22.04 LTS**

Download from https://ubuntu.com/download/server and install it on the MacBook. Ubuntu Server is headless (no GUI) — lightweight and ideal for a K8s node.

**0.2: Install k3s**

k3s is a lightweight Kubernetes distribution (~512MB RAM overhead). It comes with:
- Traefik ingress controller (built-in)
- `local-path` storage provisioner (built-in)
- CoreDNS

```bash
curl -sfL https://get.k3s.io | sh -
```

Verify it's running:
```bash
sudo k3s kubectl get nodes
# Should show your MacBook as "Ready"
```

**0.3: Install Tailscale**

Tailscale creates a private VPN between your devices so you can reach the cluster from anywhere (not just your home network).

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

Note the Tailscale IP (e.g. `100.x.y.z`):
```bash
tailscale ip -4
```

### On your current laptop

**0.4: Install Tailscale and join the same tailnet**

Download from https://tailscale.com/download and sign in with the same account.

**0.5: Copy kubeconfig from the MacBook**

The kubeconfig file tells `kubectl` how to connect to your cluster:

```bash
# Copy the config file over Tailscale
scp <user>@<tailscale-ip>:/etc/rancher/k3s/k3s.yaml ~/.kube/config
```

Edit `~/.kube/config` — change the server address from localhost to the Tailscale IP:
```
# Change this:
server: https://127.0.0.1:6443

# To this:
server: https://<tailscale-ip>:6443
```

Verify you can reach the cluster:
```bash
kubectl get nodes
# Should show your MacBook as "Ready"
```

**0.6: Authenticate Docker to GitHub Container Registry**

Create a GitHub Personal Access Token (PAT) with `write:packages` scope at https://github.com/settings/tokens

```bash
echo <YOUR_GITHUB_TOKEN> | docker login ghcr.io -u <your-github-username> --password-stdin
```

### Verification (Phase 0)

- [ ] Ubuntu Server running on the MacBook
- [ ] `sudo k3s kubectl get nodes` shows the node as Ready
- [ ] Tailscale installed on both machines, both online in the same tailnet
- [ ] `kubectl get nodes` works from your laptop (via Tailscale)
- [ ] `docker login ghcr.io` succeeded

---

## Phase 1: Prepare the App for Containerization

Before creating a Dockerfile, the app needs two small changes.

### Step 1.1: Add standalone output to Next.js config

**Why?** By default, Next.js needs the entire `node_modules` directory (~500MB with Three.js) at runtime. The `standalone` output mode produces a self-contained build (~50MB) that includes only the files needed to run.

**File to edit:** `next.config.ts`

Add `output: "standalone"` to the config object:
```typescript
const nextConfig: NextConfig = {
  output: "standalone",  // <-- ADD THIS LINE
  transpilePackages: ["three", "@react-three/fiber", "@react-three/drei", "@react-three/postprocessing", "postprocessing"],
  images: {
    remotePatterns: [
      // ... existing patterns
    ],
  },
};
```

### Step 1.2: Move Prisma to production dependencies

**Why?** `@prisma/client` (the database query library) and `prisma` (the CLI) are currently in `devDependencies`. In production containers, devDependencies are not installed. Both are needed at runtime:
- `@prisma/client` — the app uses it to query the database
- `prisma` — the init container runs `prisma db push` to create/migrate the database on startup

**File to edit:** `package.json`

Move these two packages from `devDependencies` to `dependencies`:
```json
"dependencies": {
  "@prisma/client": "^5.22.0",   // <-- MOVE HERE from devDependencies
  "prisma": "^5.22.0",           // <-- MOVE HERE from devDependencies
  // ... rest of existing dependencies
}
```

Remove them from `devDependencies` (don't leave duplicates).

After editing, run:
```bash
npm install
```

### Verification (Phase 1)

- [ ] `next.config.ts` has `output: "standalone"`
- [ ] `package.json` has `@prisma/client` and `prisma` in `dependencies` (not `devDependencies`)
- [ ] `npm run build` succeeds and creates `.next/standalone/` directory
- [ ] `.next/standalone/server.js` exists

---

## Phase 2: Create the Dockerfile

### Step 2.1: Create `.dockerignore`

**Why?** Without this, Docker copies everything (including `node_modules`, `.env`, and the SQLite database) into the build context. This is slow and can leak secrets into the image.

**Create file:** `.dockerignore` (in the project root)

```
node_modules
.next
.git
.gitignore
.env*
*.db
*.db-journal
prisma/dev.db
npm-debug.log*
CLAUDE.md
.DS_Store
.vercel
k8s/
```

### Step 2.2: Create the Dockerfile

**Why multi-stage?** A single-stage Dockerfile would produce an image with build tools, devDependencies, and source code (~1GB+). Multi-stage builds use temporary stages to build, then copy only the necessary artifacts to a slim final image (~200MB).

**Create file:** `Dockerfile` (in the project root)

```dockerfile
# ---- Stage 1: Base image ----
FROM node:22-alpine AS base

# ---- Stage 2: Install dependencies ----
FROM base AS deps
WORKDIR /app

# Copy package files and Prisma schema
COPY package.json package-lock.json ./
COPY prisma ./prisma/

# Install ALL dependencies (including devDeps needed for the build)
RUN npm ci

# Generate Prisma client for linux-musl (Alpine)
# This MUST happen inside the container — the macOS binary won't work here
RUN npx prisma generate

# ---- Stage 3: Build the app ----
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Prisma client needs a DATABASE_URL at build time (just a placeholder)
ENV DATABASE_URL="file:./prisma/dev.db"

# Build Next.js — produces .next/standalone/
RUN npm run build

# ---- Stage 4: Production runner ----
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Create a non-root user (security best practice)
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy the standalone build output
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Copy Prisma schema + migrations (needed for prisma db push at runtime)
COPY --from=builder /app/prisma ./prisma

# Copy Prisma engine binaries (the query engine and CLI)
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=deps /app/node_modules/prisma ./node_modules/prisma

# Create the directory where the SQLite database will live (PersistentVolume mount point)
RUN mkdir -p /app/data && chown nextjs:nodejs /app/data

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
```

**What each stage does:**

| Stage | Purpose | Artifacts |
|-------|---------|-----------|
| **base** | Shared Alpine + Node.js image | — |
| **deps** | `npm ci` + `npx prisma generate` | `node_modules/` with linux-musl Prisma binary |
| **builder** | `npm run build` | `.next/standalone/`, `.next/static/`, `public/` |
| **runner** | Final image — only runtime files | ~200MB total |

### Step 2.3: Build and test locally

```bash
# Build the image
docker build -t ghcr.io/<your-github-username>/cratestream:v1 .

# Smoke test — run with dummy env vars
# The app will start but API calls will fail (no real keys) — that's OK
docker run --rm -p 3000:3000 \
  -e DATABASE_URL="file:/app/data/cratestream.db" \
  -e DISCOGS_TOKEN=test \
  -e DISCOGS_USERNAME=test \
  -e SPOTIFY_CLIENT_ID=test \
  -e SPOTIFY_CLIENT_SECRET=test \
  -e YOUTUBE_API_KEY=test \
  ghcr.io/<your-github-username>/cratestream:v1
```

Open http://localhost:3000 — you should see the app load (collection will be empty). Press Ctrl+C to stop.

### Step 2.4: Push to GitHub Container Registry

```bash
docker push ghcr.io/<your-github-username>/cratestream:v1
```

Then go to https://github.com/<your-username>?tab=packages and make the package **public** (Settings → Change visibility → Public). This avoids needing imagePullSecrets in K8s and avoids the 1GB/month bandwidth limit for private images.

### Verification (Phase 2)

- [ ] `.dockerignore` exists and excludes `node_modules`, `.env*`, `*.db`
- [ ] `docker build` completes successfully
- [ ] `docker run` starts the app on port 3000
- [ ] `docker push` succeeds
- [ ] Image is visible at `https://github.com/<username>?tab=packages`
- [ ] Image is set to public

---

## Phase 3: Kubernetes Manifests — Namespace and Configuration

Create a `k8s/` directory in the project root for all manifests:
```bash
mkdir k8s
```

### Step 3.1: Namespace

**What it does:** Isolates all CrateStream resources from other workloads in the cluster. Everything else will reference `namespace: cratestream`.

**Create file:** `k8s/namespace.yaml`

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: cratestream
  labels:
    app: cratestream
```

**Apply and verify:**
```bash
kubectl apply -f k8s/namespace.yaml
kubectl get namespaces
# Should see "cratestream" in the list
```

### Step 3.2: ConfigMap (non-sensitive configuration)

**What it does:** Stores configuration that is NOT secret. The `DATABASE_URL` tells Prisma where to find the SQLite file — it points to `/app/data/cratestream.db` which is where the PersistentVolume will be mounted.

**Create file:** `k8s/configmap.yaml`

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: cratestream-config
  namespace: cratestream
data:
  DATABASE_URL: "file:/app/data/cratestream.db"
```

**Apply and verify:**
```bash
kubectl apply -f k8s/configmap.yaml
kubectl describe configmap cratestream-config -n cratestream
# Should show DATABASE_URL in the Data section
```

### Step 3.3: Secret (API keys)

**What it does:** Stores sensitive data (API keys). Kubernetes base64-encodes the values. Using `stringData` lets you write plain text — K8s encodes it automatically.

**Create file:** `k8s/secret.yaml`

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: cratestream-secrets
  namespace: cratestream
type: Opaque
stringData:
  DISCOGS_TOKEN: "your-real-discogs-token"
  DISCOGS_USERNAME: "your-real-discogs-username"
  SPOTIFY_CLIENT_ID: "your-real-spotify-client-id"
  SPOTIFY_CLIENT_SECRET: "your-real-spotify-client-secret"
  YOUTUBE_API_KEY: "your-real-youtube-api-key"
```

**IMPORTANT:** This file contains real credentials. Add it to `.gitignore`:
```bash
echo "k8s/secret.yaml" >> .gitignore
```

Fill in your real API keys (from your `.env` file), then apply:
```bash
kubectl apply -f k8s/secret.yaml
kubectl get secret cratestream-secrets -n cratestream
# Should show the secret with 5 data keys
```

### Verification (Phase 3)

- [ ] `kubectl get ns cratestream` shows the namespace
- [ ] `kubectl describe configmap cratestream-config -n cratestream` shows `DATABASE_URL`
- [ ] `kubectl get secret cratestream-secrets -n cratestream` shows 5 keys
- [ ] `k8s/secret.yaml` is in `.gitignore`

---

## Phase 4: PersistentVolumeClaim (Database Storage)

**Why?** Without persistent storage, the SQLite database file lives inside the container's filesystem. When the pod restarts (update, crash, node reboot), the data is gone. A PersistentVolumeClaim (PVC) reserves disk space that survives pod restarts.

**Key concept:** k3s comes with a built-in storage provisioner called `local-path`. When you create a PVC, k3s automatically creates a directory on the node's disk and mounts it into your pod. The `storageClassName` must be `local-path` (not `standard` like minikube).

**Create file:** `k8s/pvc.yaml`

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cratestream-db
  namespace: cratestream
spec:
  accessModes:
    - ReadWriteOnce            # Only one pod can mount this at a time (correct for SQLite)
  resources:
    requests:
      storage: 256Mi           # Current DB is ~600KB — 256Mi is plenty of room
  storageClassName: local-path  # k3s built-in provisioner
```

**Why `ReadWriteOnce`?** SQLite doesn't support concurrent writes from multiple processes. `ReadWriteOnce` ensures only one pod can mount this volume — which aligns with our `replicas: 1` constraint.

**Apply and verify:**
```bash
kubectl apply -f k8s/pvc.yaml
kubectl get pvc -n cratestream
# Status should be "Bound" (k3s auto-provisions the volume)
```

### Verification (Phase 4)

- [ ] `kubectl get pvc -n cratestream` shows `cratestream-db` with status `Bound`
- [ ] Understand why `ReadWriteOnce` matches the SQLite single-writer constraint

---

## Phase 5: Deployment

This is the main manifest — it combines Pods, init containers, volume mounts, environment variables, health probes, and resource limits.

**Create file:** `k8s/deployment.yaml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cratestream
  namespace: cratestream
  labels:
    app: cratestream
spec:
  replicas: 1                    # MUST be 1 — SQLite doesn't support concurrent writes
  strategy:
    type: Recreate               # Kill old pod before starting new (no two pods writing to SQLite at once)
  selector:
    matchLabels:
      app: cratestream
  template:
    metadata:
      labels:
        app: cratestream
    spec:
      securityContext:
        fsGroup: 1001            # Makes PersistentVolume files writable by the nextjs user (gid 1001)

      # ---- Init Container: Database Migration ----
      # Runs BEFORE the main app starts. Creates the database file and applies schema.
      initContainers:
        - name: db-migrate
          image: ghcr.io/<your-github-username>/cratestream:v1
          command: ["npx", "prisma", "db", "push", "--skip-generate"]
          envFrom:
            - configMapRef:
                name: cratestream-config
            - secretRef:
                name: cratestream-secrets
          volumeMounts:
            - name: db-storage
              mountPath: /app/data

      # ---- Main Application Container ----
      containers:
        - name: cratestream
          image: ghcr.io/<your-github-username>/cratestream:v1
          imagePullPolicy: Always    # Always pull latest from GHCR
          ports:
            - containerPort: 3000
              name: http

          # Load ALL env vars from ConfigMap and Secret
          envFrom:
            - configMapRef:
                name: cratestream-config
            - secretRef:
                name: cratestream-secrets

          # Mount the PersistentVolume at /app/data (where DATABASE_URL points)
          volumeMounts:
            - name: db-storage
              mountPath: /app/data

          # --- Health Probes ---

          # Startup probe: gives the app up to 150s to start (30 attempts x 5s)
          # Three.js transpilation and Next.js cold start can be slow
          startupProbe:
            httpGet:
              path: /
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 5
            failureThreshold: 30

          # Liveness probe: is the app process alive?
          # If this fails 3 times, K8s restarts the container
          livenessProbe:
            httpGet:
              path: /
              port: 3000
            initialDelaySeconds: 15
            periodSeconds: 30
            timeoutSeconds: 5
            failureThreshold: 3

          # Readiness probe: is the app ready to serve traffic?
          # Hits /api/collection which queries the database
          # If this fails, K8s removes the pod from the Service endpoints (no traffic sent)
          readinessProbe:
            httpGet:
              path: /api/collection
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 10
            timeoutSeconds: 5
            failureThreshold: 3

          # --- Resource Requests and Limits ---
          resources:
            requests:              # Minimum guaranteed resources
              cpu: 100m            # 10% of one CPU core
              memory: 256Mi        # ~268 MB
            limits:                # Maximum allowed resources
              cpu: 500m            # 50% of one core (throttled if exceeded)
              memory: 512Mi        # ~537 MB (OOMKilled if exceeded)

      # ---- Volumes ----
      volumes:
        - name: db-storage
          persistentVolumeClaim:
            claimName: cratestream-db
```

**Replace `<your-github-username>`** with your actual GitHub username in both `image:` fields.

### What each section does

| Section | Purpose | What happens on failure |
|---------|---------|------------------------|
| `replicas: 1` | Only one pod (SQLite constraint) | — |
| `strategy: Recreate` | Old pod dies before new one starts | Brief downtime during updates |
| `initContainers` | Runs `prisma db push` — creates DB tables | Pod stays in `Init:Error`, main container never starts |
| `securityContext.fsGroup` | PV files owned by group 1001 | Without this: permission denied writing to `/app/data` |
| `startupProbe` | Waits for first successful response | Pod killed if app doesn't start within 150s |
| `livenessProbe` | Checks if process is alive | Container restarted after 3 failures |
| `readinessProbe` | Checks if DB queries work | Traffic stopped to pod (but pod keeps running) |
| `resources.requests` | Scheduler guarantees these resources | Pod stays `Pending` if node can't provide them |
| `resources.limits` | Hard ceiling | CPU: throttled. Memory: OOMKilled |

### Apply and verify

```bash
kubectl apply -f k8s/deployment.yaml

# Watch the pod start — you should see:
# 1. Init container runs (db-migrate)
# 2. Init container completes
# 3. Main container starts
# 4. Pod becomes Ready
kubectl get pods -n cratestream -w

# Check init container logs (did migration succeed?)
kubectl logs -n cratestream -l app=cratestream -c db-migrate

# Check app logs
kubectl logs -n cratestream -l app=cratestream -c cratestream

# Verify the deployment
kubectl get deployment cratestream -n cratestream
# Should show 1/1 READY
```

### Troubleshooting

| Symptom | Likely cause | How to debug |
|---------|--------------|--------------|
| Pod stuck in `Init:Error` | Prisma migration failed | `kubectl logs -n cratestream -l app=cratestream -c db-migrate` |
| Pod stuck in `Init:CrashLoopBackOff` | Image pull failed or wrong command | `kubectl describe pod -n cratestream -l app=cratestream` |
| Pod `Running` but `0/1 Ready` | Readiness probe failing (DB not accessible) | Check init container logs, then app logs |
| `ErrImagePull` | Image doesn't exist on GHCR or is private | Verify image name, make it public on GitHub |
| Pod `OOMKilled` | Memory limit too low | Increase `limits.memory` to `768Mi` |

### Verification (Phase 5)

- [ ] `kubectl get pods -n cratestream` shows 1 pod in `Running` state with `1/1 Ready`
- [ ] `kubectl logs -n cratestream -l app=cratestream -c db-migrate` shows successful migration
- [ ] `kubectl describe pod -n cratestream -l app=cratestream` shows probe configuration
- [ ] Understand: init container runs first, then main container, then probes start

---

## Phase 6: Service

**What it does:** Creates a stable internal DNS name and IP for your pod. Without a Service, you'd need to know the pod's IP (which changes every restart).

**Create file:** `k8s/service.yaml`

```yaml
apiVersion: v1
kind: Service
metadata:
  name: cratestream
  namespace: cratestream
  labels:
    app: cratestream
spec:
  type: ClusterIP               # Internal only — accessible within the cluster
  selector:
    app: cratestream             # Routes traffic to pods with this label
  ports:
    - port: 80                   # Service listens on port 80
      targetPort: 3000           # Forwards to container port 3000
      protocol: TCP
      name: http
```

**Apply and verify:**
```bash
kubectl apply -f k8s/service.yaml
kubectl get svc -n cratestream
# Should show cratestream with ClusterIP and port 80
```

### Access the app

```bash
# Port-forward the Service to your local machine (works over Tailscale)
kubectl port-forward -n cratestream svc/cratestream 3000:80
```

Open http://localhost:3000 — you should see CrateStream running.

Try triggering a Discogs sync:
```bash
# In another terminal:
curl -X POST http://localhost:3000/api/sync
curl http://localhost:3000/api/sync   # Poll progress
```

### Verification (Phase 6)

- [ ] `kubectl get svc -n cratestream` shows the service
- [ ] `kubectl port-forward` works and the app loads at http://localhost:3000
- [ ] Discogs sync works via `POST /api/sync`
- [ ] `/api/collection` returns records after sync

---

## Phase 7: Ingress (Optional)

**What it does:** Routes external HTTP traffic to your Service by hostname, so you can access the app without port-forwarding.

k3s ships with **Traefik** as the ingress controller (not NGINX like minikube). It's already running — no addon to enable.

**Create file:** `k8s/ingress.yaml`

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: cratestream
  namespace: cratestream
spec:
  rules:
    - host: cratestream.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: cratestream
                port:
                  number: 80
```

**Apply:**
```bash
kubectl apply -f k8s/ingress.yaml
kubectl get ingress -n cratestream
```

**Configure DNS on your laptop:**
```bash
# Add the Tailscale IP of the MacBook to /etc/hosts
sudo sh -c 'echo "<tailscale-ip> cratestream.local" >> /etc/hosts'
```

**Test:**
```bash
curl http://cratestream.local
```

> **Note:** This only works from machines on your Tailscale network. For public internet access, you'd add Cloudflare Tunnel later.

### Verification (Phase 7)

- [ ] `kubectl get ingress -n cratestream` shows the ingress with an address
- [ ] `curl http://cratestream.local` returns the app (from a machine on the Tailscale network)

---

## Full Deployment Sequence (Quick Reference)

```bash
# 1. Build and push image
docker build -t ghcr.io/<username>/cratestream:v1 .
docker push ghcr.io/<username>/cratestream:v1

# 2. Apply K8s manifests (order matters for dependencies)
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/pvc.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/ingress.yaml      # optional

# 3. Watch it come up
kubectl get pods -n cratestream -w

# 4. Access
kubectl port-forward -n cratestream svc/cratestream 3000:80
```

---

## Updating the App

When you make code changes and want to deploy a new version:

```bash
# 1. Build with a new tag
docker build -t ghcr.io/<username>/cratestream:v2 .
docker push ghcr.io/<username>/cratestream:v2

# 2. Update the image in the deployment
kubectl set image deployment/cratestream \
  cratestream=ghcr.io/<username>/cratestream:v2 \
  db-migrate=ghcr.io/<username>/cratestream:v2 \
  -n cratestream

# 3. Watch the rollout
kubectl rollout status deployment/cratestream -n cratestream
```

---

## File Checklist

**Files to modify:**
- [ ] `next.config.ts` — add `output: "standalone"`
- [ ] `package.json` — move `@prisma/client` and `prisma` to `dependencies`
- [ ] `.gitignore` — add `k8s/secret.yaml`

**Files to create:**
- [ ] `.dockerignore`
- [ ] `Dockerfile`
- [ ] `k8s/namespace.yaml`
- [ ] `k8s/configmap.yaml`
- [ ] `k8s/secret.yaml` (with your real API keys — NOT committed)
- [ ] `k8s/pvc.yaml`
- [ ] `k8s/deployment.yaml`
- [ ] `k8s/service.yaml`
- [ ] `k8s/ingress.yaml`

---

## Gotchas

1. **Prisma platform mismatch** — Never copy `node_modules/.prisma` from macOS into the Docker image. The Prisma query engine is platform-specific. Always run `npx prisma generate` inside the Dockerfile (which targets linux-musl/Alpine).

2. **SQLite = single replica** — `replicas` must be 1 and `strategy` must be `Recreate`. If you want horizontal scaling later, switch to PostgreSQL.

3. **k3s storage class is `local-path`** — Not `standard` (minikube) or `gp2` (AWS). Check with: `kubectl get storageclass`

4. **Sync state is in-memory** — The Discogs sync progress (in `/api/sync`) is stored in a variable, not the database. If the pod restarts mid-sync, progress is lost. Re-triggering the sync is safe — it uses upsert (creates or updates records).

5. **Image must be public on GHCR** — If the image is private, k3s can't pull it without an `imagePullSecret`. Making it public is the simplest solution. No secrets are baked into the image — they're injected via K8s Secrets at runtime.

6. **PersistentVolume permissions** — The `fsGroup: 1001` in the deployment's `securityContext` ensures files on the volume are writable by the `nextjs` user. Without this, you'll get "EACCES: permission denied" when Prisma tries to create the database file.
