# Frontend React App

A React application that connects to the Express backend to manage users.

## Features

- Fetch users from the backend (`GET /users`)
- Create new users (`POST /users`)
- Real-time UI updates with React hooks
- TypeScript support
- Vite for fast development

## Local Development

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:3000`

## Building for Docker

```bash
npm run build
docker build -t your-registry/frontend:v1 .
docker push your-registry/frontend:v1
```

## Environment Variables

Set `VITE_API_URL` to point to your backend:

```bash
VITE_API_URL=http://backend.backend-team.svc.cluster.local:3000
```

For development, it defaults to `http://localhost:3000`

## API Endpoints Used

- `GET /users` - Fetch all users
- `POST /users` - Create a new user with `{ name: string }`

## Kubernetes Deployment

After building and pushing the Docker image, create a manifest similar to the backend deployment with:
- Service type: `ClusterIP` (since it'll be behind the reverse proxy)
- Port: `3000`
- Environment variable: `VITE_API_URL` pointing to the backend service

You can expose it through the nginx reverse proxy using path-based routing:
```
location /frontend {
  proxy_pass http://frontend.frontend-team.svc.cluster.local:3000;
}
```
