# Open QR Studio — direct Oracle deployment

The original React frontend and QR image API are served together by the container in `oracle/Dockerfile`. Build directly on an authorized OCI Compute host from the `deploy/oracle-qr-api` branch. No GitHub Actions or Render build is required.

From the checked-out repository root on an authorized Oracle host:

```sh
docker build -f oracle/Dockerfile -t open-qr-studio:release .
docker run --rm -d --name open-qr-validation -p 127.0.0.1:18080:8080 open-qr-studio:release
curl -f http://127.0.0.1:18080/health
curl -f http://127.0.0.1:18080/
curl -f http://127.0.0.1:18080/studio
curl -f http://127.0.0.1:18080/library
curl -f http://127.0.0.1:18080/docs
curl -f 'http://127.0.0.1:18080/create?q=Jesse%20Dev&format=png' -o test.png
docker stop open-qr-validation
```

After successful validation, an authorized server operator can replace the existing container on port 80, retaining its previous image for rollback. Do not remove the existing API container before testing the replacement. On low-memory instances, monitor available RAM during the build. No new VM is needed for an in-place update.

The public API accepts GET and HEAD on `/create`. Remote logo requests are restricted to explicitly trusted HTTPS hostnames (`raw.githubusercontent.com` by default). Browser-saved projects stay on the browser. Enable HTTPS before production use. The production Cloudflare branch is unchanged.
