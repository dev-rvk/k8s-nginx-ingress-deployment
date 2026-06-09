# K8s Manual Ingress

A full-stack application deployed on Kubernetes using a **custom nginx reverse proxy** as an ingress controller. The project demonstrates how to connect a React frontend, Express/Bun backend, and PostgreSQL database across multiple namespaces using path-based routing.

> Cloned from https://github.com/100xdevs-cohort-3/k8s-manual-ingress

## Architecture

```mermaid
graph TD
    Client([Client Request]) -->|Traffic| DO_LB["Digital Ocean LoadBalancer SVC<br/>(External IP)"]

    subgraph Cluster ["Kubernetes Cluster"]
        direction TB

        subgraph Worker3 ["Worker Node 3"]
            Nginx["nginx Ingress Pod<br/>(Reverse Proxy)"]
            Frontend_SVC["Frontend ClusterIP SVC<br/>(port 3000)"]
            Frontend_Pod1["frontend-pod-1<br/>(React app)"]
        end

        subgraph Worker1 ["Worker Node 1"]
            Backend_SVC["Backend ClusterIP SVC<br/>(port 3000)"]
            Backend_Pod1["backend-pod-1<br/>(Express app)"]
            Backend_Pod2["backend-pod-2<br/>(Express app)"]
        end

        subgraph Worker2 ["Worker Node 2"]
            DB_SVC["Database ClusterIP SVC<br/>(port 5432)"]
            DB_Pod["PostgreSQL DB Pod"]
            Frontend_Pod2["frontend-pod-2<br/>(React app)"]
        end
    end

    %% Traffic routing rules from nginx
    DO_LB --> Nginx
    Nginx -->|"/api/* requests"| Backend_SVC
    Nginx -->|"/* (all other requests)"| Frontend_SVC

    %% Service endpoints distribution
    Frontend_SVC --> Frontend_Pod1
    Frontend_SVC --> Frontend_Pod2

    Backend_SVC --> Backend_Pod1
    Backend_SVC --> Backend_Pod2

    %% Backend querying DB
    Backend_Pod1 --> DB_SVC
    Backend_Pod2 --> DB_SVC
    DB_SVC --> DB_Pod
```

### How Routing Works

The custom nginx reverse proxy uses **path-based routing** on a single hostname:

- **`/api/*`** requests are proxied to the backend service (`backend.backend-team.svc.cluster.local:3000`). The `/api` prefix is **stripped** — so `/api/users` becomes `/users` when it hits the backend.
- **`/*`** (everything else) is proxied to the frontend service (`frontend.frontend-team.svc.cluster.local:3000`), which serves the React static files.

This means the frontend uses **relative URLs** (`/api/users`) to call the backend. The browser makes all requests to the same origin (the LoadBalancer IP), and nginx routes them internally. This eliminates CORS issues and removes the need for environment variables like `VITE_API_URL`.

### Namespaces

| Namespace       | Resources                        |
|-----------------|----------------------------------|
| `default`       | PostgreSQL, Nginx Ingress        |
| `backend-team`  | Backend Deployment + Service     |
| `frontend-team` | Frontend Deployment + Service    |

### Cross-Namespace Service Discovery

Kubernetes DNS allows services to communicate across namespaces using the format:

```
<service-name>.<namespace>.svc.cluster.local:<port>
```

For example, the backend connects to PostgreSQL at:
```
postgres://postgres:postgres@db.default.svc.cluster.local:5432/postgres
```

And the nginx reverse proxy reaches the backend at:
```
http://backend.backend-team.svc.cluster.local:3000
```

---

## Docker Images

| Service  | Image                             | Platform   | Base        |
|----------|-----------------------------------|------------|-------------|
| Backend  | `devrvk/backend-db-express:v1`    | linux/amd64 | `oven/bun` |
| Frontend | `devrvk/frontend-react-vite:v3`   | linux/amd64 | `node:18-alpine` |

### Build and Push Backend

```bash
cd express
docker build -t devrvk/backend-db-express:v1 --platform=linux/amd64 .
docker push devrvk/backend-db-express:v1
```

### Build and Push Frontend

