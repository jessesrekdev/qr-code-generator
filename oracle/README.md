# Oracle Cloud API deployment

This branch runs the existing Cloudflare QR image handler in a standalone Node.js server, with no dependency on Cloudflare at runtime. The original frontend and production branch are unchanged.

Build from the repository root:
```sh
docker build -f oracle/Dockerfile -t open-qr-api .
docker run --rm -p 8080:8080 open-qr-api
curl -f http://localhost:8080/health
curl -f 'http://localhost:8080/create?q=Jesse%20Dev&format=png' -o test.png
```

The API accepts GET and HEAD on /create and supports SVG, PNG and JPG. External logo downloads are disabled by default on ordinary cloud servers to prevent requests to internal infrastructure; only explicitly trusted, administrator-controlled HTTPS hostnames can be enabled with QR_LOGO_HOSTS. Do not enable arbitrary or user-controlled domains. This is a deliberate limitation compared with the Cloudflare endpoint. Limit public traffic, monitor usage, and use HTTPS for production.

Deploy the container on OCI Compute (or a compatible container host). A static Object Storage bucket cannot execute this API. This branch does not provision billable resources automatically.
