### Cloned from 

https://github.com/100xdevs-cohort-3/k8s-manual-ingress

### Build backend image and push to dockerhub

```bash
docker build -t devrvk/backend-db-express:v1 --platform=linux/amd64 .
```

```bash
docker push devrvk/backend-db-express:v1
```

Check the image https://hub.docker.com/repository/docker/devrvk/backend-db-express

tag is `v1`