```bash
cd frontend
docker build -t devrvk/frontend-react-vite:v3 --platform=linux/amd64 .
docker push devrvk/frontend-react-vite:v3
```

> **Note:** The frontend uses a multi-stage Docker build. Stage 1 (`node:18-alpine`) runs `npm run build` to compile the React app into static files. Stage 2 serves those files with `http-server` on port 3000. Since the frontend uses relative URLs (`/api/users`), no build arguments or environment variables are needed.

---

## Deployment Steps

### Prerequisites

- A Kubernetes cluster (e.g., DigitalOcean Kubernetes)
- `kubectl` configured to point to your cluster
- Docker images pushed to Docker Hub

### 1. Deploy PostgreSQL

```bash
kubectl apply -f ops/db/manifest.yml
```

Verify it's running:
```bash
kubectl get pods
# NAME                  READY   STATUS    RESTARTS   AGE
# db-55f8c4c475-xxxxx   1/1     Running   0          17s
```

### 2. Deploy Backend

```bash
kubectl apply -f ops/backend/manifest.yml
```

The backend pods will initially crash with `ENOTFOUND` if the database isn't ready yet. Once the DB pod is running, the backend pods will auto-recover through Kubernetes restart policy.

Verify:
```bash
kubectl get pods -n backend-team
# NAME                       READY   STATUS    RESTARTS   AGE
# backend-7f788f458b-xxxxx   1/1     Running   0          2m
# backend-7f788f458b-yyyyy   1/1     Running   0          2m
```

### 3. Deploy Frontend

```bash
kubectl apply -f ops/frontend/manifest.yml
```

Verify:
```bash
kubectl get pods -n frontend-team
# NAME                        READY   STATUS    RESTARTS   AGE
# frontend-xxxxxxxxx-xxxxx    1/1     Running   0          30s
# frontend-xxxxxxxxx-yyyyy    1/1     Running   0          30s
```

### 4. Deploy Custom Nginx Ingress (Reverse Proxy)

```bash
kubectl apply -f ops/reverse-proxy/manifest.yml
```

This creates a LoadBalancer service that provisions an external IP:

```bash
kubectl get svc ingress
# NAME      TYPE           CLUSTER-IP      EXTERNAL-IP      PORT(S)        AGE
# ingress   LoadBalancer   10.109.15.216   <EXTERNAL-IP>    80:30110/TCP   14s
```

Wait until `EXTERNAL-IP` changes from `<pending>` to an actual IP address.

### 5. Access the Application

Open your browser and navigate to:

```
http://<EXTERNAL-IP>
```

The frontend will load, and API calls to `/api/users` will be routed through nginx to the backend automatically.

---

## Updating the Application

After making code changes, rebuild and push the Docker image with a new tag, update the image tag in the corresponding manifest, then reapply:

```bash
# Example: updating the frontend
docker build -t devrvk/frontend-react-vite:v4 --platform=linux/amd64 ./frontend
docker push devrvk/frontend-react-vite:v4

# Update ops/frontend/manifest.yml with the new image tag, then:
kubectl apply -f ops/frontend/manifest.yml
kubectl rollout restart deployment frontend -n frontend-team
```

---

## Project Structure

```
k8s-manual-ingress/
├── express/                    # Backend (Bun + Express + PostgreSQL)
│   ├── Dockerfile
│   ├── index.ts                # API routes: GET/POST /users
│   └── package.json
├── frontend/                   # Frontend (React + Vite)
│   ├── Dockerfile              # Multi-stage build → http-server
│   ├── src/
│   │   └── App.tsx             # Uses relative URL /api/users
│   └── vite.config.ts
├── ops/
│   ├── backend/
│   │   └── manifest.yml        # Namespace, Deployment, ClusterIP Service
│   ├── frontend/
│   │   └── manifest.yml        # Namespace, Deployment, ClusterIP Service
│   ├── db/
│   │   └── manifest.yml        # Deployment, ClusterIP Service
│   └── reverse-proxy/
│       └── manifest.yml        # ConfigMap (nginx.conf), Deployment, LoadBalancer Service
└── README.md
```